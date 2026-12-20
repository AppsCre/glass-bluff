// Live 4-player browser E2E verification + screenshots for 3-Act Shard Race:
// Act 1 (Opening): Empty brass frame -> Start your mirror (center stops highlighting once seated)
// Act 2 (Middle): Fit 1st outer piece -> Upstairs lights come on!
// Act 3 (Showdown): Fit 3/3 -> Light mirror in upstairs Ballroom -> Winning Mirror + One-click Rematch!
// Plus unchanged Points Soirée regression check.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright')

const PORT = Number(process.env.ACT3_PORT || 8798)
const URL = `http://127.0.0.1:${PORT}/`
const OUT = process.env.GLASS_OUT || path.join(__dirname, '..', 'evidence', 'three-act')
fs.mkdirSync(OUT, { recursive: true })

const click = (p, k) => p.locator(`[data-house="${k}"]`).first().click()
const state = p => p.evaluate(() => window.manorState())
const waitFn = (p, fn, arg = null, timeout = 15000) => p.waitForFunction(fn, arg, { timeout })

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

async function steerTo(page, tx, tz, stopDist = 0.85, maxMs = 6000) {
  const end = Date.now() + maxMs
  await page.keyboard.down('KeyW')
  await page.keyboard.down('ShiftLeft')
  try {
    while (Date.now() < end) {
      const st = await state(page)
      const dx = tx - st.p.x, dz = tz - st.p.z
      await page.evaluate(y => window.shardDev.setCameraYaw(y), Math.atan2(dx, -dz))
      if (Math.hypot(dx, dz) <= stopDist) break
      await page.waitForTimeout(30)
    }
  } finally {
    await page.keyboard.up('KeyW')
    await page.keyboard.up('ShiftLeft')
  }
}

async function walkGround(page, tx, tz) {
  const st = await state(page)
  const inEH = Math.abs(st.p.x) < 7.8 && st.p.z > 7.2
  const tInEH = Math.abs(tx) < 7.8 && tz > 7.2
  if (!inEH) {
    if (st.p.x <= -7.8 && st.p.z > 7.2) { await steerTo(page, -12.0, 11.2, 0.9); await steerTo(page, -7.2, 14.0, 0.9) }
    else if (st.p.x >= 7.8 && st.p.z > 7.2) { await steerTo(page, 7.2, 14.0, 0.9) }
    else if (st.p.z <= 7.2) { await steerTo(page, st.p.x >= 0 ? 5.6 : -5.6, 5.4, 0.9); await steerTo(page, 0, 7.8, 0.9) }
  }
  if (!tInEH) {
    if (tx <= -7.8 && tz > 7.2) { await steerTo(page, -8.8, 14.0, 0.9); await steerTo(page, -12.0, 11.2, 0.9) }
    else if (tx >= 7.8 && tz > 7.2) { await steerTo(page, 8.8, 14.0, 0.9) }
    else if (tz <= 7.2) { await steerTo(page, 0, 6.2, 0.9); await steerTo(page, tx >= 0 ? 5.6 : -5.6, 5.4, 0.9) }
  }
  await steerTo(page, tx, tz, 1.3)
}

async function climbGrandStairToBallroom(page) {
  // Ground floor Entrance Hall -> Grand Arch (0, 6.2) -> foot of Grand Stair (0, 3.0) -> climb straight north to top (0, -6.4)
  // -> swing around Upper Landing East (6.2, -6.2) -> (6.2, 5.8) -> Ballroom North Door (0, 6.8) -> Ballroom Light (0, 14.0)!
  await walkGround(page, 0, 5.6)
  await steerTo(page, 0, 3.2, 0.7)
  await steerTo(page, 0, -6.2, 0.8, 6500)
  await waitFn(page, () => window.manorState().p.y > 4.5, null, 5000)
  await steerTo(page, 6.2, -6.0, 0.9)
  await steerTo(page, 6.2, 5.6, 0.9)
  await steerTo(page, 0.0, 6.4, 0.8)
  await steerTo(page, 0.0, 13.5, 0.9)
}

