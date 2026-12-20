import test from 'node:test'
import assert from 'node:assert/strict'
import {make} from '../../../../packages/manor/sim.ts'
import {RaceGuide, replayGuide} from './guidance.ts'

function start() {
  replayGuide()
  const guide = new RaceGuide()
  guide.begin(1)
  const p = make(1, 'Lark')
  const step = (options: Partial<Parameters<RaceGuide['update']>[1]> = {}) => guide.update(p, {
    hint: '', locked: true, danger: false, rival: false, mirror: false,
    toggle: false, wallBreaks: true, dt: 1/30, ...options
  })
  return {p, guide, step}
}

test('first reflection teaches the difference between the starter and the three shards', () => {
  const {p, guide, step} = start()
  assert.match(step({locked:false}).line, /WASD.*Right drag.*Shift.*Map/)
  p.moving = true
  assert.match(step({hint:'pickup_center'}).prompt, /first reflection/)
  p.carrying = 1
  assert.match(step().prompt, /Stand still and hold E/)
  p.carrying = 0
  p.hasCenter = true
  assert.match(step({mirror:true}).line, /three more pieces/)
  p.hasCenter = false
  guide.begin(2)
  assert.equal(step().objective, false)
  assert.equal(step().line, '')
})

test('danger preempts lessons and only an escape retires the expanded warning', () => {
  const {p, step} = start()
  p.hasCenter = true
  p.fitted = 1
  assert.match(step({rival:true,toggle:true}).line, /tap Space/)
  const threat = step({danger:true})
  assert.match(threat.warning, /Move out of sight/)
  assert.equal(threat.line, '')
  p.immune = 60
  step()
  p.immune = 0
  assert.match(step({danger:true}).warning, /Move out of sight/)
  step()
  assert.equal(step({danger:true}).warning, 'In their mirror  ·  Move!')
})

test('an acquired lock skips framing advice and the mirror lesson yields to the Ballroom', () => {
  const {p, step} = start()
  p.hasCenter = true
  p.fitted = 2
  assert.match(step({rival:true}).line, /hold Space/)
  p.lock = 1
  assert.match(step({rival:true,mirror:true}).line, /break fitted glass/)
  p.lock = 0
  p.fitted = 3
  assert.match(step({hint:'go_ballroom'}).prompt, /Hold E.*golden light/)
  p.light = 1
  assert.equal(step({hint:'lighting'}).prompt, '')
})

test('only new races count toward the limit and replay restores instructions', () => {
  const {guide, step} = start()
  for (const n of [1,1,2,2,3,3]) {
    guide.begin(n)
    assert.equal(step().objective, true)
  }
  guide.begin(4)
  assert.equal(step().objective, false)
  assert.match(step({danger:true}).warning, /Move!/)
  assert.equal(start().step().objective, true)
})
