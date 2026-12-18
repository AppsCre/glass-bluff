// Film the title-screen background from the real game.
// A Shard Race with three bots; our guest never picks up glass, so it cannot be caught,
// and the camera holds still in the Entrance Hall while the other guests go about their business.
// The page clock is replaced by a virtual one that advances exactly one video frame per capture,
// so the footage is smooth however slowly the browser renders.
//
//   node tools/title-loop.mjs stills          test stills at a few times, to compose the shot
//   node tools/title-loop.mjs frames          every frame of the take, as JPEGs, for the cut
//
// Options through the environment: YAW (radians), PITCH, ZOOM, FP=1 (eye level), SECONDS, OUT.
import {createRequire} from 'node:module'
import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const {chromium} = createRequire(import.meta.url)('playwright')

const mode = process.argv[2] || 'stills'
const FPS = 24
const SECONDS = Number(process.env.SECONDS || 40)
const OUT = resolve(process.env.OUT || 'evidence/title-loop')
const YAW = process.env.YAW, PITCH = process.env.PITCH, ZOOM = process.env.ZOOM
mkdirSync(OUT, {recursive: true})

const clock = () => {
  let now = 1000
  let queue = []
  const realNow = performance.now.bind(performance)
  performance.now = () => now
  const realDate = Date.now
  const offset = realDate() - now
  Date.now = () => offset + now
  window.requestAnimationFrame = cb => { queue.push(cb); return queue.length }
  window.cancelAnimationFrame = () => {}
  window.__advance = ms => {
    now += ms
    const run = queue; queue = []
    for (const cb of run) { try { cb(now) } catch (e) { console.error(e) } }
  }
  void realNow
}

const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']})
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 720}})
  page.on('pageerror', e => console.error('pageerror', e.message))
  await page.addInitScript(clock)
  await page.goto('file://' + resolve('Glass Bluff.html'))
  const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__advance(1000 / 24) }, n)
  await step(10)
  console.log('hooks', await page.evaluate(() => [typeof window.manorState, typeof window.shardDev]))
  await page.locator('[data-house="shards"]').first().click()
  await step(2)
  await page.locator('[data-house="shards4"]').first().click()
  await step(30)
  // Hide every overlay; keep only the 3D view.
  await page.addStyleTag({content: 'body *:not(canvas){visibility:hidden!important} #houseview{visibility:visible!important} dialog{display:none!important}'})
  await page.evaluate(([fp]) => {
    if (fp && !window.manorState().firstPerson) window.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyV'}))
  }, [process.env.FP === '1'])
  // Turn the camera by holding an arrow key for TURN frames (negative turns left).
  const TURN = Number(process.env.TURN || 0)
  if (TURN) {
    const code = TURN > 0 ? 'ArrowRight' : 'ArrowLeft'
    await page.evaluate(c => window.dispatchEvent(new KeyboardEvent('keydown', {code: c})), code)
    await step(Math.abs(TURN))
    await page.evaluate(c => window.dispatchEvent(new KeyboardEvent('keyup', {code: c})), code)
  }
  void YAW; void PITCH; void ZOOM
  const shot = () => page.evaluate(() => document.getElementById('houseview').toDataURL('image/jpeg', .93).split(',')[1])
  const total = SECONDS * FPS
  const stills = new Set([2, 6, 10, 14, 18, 24, 30].map(s => s * FPS))
  // Our guest's walk, in frames from the start of the take: 1.5 s toward the lens (movement is
  // relative to the camera, so S turns them to face us), a beat facing us, then 1.5 s back to the
  // same spot, facing away, so the loop can join on the idle frames at either end.
  const LEAD = Number(process.env.LEAD || 48)
  const walk = [[24, 60, 'KeyS'], [120, 156, 'KeyW']]
  const held = new Set()
  const steer = async f => {
    const want = new Set(walk.filter(([a, b]) => f - LEAD >= a && f - LEAD < b).map(w => w[2]))
    for (const code of held) if (!want.has(code)) { held.delete(code); await page.evaluate(c => window.dispatchEvent(new KeyboardEvent('keyup', {code: c})), code) }
    for (const code of want) if (!held.has(code)) { held.add(code); await page.evaluate(c => window.dispatchEvent(new KeyboardEvent('keydown', {code: c})), code) }
  }
  // Advance and read the canvas in one task, before the browser clears the drawing buffer.
  const stepShot = () => page.evaluate(() => { window.__advance(1000 / 24); return document.getElementById('houseview').toDataURL('image/jpeg', .93).split(',')[1] })
  for (let f = 0; f < total; f++) {
    await steer(f)
    if (mode === 'frames') { writeFileSync(OUT + '/f' + String(f).padStart(4, '0') + '.jpg', Buffer.from(await stepShot(), 'base64')); continue }
    await step()
    if (stills.has(f)) {
      writeFileSync(OUT + '/still-' + (f / FPS) + 's.jpg', Buffer.from(await shot(), 'base64'))
      console.log(f / FPS + 's')
    }
    if (mode === 'stills' && f > Math.max(...stills)) break
  }
} finally {
  await browser.close()
}