;(async () => {
  const server = spawn(process.execPath, ['--experimental-strip-types', 'apps/rooms/index.ts'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: 'pipe',
  })
  const errors = []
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
      p.on('pageerror', e => { errors.push(`${name}: ${e.message}`); console.error('PAGEERROR:', name, e.message) })
      p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,200));console.error(m.text().slice(0,200))}})
      await p.goto(code ? `${URL}?manor=${code}` : URL)
      await p.waitForFunction(()=>!!window.manorState)
      if (!code) {
        await click(p, 'shards')
        await click(p, 'shardsOnline')
        await p.locator('#fillSeats').uncheck()
      }
      await p.selectOption('#tailor',({Lark:'cobalt',Fox:'amber',Marlow:'plum',Iris:'cobalt'})[name]+'.v1')
      await p.locator('#username').fill(name)
      await click(p, 'connect')
      await waitFn(p, () => window.manorState().status === 'live' && window.manorState().round.phase==='lobby')
      console.log('Joined',name)
      return p
    }

    // 4 Chrome sessions in one Shard Race room!
    const lark = await join('Lark', '', 1280, 720)
    const music=async page=>page.evaluate(()=>window.audioState().music.activeStem)
    await waitFn(lark,()=>audioState().music.activeStem==='dir2-calm')
    console.log('Lobby',await music(lark))
    const code = (await state(lark)).code
    const fox = await join('Fox', code, 640, 400)
    const marlow = await join('Marlow', code, 640, 400)
    const iris = await join('Iris', code, 640, 400)
    await waitFn(lark,()=>window.manorState().house.members.length===4)
    await lark.screenshot({path: path.join(OUT,'00-lobby.jpg')})
    await click(lark,'host-start')
    await waitFn(lark, () => window.manorState().people === 4 && window.manorState().round.phase === 'playing')

    // ACT 1: First race. The goal and controls appear without blocking play.
    const init = await state(lark)
    assert.deepEqual(init.looks.map(a=>a[1]),['cobalt.v1','amber.v1','plum.v1','cobalt.v1'])
    assert.equal(init.p.hasCenter, false)
    assert.equal(init.round.shard.apertureGrowth, false, 'apertureGrowth must default OFF for playtest')
    assert.equal(init.round.shard.damageRule, 'wall-breaks-fitted')
    await lark.waitForTimeout(250)
    const openingText = await lark.evaluate(() => ({
      prompt: document.getElementById('prompt').textContent.trim(),
      notices: document.getElementById('notices').textContent.trim(),
      instruction: document.getElementById('instruction').textContent.trim(),
      portraitCount: document.getElementById('portraitCount').textContent.trim(),
    }))
    assert.equal(openingText.prompt, '', `Expected zero opening prose prompt, got: ${openingText.prompt}`)
    assert.equal(openingText.notices, '', `Expected zero opening notice, got: ${openingText.notices}`)
    assert.match(openingText.instruction, /WASD.*Look.*Shift.*Map/)
    assert.equal(await lark.isVisible('#raceGoal'), true)
    assert.match(await lark.innerText('#raceGoal'), /three shards.*Ballroom/i)
    assert.equal(openingText.portraitCount, '', `Expected clean empty silhouette with no label, got: ${openingText.portraitCount}`)
    await lark.screenshot({ path: path.join(OUT, '01-opening-empty-frame.jpg'), quality: 91 })

    // Walk straight ahead to the starter shard already in view (-9.8, 14.0):
    // One action at a time. The first pickup retires the opening objective.
    await steerTo(lark, -9.8, 14.0, 1.15)
    await lark.waitForTimeout(140)
    const pickHint = await lark.evaluate(() => document.getElementById('prompt').textContent.trim())
    assert.match(pickHint, /E.*Pick up your first reflection/)
    await lark.screenshot({ path: path.join(OUT, '01b-prompt-pickup.jpg'), quality: 91 })

    await lark.keyboard.press('KeyE')
    await waitFn(lark, () => window.manorState().p.carrying > 0, null, 4000)
    await lark.waitForTimeout(140)
    const fitHint = await lark.evaluate(() => document.getElementById('prompt').textContent.trim())
    assert.equal(fitHint, 'Stand still and hold E to fit the glass')
    assert.equal(await lark.isVisible('#raceGoal'), false)
    await lark.screenshot({ path: path.join(OUT, '01c-prompt-fit.jpg'), quality: 91 })

    await lark.keyboard.down('KeyE')
    await waitFn(lark, () => window.manorState().p.hasCenter === true, null, 4000)
    await lark.keyboard.up('KeyE')
    assert.match(await lark.innerText('#instruction'), /mirror is awake.*three more pieces/)
    // Capture right as the mirror blooms open showing Lark's own porcelain face looking back!
    await lark.waitForTimeout(420)
    const awakeNotices = await lark.evaluate(() => document.getElementById('notices').textContent.trim())
    assert.equal(awakeNotices, '', `Expected zero lore banner on first reflection, got: ${awakeNotices}`)
    await lark.screenshot({ path: path.join(OUT, '02-mirror-alive.jpg'), quality: 91 })
    assert.equal((await state(lark)).p.fitted, 0, 'starter center does not count toward outer 3')

    await waitFn(lark,()=>audioState().music.activeStem==='manor-bed')
    console.log('Race',await music(lark))
    // ACT 2: Fit 3 outer shards -> 1st outer fit turns on Upstairs Lights!
    for (let slot = 1; slot <= 3; slot++) {
      await waitFn(lark, () => window.manorState().round.shard.shards.some(s => s.kind === 'outer' && s.state !== 'carried' && s.y < 1 && s.z > 7), null, 10000)
      const st = await state(lark)
      const target = st.round.shard.shards
        .filter(s => s.kind === 'outer' && s.state !== 'carried' && s.y < 1 && s.z > 7)
        .sort((a, b) => Math.hypot(a.x - st.p.x, a.z - st.p.z) - Math.hypot(b.x - st.p.x, b.z - st.p.z))[0]
      await walkGround(lark, target.x, target.z)
      await lark.keyboard.press('KeyE')
      await waitFn(lark, () => window.manorState().p.carrying > 0, null, 4000)
      await lark.waitForTimeout(100)
      await lark.keyboard.down('KeyE')
      await waitFn(lark, n => window.manorState().p.fitted >= n, slot, 5000)
      await lark.keyboard.up('KeyE')
      if (slot === 1) {
        await waitFn(lark, () => window.manorState().round.shard.upstairsOpen === true, null, 4000)
        await lark.waitForTimeout(220)
        await lark.screenshot({ path: path.join(OUT, '03-upstairs-lights-on.jpg'), quality: 91 })
      }
    }
    assert.equal((await state(lark)).round.phase, 'playing', '3/3 must NOT auto-win before Ballroom')

    assert.match(await lark.innerText('#prompt'), /Ballroom.*Hold E.*golden light/)
    // ACT 3: Climb Grand Stair into the upstairs Ballroom skylight and light the whole mirror!
    await climbGrandStairToBallroom(lark)
    await lark.waitForTimeout(160)
    const lightHint = await lark.evaluate(() => document.getElementById('prompt').textContent.trim())
    assert.equal(lightHint, 'Hold E · Light', `Expected "Hold E · Light", got: ${lightHint}`)
    await lark.keyboard.down('KeyE')
    await waitFn(lark, () => window.manorState().p.light >= 20, null, 4000)
    console.log('Ballroom',await music(lark))
    assert.equal(await music(lark),'manor-pressure')
    await lark.screenshot({ path: path.join(OUT, '04-ballroom-lighting.jpg'), quality: 91 })
    await waitFn(lark, () => window.manorState().round.phase === 'results', null, 5000)
    await lark.keyboard.up('KeyE')
    await waitFn(fox, () => window.manorState().round.phase === 'results', null, 5000)
    await lark.waitForTimeout(300)
    await lark.screenshot({ path: path.join(OUT, '05-ballroom-win-mirror.jpg'), quality: 91 })

    // Verify winning golden mirror + one-click Rematch button works immediately for all 4 clients!
    const winUI = await lark.evaluate(() => ({
      winMirrorVisible: !document.getElementById('winMirror').hidden,
      rematchVisible: !!document.querySelector('#resultActions [data-house=host-start]'),
    }))
    assert.equal(winUI.winMirrorVisible, true)
    assert.equal(winUI.rematchVisible, true)
    await lark.click('#resultActions [data-house=host-start]')
    await waitFn(lark, () => window.manorState().round.number === 2 && window.manorState().round.phase === 'playing', null, 5000)
    await waitFn(fox, () => window.manorState().round.number === 2 && window.manorState().round.phase === 'playing', null, 5000)
    assert.equal((await state(lark)).p.hasCenter, false, 'rematch resets cleanly to empty brass frame')

    assert.equal(await lark.isVisible('#raceGoal'), false, 'learned objective stays hidden')
    assert.equal(await fox.isVisible('#raceGoal'), true, 'the other guest still needs the goal')
    // Regression check: unchanged Points Soirée still runs cleanly with 12 guests & Fading dial!
    for(const page of [lark,fox,marlow,iris])await page.close()
    const soiree = await browser.newPage({ viewport: { width: 1024, height: 640 } })
    soiree.on('pageerror', e => { console.error(e);errors.push(`Soiree: ${e.message}`) })
    await soiree.goto(URL)
    await soiree.waitForFunction(()=>!!window.manorState)
    await click(soiree, 'enter')
    await waitFn(soiree, () => window.manorState().active && window.manorState().people === 12 && window.manorState().frames > 5)
    assert.equal((await state(soiree)).gameMode, 'soiree')
    assert.equal(await soiree.evaluate(() => document.getElementById('fadeDial').hidden), false)

    await soiree.screenshot({path:path.join(OUT,'06-points.jpg')})
    assert.deepEqual(errors, [])
    console.log('ALL 4-PLAYER 3-ACT SHARD RACE + BALLROOM SHOWDOWN + REMATCH + SOIREE REGRESSION CHECKS PASSED!')
  } catch(error){
    for(const page of browser?.contexts()[0]?.pages()??[]){
      await page.screenshot({path:path.join(OUT,'debug.jpg')}).catch(()=>{})
      console.log(await page.evaluate(()=>[window.manorState?.().round.phase,window.manorState?.().p,document.querySelector('dialog[open]')?.innerText?.slice(0,100)]))
    }
    throw error
  } finally {
    if (browser) await browser.close()
    server.kill('SIGTERM')
  }
})()
