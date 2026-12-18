// Builds aligned, loudness-matched, seamless loop assets from AiStudios/*.mp3
// into apps/client/public/audio/music/*.m4a and writes apps/client/src/music-manifest.ts.
// Run: node tools/build-music.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SRC_DIR = [ROOT, join(ROOT, '..'), join(ROOT, '..', '..')]
  .map(dir => join(dir, 'AiStudios')).find(dir => existsSync(join(dir, 'manor-bed.mp3')))
if (!SRC_DIR) throw new Error('Expected the original MP3s in AiStudios in or above the project folder.')
const OUT_DIR = join(ROOT, 'apps/client/public/audio/music')
const MANIFEST = join(ROOT, 'apps/client/src/music-manifest.ts')
const WORK = join(tmpdir(), 'glass-bluff-music-build')

const SR = 48000
const SPLICE_S = 0.045 // 45 ms overlap-add at loop boundary for click-free wrap

// Measured bar-locked windows + 47 ms Lyria 4 multi-turn alignment trim:
// - dir1 (~96.97 BPM): Bars 1 -> 9 (19.795 s, 8 bars). All 3 stems align to 0 ms drift.
// - dir2 (90.00 BPM):  Bars 1 -> 9 (21.330 s, 8 bars). Both stems align to 0 ms drift.
const SPECS = [
  {
    id: 'dir1-stalk',
    bank: 'dir1',
    file: 'dir1-stalk.mp3',
    start: 2.580 + 0.047,
    duration: 19.795,
    targetLufs: -19.5, // slightly quieter stalking floor
    eqPocket: true,
    bitrate: '72k',
  },
  {
    id: 'dir1-thriller',
    bank: 'dir1',
    file: 'dir1-thriller.mp3',
    start: 2.580,
    duration: 19.795,
    targetLufs: -18.0,
    eqPocket: true,
    bitrate: '80k',
  },
  {
    id: 'dir1-pressure',
    bank: 'dir1',
    file: 'dir1-pressure.mp3',
    start: 2.580 + 0.047,
    duration: 19.795,
    targetLufs: -17.5, // subtle +0.5 LU presence lift on urgency
    eqPocket: true,
    bitrate: '80k',
  },
  {
    id: 'dir2-groove',
    bank: 'dir2',
    file: 'dir2-groove.mp3',
    start: 2.715,
    duration: 21.330,
    targetLufs: -18.0,
    eqPocket: false,
    bitrate: '80k',
  },
  {
    id: 'dir2-calm',
    bank: 'dir2',
    file: 'dir2-calm.mp3',
    start: 2.715 + 0.047,
    duration: 21.330,
    targetLufs: -19.5, // intimate drumless Rhodes
    eqPocket: false,
    bitrate: '72k',
  },
  // Dedicated nocturnal Shard Race bank (90 BPM, D minor — same key & tempo as dir2, zero synth-bass drop):
  {
    id: 'manor-bed',
    bank: 'manor',
    file: 'manor-bed.mp3',
    start: 2.710,
    duration: 21.315,
    targetLufs: -19.5, // quiet steady nocturnal bed
    eqPocket: true,
    bitrate: '72k',
  },
  {
    id: 'manor-pressure',
    bank: 'manor',
    file: 'manor-pressure.mp3',
    start: 2.710 + 0.075,
    duration: 21.315,
    targetLufs: -18.0, // hushed Ballroom showdown lift
    eqPocket: true,
    bitrate: '80k',
  },
]

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

function measureLoudness(path) {
  let stderr = ''
  try {
    execFileSync('ffmpeg', ['-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (e) {
    stderr = String(e.stderr || '')
  }
  // ffmpeg prints ebur128 to stderr even on exit 0; capture via spawnSync/execFileSync wrapper
  return stderr
}

function ebur128(path) {
  const out = execFileSync(
    'sh',
    ['-c', `ffmpeg -i "${path}" -af "ebur128=peak=true" -f null - 2>&1`],
    { encoding: 'utf8' }
  )
  const iMatch = out.match(/Integrated loudness:\s*\n\s*I:\s*([-\d.]+)\s*LUFS/)
  const lraMatch = out.match(/Loudness range:\s*\n\s*LRA:\s*([-\d.]+)\s*LU/)
  const pkMatch = out.match(/True peak:\s*\n\s*Peak:\s*([-\d.]+)\s*dBFS/)
  return {
    lufs: iMatch ? Number(iMatch[1]) : NaN,
    lra: lraMatch ? Number(lraMatch[1]) : NaN,
    peakDbtp: pkMatch ? Number(pkMatch[1]) : NaN,
  }
}

function probeDuration(path) {
  const out = run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    path,
  ]).trim()
  return Number(out)
}

function hasEncoder(name) {
  const out = run('ffmpeg', ['-hide_banner', '-encoders'])
  return out.includes(` ${name} `)
}

mkdirSync(OUT_DIR, { recursive: true })
rmSync(WORK, { recursive: true, force: true })
mkdirSync(WORK, { recursive: true })

const aacEncoder = hasEncoder('aac_at') ? 'aac_at' : 'aac'
console.log(`Building 5 Bellweather Manor music stems with encoder=${aacEncoder}...`)

const entries = []

