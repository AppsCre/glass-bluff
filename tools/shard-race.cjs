// Live multi-browser E2E verification + normal play-camera gameplay clip capture for Shard Race,
// plus regression check on unchanged Points Soirée.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn, execFileSync } = require('node:child_process')
const { chromium } = require('playwright-core')

const PORT = Number(process.env.SHARD_PORT || 8793)
const URL = `http://127.0.0.1:${PORT}/`
const OUT_DIR = path.join(__dirname, '..', 'evidence')
const FRAME_DIR = path.join(OUT_DIR, 'clip-frames')
fs.mkdirSync(FRAME_DIR, { recursive: true })
for (const f of fs.readdirSync(FRAME_DIR)) fs.unlinkSync(path.join(FRAME_DIR, f))

const click = (p, k) => p.locator(`[data-house="${k}"]`).first().click()
const state = p => p.evaluate(() => window.manorState())
const waitFn = (p, fn, timeout = 15000) => p.waitForFunction(fn, null, { timeout })

function findChrome() {
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ]
  for (const c of candidates) if (fs.existsSync(c)) return c
  return undefined
}

async function waitForHealth(ms = 8000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try {
      const r = await fetch(URL + 'rooms/health')
      if (r.ok) return
    } catch { }
    await new Promise(r => setTimeout(r, 120))
  }
  throw new Error('Server health check timed out')
}

async function steerTo(page, tx, tz, opts = {}) {
  const { stopDist = 1.25, sprint = true, maxMs = 6000, onTick } = opts
  const end = Date.now() + maxMs
  await page.keyboard.down('KeyW')
  if (sprint) await page.keyboard.down('ShiftLeft')
  try {
    while (Date.now() < end) {
      const st = await state(page)
      const me = st.p
      const dx = tx - me.x, dz = tz - me.z
      const dist = Math.hypot(dx, dz)
      const yaw = Math.atan2(dx, -dz)
      await page.evaluate(y => window.shardDev.setCameraYaw(y), yaw)
      if (onTick) await onTick(st)
      if (dist <= stopDist) break
      await page.waitForTimeout(40)
    }
  } finally {
    await page.keyboard.up('KeyW')
    if (sprint) await page.keyboard.up('ShiftLeft')
  }
}

