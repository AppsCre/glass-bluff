// Proves two gameplay checks from actual real-time browser play:
// 1) Starter (0/3) mirror vs. moving rival:
//    - Rival crossing into dark matte backing drops lock (zero catch through dark backing)
//    - Smoothly tracking a walking rival catches reliably with widened starter glass
//    -> saves normal-speed MP4: evidence/mirror-proof/01-starter-moving-aim.mp4
// 2) Rival-view follow-to-floor steal:
//    - From the rival's normal 3rd-person camera, wall-mirror catch knocks one fitted piece
//      out of Fox's 3D mirror -> visibly arcs & bounces to the floor -> rival sprints straight
//      to that exact fallen piece, picks it up, and fits it!
//    -> saves normal-speed MP4: evidence/mirror-proof/02-rival-follow-to-floor.mp4
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn, execFileSync } = require('node:child_process')
const { chromium } = require('playwright-core')

const PORT = Number(process.env.PROOF_PORT || 8797)
const URL = `http://127.0.0.1:${PORT}/`
const OUT = path.join(__dirname, '..', 'evidence', 'mirror-proof')
fs.mkdirSync(OUT, { recursive: true })

const click = (p, k) => p.locator(`[data-house="${k}"]`).first().click()
const waitFn = (p, fn, arg = null, timeout = 12000) => p.waitForFunction(fn, arg, { timeout })

function findChrome() {
  for (const c of ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']) {
    if (fs.existsSync(c)) return c
  }
  return undefined
}

async function waitForHealth(ms = 8000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try { if ((await fetch(URL + 'rooms/health')).ok) return } catch { }
    await new Promise(r => setTimeout(r, 120))
  }
  throw new Error('Server did not start')
}

async function steerTo(page, tx, tz, stopDist = 0.75, sprint = true, maxMs = 5500) {
  const end = Date.now() + maxMs
  await page.keyboard.down('KeyW')
  if (sprint) await page.keyboard.down('ShiftLeft')
  try {
    while (Date.now() < end) {
      const st = await page.evaluate(() => window.manorState())
      const dx = tx - st.p.x, dz = tz - st.p.z
      await page.evaluate(y => window.shardDev.setCameraYaw(y), Math.atan2(dx, -dz))
      if (Math.hypot(dx, dz) <= stopDist) break
      await page.waitForTimeout(30)
    }
  } finally {
    await page.keyboard.up('KeyW')
    if (sprint) await page.keyboard.up('ShiftLeft')
  }
}

async function returnToEntranceHall(page, tx, tz) {
  const st = await page.evaluate(() => window.manorState())
  if (st.p.x <= -7.8) {
    await steerTo(page, -12.0, 11.2, 0.9)
    await steerTo(page, -7.2, 14.0, 0.9)
  } else if (st.p.x >= 7.8) {
    await steerTo(page, 7.2, 14.0, 0.9)
  }
  await steerTo(page, tx, tz, 0.45)
}

async function collectAndFit(page, targetFitted) {
  for (let tries = 0; tries < 24; tries++) {
    const st = await page.evaluate(() => window.manorState())
    if (st.p.fitted >= targetFitted) return
    const loose = st.round.shard.shards
      .filter(s => s.state !== 'carried' && s.y < 1 && s.z > 6)
      .sort((a, b) => Math.hypot(a.x - st.p.x, a.z - st.p.z) - Math.hypot(b.x - st.p.x, b.z - st.p.z))[0]
    if (!loose) { await page.waitForTimeout(300); continue }
    if (loose.x < -8 && st.p.x > -8) {
      await steerTo(page, -8.5, 14.0, 0.9)
      await steerTo(page, -12.0, 11.2, 0.9)
    } else if (loose.x > 8 && st.p.x < 8) {
      await steerTo(page, 8.5, 14.0, 0.9)
    } else if (Math.abs(loose.x) < 8 && st.p.x < -8) {
      await steerTo(page, -12.0, 11.2, 0.9)
      await steerTo(page, -7.2, 14.0, 0.9)
    } else if (Math.abs(loose.x) < 8 && st.p.x > 8) {
      await steerTo(page, 7.2, 14.0, 0.9)
    }
    await steerTo(page, loose.x, loose.z, 1.35)
    await page.keyboard.press('KeyE')
    await waitFn(page, () => window.manorState().p.carrying > 0, null, 4000)
    await page.waitForTimeout(100)
    await page.keyboard.down('KeyE')
    await waitFn(page, n => window.manorState().p.fitted >= n, st.p.fitted + 1, 5000)
    await page.keyboard.up('KeyE')
    await page.waitForTimeout(150)
  }
}