for (const s of SPECS) {
  const src = join(SRC_DIR, s.file)
  if (!existsSync(src)) throw new Error(`Missing source file: ${src}`)

  const masterWav = join(WORK, `${s.id}.master.wav`)
  const loopWav = join(WORK, `${s.id}.loop.wav`)
  const outFile = join(OUT_DIR, `${s.id}.m4a`)

  // Step 1: Extract [start, start + duration + SPLICE_S] with clean EQ & static loudness pass
  const extractDur = (s.duration + SPLICE_S).toFixed(6)
  const eqChain = [
    'highpass=f=32:p=2',
    ...(s.eqPocket ? ['equalizer=f=3200:t=q:w=1.0:g=-2.5'] : []),
  ].join(',')

  // First pass: trim + EQ into float WAV to measure exact integrated loudness
  const preWav = join(WORK, `${s.id}.pre.wav`)
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', src,
    '-af', `atrim=start=${s.start.toFixed(6)}:duration=${extractDur},asetpts=PTS-STARTPTS,${eqChain}`,
    '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_f32le',
    preWav,
  ])

  const pre = ebur128(preWav)
  const gainDb = +(s.targetLufs - pre.lufs).toFixed(2)

  // Step 2: Apply exact linear gain + gentle true-peak limiter (ceiling -1.8 dBTP)
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', preWav,
    '-af', `volume=${gainDb}dB,alimiter=limit=0.77:attack=5:release=50:level=false`,
    '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_f32le',
    masterWav,
  ])

  // Step 3: Wrap final SPLICE_S tail onto the opening SPLICE_S with linear fade-in/out
  // so exact loop length == s.duration (sample-identical across all stems in a bank!).
  const mainDur = s.duration.toFixed(6)
  const spliceStr = SPLICE_S.toFixed(6)
  const filterComplex = [
    `[0:a]atrim=start=0:duration=${spliceStr},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${spliceStr}:curve=tri[head]`,
    `[0:a]atrim=start=${mainDur}:duration=${spliceStr},asetpts=PTS-STARTPTS,afade=t=out:st=0:d=${spliceStr}:curve=tri[tail]`,
    `[head][tail]amix=inputs=2:duration=first:normalize=0[seam]`,
    `[0:a]atrim=start=${spliceStr}:end=${mainDur},asetpts=PTS-STARTPTS[body]`,
    `[seam][body]concat=n=2:v=0:a=1[out]`,
  ].join(';')

  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', masterWav,
    '-filter_complex', filterComplex,
    '-map', '[out]',
    '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_f32le',
    loopWav,
  ])

  // Step 4: Encode to universal M4A/AAC with faststart atom
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', loopWav,
    '-ar', String(SR), '-ac', '2',
    '-c:a', aacEncoder, '-b:a', s.bitrate,
    '-movflags', '+faststart',
    outFile,
  ])

  const finalStats = ebur128(outFile)
  const bytes = statSync(outFile).size
  const actualDuration = probeDuration(outFile)
  const pcmBytes = Math.round(s.duration * SR * 2 * 4) // 48kHz stereo float32

  entries.push({
    id: s.id,
    bank: s.bank,
    url: `./audio/music/${s.id}.m4a`,
    loopDuration: +s.duration.toFixed(4),
    encodedDuration: +actualDuration.toFixed(4),
    bytes,
    pcmMiB: +(pcmBytes / 1048576).toFixed(2),
    lufs: finalStats.lufs,
    peakDbtp: finalStats.peakDbtp,
  })

  console.log(
    `  ${s.id.padEnd(14)} | loop=${s.duration.toFixed(3)}s (m4a=${actualDuration.toFixed(3)}s) | ` +
    `${(bytes / 1024).toFixed(1).padStart(5)} KiB | PCM=${(pcmBytes / 1048576).toFixed(2)} MiB | ` +
    `${finalStats.lufs.toFixed(1)} LUFS | peak=${finalStats.peakDbtp.toFixed(1)} dBTP`
  )
}

const totalBytes = entries.reduce((a, b) => a + b.bytes, 0)
const bankPcm = {
  dir1: +(entries.filter(e => e.bank === 'dir1').reduce((a, b) => a + b.pcmMiB, 0)).toFixed(2),
  dir2: +(entries.filter(e => e.bank === 'dir2').reduce((a, b) => a + b.pcmMiB, 0)).toFixed(2),
  manor: +(entries.filter(e => e.bank === 'manor').reduce((a, b) => a + b.pcmMiB, 0)).toFixed(2),
}

console.log(
  `\nTotals: ${(totalBytes / 1024).toFixed(1)} KiB encoded | ` +
  `active bank PCM: dir2=${bankPcm.dir2} MiB, dir1=${bankPcm.dir1} MiB, manor=${bankPcm.manor} MiB (cap 32 MiB)`
)

// Emit typed manifest for the client
const ts = `// Auto-generated by tools/build-music.mjs — do not edit by hand.
export type MusicBank = 'dir1' | 'dir2' | 'manor'
export type MusicStemId = 'dir1-stalk' | 'dir1-thriller' | 'dir1-pressure' | 'dir2-groove' | 'dir2-calm' | 'manor-bed' | 'manor-pressure'

export interface MusicStemMeta {
  readonly id: MusicStemId
  readonly bank: MusicBank
  readonly url: string
  readonly loopDuration: number
  readonly bytes: number
  readonly pcmMiB: number
  readonly lufs: number
  readonly peakDbtp: number
}

export const MUSIC_STEMS: Record<MusicStemId, MusicStemMeta> = ${JSON.stringify(
  Object.fromEntries(entries.map(({ encodedDuration: _, ...rest }) => [rest.id, rest])),
  null,
  2
)} as const

export const MUSIC_TOTAL_BYTES = ${totalBytes}
export const MUSIC_BANK_PCM_MIB = ${JSON.stringify(bankPcm)} as const
`
writeFileSync(MANIFEST, ts)
rmSync(WORK, { recursive: true, force: true })
console.log(`Wrote ${MANIFEST}`)