;(async () => {
  const server = spawn(process.execPath, ['--experimental-strip-types', 'apps/rooms/index.ts'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: 'pipe',
  })
  const errors = []
  let browser
  let frameIndex = 0
  let recording = false
  let recTimer = null
  let recPage = null
  let capturing = false

  function startRecording(page) {
    recPage = page
    recording = true
    const step = async () => {
      if (!recording || !recPage) return
      if (!capturing) {
        capturing = true
        try {
          const fname = path.join(FRAME_DIR, `f${String(frameIndex++).padStart(4, '0')}.jpg`)
          await recPage.screenshot({ path: fname, type: 'jpeg', quality: 84 })
        } catch { }
        capturing = false
      }
      if (recording) recTimer = setTimeout(step, 55)
    }
    step()
  }
  async function stopRecording() {
    recording = false
    if (recTimer) clearTimeout(recTimer)
    while (capturing) await new Promise(r => setTimeout(r, 20))
  }

  try {
    await waitForHealth()
    const execPath = findChrome()
    browser = await chromium.launch({
      ...(execPath ? { executablePath: execPath } : { channel: 'chrome' }),
      headless: true,
      args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--use-gl=angle'],
    })

    async function openClient(name, code, width = 960, height = 540, damage = 'wall') {
      const p = await browser.newPage({ viewport: { width, height } })
      p.on('pageerror', e => { errors.push(`${name}: ${e.message}`); console.error('PAGEERROR:', name, e.message) })
      await p.goto(code ? `${URL}?manor=${code}` : `${URL}?shardDamage=${damage}`)
      if (!code) {
        await click(p, 'shards')
        await click(p, 'shardsOnline')
        await p.locator('#fillSeats').uncheck()
      }
      await p.locator('#username').fill(name)
      await click(p, 'connect')
      await waitFn(p, () => window.manorState().status === 'live' && window.manorState().frames > 4)
      return p
    }

    // Launch 3 live browsers in one online Shard Race room (wall-breaks-fitted).
    const lark = await openClient('Lark', '', 1280, 720, 'wall')
    const code = (await state(lark)).code
    assert.match(code, /^[A-Z0-9]{6}$/)
    const fox = await openClient('Fox', code, 800, 480)
    const marlow = await openClient('Marlow', code, 800, 480)
    await waitFn(lark, () => window.manorState().people === 3 && window.manorState().round.phase === 'playing')
    await waitFn(fox, () => window.manorState().people === 3)
    await waitFn(marlow, () => window.manorState().people === 3)

    // Verify Fading HUD is hidden in Shard Race and Mirror HUD is visible!
    const hudCheck = await lark.evaluate(() => ({
      fadeHidden: document.getElementById('fadeDial').hidden,
      mirrorHidden: document.getElementById('mirrorHud').hidden,
      gameMode: window.manorState().gameMode,
    }))
    assert.equal(hudCheck.fadeHidden, true, 'Fading dial must be hidden in Shard Race')
    assert.equal(hudCheck.mirrorHidden, false, 'Mirror silhouette HUD must be visible in Shard Race')
    assert.equal(hudCheck.gameMode, 'shard-race')

    // Start recording normal play-camera view on Lark (1280x720)!
    startRecording(lark)
    await lark.waitForTimeout(350)
    await lark.screenshot({ path: path.join(OUT_DIR, '01-opening.jpg'), quality: 90 })

    // ACT 1: Race for the Entrance Hall center shard (0, 12.2)!
    // Lark sprints straight in from Drawing Room door; Fox sprints in slightly behind from Study door.
    const foxRace = (async () => {
      await fox.waitForTimeout(320)
      await steerTo(fox, 2.8, 12.2, { stopDist: 0.7, maxMs: 4500 })
    })()
    await steerTo(lark, -0.6, 12.2, { stopDist: 1.0, maxMs: 4500 })
    // Verify prompt reads "E   Pick up shard" before pressing E!
    const pickupHint = await lark.evaluate(() => document.getElementById('prompt').textContent)
    assert.match(pickupHint, /Pick up shard/, `Expected pickup hint before press, got: "${pickupHint}"`)
    await lark.keyboard.press('KeyE')
    await waitFn(lark, () => window.manorState().p.carrying > 0)
    const shardId = (await state(lark)).p.carrying
    await lark.screenshot({ path: path.join(OUT_DIR, '02-carried.jpg'), quality: 90 })
    await foxRace

    // ACT 2: Lark moves slightly toward center-south, stops, and commits to fitting (Hold E)!
    // Meanwhile Fox turns toward Lark and raises mirror to frame Lark mid-fit!
    await steerTo(lark, -1.2, 13.6, { stopDist: 0.6, sprint: false, maxMs: 2500 })
    const fitHint = await lark.evaluate(() => document.getElementById('prompt').textContent)
    assert.match(fitHint, /Fit shard/, `Expected fit hint before press, got: "${fitHint}"`)
    // Face Fox so the camera clearly frames Fox catching Lark and knocking the shard loose!
    await lark.evaluate(() => {
      const st = window.manorState()
      const fx = st.agents.find(a => a.name === 'Fox')
      if (fx) window.shardDev.setCameraYaw(Math.atan2(fx.x - st.p.x, st.p.z - fx.z))
    })
    await fox.evaluate(() => {
      const st = window.manorState()
      const lk = st.agents.find(a => a.name === 'Lark')
      if (lk) window.shardDev.setCameraYaw(Math.atan2(lk.x - st.p.x, st.p.z - lk.z))
    })

    // Lark holds E to commit to fit; Fox raises mirror 100ms later so the 0.60s catch lands at ~0.70s (mid-fit)!
    await lark.keyboard.down('KeyE')
    await waitFn(lark, () => window.manorState().p.fit >= 2)
    await fox.keyboard.down('Space')
    await lark.waitForTimeout(160)
    await lark.screenshot({ path: path.join(OUT_DIR, '03-fitting.jpg'), quality: 90 })
    await waitFn(lark, () => window.manorState().p.carrying === 0 && window.manorState().p.immune > 0, 5000)
    await lark.keyboard.up('KeyE')
    await fox.keyboard.up('Space')
    await lark.waitForTimeout(300)
    await lark.screenshot({ path: path.join(OUT_DIR, '04-dropped.jpg'), quality: 90 })

    // Verify floorplan map shows pedestals & dropped glass cleanly (without enemy positions!).
    await lark.keyboard.press('KeyM')
    await lark.waitForTimeout(180)
    await lark.screenshot({ path: path.join(OUT_DIR, '04b-floorplan.jpg'), quality: 90 })
    await lark.keyboard.press('KeyM')

    // ACT 3: Third-party guest Marlow sprints down through Grand Arch, steals the dropped shard, and fits it!
    const droppedPos = (await state(lark)).round.shard.shards.find(s => s.id === shardId)
    assert(droppedPos && droppedPos.state === 'dropped', 'Shard must be dropped on reachable floor')
    // Lark watches Marlow run in and steal the dropped shard!
    await lark.evaluate(pos => {
      const st = window.manorState()
      window.shardDev.setCameraYaw(Math.atan2(pos.x - st.p.x, st.p.z - pos.z))
    }, droppedPos)
    await steerTo(marlow, -1.5, 6.8, { stopDist: 1.0, sprint: true, maxMs: 4000 })
    await steerTo(marlow, droppedPos.x, droppedPos.z, { stopDist: 1.35, sprint: true, maxMs: 5000 })
    await marlow.keyboard.press('KeyE')
    await marlow.waitForFunction(id => window.manorState().p.carrying === id, shardId, { timeout: 5000 })
    // Marlow steps slightly north and holds E to fit slot 1/3!
    await steerTo(marlow, 0.5, 10.6, { stopDist: 0.7, sprint: false, maxMs: 3000 })
    await lark.evaluate(() => {
      const st = window.manorState()
      const m = st.agents.find(a => a.name === 'Marlow')
      if (m) window.shardDev.setCameraYaw(Math.atan2(m.x - st.p.x, st.p.z - m.z))
    })
    await marlow.keyboard.down('KeyE')
    await waitFn(marlow, () => window.manorState().p.fitted === 1, 5000)
    await marlow.keyboard.up('KeyE')
    await lark.waitForTimeout(350)
    await lark.screenshot({ path: path.join(OUT_DIR, '05-third-party-steal-fit.jpg'), quality: 90 })

    // ACT 4: Lark grabs and fits 3 shards to complete their mirror and trigger immediate win!
    // First clear Lark's immunity and let Lark pick up flank / open shards and complete 3/3!
    // Move Marlow into Grand Stair East nook (5.2, 1.5) so Lark can demonstrate a real WALL-MIRROR BREAK on Marlow's fitted piece first!
    await steerTo(marlow, 1.5, 7.2, { stopDist: 0.9, sprint: true, maxMs: 4000 })
    await steerTo(marlow, 5.2, 2.0, { stopDist: 0.65, sprint: true, maxMs: 4000 })
    await steerTo(lark, -4.0, 10.0, { stopDist: 0.55, sprint: true, maxMs: 5000 })
    // Aim Lark directly at Grand Stair Mirror 19 reflection of Marlow!
    await lark.evaluate(() => {
      // Mirror 19 is at x=7.61, z=4.39, nx=-1. Reflect Marlow across x=7.61:
      const st = window.manorState()
      const m = st.agents.find(a => a.name === 'Marlow')
      if (m) {
        const rx = 2 * 7.61 - m.x, rz = m.z
        window.shardDev.setCameraYaw(Math.atan2(rx - st.p.x, st.p.z - rz))
      }
    })
    await lark.keyboard.down('Space')
    await waitFn(marlow, () => window.manorState().p.fitted === 0, 5000)
    await lark.keyboard.up('Space')
    await lark.waitForTimeout(450)
    await lark.screenshot({ path: path.join(OUT_DIR, '06-wall-mirror-break.jpg'), quality: 90 })

    // ACT 5: Lark collects and fits 3 shards (slot 1, slot 2, then final slot 3 -> Mirror Complete!).
    async function walkRoomToRoom(page, tx, tz) {
      const st = await state(page)
      const inEH = Math.abs(st.p.x) < 7.8 && st.p.z > 7.2
      const targetInEH = Math.abs(tx) < 7.8 && tz > 7.2
      if (!inEH) {
        if (st.p.x <= -7.8 && st.p.z > 7.2) {
          await steerTo(page, -12.0, 11.2, { stopDist: 1.0, sprint: true, maxMs: 4500 })
          await steerTo(page, -7.2, 14.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
        } else if (st.p.x >= 7.8 && st.p.z > 7.2) {
          await steerTo(page, 7.2, 14.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
        } else if (st.p.z <= 7.2) {
          if (st.p.x > 7.8) await steerTo(page, 6.2, 0.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
          else if (st.p.x < -7.8) await steerTo(page, -6.2, 0.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
          await steerTo(page, st.p.x >= 0 ? 5.6 : -5.6, 5.4, { stopDist: 1.0, sprint: true, maxMs: 4500 })
          await steerTo(page, 0, 7.8, { stopDist: 1.0, sprint: true, maxMs: 4500 })
        }
      }
      if (!targetInEH) {
        if (tx <= -7.8 && tz > 7.2) {
          await steerTo(page, -8.8, 14.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
          // Walk cleanly around Drawing Room sofa at (-12.05, 14.0).
          await steerTo(page, -12.0, 11.2, { stopDist: 1.0, sprint: true, maxMs: 4500 })
        } else if (tx >= 7.8 && tz > 7.2) {
          await steerTo(page, 8.8, 14.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
        } else if (tz <= 7.2) {
          await steerTo(page, 0, 6.2, { stopDist: 0.9, sprint: true, maxMs: 4500 })
          // Route clear of Grand Stair ferns at (±3.65, 3.88).
          await steerTo(page, tx >= 0 ? 5.8 : -5.8, 5.6, { stopDist: 0.9, sprint: true, maxMs: 4500 })
          if (tx <= -7.8) await steerTo(page, -8.8, 0.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
          else if (tx >= 7.8) await steerTo(page, 8.8, 0.0, { stopDist: 1.0, sprint: true, maxMs: 4500 })
        }
      }
      await steerTo(page, tx, tz, { stopDist: 1.35, sprint: true, maxMs: 6000 })
    }
    for (let slot = 1; slot <= 3; slot++) {
      await waitFn(lark, () => window.manorState().round.shard.shards.some(s => s.state !== 'carried' && s.y < 1), 8000)
      const stNow = await state(lark)
      const target = stNow.round.shard.shards
        .filter(s => s.state !== 'carried' && s.y < 1 && s.z > -6)
        .sort((a, b) => {
          const scoreA = Math.hypot(a.x - stNow.p.x, a.z - stNow.p.z) + (a.z < 7 && Math.abs(a.x) > 8 ? 20 : 0)
          const scoreB = Math.hypot(b.x - stNow.p.x, b.z - stNow.p.z) + (b.z < 7 && Math.abs(b.x) > 8 ? 20 : 0)
          return scoreA - scoreB
        })[0]
      console.log(`Act 5 slot ${slot}: Lark (${stNow.p.x.toFixed(1)},${stNow.p.z.toFixed(1)}) -> shard #${target.id} (${target.state} at ${target.x.toFixed(1)},${target.z.toFixed(1)})`)
      await walkRoomToRoom(lark, target.x, target.z)
      await lark.keyboard.press('KeyE')
      await waitFn(lark, () => window.manorState().p.carrying > 0, 4000)
      await lark.waitForTimeout(120)
      await lark.keyboard.down('KeyE')
      await lark.waitForFunction(s => window.manorState().p.fitted >= s || window.manorState().round.phase === 'results', slot, { timeout: 5000 })
      await lark.keyboard.up('KeyE')
      await lark.waitForTimeout(260)
    }

    // Verify identical completion win on ALL browsers!
    await waitFn(lark, () => window.manorState().round.phase === 'results', 5000)
    await waitFn(fox, () => window.manorState().round.phase === 'results', 5000)
    await waitFn(marlow, () => window.manorState().round.phase === 'results', 5000)
    const [sl, sf, sm] = await Promise.all([state(lark), state(fox), state(marlow)])
    assert.equal(sl.round.shard.winnerId, sl.me)
    assert.equal(sf.round.shard.winnerId, sl.me)
    assert.equal(sm.round.shard.winnerId, sl.me)
    assert.equal(sl.round.shard.endReason, 'complete')
    assert.deepEqual(sl.round.board, sf.round.board)
    await lark.waitForTimeout(650)
    await lark.screenshot({ path: path.join(OUT_DIR, '07-complete-win.jpg'), quality: 90 })

    await stopRecording()

    // Stitch normal play-camera frames into MP4 gameplay clip via ffmpeg!
    const clipPath = path.join(OUT_DIR, 'shard-race-gameplay.mp4')
    execFileSync('ffmpeg', [
      '-y', '-framerate', '16',
      '-i', path.join(FRAME_DIR, 'f%04d.jpg'),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', '-movflags', '+faststart',
      clipPath
    ], { stdio: 'pipe' })
    console.log(`Recorded ${frameIndex} frames -> ${clipPath}`)

    // REGRESSION CHECK: Verify unchanged Points Soirée still launches cleanly with Fading dial & 12 guests!
    const soiree = await browser.newPage({ viewport: { width: 1024, height: 640 } })
    soiree.on('pageerror', e => { errors.push(`Soiree: ${e.message}`); console.error('SOIREE PAGEERROR:', e.message) })
    await soiree.goto(URL)
    await click(soiree, 'enter')
    await waitFn(soiree, () => window.manorState().active && window.manorState().frames > 6 && window.manorState().people === 12)
    const soireeCheck = await soiree.evaluate(() => ({
      gameMode: window.manorState().gameMode,
      fadeHidden: document.getElementById('fadeDial').hidden,
      mirrorHidden: document.getElementById('mirrorHud').hidden,
      people: window.manorState().people,
    }))
    assert.equal(soireeCheck.gameMode, 'soiree')
    assert.equal(soireeCheck.fadeHidden, false, 'Soirée must still show Fading dial')
    assert.equal(soireeCheck.mirrorHidden, true, 'Soirée must hide Shard Race mirror HUD')
    assert.equal(soireeCheck.people, 12)
    await soiree.screenshot({ path: path.join(OUT_DIR, '08-soiree-regression.jpg'), quality: 88 })

    assert.deepEqual(errors, [], 'Zero console/page errors across all browsers')
    console.log('ALL BROWSER E2E CHECKS PASSED (Shard Race 3-browser loop + Wall-Mirror Break + Win Sync + Soirée Regression)!')
  } finally {
    await stopRecording()
    if (browser) await browser.close()
    server.kill('SIGTERM')
  }
})()