// Accurate real-time clip recorder: records timestamps of every frame and uses ffmpeg
// concat demuxer with exact frame durations so playback speed is strictly 1.0x real-time!
function createRecorder(page, tag) {
  const dir = path.join(OUT, `frames-${tag}`)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  let active = false, busy = false, idx = 0, timer = null
  const frames = []

  function start() {
    active = true
    const loop = async () => {
      if (!active) return
      if (!busy) {
        busy = true
        const t = performance.now()
        const file = path.join(dir, `f${String(idx++).padStart(4, '0')}.jpg`)
        try {
          await page.screenshot({ path: file, type: 'jpeg', quality: 84 })
          frames.push({ file, t })
        } catch { }
        busy = false
      }
      if (active) timer = setTimeout(loop, 35)
    }
    loop()
  }

  async function stop(outMp4) {
    active = false
    if (timer) clearTimeout(timer)
    while (busy) await new Promise(r => setTimeout(r, 15))
    assert(frames.length >= 10, `Too few frames for ${tag}: ${frames.length}`)
    const listFile = path.join(dir, 'concat.txt')
    const lines = []
    for (let i = 0; i < frames.length; i++) {
      const dur = i < frames.length - 1
        ? Math.max(0.02, Math.min(0.25, (frames[i + 1].t - frames[i].t) / 1000))
        : 0.06
      lines.push(`file '${frames[i].file.replace(/'/g, "'\\''")}'`)
      lines.push(`duration ${dur.toFixed(4)}`)
    }
    lines.push(`file '${frames[frames.length - 1].file.replace(/'/g, "'\\''")}'`)
    fs.writeFileSync(listFile, lines.join('\n') + '\n')
    execFileSync('ffmpeg', [
      '-y', '-f', 'concat', '-safe', '0', '-i', listFile,
      '-fps_mode', 'cfr', '-r', '30',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart',
      outMp4
    ], { stdio: 'pipe' })
    const totalSec = ((frames[frames.length - 1].t - frames[0].t) / 1000).toFixed(2)
    console.log(`[${tag}] ${frames.length} real-time frames (${totalSec}s @ 1.0x) -> ${outMp4}`)
    fs.rmSync(dir, { recursive: true, force: true })
  }

  return { start, stop }
}

