// Captures actual gameplay-camera shots of the modular hand mirror in 4 states:
// 1) Starter (0/3 fitted) — standing + raised aiming at a rival
// 2) One piece missing (2/3 fitted) — standing + raised aiming
// 3) Complete (3/3 fitted) — raised aiming
// 4) Breakaway (one fitted piece detaching from the mirror on wall-mirror catch!)
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright-core')

const PORT = Number(process.env.SNAP_PORT || 8795)
const URL = `http://127.0.0.1:${PORT}/`
const TAG = process.argv[2] || 'before'
const OUT = path.join(__dirname, '..', 'evidence', 'mirror-pass')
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

async function steerTo(page, tx, tz, stopDist = 0.85, maxMs = 5000) {
  const end = Date.now() + maxMs
  await page.keyboard.down('KeyW')
  await page.keyboard.down('ShiftLeft')
  try {
    while (Date.now() < end) {
      const st = await page.evaluate(() => window.manorState())
      const dx = tx - st.p.x, dz = tz - st.p.z
      await page.evaluate(y => window.shardDev.setCameraYaw(y), Math.atan2(dx, -dz))
      if (Math.hypot(dx, dz) <= stopDist) break
      await page.waitForTimeout(35)
    }
  } finally {
    await page.keyboard.up('KeyW')
    await page.keyboard.up('ShiftLeft')
  }
}

async function collectAndFit(page, targetFitted) {
  for (let tries = 0; tries < 24; tries++) {
    const st = await page.evaluate(() => window.manorState())
    if (st.p.fitted >= targetFitted) return
    const loose = st.round.shard.shards
      .filter(s => s.state !== 'carried' && s.y < 1 && s.z > 6)
      .sort((a, b) => Math.hypot(a.x - st.p.x, a.z - st.p.z) - Math.hypot(b.x - st.p.x, b.z - st.p.z))[0]
    if (!loose) { await page.waitForTimeout(350); continue }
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

    async function join(name, code, w = 1280, h = 720) {
      const p = await browser.newPage({ viewport: { width: w, height: h } })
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

    const lark = await join('Lark', '', 1280, 720)
    const code = (await lark.evaluate(() => window.manorState())).code
    const fox = await join('Fox', code, 1280, 720)
    await waitFn(lark, () => window.manorState().people === 2 && window.manorState().round.phase === 'playing')

    // Move Lark & Fox face-to-face in the well-lit Entrance Hall (~3.4m apart) so both
    // the 3rd-person held mirror prop AND the raised Hand aim lens are super clear from real gameplay camera!
    await steerTo(lark, -1.7, 13.4, 0.45)
    await steerTo(fox, 1.5, 13.4, 0.45)
    const faceEachOther = async () => {
      await lark.evaluate(() => {
        const st = window.manorState(), q = st.agents.find(a => a.name === 'Fox')
        if (q) window.shardDev.setCameraYaw(Math.atan2(q.x - st.p.x, st.p.z - q.z))
      })
      await fox.evaluate(() => {
        const st = window.manorState(), q = st.agents.find(a => a.name === 'Lark')
        if (q) window.shardDev.setCameraYaw(Math.atan2(q.x - st.p.x, st.p.z - q.z))
      })
      await lark.waitForTimeout(180)
    }

    // 1. STARTER (0/3 fitted): Show Fox's starter mirror clearly + Lark's starter aim lens!
    await faceEachOther()
    await lark.keyboard.down('Space')
    await lark.waitForTimeout(240)
    await lark.screenshot({ path: path.join(OUT, `${TAG}-01-starter.jpg`), quality: 92 })
    await lark.keyboard.up('Space')
    await lark.waitForTimeout(200)

    // 2. ONE PIECE MISSING (2/3 fitted): Both players return cleanly into Entrance Hall!
    await collectAndFit(lark, 2)
    await collectAndFit(fox, 2)
    await returnToEntranceHall(lark, -1.7, 13.4)
    await returnToEntranceHall(fox, 1.5, 13.4)
    await faceEachOther()
    await lark.keyboard.down('Space')
    await lark.waitForTimeout(240)
    await lark.screenshot({ path: path.join(OUT, `${TAG}-02-one-missing.jpg`), quality: 92 })
    await lark.keyboard.up('Space')
    await lark.waitForTimeout(200)

    // 3. ONE PIECE BREAKING OUT:
    //    Ensure Fox actually has 2/3 fitted before starting the wall-mirror breakaway!
    const foxBefore = (await fox.evaluate(() => window.manorState())).p.fitted
    if (foxBefore < 2) throw new Error(`Expected Fox fitted=2 before breakaway, got ${foxBefore}`)
    await returnToEntranceHall(fox, 5.1, 10.2)
    await returnToEntranceHall(lark, 1.2, 12.6)
    await fox.evaluate(() => {
      const st = window.manorState(), q = st.agents.find(a => a.name === 'Lark')
      if (q) window.shardDev.setCameraYaw(Math.atan2(q.x - st.p.x, st.p.z - q.z))
    })
    await lark.evaluate(() => {
      const st = window.manorState(), q = st.agents.find(a => a.name === 'Fox')
      if (q) {
        const rx = 2 * 7.61 - q.x, rz = q.z
        window.shardDev.setCameraYaw(Math.atan2(rx - st.p.x, st.p.z - rz))
      }
    })
    await lark.waitForTimeout(180)
    await lark.keyboard.down('Space')
    await waitFn(fox, () => window.manorState().p.fitted === 1, null, 5000)
    await fox.waitForTimeout(240)
    await fox.screenshot({ path: path.join(OUT, `${TAG}-03-breakaway-victim.jpg`), quality: 92 })
    await lark.screenshot({ path: path.join(OUT, `${TAG}-03-breakaway-attacker.jpg`), quality: 92 })
    await lark.keyboard.up('Space')
    console.log(`Captured ${TAG} mirror shots in ${OUT}`)
  } finally {
    if (browser) await browser.close()
    server.kill('SIGTERM')
  }
})()
