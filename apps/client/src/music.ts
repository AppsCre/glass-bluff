import {
  MUSIC_STEMS,
  type MusicBank,
  type MusicStemId,
} from './music-manifest'

export type MusicMood =
  | 'silent'
  | 'title'
  | 'lobby'
  | 'explore'
  | 'stalk'
  | 'encounter'
  | 'pressure'
  | 'manor_bed'
  | 'manor_pressure'

export type DuckKind = 'warn' | 'hold' | 'catch' | 'time' | 'pause' | 'seat' | 'shard_hit' | 'win'

interface ActiveBankState {
  bank: MusicBank
  bus: GainNode
  lpf: BiquadFilterNode
  sources: Partial<Record<MusicStemId, AudioBufferSourceNode>>
  gains: Partial<Record<MusicStemId, GainNode>>
  currentStem: MusicStemId
}

interface Ducker {
  gain: number
  lpf: number
  timer?: number
}

const BANK_STEMS: Record<MusicBank, readonly MusicStemId[]> = {
  dir1: ['dir1-stalk', 'dir1-thriller', 'dir1-pressure'],
  dir2: ['dir2-groove', 'dir2-calm'],
  manor: ['manor-bed', 'manor-pressure'],
}

const MOOD_TARGET: Record<MusicMood, { bank: MusicBank | null; stem: MusicStemId | null }> = {
  silent: { bank: null, stem: null },
  title: { bank: 'dir2', stem: 'dir2-groove' },
  lobby: { bank: 'dir2', stem: 'dir2-calm' },
  explore: { bank: 'dir2', stem: 'dir2-calm' },
  stalk: { bank: 'dir1', stem: 'dir1-stalk' },
  encounter: { bank: 'dir1', stem: 'dir1-thriller' },
  pressure: { bank: 'dir1', stem: 'dir1-pressure' },
  manor_bed: { bank: 'manor', stem: 'manor-bed' },
  manor_pressure: { bank: 'manor', stem: 'manor-pressure' },
}

const DB = (db: number) => Math.pow(10, db / 20)

// Base trim so -18 LUFS music sits politely under protected Foley & warning cues.
const MUSIC_BUS_TRIM = 0.56 // ~ -5 dB before user Music slider

export class MusicEngine {
  private ctx?: AudioContext
  private outGain?: GainNode
  private duckGain?: GainNode
  private duckLPF?: BiquadFilterNode

  // Compressed .m4a ArrayBuffers stay cached (~983 KiB total) so bank switches never re-fetch.
  private rawCache = new Map<MusicStemId, ArrayBuffer>()
  private inflightFetch = new Map<MusicStemId, Promise<ArrayBuffer | null>>()
  // Only the active bank's decoded AudioBuffers are kept resident (<= 21.75 MiB PCM).
  private decoded = new Map<MusicStemId, AudioBuffer>()

  private active?: ActiveBankState
  private mood: MusicMood = 'silent'
  private transitionId = 0
  private duckers = new Map<DuckKind, Ducker>()

  private volume = 0.7
  private bedTrim = 1
  private muted = false
  private hidden = false
  private unavailable = false
  private loggedOffline = false