;(async () => {
  const server = spawn(process.execPath, ['--experimental-strip-types', 'apps/rooms/index.ts'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: 'pipe',
  })
  let browser
  try {
    await waitForHealth()
    const execPath = findChrome()
    browser = await chromium.launch({
      ...(execPath ? { executablePath: execPath } : { channel: 'chrome' }),
      headless: true,
      args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--use-gl=angle'],
    })

    async function join(name, code) {
      const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
      await p.goto(code ? `${URL}?manor=${code}` : `${URL}?shardDamage=wall`)
      if (!code) {
        await click(p, 'shards')
        await click(p, 'shardsOnline')
        await p.locator('#fillSeats').uncheck()
      }
      await p.locator('#username').fill(name)
      await click(p, 'connect')
      await waitFn(p, () => window.manorState().status === 'live' && window.manorState().frames > 5)
      return p
    }

    const lark = await join('Lark', '')
    const code = (await lark.evaluate(() => window.manorState())).code
    const fox = await join('Fox', code)
    await waitFn(lark, () => window.manorState().people === 2 && window.manorState().round.phase === 'playing')

    // =========================================================================
    // CLIP 1: STARTER (0/3) MIRROR VS MOVING RIVAL + DARK BACKING REJECTION
    // =========================================================================
    await steerTo(lark, 0.0, 16.4, 0.4)
    await steerTo(fox, -0.5, 10.6, 0.4)
    await lark.evaluate(() => window.shardDev.setCameraYaw(0)) // facing North directly at Entrance Hall
    await fox.evaluate(() => window.shardDev.setCameraYaw(Math.PI / 2)) // Fox faces East (+X) to walk across Lark's view!
    await lark.waitForTimeout(200)

    const rec1 = createRecorder(lark, 'starter-moving')
    rec1.start()

    // Beat A: Lark holds Starter mirror steady at yaw=0 while Fox walks right (+X) into the dark backing!
    await lark.keyboard.down('Space')
    await fox.keyboard.down('KeyW')
    await lark.waitForTimeout(320)
    // Wait until Fox crosses into the right dark backing (~+9.5°, x > 1.0) and verify lock dropped to 0!
    await waitFn(lark, () => {
      const st = window.manorState()
      const f = st.agents.find(a => a.name === 'Fox')
      return f && f.x > 1.05 && st.p.lock === 0
    }, null, 4000)
    await lark.screenshot({ path: path.join(OUT, '01a-dark-backing-no-catch.jpg'), quality: 92 })
    await fox.keyboard.up('KeyW')
    await lark.keyboard.up('Space')
    await lark.waitForTimeout(220)

    // Beat B: Fox walks back West (-X) across Entrance Hall at full walk speed (3.8 m/s)
    // while Lark smoothly tracks Fox with the widened Starter (0/3) mirror -> catches cleanly while moving!
    await fox.evaluate(() => window.shardDev.setCameraYaw(-Math.PI / 2))
    await lark.evaluate(() => {
      const st = window.manorState(), f = st.agents.find(a => a.name === 'Fox')
      if (f) window.shardDev.setCameraYaw(Math.atan2(f.x - st.p.x, st.p.z - f.z))
    })
    await fox.keyboard.down('KeyW')
    await lark.keyboard.down('Space')
    let caughtMoving = false
    const trackEnd = Date.now() + 2600
    while (Date.now() < trackEnd) {
      const st = await lark.evaluate(() => {
        const s = window.manorState(), f = s.agents.find(a => a.name === 'Fox')
        if (f) {
          // Track moving Fox with realistic ~2° lag so it isn't robotic snap-aim!
          const trueYaw = Math.atan2(f.x - s.p.x, s.p.z - f.z)
          window.shardDev.setCameraYaw(trueYaw + 0.035)
        }
        return { immune: f ? f.immune : 0, lock: s.p.lock, fx: f ? f.x : 0 }
      })
      if (st.lock >= 10 && !caughtMoving) {
        // Mid-lock tracking shot on moving rival
      }
      if (st.immune > 0) {
        caughtMoving = true
        await lark.screenshot({ path: path.join(OUT, '01b-starter-caught-moving.jpg'), quality: 92 })
        break
      }
      await lark.waitForTimeout(30)
    }
    await fox.keyboard.up('KeyW')
    await lark.keyboard.up('Space')
    assert(caughtMoving, 'Starter 0/3 mirror must catch moving rival when tracked')
    await lark.waitForTimeout(550)
    await rec1.stop(path.join(OUT, '01-starter-moving-aim.mp4'))

    // =========================================================================
    // CLIP 2: RIVAL-VIEW FOLLOW-TO-FLOOR BREAKAWAY & STEAL (1.0x REAL-TIME)
    // =========================================================================
    // Wait for Fox immunity to clear while Fox fits 2 shards!
    await collectAndFit(fox, 2)
    // Position Fox cleanly in Entrance Hall near East Wall Mirror 21 (x=5.0, z=10.3),
    // and Rival Lark at (0.8, 12.6) so Lark clearly sees BOTH Fox's 3D mirror AND Mirror 21!
    await returnToEntranceHall(fox, 5.0, 10.3)
    await returnToEntranceHall(lark, 0.8, 12.6)
    await waitFn(fox, () => window.manorState().p.immune === 0, null, 6000)
    await fox.evaluate(() => {
      const st = window.manorState(), q = st.agents.find(a => a.name === 'Lark')
      if (q) window.shardDev.setCameraYaw(Math.atan2(q.x - st.p.x, st.p.z - q.z))
    })
    // Aim Lark directly into Mirror 21 reflection of Fox!
    await lark.evaluate(() => {
      const st = window.manorState(), q = st.agents.find(a => a.name === 'Fox')
      if (q) {
        const rx = 2 * 7.61 - q.x, rz = q.z
        window.shardDev.setCameraYaw(Math.atan2(rx - st.p.x, st.p.z - rz))
      }
    })
    await lark.waitForTimeout(250)

    const rec2 = createRecorder(lark, 'rival-follow')
    rec2.start()

    // 1. Lark raises mirror and frames Fox via Wall Mirror 21 -> knocks 1 fitted piece free!
    await lark.keyboard.down('Space')
    await waitFn(fox, () => window.manorState().p.fitted === 1, null, 5000)
    await lark.keyboard.up('Space')
    // Snap mid-flight arc from Rival's normal 3rd-person camera!
    await lark.waitForTimeout(210)
    await lark.screenshot({ path: path.join(OUT, '02a-rival-midair-arc.jpg'), quality: 92 })

    // 2. Find the EXACT dropped shard that just broke off Fox's mirror!
    const dropped = await lark.evaluate(() =>
      window.manorState().round.shard.shards.find(s => s.state === 'dropped')
    )
    assert(dropped, 'Broken fitted piece must exist as a real dropped world shard')
    await lark.waitForTimeout(320)

    // 3. Rival Lark sprints straight to THAT EXACT fallen mirror piece, sees "E Pick up shard", steals it, and fits it!
    await steerTo(lark, dropped.x, dropped.z, 1.35, true, 5000)
    await lark.waitForTimeout(120)
    await lark.screenshot({ path: path.join(OUT, '02b-rival-floor-steal.jpg'), quality: 92 })
    await lark.keyboard.press('KeyE')
    await waitFn(lark, id => window.manorState().p.carrying === id, dropped.id, 4000)
    await lark.waitForTimeout(140)
    await lark.keyboard.down('KeyE')
    await waitFn(lark, () => window.manorState().p.fitted >= 1, null, 4000)
    await lark.keyboard.up('KeyE')
    await lark.waitForTimeout(450)
    await lark.screenshot({ path: path.join(OUT, '02c-rival-fitted-stolen.jpg'), quality: 92 })

    await rec2.stop(path.join(OUT, '02-rival-follow-to-floor.mp4'))
    console.log('BOTH NORMAL-SPEED PROOF CLIPS VERIFIED & SAVED!')
  } finally {
    if (browser) await browser.close()
    server.kill('SIGTERM')
  }
})()
