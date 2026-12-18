import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { serve } from './index.ts'
import { ManorLink } from '../client/src/online/manor.ts'
import { HZ, SHARD_SLOTS, route, type Input } from '../../packages/manor/sim.ts'
import { BALLROOM_LIGHT, PEDESTALS } from '../../packages/manor/shards.ts'

async function until(check: () => boolean, reason: string, ms = 12000) {
  const end = performance.now() + ms
  while (!check()) {
    if (performance.now() > end) assert.fail(reason)
    await wait(12)
  }
}

test('online 3-act Shard Race: starter center, outer steal, Ballroom showdown win, and one-click rematch sync across clients', async t => {
  const { server } = serve()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert(address && typeof address === 'object')
  const base = new URL('http://127.0.0.1:' + address.port + '/')

  const restore: (() => void)[] = []
  function expose(key: string, value: unknown) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    restore.push(() => old ? Object.defineProperty(globalThis, key, old) : Reflect.deleteProperty(globalThis, key))
  }
  const sockets: WebSocket[] = []
  class LocalSocket extends WebSocket {
    constructor(href: string) {
      super(href, { origin: base.origin })
      sockets.push(this)
      this.on('error', () => { })
    }
  }
  const get = globalThis.fetch
  expose('WebSocket', LocalSocket)
  expose('window', globalThis)
  expose('location', base)
  expose('fetch', (url: string) => get(new URL(url, base)))

  const clients: ManorLink[] = []
  const idle: Input = { forward: 0, strafe: 0, sprint: false, raise: false, yaw: 0, use: false, useHeld: false }
  const controls = new Map<ManorLink, () => Input>()
  const drive = setInterval(() => {
    for (const link of clients) {
      const fn = controls.get(link)
      link.update(fn ? fn() : idle)
    }
  }, 1000 / HZ)

  t.after(async () => {
    clearInterval(drive)
    for (const c of clients) c.close()
    for (const ws of sockets) ws.terminate()
    await new Promise<void>(done => server.close(() => done()))
    await until(() => sockets.every(s => s.readyState === WebSocket.CLOSED), 'socket teardown')
    for (const reset of restore) reset()
  })

  const a = new ManorLink('Lark', '', false, { mode: 'shard-race', look:'amber.v1', damageRule: 'wall-breaks-fitted', apertureGrowth: false })
  clients.push(a)
  await until(() => a.status === 'live' && !!a.code, 'host creates Shard Race room')
  assert.equal(a.round.mode, 'shard-race')

  const b = new ManorLink('Fox', a.code, false,{look:'cobalt.v1'})
  const c = new ManorLink('Marlow', a.code, false)
  clients.push(b, c)
  await until(()=>a.connectedHumans===3,'three participants in host lobby')
  a.command('start')
  await until(() => [a, b, c].every(x => x.status === 'live' && x.players.length === 3 && x.round.phase === 'playing'), '3 live clients in Shard Race')
  const self = (x: ManorLink) => x.players.find(p => p.id === x.me)!

  const walkToward = (x: ManorLink, tx: number, ty: number, tz: number, grab: boolean): Input => {
    const me = self(x)
    const d = Math.hypot(tx - me.x, tz - me.z)
    if (d < 1.35 && Math.abs(ty - me.y) < 0.8) return { ...idle, yaw: Math.atan2(tx - me.x, me.z - tz), use: grab }
    const path = route(me, { x: tx, y: ty, z: tz }, x.players)
    const wp = path.length > 1 ? path[path.length - 2] : { x: tx, z: tz }
    return { ...idle, yaw: Math.atan2(wp.x - me.x, me.z - wp.z), forward: 1, sprint: true }
  }

  // ACT 1: All 3 clients start with empty frames -> grab distinct starter centers & fit them!
  assert([a, b, c].every(x => !self(x).hasCenter))
  for (const [idx, peer] of [a, b, c].entries()) {
    controls.set(peer, () => {
      const me = self(peer)
      if (me.hasCenter) return idle
      if (me.carrying > 0) return { ...idle, yaw: me.yaw, useHeld: true }
      const centers = peer.round.shard!.shards.filter(s => s.kind === 'center' && s.state === 'pedestal')
      const pick = centers[idx % centers.length] ?? centers[0]
      if (!pick) return idle
      return walkToward(peer, pick.x, pick.y, pick.z, true)
    })
  }
  await until(() => [a, b, c].every(x => self(x).hasCenter && self(x).fitted === 0), 'all 3 guests equip starter center cleanly')
  controls.clear()

  // ACT 2: Guest A & B race for Entrance Hall Center outer shard; loser frames carrier to drop it; C steals & fits it!
  const centerOuter = PEDESTALS[0]
  controls.set(a, () => walkToward(a, centerOuter.x, centerOuter.y, centerOuter.z, true))
  controls.set(b, () => walkToward(b, centerOuter.x, centerOuter.y, centerOuter.z, true))
  await until(() => a.players.some(p => p.carrying > 0), 'one guest grabs contested outer shard')
  controls.clear()

  const carrier = a.players.find(p => p.carrying > 0)!
  const carrierLink = carrier.id === a.me ? a : b
  const hunterLink = carrierLink === a ? b : a
  const droppedId = carrier.carrying

  controls.set(hunterLink, () => {
    const h = self(hunterLink), v = hunterLink.players.find(p => p.id === carrierLink.me)!
    return { ...idle, yaw: Math.atan2(v.x - h.x, h.z - v.z), raise: true }
  })
  await until(() => a.round.shard!.shards.some(s => s.id === droppedId && s.state === 'dropped'), 'direct catch knocks outer shard loose')
  controls.clear()

  controls.set(c, () => {
    const s = c.round.shard!.shards.find(sh => sh.id === droppedId)
    if (!s) return idle
    return walkToward(c, s.x, s.y, s.z, true)
  })
  await until(() => self(c).carrying === droppedId, 'third guest steals dropped outer shard')
  controls.clear()

  // C fits all 3 outer shards -> upstairs opens on 1st outer fit, then C runs to upstairs Ballroom & lights the mirror!
  controls.set(c, () => {
    const me = self(c)
    if (me.fitted >= SHARD_SLOTS) {
      if (Math.abs(me.y - BALLROOM_LIGHT.y) < 0.5 && Math.hypot(me.x - BALLROOM_LIGHT.x, me.z - BALLROOM_LIGHT.z) <= BALLROOM_LIGHT.radius - 0.5) {
        return { ...idle, yaw: me.yaw, useHeld: true }
      }
      return walkToward(c, BALLROOM_LIGHT.x, BALLROOM_LIGHT.y, BALLROOM_LIGHT.z, false)
    }
    if (me.carrying > 0) return { ...idle, yaw: me.yaw, useHeld: true }
    const loose = c.round.shard!.shards
      .filter(sh => sh.kind === 'outer' && (sh.state === 'pedestal' || sh.state === 'dropped'))
      .sort((u, v) => (Math.hypot(u.x - me.x, u.z - me.z) + Math.abs(u.y - me.y) * 4) - (Math.hypot(v.x - me.x, v.z - me.z) + Math.abs(v.y - me.y) * 4))[0]
    if (!loose) return idle
    return walkToward(c, loose.x, loose.y, loose.z, true)
  })
  await until(() => a.round.shard!.upstairsOpen, 'upstairs lights open after 1st outer fit', 8000)
  await until(() => [a, b, c].every(x => x.round.phase === 'results'), 'Ballroom lighting triggers instant victory on all 3 clients', 25000)
  controls.clear()
  for (const peer of [a, b, c]) {
    assert.equal(peer.round.shard!.winnerId, c.me)
    assert.equal(peer.round.shard!.endReason, 'complete')
    assert.equal(peer.round.shard!.draw, false)
  }

  // ACT 4: One-click Rematch starts Round 2 immediately with the same 3 clients!
  a.rematch()
  await until(() => [a, b, c].every(x => x.round.number === 2 && x.round.phase === 'playing' && !self(x).hasCenter), 'host rematch starts round 2 after countdown')
  for(const peer of clients)assert.deepEqual(peer.players.map(p=>p.look),['amber.v1','cobalt.v1','plum.v1'])
})
