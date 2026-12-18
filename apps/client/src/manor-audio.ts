import type { MusicMood } from './music'
import type { Sound } from './audio'

export interface ManorAudioSnapshot {
  active: boolean
  paused: boolean
  lobby: boolean
  alone: boolean
  hasTargetInView: boolean
  raised: boolean
  locking: boolean
  danger: boolean
  caughtThisTick: boolean
  roomName: string
  nowMs: number
  shardRace?: boolean
  ballroomLighting?: boolean
  roundEnded?: boolean
}

// Personal, zero-radar tension director for Bellweather Manor.
// Reads ONLY what the local player can see/do (never unseen rival proximity)
// and intentionally leaves breathing stretches of musical silence so the mansion stays audible.
export class ManorAudioDirector {
  private pressureUntil = 0
  private threatStart = 0
  private encounterUntil = 0
  private stalkUntil = 0
  private quietPhaseStart = 0
  private inQuietStretch = false
  private lastPaused = false
  private lastRoom = ''
  private lastMood: MusicMood = 'title'

  reset(nowMs = performance.now()) {
    this.pressureUntil = 0
    this.threatStart = 0
    this.encounterUntil = 0
    this.stalkUntil = 0
    this.quietPhaseStart = nowMs
    this.inQuietStretch = false
    this.lastPaused = false
    this.lastRoom = ''
  }

  update(sound: Sound, s: ManorAudioSnapshot) {
    if (s.roomName && s.roomName !== this.lastRoom) {
      this.lastRoom = s.roomName
      sound.setRoomTone(s.roomName)
    }

    if (!s.active) {
      sound.setMusicBedTrim(1)
      if (this.lastPaused) {
        sound.duckMusic('pause', false)
        this.lastPaused = false
      }
      this.applyMood(sound, s.lobby ? 'lobby' : 'title')
      return
    }

    if (s.paused !== this.lastPaused) {
      sound.duckMusic('pause', s.paused)
      this.lastPaused = s.paused
    }
    if (s.paused) return

    const now = s.nowMs

    // Shard Race: steady, quiet nocturnal bed (manor-bed, 90 BPM D minor) that leaves footsteps,
    // room air, and glass in front. Never switches tracks on brief rival glimpses (hasTargetInView).
    // Points Soirée keeps its exact baseline director below.
    if (s.shardRace) {
      if (s.lobby) {
        sound.setMusicBedTrim(0.88)
        this.pressureUntil = 0
        this.threatStart = 0
        this.applyMood(sound, 'lobby')
        return
      }
      if (s.roundEnded) {
        sound.setMusicBedTrim(0.92)
        this.pressureUntil = 0
        this.threatStart = 0
        this.applyMood(sound, 'title')
        return
      }
      sound.setMusicBedTrim(0.76)
      if (s.caughtThisTick) {
        sound.duckMusic('shard_hit', true)
        this.pressureUntil = 0
        this.threatStart = 0
      }
      if (s.ballroomLighting) {
        this.pressureUntil = Math.max(this.pressureUntil, now + 1_800)
      } else if (s.locking) {
        // Lift to manor-pressure only on sustained personal mirror lock (>= 300ms) or Ballroom showdown,
        // avoiding brief 50ms blips from incoming catches that resolve in 0.5s.
        if (!this.threatStart) this.threatStart = now
        if (now - this.threatStart >= 300) {
          this.pressureUntil = Math.max(this.pressureUntil, now + 1_600)
        }
      } else {
        this.threatStart = 0
      }
      this.applyMood(sound, now < this.pressureUntil ? 'manor_pressure' : 'manor_bed')
      return
    }

    sound.setMusicBedTrim(1)

    if (s.caughtThisTick) {
      sound.duckMusic('catch', true)
      this.pressureUntil = 0
      this.encounterUntil = 0
      this.stalkUntil = now + 12_000
      this.inQuietStretch = false
      this.quietPhaseStart = now
    }

    if (s.alone) {
      // Solo exploration: gently breathe between dir2-calm (42 s) and silence (26 s).
      const elapsed = now - this.quietPhaseStart
      if (!this.inQuietStretch && elapsed > 42_000) {
        this.inQuietStretch = true
        this.quietPhaseStart = now
      } else if (this.inQuietStretch && elapsed > 26_000) {
        this.inQuietStretch = false
        this.quietPhaseStart = now
      }
      this.applyMood(sound, this.inQuietStretch ? 'silent' : 'explore')
      return
    }

    // Multiplayer / bots: strictly personal visual/action tension (never proximity radar).
    if (s.locking || s.danger) {
      this.pressureUntil = Math.max(this.pressureUntil, now + 2_000)
      this.encounterUntil = Math.max(this.encounterUntil, now + 4_500)
      this.stalkUntil = Math.max(this.stalkUntil, now + 14_000)
      this.inQuietStretch = false
      this.quietPhaseStart = now
    } else if (s.hasTargetInView) {
      this.encounterUntil = Math.max(this.encounterUntil, now + 3_500)
      this.stalkUntil = Math.max(this.stalkUntil, now + 14_000)
      this.inQuietStretch = false
      this.quietPhaseStart = now
    } else if (s.raised) {
      this.stalkUntil = Math.max(this.stalkUntil, now + 10_000)
      this.inQuietStretch = false
      this.quietPhaseStart = now
    }

    let next: MusicMood
    if (now < this.pressureUntil) {
      next = 'pressure'
    } else if (now < this.encounterUntil) {
      next = 'encounter'
    } else if (now < this.stalkUntil) {
      next = 'stalk'
    } else {
      // Calm roaming: alternate dir2-calm (42 s) with intentional quiet stretches (24 s).
      const elapsed = now - this.quietPhaseStart
      if (!this.inQuietStretch && elapsed > 42_000) {
        this.inQuietStretch = true
        this.quietPhaseStart = now
      } else if (this.inQuietStretch && elapsed > 24_000) {
        this.inQuietStretch = false
        this.quietPhaseStart = now
      }
      next = this.inQuietStretch ? 'silent' : 'explore'
    }

    this.applyMood(sound, next)
  }

  status() {
    return { mood: this.lastMood, room: this.lastRoom, quietStretch: this.inQuietStretch }
  }

  private applyMood(sound: Sound, mood: MusicMood) {
    if (mood === this.lastMood) return
    this.lastMood = mood
    sound.setMusicMood(mood)
  }
}
