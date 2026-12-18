import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { serve } from './index.ts'
import { ManorLink } from '../client/src/online/manor.ts'
import { HZ, SHARD_SLOTS, route, type Input } from '../../packages/manor/sim.ts'
import { PEDESTALS } from '../../packages/manor/shards.ts'

async function until(check: () => boolean, reason: string, ms = 8000) {
  const end = performance.now() + ms
  while (!check()) {
    if (performance.now() > end) assert.fail(reason)
    await wait(12)
  }
}

test('online Shard Race: contested pickup, direct drop, 3rd-party steal, disconnect drop/rejoin, and completion win sync across clients', async t => {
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

  // 1. Host a Shard Race room (wall-breaks-fitted, no bots) and join 2 more real clients (3 total).
  const a = new ManorLink('Lark', '', false, { mode: 'shard-race', damageRule: 'wall-breaks-fitted' })
  clients.push(a)
  await until(() => a.status === 'live' && !!a.code, 'host creates Shard Race room')
  assert.equal(a.round.mode, 'shard-race')

  const b = new ManorLink('Fox', a.code, false)
  const c = new ManorLink('Marlow', a.code, false)
  clients.push(b, c)
  await until(() => [a, b, c].every(x => x.status === 'live' && x.players.length === 3 && x.round.phase === 'playing'), '3 live clients in Shard Race')
  const self = (x: ManorLink) => x.players.find(p => p.id === x.me)!

  // 2. Both A and B sprint toward Entrance Hall Center shard (0, 12.2) and press E on arrival -> contested pickup!
  const center = PEDESTALS[0]
  const walkToward = (x: ManorLink, tx: number, tz: number, grab: boolean): Input => {
    const me = self(x)
    const d = Math.hypot(tx - me.x, tz - me.z)
    if (d < 1.35) return { ...idle, yaw: Math.atan2(tx - me.x, me.z - tz), use: grab }
    const path = route(me, { x: tx, y: me.y, z: tz }, x.players)
    const wp = path.length > 1 ? path[path.length - 2] : { x: tx, z: tz }
    const yaw = Math.atan2(wp.x - me.x, me.z - wp.z)
    return { ...idle, yaw, forward: 1, sprint: true }
  }
  controls.set(a, () => walkToward(a, center.x, center.z, true))
  controls.set(b, () => walkToward(b, center.x, center.z, true))

  await until(() => {
    const sa = a.players.find(p => p.carrying > 0)
    return !!sa && b.players.some(p => p.id === sa.id && p.carrying === sa.carrying)
  }, 'contested pickup resolves cleanly to one carrier across clients')
  controls.clear()

  // Verify EXACTLY ONE guest holds shard #1 (never cloned!).
  const carriers = a.players.filter(p => p.carrying > 0)
  assert.equal(carriers.length, 1)
  const carrierLink = carriers[0].id === a.me ? a : b
  const hunterLink = carrierLink === a ? b : a
  const carriedId = carriers[0].carrying

  // 3. Hunter frames carrier directly -> knocks shard loose onto floor (NOT direct transfer to hunter)!
  controls.set(hunterLink, () => {
    const h = self(hunterLink)
    const v = hunterLink.players.find(p => p.id === carrierLink.me)!
    const yaw = Math.atan2(v.x - h.x, h.z - v.z)
    return { ...idle, yaw, raise: true }
  })
  await until(() => a.round.shard!.shards.some(s => s.id === carriedId && s.state === 'dropped'), 'direct catch knocks loose shard to floor')
  controls.clear()
  assert.equal(self(hunterLink).carrying, 0, 'shard never transfers directly into catcher hand')
  assert.equal(self(carrierLink).carrying, 0, 'victim dropped shard')

  // 4. Third-party guest C runs over and picks up the dropped shard!
  controls.set(c, () => {
    const s = c.round.shard!.shards.find(sh => sh.id === carriedId)
    if (!s) return idle
    return walkToward(c, s.x, s.z, true)
  })
  await until(() => a.players.find(p => p.id === c.me)?.carrying === carriedId, 'third guest steals dropped shard')
  controls.clear()

  // 5. Guest C stops and holds E to fit slot 1/3!
  controls.set(c, () => ({ ...idle, yaw: self(c).yaw, useHeld: true }))
  await until(() => [a, b, c].every(x => x.players.find(p => p.id === c.me)?.fitted === 1), 'third guest fits shard 1/3')
  controls.clear()

  // 6. Test carrier disconnect -> drops carried shard ONCE, then reconnect restores seat with fitted=1 and no clone!
  // First let C grab another available shard.
  controls.set(c, () => {
    const target = c.round.shard!.shards.find(sh => sh.state === 'pedestal' || sh.state === 'dropped')
    if (!target) return idle
    return walkToward(c, target.x, target.z, true)
  })
  await until(() => self(c).carrying > 0, 'C grabs a second shard before disconnect')
  const secondShardId = self(c).carrying
  controls.clear()

  // Terminate C's underlying WebSocket abruptly!
  const cSock = sockets[2]
  cSock.terminate()
  await until(() => a.round.shard!.shards.some(s => s.id === secondShardId && s.state === 'dropped'), 'disconnect immediately drops carried shard onto floor')
  await until(() => c.status === 'live' && a.players.length === 3, 'C reconnects cleanly')
  assert.equal(self(c).fitted, 1, 'reconnected guest keeps fitted progress')
  assert.equal(self(c).carrying, 0, 'reconnected guest does not clone dropped shard')
  assert.equal(a.round.shard!.shards.filter(s => s.id === secondShardId).length, 1, 'no duplicate shard IDs')

  // 7. Let C finish fitting 2 more shards to reach 3/3 -> immediate Mirror Complete win synced on all 3 clients!
  controls.set(c, () => {
    const me = self(c)
    if (me.carrying > 0) return { ...idle, yaw: me.yaw, useHeld: true }
    const loose = c.round.shard!.shards
      .filter(sh => sh.state === 'pedestal' || sh.state === 'dropped')
      .sort((u, v) => Math.hypot(u.x - me.x, u.z - me.z) - Math.hypot(v.x - me.x, v.z - me.z))[0]
    if (!loose) return idle
    return walkToward(c, loose.x, loose.z, true)
  })
  await until(() => [a, b, c].every(x => x.round.phase === 'results'), '3/3 fit triggers immediate win across all clients', 12000)
  controls.clear()
  for (const peer of [a, b, c]) {
    assert.equal(peer.round.shard!.winnerId, c.me, 'all clients agree on winner')
    assert.equal(peer.round.shard!.draw, false)
    assert.equal(peer.round.shard!.endReason, 'complete')
    assert.equal(peer.round.board[0].id, c.me)
    assert.equal(peer.round.board[0].fitted, SHARD_SLOTS)
  }
})