  attach(ctx: AudioContext, destination: AudioNode) {
    if (this.ctx === ctx) return
    this.ctx = ctx
    this.duckLPF = ctx.createBiquadFilter()
    this.duckLPF.type = 'lowpass'
    this.duckLPF.frequency.value = 18000
    this.duckLPF.Q.value = 0.7

    this.duckGain = ctx.createGain()
    this.duckGain.gain.value = 1

    this.outGain = ctx.createGain()
    this.outGain.gain.value = this.effectiveOutGain()

    this.duckLPF.connect(this.duckGain).connect(this.outGain).connect(destination)
    this.applyDuckers(0.02)

    if (this.mood !== 'silent' && this.shouldRun()) {
      void this.applyMood(this.mood, true)
    }
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v))
    this.syncOutputState()
  }

  setBedTrim(trim: number) {
    const next = Math.max(0.25, Math.min(1.2, trim))
    if (Math.abs(next - this.bedTrim) < 0.005) return
    this.bedTrim = next
    this.syncOutputState()
  }

  setMuted(m: boolean) {
    this.muted = m
    this.syncOutputState()
  }

  setHidden(h: boolean) {
    this.hidden = h
    this.syncOutputState()
  }

  setMood(next: MusicMood) {
    if (next === this.mood && (this.active || next === 'silent' || !this.shouldRun())) return
    this.mood = next
    if (!this.ctx || !this.shouldRun()) return
    void this.applyMood(next, false)
  }

  duck(kind: DuckKind, active: boolean) {
    const existing = this.duckers.get(kind)
    if (existing?.timer) {
      window.clearTimeout(existing.timer)
      existing.timer = undefined
    }
    if (!active) {
      if (this.duckers.delete(kind)) {
        const release =
          kind === 'win' ? 0.55
            : kind === 'catch' || kind === 'time' ? 0.38
              : kind === 'seat' ? 0.28
                : kind === 'shard_hit' ? 0.30
                  : 0.22
        this.applyDuckers(release)
      }
      return
    }

    let gain = 1
    let lpf = 18000
    let attack = 0.03
    let autoMs = 0

    switch (kind) {
      case 'warn':
        gain = DB(-4.5)
        lpf = 2800
        attack = 0.015
        autoMs = 260
        break
      case 'hold':
        gain = DB(-2.5)
        lpf = 18000
        attack = 0.06
        break
      case 'catch':
        gain = DB(-9.5)
        lpf = 650
        attack = 0.03
        autoMs = 1800
        break
      case 'time':
        gain = DB(-6.0)
        lpf = 900
        attack = 0.05
        autoMs = 1200
        break
      case 'pause':
        gain = DB(-6.0)
        lpf = 750
        attack = 0.16
        break
      case 'seat':
        // Short, gentle pocket giving the dry shard seat click room without hollowing the mix.
        gain = DB(-4.0)
        lpf = 4800
        attack = 0.012
        autoMs = 220
        break
      case 'shard_hit':
        // Brief clarity dip on Shard Race drop/break/interrupt without a 1.8s catch muffle.
        gain = DB(-5.5)
        lpf = 1800
        attack = 0.012
        autoMs = 520
        break
      case 'win':
        // Clean breathing space for the confirmed Ballroom victory resolution.
        gain = DB(-7.5)
        lpf = 1200
        attack = 0.02
        autoMs = 1900
        break
    }

    const entry: Ducker = { gain, lpf }
    if (autoMs > 0) {
      entry.timer = window.setTimeout(() => this.duck(kind, false), autoMs)
    }
    this.duckers.set(kind, entry)
    this.applyDuckers(attack)
  }

  clearDuckers() {
    for (const d of this.duckers.values()) {
      if (d.timer) window.clearTimeout(d.timer)
    }
    this.duckers.clear()
    this.applyDuckers(0.15)
  }

  dispose() {
    this.transitionId++
    this.clearDuckers()
    this.stopActiveImmediate()
    this.decoded.clear()
  }

  status() {
    let decodedPcmMiB = 0
    for (const id of this.decoded.keys()) decodedPcmMiB += MUSIC_STEMS[id].pcmMiB
    let cachedBytes = 0
    for (const buf of this.rawCache.values()) cachedBytes += buf.byteLength
    let minGain = 1
    let minLpf = 18000
    for (const d of this.duckers.values()) {
      minGain = Math.min(minGain, d.gain)
      minLpf = Math.min(minLpf, d.lpf)
    }
    return {
      mood: this.mood,
      activeBank: this.active?.bank ?? null,
      activeStem: this.active?.currentStem ?? null,
      decodedStems: [...this.decoded.keys()],
      decodedPcmMiB: +decodedPcmMiB.toFixed(2),
      cachedKiB: +(cachedBytes / 1024).toFixed(1),
      duckDb: minGain < 0.999 ? +(20 * Math.log10(minGain)).toFixed(1) : 0,
      duckLpfHz: minLpf,
      volume: +this.volume.toFixed(2),
      muted: this.muted,
      running: !!this.active,
      unavailable: this.unavailable,
    }
  }

  private shouldRun() {
    return !this.unavailable && !this.muted && !this.hidden && this.volume > 0.001
  }

  private effectiveOutGain() {
    return this.shouldRun() ? this.volume * MUSIC_BUS_TRIM * this.bedTrim : 0
  }

  private syncOutputState() {
    if (!this.ctx || !this.outGain) return
    const now = this.ctx.currentTime
    const target = this.effectiveOutGain()
    this.outGain.gain.cancelScheduledValues(now)
    this.outGain.gain.setTargetAtTime(target, now, target > 0 ? 0.06 : 0.04)

    if (!this.shouldRun()) {
      // Stop music sources cleanly when muted/zeroed to save CPU and voices.
      if (this.active) {
        const token = ++this.transitionId
        window.setTimeout(() => {
          if (token === this.transitionId && !this.shouldRun()) {
            this.stopActiveImmediate()
          }
        }, 180)
      }
    } else if (!this.active && this.mood !== 'silent') {
      void this.applyMood(this.mood, true)
    }
  }

  private applyDuckers(rampSec: number) {
    if (!this.ctx || !this.duckGain || !this.duckLPF) return
    let minGain = 1
    let minLpf = 18000
    for (const d of this.duckers.values()) {
      minGain = Math.min(minGain, d.gain)
      minLpf = Math.min(minLpf, d.lpf)
    }
    const now = this.ctx.currentTime
    const tc = Math.max(0.008, rampSec / 3)
    this.duckGain.gain.cancelScheduledValues(now)
    this.duckGain.gain.setTargetAtTime(minGain, now, tc)
    this.duckLPF.frequency.cancelScheduledValues(now)
    this.duckLPF.frequency.setTargetAtTime(minLpf, now, tc)
  }

  private async fetchRaw(id: MusicStemId): Promise<ArrayBuffer | null> {
    if (this.unavailable) return null
    const cached = this.rawCache.get(id)
    if (cached) return cached
    let pending = this.inflightFetch.get(id)
    if (!pending) {
      pending = (async () => {
        try {
          if (location.protocol === 'file:' && !MUSIC_STEMS[id].url.startsWith('data:')) {
            this.markUnavailable('file:// offline mode')
            return null
          }
          const res = await fetch(MUSIC_STEMS[id].url)
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const arr = await res.arrayBuffer()
          this.rawCache.set(id, arr)
          return arr
        } catch (err) {
          this.markUnavailable(String(err))
          return null
        } finally {
          this.inflightFetch.delete(id)
        }
      })()
      this.inflightFetch.set(id, pending)
    }
    return pending
  }

  private markUnavailable(reason: string) {
    this.unavailable = true
    if (!this.loggedOffline) {
      this.loggedOffline = true
      console.info('[MusicEngine] Music stems unavailable, continuing with synthesized Foley:', reason)
    }
  }

  private async ensureBankDecoded(bank: MusicBank): Promise<boolean> {
    if (!this.ctx) return false
    const ids = BANK_STEMS[bank]
    const raws = await Promise.all(ids.map(id => this.fetchRaw(id)))
    if (raws.some(r => !r)) return false

    const toDecode = ids.filter(id => !this.decoded.has(id))
    if (!toDecode.length) return true

    try {
      const ctx = this.ctx
      const buffers = await Promise.all(
        toDecode.map(async id => {
          const raw = this.rawCache.get(id)!
          // slice(0) keeps rawCache intact because decodeAudioData detaches the passed ArrayBuffer.
          return [id, await ctx.decodeAudioData(raw.slice(0))] as const
        })
      )
      for (const [id, buf] of buffers) this.decoded.set(id, buf)
      return true
    } catch (err) {
      this.markUnavailable(String(err))
      return false
    }
  }

  private evictOtherBank(keep: MusicBank | null) {
    for (const id of [...this.decoded.keys()]) {
      if (keep && MUSIC_STEMS[id].bank === keep) continue
      this.decoded.delete(id)
    }
  }

  private stopBank(state: ActiveBankState) {
    for (const src of Object.values(state.sources)) {
      if (!src) continue
      try {
        src.stop()
      } catch {}
      try {
        src.disconnect()
      } catch {}
    }
    try {
      state.lpf.disconnect()
      state.bus.disconnect()
    } catch {}
  }

  private stopActiveImmediate() {
    if (!this.active) return
    this.stopBank(this.active)
    this.active = undefined
  }

  private startBank(bank: MusicBank, initialStem: MusicStemId, fadeInSec: number, urgent: boolean) {
    const ctx = this.ctx!
    const ids = BANK_STEMS[bank]
    const bus = ctx.createGain()
    const lpf = ctx.createBiquadFilter()
    lpf.type = 'lowpass'
    lpf.Q.value = 0.7

    const now = ctx.currentTime + 0.02
    bus.gain.setValueAtTime(0.0001, now)
    bus.gain.linearRampToValueAtTime(1, now + fadeInSec)

    lpf.frequency.setValueAtTime(urgent ? 3600 : 1200, now)
    lpf.frequency.exponentialRampToValueAtTime(18000, now + fadeInSec)

    bus.connect(lpf).connect(this.duckLPF!)

    const sources: Partial<Record<MusicStemId, AudioBufferSourceNode>> = {}
    const gains: Partial<Record<MusicStemId, GainNode>> = {}

    for (const id of ids) {
      const buf = this.decoded.get(id)
      if (!buf) continue
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      src.loopStart = 0
      src.loopEnd = Math.min(buf.duration, MUSIC_STEMS[id].loopDuration)

      const g = ctx.createGain()
      g.gain.setValueAtTime(id === initialStem ? 1 : 0, now)
      src.connect(g).connect(bus)
      src.start(now)
      sources[id] = src
      gains[id] = g
    }

    this.active = { bank, bus, lpf, sources, gains, currentStem: initialStem }
  }

  // Within a bank, all stems are phase-locked mix-downs (0 ms lag).
  // Use LINEAR complementary crossfade (gainA + gainB = 1) so coherent signals never bump +3 dB.
  private crossfadeWithinBank(targetStem: MusicStemId, fadeSec: number) {
    if (!this.ctx || !this.active) return
    if (this.active.currentStem === targetStem) return
    const now = this.ctx.currentTime
    for (const [id, g] of Object.entries(this.active.gains) as [MusicStemId, GainNode][]) {
      const cur = g.gain.value
      g.gain.cancelScheduledValues(now)
      g.gain.setValueAtTime(cur, now)
      g.gain.linearRampToValueAtTime(id === targetStem ? 1 : 0, now + fadeSec)
    }
    this.active.currentStem = targetStem
  }

  private async applyMood(mood: MusicMood, immediate: boolean) {
    const token = ++this.transitionId
    const target = MOOD_TARGET[mood]
    const urgent = mood === 'pressure' || mood === 'encounter' || mood === 'manor_pressure'

    // Case 1: Same bank already playing -> instant phase-locked linear stem crossfade!
    if (target.bank && target.stem && this.active && this.active.bank === target.bank) {
      const fadeSec =
        mood === 'pressure' || mood === 'manor_pressure' ? 0.25
          : mood === 'encounter' ? 0.45
            : mood === 'stalk' || mood === 'manor_bed' ? 0.65
              : 0.75
      this.crossfadeWithinBank(target.stem, fadeSec)
      return
    }

    // Case 2: Fade out current bank (never overlap 90 BPM dir2 and 97 BPM dir1!)
    const prev = this.active
    const decodePromise = target.bank ? this.ensureBankDecoded(target.bank) : Promise.resolve(true)

    if (prev && this.ctx) {
      const outSec = immediate ? 0.12 : urgent ? 0.28 : mood === 'silent' ? 1.4 : 0.55
      const breathMs = immediate ? 0 : urgent ? 40 : mood === 'silent' ? 0 : 160
      const now = this.ctx.currentTime
      prev.bus.gain.cancelScheduledValues(now)
      prev.bus.gain.setValueAtTime(prev.bus.gain.value, now)
      prev.bus.gain.linearRampToValueAtTime(0, now + outSec)

      prev.lpf.frequency.cancelScheduledValues(now)
      prev.lpf.frequency.setValueAtTime(Math.max(200, prev.lpf.frequency.value), now)
      prev.lpf.frequency.exponentialRampToValueAtTime(420, now + outSec)

      await new Promise(resolve => window.setTimeout(resolve, Math.round(outSec * 1000 + breathMs)))
      if (token !== this.transitionId) {
        this.stopBank(prev)
        return
      }
      this.stopBank(prev)
      if (this.active === prev) this.active = undefined
    }

    if (!target.bank || !target.stem) {
      this.evictOtherBank(null)
      return
    }

    const ok = await decodePromise
    if (!ok || token !== this.transitionId || !this.ctx || !this.shouldRun()) return

    // Evict inactive bank PCM to stay strictly under the 32 MiB audio PCM cap.
    this.evictOtherBank(target.bank)
    const inSec = immediate ? 0.35 : urgent ? 0.22 : mood === 'title' ? 0.6 : 0.7
    this.startBank(target.bank, target.stem, inSec, urgent)
  }
}
