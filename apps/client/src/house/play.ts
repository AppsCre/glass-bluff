import './style.css'
import { View } from './view'
import { CENTER_PIECE, SLOT_PIECES, toSvgPath } from './mirror-shape'
import { ManorLink } from '../online/manor'
import type { Sound } from '../audio'
import { ManorAudioDirector } from '../manor-audio'
import { isHostPaused, onHostPause } from '../opengame'
import { advance, newRound, newShardRound, resetShardMatch, standings, DURATION, INTERMISSION, type Round } from '../../../../packages/manor/round'
import { sofas, drawers, interaction, contact, clear, FADE, make, HOLD, HZ, SHARD_SLOTS, type Input, type Person, type Catch } from '../../../../packages/manor/sim'
import {
  SHARD_SPAWNS, SHARD_DURATION, PEDESTALS, CENTER_PEDESTALS, BALLROOM_LIGHT, FIT_TICKS, LIGHT_TICKS,
  shardHint, carryingShardOf,
  type DamageRule, type GameMode, type ShardEvent
} from '../../../../packages/manor/shards'
import { visit } from '../../../../packages/manor/tour'
import { roomId, rooms, mirrors, stairs, walls, pieces, fittings, center, HEIGHT } from '../../../../packages/manor/plan'

const tubPiece = pieces.find(b => b.kind === 'tub')
const rugRooms = new Set([0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15])
function onCarpet(p: Person) {
  const id = roomId(p.x, p.y, p.z)
  if (!rugRooms.has(id)) return false
  const o = center(id), dx = Math.abs(p.x - o.x), dz = Math.abs(p.z - o.z)
  if (id === 4 || id === 7) return dx < 2.1
  if (id === 11) return dx < 1.65 && dz < 3.6
  return dx < 4.2 && dz < 3.6
}
const names = 'Lark Fox Marlow Iris Thistle Juniper Violet Sable Merle Orson Sage Pearl Jade Kit Hazel Olive Rose Finch Goldie Noir Sylvie Onyx Ren Briar Pip Echo Pepper Moss Ivory Wren Amber Sol'.split(' ')
const standalone = location.protocol === 'file:' || document.documentElement.hasAttribute('data-offline')
const button = (id: string, label: string, style = '') => '<button class="' + style + '" data-house="' + id + '">' + label + '</button>'
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T
const back = button('close', 'Back', 'quiet')
type Options = { toggle: boolean, reduced: boolean, mute: boolean, volume: number, music: number, ambience: number }

const mirrorSvg =
  '<svg viewBox="0 0 64 78" aria-label="Hand mirror progress">' +
  '<rect class="handle" x="28.5" y="54" width="7" height="20" rx="3.5"/>' +
  '<ellipse class="frame" cx="32" cy="30" rx="22" ry="26"/>' +
  '<path id="mhSlot1" class="slot" d="' + toSvgPath(SLOT_PIECES[0].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path id="mhSlot2" class="slot" d="' + toSvgPath(SLOT_PIECES[1].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path id="mhSlot3" class="slot" d="' + toSvgPath(SLOT_PIECES[2].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="center" d="' + toSvgPath(CENTER_PIECE.points, 32, 30, 20.5, 24.5) + '"/>' +
  '<polygon class="loose" points="56,6 62,15 56,24 50,15"/>' +
  '</svg>'

const winningMirrorSvg =
  '<svg viewBox="0 0 64 78" aria-label="Completed mirror">' +
  '<defs><linearGradient id="winGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffef0"/><stop offset="48%" stop-color="#ffe79e"/><stop offset="100%" stop-color="#d4f4f8"/></linearGradient></defs>' +
  '<rect class="handle" x="28.5" y="54" width="7" height="20" rx="3.5"/>' +
  '<ellipse class="frame" cx="32" cy="30" rx="22" ry="26"/>' +
  '<path class="slot" d="' + toSvgPath(SLOT_PIECES[0].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="slot" d="' + toSvgPath(SLOT_PIECES[1].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="slot" d="' + toSvgPath(SLOT_PIECES[2].points, 32, 30, 20.5, 24.5) + '"/>' +
  '<path class="center" d="' + toSvgPath(CENTER_PIECE.points, 32, 30, 20.5, 24.5) + '"/>' +
  '</svg>'

export function installHouse(sound: Sound, opts: Options, apply: () => void, legacy: () => void) {
  const musicDirector = new ManorAudioDirector()
  const params = new URLSearchParams(location.search)
  // Playtest defaults locked per brief: wall-breaks-fitted ON, mirror-width growth OFF, upstairs rollout ON.
  let shardDamageRule: DamageRule = params.get('shardDamage') === 'loose' ? 'loose-only' : 'wall-breaks-fitted'
  let shardApertureGrowth = params.get('shardGrowth') === '1'
  let shardUpstairsEnabled = params.get('shardUpstairs') !== '0'
  const devFlag = params.get('dev') === '1'

  let caughtThisFrame = false
  const holder = document.createElement('section')
  holder.id = 'manor'; holder.hidden = true; document.body.append(holder)
  holder.innerHTML = '<canvas id="houseview" tabindex="0" aria-label="Third person view of Bellweather Manor"></canvas><div id="ambience"></div>' +
    '<div id="north"><small id="storey"></small><div id="place"></div></div>' +
    '<div id="guest"><div id="crest">♛</div><div id="mirrorHud" hidden>' + mirrorSvg + '</div><div><small id="crowd"></small><div><span id="portraitCount"></span><span id="rankPill"></span></div></div></div>' +
    '<div id="catchFeed"></div>' +
    '<div id="houseTools"><button data-house="pause" id="housePause" class="tool" aria-label="Pause and controls">Ⅱ</button></div>' +
    '<div id="bead"></div><div id="dangerArc" hidden></div><div id="shardCompass" hidden><i></i></div><div id="fitBar" hidden><small id="fitLabel">FITTING SHARD</small><div><i></i></div></div><div id="scorePop"></div><div id="mark" hidden><div id="ret"></div><span id="aimlabel"></span></div>' +
    '<div id="statusBar"><div id="notices" role="status"></div><div id="warning"></div><div id="instruction"></div></div>' +
    '<div id="floorplan" hidden><div id="fpTitle"></div><canvas width="840" height="735" id="fp"></canvas><div id="fpLegend">◆ You &nbsp; · &nbsp; Turquoise mirrors &nbsp; · &nbsp; Gold stairs &amp; watches &nbsp; · &nbsp; M to close</div></div>' +
    '<div id="ranking" hidden></div><div id="arrival" hidden></div>'
  holder.insertAdjacentHTML('beforeend', '<div id="roundClock" hidden></div><div id="fadeDial" hidden><span id="charge">30</span><svg viewBox="0 0 100 100"><path d="M17 10L28 34 21 42 42 60 20 82M28 34L43 28 46 21M42 60L36 78 48 96M82 12L75 34 64 38 69 57 57 70 72 88M69 57L92 50"/></svg></div><div id="prompt" hidden></div><section id="results" hidden><div><small id="resultHeading"></small><div id="winMirror" hidden>' + winningMirrorSvg + '</div><h2 id="victor"></h2><div id="podium"></div><p id="myResult"></p><div id="nextBar"><i></i></div><b id="nextRound"></b><div><button id="rematchBtn" data-house="rematch" hidden>Rematch now</button></div></div></section>')
  const panel = document.createElement('dialog')
  panel.id = 'houseDialog'; panel.setAttribute('aria-labelledby', 'houseHeading'); document.body.append(panel)
  const canvas = $<HTMLCanvasElement>('houseview')
  let view: View | undefined, active = false, panelMode = '', link: ManorLink | undefined, pos: Person | undefined
  let agents: Person[] = [], me = 1, yaw = 0, latched = false, mouse = false, drag = false, danger = false
  let tLast = 0, bank = 0, foot = 0, portraitTimer = 0, started = 0, lastRaise = false, netStatus = '', mapOpen = false
  let message = '', stamp = '', netReady = false, arrival = false, sensitivity = 1
  let round: Round = newRound(), use = false, jumpBuffer = 0, lastRound = 0, lastFade = 0, previousTime = FADE, wasSeated = false, lastDrawer = 0, resultsKey = '', prevVy = 0, wasBounced = false, lastRoomShown = '', lastUrgentSec = 0
  let droppedByCatch = new Map<number, number>()
  const remoteStepCooldown = new Map<number, number>()
  const telemetry = {
    rounds: 0,
    firstCenterSec: null as number | null,
    firstOuterSec: null as number | null,
    catchDrops: 0,
    fittedBreaks: 0,
    steals: 0,
    ballroomInterrupts: 0,
    finishes: 0,
    draws: 0,
  }
  const feedItems: { text: string, bank: boolean, until: number }[] = []
  const keys = new Set<string>()
  const isShardMode = () => round.mode === 'shard-race'

  function reset() { keys.clear(); use = false; jumpBuffer = 0; mouse = drag = latched = false; danger = lastRaise = false; sound.stop(); $('ranking').hidden = true; mapOpen = false; $('floorplan').hidden = true }
  function popScore(text: string, bank: boolean) {
    const el = $('scorePop')
    el.textContent = text; el.classList.remove('pop', 'bank')
    void el.offsetWidth
    if (bank) el.classList.add('bank')
    el.classList.add('pop')
  }
  function pushFeed(text: string, bank: boolean) {
    if (touring()) return
    feedItems.push({ text, bank, until: performance.now() + 4000 })
    if (feedItems.length > 3) feedItems.shift()
    renderFeed(performance.now())
  }
  function renderFeed(now: number) {
    while (feedItems.length && feedItems[0].until <= now) feedItems.shift()
    const box = $('catchFeed')
    if (box.childElementCount === feedItems.length && feedItems.every((f, i) => box.children[i]?.textContent === f.text)) return
    box.replaceChildren(...feedItems.map(f => {
      const d = document.createElement('div'); d.textContent = f.text; if (f.bank) d.className = 'bank'; return d
    }))
  }
  function lock() {
    if (!active || panel.open || round.phase === 'results' || !canvas.requestPointerLock || document.pointerLockElement === canvas) return
    try { canvas.requestPointerLock()?.catch(() => { }) } catch { }
  }
  function release() { if (document.pointerLockElement === canvas) document.exitPointerLock() }
  function modal(id: string, heading: string, body: string) {
    reset(); panelMode = id; release()
    panel.innerHTML = '<small>◆ &nbsp; Bellweather Manor &nbsp; ◆</small><h2 id="houseHeading">' + heading + '</h2>' + body
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
  }
  function dismiss() { panel.close(); panelMode = ''; if (active) { canvas.focus(); lock() } }
  function touring() { return active && !link && agents.length === 1 && !isShardMode() && !!view && !!pos }
  function tour(id: number) {
    if (!touring() || !Number.isInteger(id) || id < 0 || id >= rooms.length) return
    const { pitch, ...to } = visit(id)
    reset(); Object.assign(pos!, to, { moving: false, raised: false, seat: 0, vy: 0, lift: 0, reach: 0, safe: 0, cool: 0 })
    yaw = to.yaw; view!.pitch = pitch; view!.arm = view!.zoom = 3.35
    view!.actors.get(me)!.placed = false
    stamp = ''
  }
  function pause() {
    if (!active || panel.open) return
    const shard = isShardMode()
    const devBlock = devFlag && shard && !link
      ? '<label>Dev damage rule<select id="devDamage"><option value="wall-breaks-fitted" ' + (shardDamageRule === 'wall-breaks-fitted' ? 'selected' : '') + '>Wall catches break fitted</option><option value="loose-only" ' + (shardDamageRule === 'loose-only' ? 'selected' : '') + '>Loose glass only (baseline)</option></select></label>' +
        '<label>Dev wider glass per fit<input type="checkbox" id="devGrowth" ' + (shardApertureGrowth ? 'checked' : '') + '></label>' +
        '<label>Dev upstairs lights rollout<input type="checkbox" id="devUpstairs" ' + (shardUpstairsEnabled ? 'checked' : '') + '></label>'
      : ''
    modal('pause', link ? 'Inside the manor' : 'Paused',
      (link ? '<p>Play continues while this menu is open.</p><input id="houseURL" aria-label="Invitation" readonly>' + button('copy', 'Copy invitation') : '') +
      '<p><b>WASD</b> move · <b>Shift</b> run · Mouse or <b>← →</b> turn<br>Wheel zooms · <b>M</b> map · Hold <b>Tab</b> for standings</p>' +
      (touring() ? '<label>Visit a room<select id="visit">' + rooms.map((v, i) => '<option value="' + i + '" ' + (roomId(pos!.x, pos!.y, pos!.z) === i ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></label>' + button('visit', 'Visit selected room') :
        shard ? '<p><b>Shard Race</b>: Start your mirror with a starter center (<b>E</b> / hold <b>E</b>), fit 3 outer shards, then light your whole mirror in the upstairs <b>Ballroom</b>. Frame rivals (<b>Space</b> / click) to interrupt or knock glass loose' + (round.shard?.damageRule === 'wall-breaks-fitted' ? '; wall-mirror catches knock fitted outer glass free.' : '.') + '</p>' :
          '<p>Most points in 3 minutes wins. Stop and hold click or <b>Space</b> for 0.6s. Direct +1, mirror +3. Catch someone within 30s or fade, lose up to 2 points and respawn. Mirror catches restore 40s. <b>E</b> use · <b>J</b> jump.</p>') +
      devBlock +
      '<label>Camera speed<input id="speed" type="range" min=".3" max="2" step=".1" value="' + sensitivity + '"></label>' +
      '<label>Effects<input id="houseSfx" type="range" min="0" max="100" value="' + opts.volume + '"></label>' +
      '<label>Music<input id="houseMusic" type="range" min="0" max="100" value="' + opts.music + '"></label>' +
      '<label>Ambience<input id="houseAmbience" type="range" min="0" max="100" value="' + opts.ambience + '"></label>' +
      '<label>Reduce motion<input type="checkbox" id="gently" ' + (opts.reduced ? 'checked' : '') + '></label>' +
      '<label>Mute sound<input type="checkbox" id="quietly" ' + (opts.mute ? 'checked' : '') + '></label>' +
      button('resume', 'Resume', 'primary') + button('quit', 'Exit to title', 'quiet'))
    if (link) $<HTMLInputElement>('houseURL').value = link.link
  }
  function party(code = '', defaultMode: GameMode = 'soiree') {
    sound.setMusicMood('lobby')
    modal('party', code ? 'Join the manor' : 'Play together',
      '<p>Up to 32 people on the same network. Your display name is visible in the house. The host receives your IP address.</p>' +
      (code ? '' : '<label>Match mode<select id="partyMode"><option value="soiree" ' + (defaultMode === 'soiree' ? 'selected' : '') + '>Points Soirée</option><option value="shard-race" ' + (defaultMode === 'shard-race' ? 'selected' : '') + '>Shard Race</option></select></label>') +
      (code ? '' : '<label>Fill empty seats with bots<input id="fillSeats" type="checkbox" checked></label>') +
      '<label>Your name<input id="username" placeholder="Guest" maxlength="18" autocomplete="off"></label>' +
      '<label>House code<input id="roomcode" placeholder="Leave blank to host" maxlength="6" autocomplete="off"></label>' +
      button('connect', code ? 'Join house' : 'Create or join', 'primary') + back)
    $<HTMLInputElement>('roomcode').value = code
    try { $<HTMLInputElement>('username').value = localStorage.getItem('manor.name') || '' } catch { }
  }
  function shardMenu() {
    sound.setMusicMood('lobby')
    modal('shards', 'Shard Race',
      '<p>Start your mirror, fight for three outer shards as the house opens, and light your whole mirror in the upstairs Ballroom.</p>' +
      button('shards4', 'Play Shard Race  ·  4 Guests', 'primary') +
      button('shards2', 'Play Shard Race  ·  1v1 Duel') +
      (standalone ? '' : button('shardsOnline', 'Host or Join Online')) +
      back)
  }
  function quit() {
    active = false; link?.close(); link = undefined
    release(); reset(); dismiss(); holder.hidden = true; $('title').hidden = false
    musicDirector.reset(); sound.duckMusic('pause', false); sound.setMusicMood('title')
    if (location.search.includes('manor=')) history.replaceState(null, '', location.pathname)
  }
  function start(count: number, code = '', mode: GameMode = 'soiree') {
    if (active) return
    const fill = $<HTMLInputElement>('fillSeats')?.checked ?? false
    const name = $<HTMLInputElement>('username')?.value?.trim() || ''
    if (name) try { localStorage.setItem('manor.name', name) } catch { }
    active = true; dismiss(); reset(); musicDirector.reset(); caughtThisFrame = false
    netReady = false; netStatus = ''; me = 1; pos = undefined
    bank = yaw = foot = portraitTimer = 0; stamp = message = ''
    droppedByCatch.clear()
    round = mode === 'shard-race'
      ? newShardRound({
        damageRule: shardDamageRule,
        apertureGrowth: shardApertureGrowth,
        upstairsEnabled: shardUpstairsEnabled,
        explore: count === 1
      })
      : newRound(count === 1)
    lastRound = lastFade = lastDrawer = 0; previousTime = FADE; resultsKey = ''; wasSeated = false; prevVy = 0; wasBounced = false; lastRoomShown = ''; lastUrgentSec = 0; feedItems.length = 0; $('catchFeed').replaceChildren()
    $('results').hidden = $('prompt').hidden = $('roundClock').hidden = $('fadeDial').hidden = $('dangerArc').hidden = $('fitBar').hidden = $('shardCompass').hidden = true
    holder.classList.remove('fading', 'ended')
    agents = Array.from({ length: count }, (_, i) => {
      const p = { ...make(i + 1, names[i]), bot: i !== 0 }
      if (mode === 'shard-race') Object.assign(p, SHARD_SPAWNS[i % SHARD_SPAWNS.length])
      return p
    })
    if (agents[0]) yaw = agents[0].yaw
    holder.hidden = false; $('title').hidden = true; canvas.focus(); lock()
    arrival = true; $('arrival').hidden = false; $('arrival').textContent = mode === 'shard-race' ? 'Entering Shard Race…' : 'Entering Bellweather Manor…'
    $('notices').textContent = $('warning').textContent = $('place').textContent = $('portraitCount').textContent = $('crowd').textContent = $('instruction').textContent = ''
    $('mark').hidden = true
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!active) return
      try {
        view ??= new View(canvas)
        view.pitch = .18; view.zoom = view.arm = 3.35; view.resize()
        for (const a of view.actors.values()) a.placed = false
        if (!count) link = new ManorLink(name, code, fill, {
          mode, damageRule: shardDamageRule, apertureGrowth: shardApertureGrowth, upstairsEnabled: shardUpstairsEnabled
        })
        tLast = started = performance.now(); frame(tLast)
      } catch (e) { console.error(e); modal('error', 'Unable to enter', '<p>Check WebGL 2 and hardware acceleration, then try again.</p>' + button('quit', 'Return')) }
    }))
  }
  document.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-house]')
    if (!b) return
    sound.wake(); sound.play('ui')
    const a = b.dataset.house
    if (a === 'enter') start(12, '', 'soiree')
    if (a === 'shards') shardMenu()
    if (a === 'shards4') start(4, '', 'shard-race')
    if (a === 'shards2') start(2, '', 'shard-race')
    if (a === 'shardsOnline') party('', 'shard-race')
    if (a === 'rematch') {
      if (round.phase === 'results') {
        if (link) link.rematch()
        else if (isShardMode()) resetShardMatch(round, agents)
        else round.left = 1
      }
    }
    if (a === 'modes') modal('more', 'More ways to play', '<p>Enter the manor to hunt reflections among eleven roaming guests. Explore without rivals, try Shard Race, try a full crowd, or visit the original overhead duel.</p>' + button('shards', 'Shard Race', 'primary') + button('empty', 'Explore alone') + button('crowded', 'Play with 31 bots') + button('classic', 'The Silver Salon') + back)
    if (a === 'classic') { dismiss(); legacy() }
    if (a === 'empty') start(1, '', 'soiree')
    if (a === 'crowded') start(32, '', 'soiree')
    if (a === 'party') party('', 'soiree')
    if (a === 'connect') {
      const code = $<HTMLInputElement>('roomcode').value.trim()
      const modeSel = ($('partyMode') as HTMLSelectElement | null)?.value as GameMode | undefined
      start(0, code, code ? 'soiree' : (modeSel === 'shard-race' ? 'shard-race' : 'soiree'))
    }
    if (a === 'visit' && touring()) { tour(Number($<HTMLSelectElement>('visit').value)); dismiss() }
    if (a === 'pause') pause()
    if (a === 'quit') quit()
    if (a === 'close' || a === 'resume') { dismiss(); if (!active) sound.setMusicMood('title') }
    if (a === 'copy') {
      const input = $<HTMLInputElement>('houseURL'); input.select()
      const fallback = () => { b.textContent = 'Press Ctrl or ⌘ + C' }
      if (navigator.clipboard) navigator.clipboard.writeText(input.value).then(() => b.textContent = 'Invitation copied', fallback)
      else fallback()
    }
  })
  panel.oninput = e => {
    const el = e.target as HTMLInputElement
    if (el.id === 'gently') opts.reduced = el.checked
    if (el.id === 'quietly') opts.mute = el.checked
    if (el.id === 'houseSfx') { opts.volume = Number(el.value); opts.mute = false; $<HTMLInputElement>('quietly').checked = false }
    if (el.id === 'houseMusic') { opts.music = Number(el.value); opts.mute = false; $<HTMLInputElement>('quietly').checked = false }
    if (el.id === 'houseAmbience') { opts.ambience = Number(el.value); opts.mute = false; $<HTMLInputElement>('quietly').checked = false }
    if (el.id === 'speed') sensitivity = Number(el.value)
    if (el.id === 'devDamage') {
      shardDamageRule = el.value === 'loose-only' ? 'loose-only' : 'wall-breaks-fitted'
      if (round.shard) round.shard.damageRule = shardDamageRule
    }
    if (el.id === 'devGrowth') {
      shardApertureGrowth = el.checked
      if (round.shard) round.shard.apertureGrowth = shardApertureGrowth
    }
    if (el.id === 'devUpstairs') {
      shardUpstairsEnabled = el.checked
      if (round.shard) round.shard.upstairsEnabled = shardUpstairsEnabled
    }
    apply()
  }
  panel.oncancel = e => { e.preventDefault(); if (panelMode === 'error') quit(); else dismiss() }
  const look = (dx: number, dy: number) => {
    if (!view) return
    yaw += dx * .00265 * sensitivity; view.pitch = Math.max(-.57, Math.min(.92, view.pitch + dy * .0022 * sensitivity))
  }
  canvas.oncontextmenu = e => e.preventDefault()
  canvas.onmousedown = e => {
    if (!active || panel.open) return
    if (e.button === 2) drag = true
    if (e.button === 0) { mouse = true; latched = !latched; lock() }
  }
  window.addEventListener('mouseup', e => { if (e.button === 2) drag = false; else mouse = false })
  window.addEventListener('mousemove', e => {
    if (active && !panel.open && (document.pointerLockElement === canvas || drag)) look(e.movementX, e.movementY)
  })
  canvas.onwheel = e => { e.preventDefault(); if (view) view.zoom = Math.max(1.85, Math.min(5, view.zoom + e.deltaY * .0035)) }
  window.addEventListener('keydown', e => {
    if (!active || panel.open || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mapOpen) { mapOpen = false; $('floorplan').hidden = true } else pause(); return }
    if (['Tab', 'Space', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.code)) e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyE') use = true
    if (e.code === 'KeyJ') jumpBuffer = 4
    if (touring() && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
      tour((roomId(pos!.x, pos!.y, pos!.z) + rooms.length + (e.code === 'BracketRight' ? 1 : -1)) % rooms.length); return
    }
    if (e.code === 'Space') latched = !latched
    if (e.code === 'KeyM') { mapOpen = !mapOpen; $('floorplan').hidden = !mapOpen }
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => { keys.delete(e.code) })
  window.addEventListener('blur', reset)
  window.addEventListener('resize', () => { if (active) view?.resize() })
  document.addEventListener('visibilitychange', () => { if (document.hidden && active && !link) pause() })
  onHostPause(paused => { if (paused && active) { reset(); if (!link) pause() } })
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); modal('error', 'Graphics interrupted', '<p>Wait for the graphics device to recover or reload this page.</p>' + button('quit', 'Return'))
  })
  if (standalone) { const b = document.querySelector<HTMLButtonElement>('[data-house=party]')!; b.dataset.house = 'empty'; b.querySelector('span')!.textContent = 'Explore alone' }
  else {
    const code = params.get('manor')
    if (code) party(code)
  }
  function announce(text: string, seconds = 2.6) { message = text; portraitTimer = performance.now() + seconds * 1000 }

  function spatialAudio(p: Person, x: number, y: number, z: number, maxDist = 24) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z
    const dist = Math.hypot(dx, dy * 1.4, dz)
    const scale = Math.max(0, 1 - dist / maxDist)
    const rx = Math.cos(yaw), rz = Math.sin(yaw)
    const pan = dist > .1 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) : 0
    return { pan, scale, dist }
  }

  function inOpenEarshot(p: Person, x: number, y: number, z: number, maxDist = 14) {
    const s = spatialAudio(p, x, y, z, maxDist)
    if (s.scale <= .05) return null
    if (!clear(p.x, p.y + 1.5, p.z, x, y + 1.2, z)) return null
    return s
  }

  function handleShardEvents(events: ShardEvent[], p: Person) {
    for (const ev of events) {
      if (ev.kind === 'pickup') {
        const who = agents.find(a => a.id === ev.who)
        const prevVictim = droppedByCatch.get(ev.shardId)
        if (prevVictim && prevVictim !== ev.who) {
          telemetry.steals++
          droppedByCatch.delete(ev.shardId)
        }
        // Personal cue only: never leak rival pickups across walls or clutter busy rooms.
        if (ev.who === me) {
          sound.playShard('pickup', 0, 1)
          if (ev.shardKind !== 'center') {
            const stole = !!(prevVictim && prevVictim !== me)
            if (stole) popScore('STOLEN SHARD', true)
          }
        } else if (who && ev.shardKind === 'outer') {
          if (ev.fromGround) pushFeed(who.name + ' grabbed a dropped shard', false)
        }
      } else if (ev.kind === 'fit_start') {
        if (ev.who === me) sound.playShard('fit_start', 0, 1)
      } else if (ev.kind === 'fit_cancel') {
        if (ev.who === me) {
          sound.stopShardChannel()
          sound.playShard('fit_cancel', 0, 1)
        }
      } else if (ev.kind === 'fit_done') {
        const who = agents.find(a => a.id === ev.who)
        view?.burstShard(ev, who, ev.who === me)
        if (ev.who === me) sound.stopShardChannel()
        if (ev.isCenter) {
          if (telemetry.firstCenterSec === null && round.shard) {
            telemetry.firstCenterSec = +(round.shard.shardTick / HZ).toFixed(2)
          }
          // Milestone 1 (starter center): personal signature only.
          if (ev.who === me) sound.playShard('center_awake', 0, 1)
        } else {
          if (telemetry.firstOuterSec === null && round.shard) {
            telemetry.firstOuterSec = +(round.shard.shardTick / HZ).toFixed(2)
          }
          if (ev.readyForBallroom) {
            // Milestone 2 (3rd outer piece): recognizable "whole mirror, now go!" house-wide cue,
            // distinct from both Ballroom lighting and Ballroom win.
            sound.playShard('mirror_whole', 0, ev.who === me ? 1 : 0.55)
            if (ev.who === me) {
              announce('Mirror whole (3/3)!  ·  Light it in the upstairs Ballroom!', 3.6)
              popScore('TO THE BALLROOM', true)
            } else if (who) {
              announce(who.name + ' has a whole mirror  ·  Stop them in the Ballroom!', 3.6)
              pushFeed(who.name + ' has a whole mirror — Ballroom!', true)
            }
          } else if (ev.who === me) {
            // Ordinary outer fit (1/3 or 2/3): personal seat click only.
            sound.playShard('fit_done', 0, 1)
            announce('Outer shard fitted (' + ev.fitted + '/3)', 2.1)
            popScore('FITTED  ' + ev.fitted + '/3', false)
          } else if (who) {
            pushFeed(who.name + ' fitted outer shard (' + ev.fitted + '/3)', false)
          }
        }
      } else if (ev.kind === 'upstairs_open') {
        sound.playShard('upstairs', 0, 1)
        announce('Upstairs lights are on  ·  Moon Gallery · Reading Room · Rose Suite', 3.6)
        pushFeed('Upstairs lights are on', true)
      } else if (ev.kind === 'light_start') {
        const who = agents.find(a => a.id === ev.who)
        sound.playShard('light_start', 0, 1)
        if (ev.who === me) {
          announce('Lighting your mirror in the Ballroom…', 2.0)
        } else if (who) {
          announce(who.name + ' is lighting the mirror in the Ballroom!', 3.0)
          pushFeed(who.name + ' lighting mirror in Ballroom!', true)
        }
      } else if (ev.kind === 'light_cancel') {
        if (ev.who === me) sound.stopShardChannel()
        if (ev.byCatch) {
          telemetry.ballroomInterrupts++
          sound.playShard('light_interrupt', 0, ev.who === me ? 1 : 0.45)
          const who = agents.find(a => a.id === ev.who)
          if (ev.who === me) {
            announce('Ballroom lighting interrupted!', 2.4)
          } else if (who) {
            pushFeed(who.name + ' interrupted in the Ballroom!', true)
          }
        } else if (ev.who === me) {
          sound.playShard('fit_cancel', 0, 1)
        }
      } else if (ev.kind === 'drop') {
        telemetry.catchDrops++
        if (ev.fromFitted) telemetry.fittedBreaks++
        if (ev.by > 0) droppedByCatch.set(ev.shardId, ev.victim)
        const victim = agents.find(a => a.id === ev.victim)
        const catcher = agents.find(a => a.id === ev.by)
        view?.burstShard(ev, victim, ev.victim === me)
        if (ev.victim === me || ev.by === me) {
          sound.playShard(ev.fromFitted ? 'break' : 'drop', 0, 1)
          if (ev.victim === me) {
            announce(ev.fromFitted ? 'Fitted shard knocked loose!' : 'Dropped shard!', 2.4)
          } else if (victim) {
            announce(ev.fromFitted ? 'Broke fitted glass off ' + victim.name + '!' : 'Knocked shard from ' + victim.name + '!', 2.4)
            popScore(ev.fromFitted ? 'SHARD BROKEN' : 'SHARD DROPPED', ev.fromFitted)
          }
        } else {
          // Third-party drop/break: sight-gated so walls never leak hidden skirmishes.
          const ear = inOpenEarshot(p, ev.x, ev.y, ev.z, 14)
          if (ear) sound.playShard(ev.fromFitted ? 'break' : 'drop', ear.pan, ear.scale * 0.65)
          if (victim && catcher) {
            pushFeed(catcher.name + (ev.fromFitted ? ' broke glass off ' : ' knocked glass from ') + victim.name, ev.fromFitted)
          }
        }
      } else if (ev.kind === 'return') {
        droppedByCatch.delete(ev.shardId)
        view?.burstShard(ev)
        const ear = inOpenEarshot(p, ev.x, ev.y, ev.z, 12)
        if (ear) sound.playShard('return', ear.pan, ear.scale * 0.45)
      } else if (ev.kind === 'win') {
        sound.stopShardChannel()
        telemetry.rounds++
        if (ev.draw) telemetry.draws++
        else if (ev.reason === 'complete') {
          telemetry.finishes++
          sound.playShard('fit_final', 0, 1)
          const winner = agents.find(a => a.id === ev.winnerId)
          view?.burstShard(ev, winner)
          if (ev.winnerId === me) popScore('BALLROOM VICTORY', true)
        }
      }
    }
  }

  function tick() {
    const down = (...s: string[]) => Number(s.some(k => keys.has(k)))
    const input: Input = {
      forward: down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
      strafe: down('KeyD') - down('KeyA'),
      sprint: !!down('ShiftLeft', 'ShiftRight'),
      yaw,
      raise: false,
      use: use,
      useHeld: keys.has('KeyE'),
      jump: jumpBuffer > 0,
    }
    use = false
    if (jumpBuffer > 0) jumpBuffer--
    if (input.forward || input.strafe || input.use || input.jump) latched = false
    input.raise = opts.toggle ? latched : mouse || !!down('Space')
    let events: Catch[]
    let shardEvs: ShardEvent[] = []
    if (link) {
      link.update(input); events = link.drain(); shardEvs = link.drainShardEvents()
      agents = link.players; me = link.me; round = link.round
    } else {
      const inputs = new Map<number, Input>([[me, input]])
      events = advance(round, agents, inputs)
      shardEvs = round.shard?.shardEvents ?? []
    }
    pos = agents.find(a => a.id === me)
    if (!pos) return
    const p = pos
    const shard = isShardMode()
    if (lastRound !== round.number || (!shard && lastFade !== p.fades)) {
      const faded = !shard && lastRound === round.number
      if (lastRound) {
        yaw = p.yaw; latched = mouse = false
        droppedByCatch.clear()
        if (view) { view.pitch = .18; for (const a of view.actors.values()) a.placed = false }
        if (!shard) announce(faded ? 'You faded  ·  Up to 2 points lost' : 'A new soirée begins')
        else { message = ''; portraitTimer = 0 }
        sound.play(faded ? 'break' : 'ready')
        if (active && !panel.open) { canvas.focus(); lock() }
      }
      lastRound = round.number; lastFade = p.fades
    }
    if (!shard && p.reach && !lastDrawer) {
      sound.play('mount')
      if (touring()) announce('Drawer searched', 1.2)
      else if (p.fade > previousTime) announce('Pocket watch  ·  +' + Math.ceil((p.fade - previousTime) / HZ) + 's', 1.7)
    }
    if (p.seat && !wasSeated) yaw = Math.PI - sofas[p.seat - 1].turn * Math.PI / 2
    if (!!p.seat !== wasSeated) sound.play('step', 10, true)
    if (!shard && p.safe === 8 * HZ) sound.play('acquire')
    if (!shard && previousTime > 8 * HZ && p.fade <= 8 * HZ) sound.play('warn')
    if (!shard && round.phase === 'playing' && !p.safe && p.fade > 0 && p.fade <= 8 * HZ) {
      const sec = Math.ceil(p.fade / HZ)
      if (sec !== lastUrgentSec) { lastUrgentSec = sec; sound.playFoley('tick') }
    } else lastUrgentSec = 0
    if (p.vy > 2.5 && prevVy <= 0) sound.playFoley(p.bounced && !wasBounced ? 'bounce' : 'jump')
    else if (p.vy === 0 && prevVy < -1.4) sound.playFoley('land')
    if (p.vy > 0) jumpBuffer = 0
    prevVy = p.vy; wasBounced = p.bounced
    previousTime = p.fade; wasSeated = !!p.seat; lastDrawer = p.reach
    if (p.moving && !p.vy && --foot <= 0) { sound.play('step', 10, onCarpet(p)); foot = input.sprint ? 7 : 10 }
    // In Shard Race, let unobstructed nearby guests' footsteps be heard in the same open room/doorway
    // (strictly gated by clear() line-of-sight so walls never reveal hidden rivals).
    if (shard && round.phase === 'playing') {
      for (const other of agents) {
        if (other.id === me || !other.moving || other.vy) continue
        const left = (remoteStepCooldown.get(other.id) ?? 0) - 1
        if (left > 0) { remoteStepCooldown.set(other.id, left); continue }
        const ear = inOpenEarshot(p, other.x, other.y, other.z, 12)
        if (ear) {
          sound.playRemoteStep(ear.pan, ear.scale * 0.72, onCarpet(other))
          remoteStepCooldown.set(other.id, 9)
        }
      }
    }
    if (p.raised !== lastRaise) { sound.play(p.raised ? 'raise' : 'drop'); lastRaise = p.raised }
    const threat = agents.find(a => a.target === me && a.lock >= 3)
    const threatened = !!threat
    if (threatened && !danger) sound.play('warn')
    danger = threatened
    const arc = $('dangerArc')
    if (threat && round.phase !== 'results') {
      const src = (threat.via >= 0 ? contact(threat, p, threat.via) : null) ?? threat
      const bearing = Math.atan2(src.x - p.x, p.z - src.z) - yaw
      arc.hidden = false
      arc.style.transform = 'rotate(' + Math.round(bearing * 180 / Math.PI) + 'deg)'
    } else arc.hidden = true
    if (p.lock === 1) sound.play('acquire')
    if (p.lock) sound.cue({ name: 'hold', mode: 'update', progress: p.lock / HOLD } as Parameters<Sound['cue']>[0])
    else {
      sound.stopHold()
      if (shard && round.phase === 'playing') {
        if (p.light > 0) sound.setShardChannel(true, p.light / LIGHT_TICKS, 'light')
        else if (p.fit > 0) sound.setShardChannel(true, p.fit / FIT_TICKS, 'fit')
        else sound.stopShardChannel()
      }
    }
    for (const e of events) {
      const framer = agents.find(a => a.id === e.who), victim = agents.find(a => a.id === e.subject)
      const isBank = e.via >= 0
      if (e.who === me || e.subject === me) {
        const person = (e.who === me ? victim : framer)?.name || 'Guest'
        if (!shard) {
          announce((e.who === me ? 'You framed ' + person : person + ' framed you') + (isBank ? '  ·  wall mirror' : '') + (e.who === me ? (isBank ? '  +3' : '  +1') : ''))
        } else {
          const hadDrop = shardEvs.some(se => se.kind === 'drop' && se.victim === e.subject && se.by === e.who)
          if (!hadDrop) announce((e.who === me ? 'Framed ' + person : person + ' framed you') + (isBank ? '  ·  wall mirror' : ''))
        }
        if (e.who === me) {
          if (isBank) sound.playMirrorCatch(10)
          else sound.play('catch')
          if (!shard) popScore(isBank ? '+3  MIRROR' : '+1', isBank)
        } else {
          // In Shard Race, let drop/break/light_interrupt speak cleanly without a muddy cloth-whoosh over top.
          const hadShardImpact = shard && shardEvs.some(se =>
            (se.kind === 'drop' && se.victim === me && se.by === e.who) ||
            (se.kind === 'light_cancel' && se.who === me && se.byCatch)
          )
          if (!hadShardImpact) sound.play('break')
        }
        if (framer && victim) view?.celebrate(framer, victim, e.via, e.who === me, opts.reduced)
        caughtThisFrame = true
      } else if (framer && victim && agents.length > 2 && !shard) {
        pushFeed(framer.name + ' framed ' + victim.name + (isBank ? ' · mirror' : ''), isBank)
      }
    }
    if (shard && shardEvs.length) handleShardEvents(shardEvs, p)
  }

  function updateMirrorHud(p: Person) {
    const hud = $('mirrorHud')
    const shard = isShardMode()
    hud.hidden = !shard
    $('crest').hidden = shard
    if (!shard) return
    const whole = p.hasCenter && p.fitted >= SHARD_SLOTS
    hud.classList.toggle('empty', !p.hasCenter)
    hud.classList.toggle('carrying', p.carrying > 0)
    hud.classList.toggle('fitting', p.fit > 0)
    hud.classList.toggle('complete', whole)
    for (let k = 0; k < SHARD_SLOTS; k++) {
      const slot = $('mhSlot' + (k + 1))
      const on = p.hasCenter && p.fitted > k
      slot.classList.toggle('on', on)
      slot.classList.toggle('next', p.hasCenter && !on && p.fitted === k && p.fit > 0)
      slot.classList.toggle('final-ready', p.hasCenter && k === SHARD_SLOTS - 1 && !on && p.fitted === SHARD_SLOTS - 1)
    }
    const bar = $('fitBar')
    const channeling = (p.fit > 0 || p.light > 0) && round.phase !== 'results'
    bar.hidden = !channeling
    bar.classList.toggle('lighting', p.light > 0)
    if (p.light > 0) {
      bar.style.setProperty('--fit', Math.round((p.light / LIGHT_TICKS) * 100) + '%')
      $('fitLabel').textContent = 'LIGHTING'
    } else if (p.fit > 0) {
      bar.style.setProperty('--fit', Math.round((p.fit / FIT_TICKS) * 100) + '%')
      $('fitLabel').textContent = 'FITTING'
    }
  }

  function updateShardCompass(p: Person) {
    const comp = $('shardCompass')
    const sr = round.shard
    if (!sr || round.phase !== 'playing' || p.raised || mapOpen) {
      comp.hidden = true
      return
    }
    comp.classList.remove('ground', 'center', 'ballroom')
    // Whole mirror (3/3): guide gently toward the Ballroom (or nearest stair if downstairs)!
    if (p.hasCenter && p.fitted >= SHARD_SLOTS && p.carrying === 0) {
      const onUpper = p.y >= HEIGHT - 0.5
      const goal = onUpper
        ? BALLROOM_LIGHT
        : (Math.hypot(p.x - 21, p.z + 10) < Math.hypot(p.x, p.z - 3) ? { x: 21, z: -10 } : { x: 0, z: 3 })
      const dist = Math.hypot(goal.x - p.x, goal.z - p.z)
      if (onUpper && dist <= BALLROOM_LIGHT.radius) { comp.hidden = true; return }
      const bearing = Math.atan2(goal.x - p.x, p.z - goal.z) - yaw
      comp.hidden = false
      comp.classList.add('ballroom')
      comp.style.transform = 'rotate(' + Math.round(bearing * 180 / Math.PI) + 'deg)'
      return
    }
    if (p.carrying > 0) { comp.hidden = true; return }

    // Empty frame: point ONLY to starter centers. Equipped: point ONLY to outer shards & floor drops.
    const wantKind = p.hasCenter ? 'outer' : 'center'
    let best: { x: number, y: number, z: number, ground: boolean } | null = null
    let bestDist = Infinity
    for (const s of sr.shards) {
      if (s.state === 'carried' || s.kind !== wantKind) continue
      const d = Math.hypot(s.x - p.x, s.z - p.z) + Math.abs(s.y - p.y) * 4
      if (d < bestDist) { bestDist = d; best = { x: s.x, y: s.y, z: s.z, ground: s.state === 'dropped' } }
    }
    if (!best || bestDist < 2.1) { comp.hidden = true; return }
    const bearing = Math.atan2(best.x - p.x, p.z - best.z) - yaw
    const diff = Math.atan2(Math.sin(bearing), Math.cos(bearing))
    if (wantKind === 'center' && Math.abs(diff) < 0.55) { comp.hidden = true; return }
    comp.hidden = false
    if (wantKind === 'center') comp.classList.add('center')
    else if (best.ground) comp.classList.add('ground')
    comp.style.transform = 'rotate(' + Math.round(bearing * 180 / Math.PI) + 'deg)'
  }

  function roundUI(p: Person, now: number) {
    const shard = isShardMode()
    const playing = round.phase === 'playing', ended = round.phase === 'results'
    const time = Math.ceil(round.left / HZ)
    const clock = $('roundClock'), meter = $('fadeDial'), prompt = $('prompt')
    clock.hidden = ended || touring()
    clock.textContent = playing
      ? (shard ? 'SHARD RACE ' : 'SOIRÉE ') + round.number + '   ·   ' + Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0')
      : 'Waiting for a guest'

    if (shard) {
      meter.hidden = true
      holder.classList.remove('fading')
      updateMirrorHud(p)
      updateShardCompass(p)
      const sr = round.shard!
      const h = shardHint(p, sr.shards)
      const hintText =
        h === 'pickup_center' ? 'E · Pick up'
          : h === 'pickup_outer' ? 'E · Pick up'
            : h === 'fit_center' ? 'Hold E · Fit'
              : h === 'fit_outer' ? 'Hold E · Fit'
                : h === 'stop_to_fit' ? 'Stop · Hold E'
                  : h === 'light_ballroom' ? 'Hold E · Light'
                    : h === 'stop_to_light' ? 'Stop · Hold E'
                      : h === 'go_ballroom' ? 'Upstairs · Ballroom'
                        : ''
      prompt.textContent = hintText
      prompt.hidden = ended || !prompt.textContent || p.raised || mapOpen
    } else {
      $('mirrorHud').hidden = true
      $('crest').hidden = false
      $('fitBar').hidden = true
      $('shardCompass').hidden = true
      const seconds = Math.ceil(p.fade / HZ)
      meter.hidden = !playing
      meter.style.setProperty('--life', (360 * Math.min(1, p.fade / FADE)) + 'deg')
      $('charge').textContent = seconds + 's'
      const urgent = playing && !p.safe && seconds <= 8
      holder.classList.toggle('fading', urgent)
      meter.classList.toggle('bonus', p.fade > FADE)
      const action = interaction(p)
      const hints: Record<string, string> = {
        stand: 'E   Stand up', sit: 'E   Take a seat', bed: p.lift ? 'J   Bounce' : 'J + Move   Jump onto bed',
        bath: p.cool ? 'Sanctuary ready in ' + Math.ceil(p.cool / HZ) + 's' : 'E   Take sanctuary  ·  8s'
      }
      const bit = 1 << (action?.index || 0)
      const text = p.safe ? 'Sanctuary  ·  ' + Math.ceil(p.safe / HZ) + 's  ·  Mirror lowered' :
        action?.kind === 'draw' ? (round.open & bit ? 'E   Close drawer' : round.looted & bit ? 'E   Open empty drawer' : 'E   Search drawer') :
          action ? hints[action.kind] : ''
      const intro = playing && round.left > DURATION - 6 * HZ && !(now < portraitTimer && message)
      prompt.textContent = urgent ? 'Fading in ' + seconds + 's  ·  Catch a guest' + (text ? '   /   ' + text : '') :
        text || (intro ? 'Most points wins   ·   Direct +1   ·   Mirror +3   ·   Catch within 30s' : '')
      prompt.hidden = ended || !prompt.textContent || p.raised || mapOpen
    }

    holder.classList.toggle('ended', ended)
    $('results').hidden = !ended
    if (!ended) { resultsKey = ''; return }
    $('nextBar').style.setProperty('--next', Math.max(0, Math.min(100, 100 * round.left / INTERMISSION)) + '%')
    const key = String(round.number)
    if (resultsKey !== key) {
      resultsKey = key; reset(); release()
      const shardWinResolution = shard && round.shard?.endReason === 'complete' && !round.shard.draw
      if (!shardWinResolution) sound.play('result')
      const board = round.board.length ? round.board : standings(agents, round.mode)
      const podium = $('podium')
      podium.replaceChildren()
      $('winMirror').hidden = !(shard && round.shard?.endReason === 'complete' && !round.shard.draw)
      $('rematchBtn').hidden = !shard
      if (shard) {
        const sr = round.shard!
        const winner = board.find(a => a.id === sr.winnerId)
        $('resultHeading').textContent = 'SHARD RACE ' + round.number + '   ◆   ' + (sr.endReason === 'complete' ? 'BALLROOM VICTORY' : 'TIME EXPIRED')
        $('victor').textContent = sr.draw ? 'Draw' : winner ? (winner.id === me ? 'Mirror lit — You won!' : winner.name + ' lit the mirror') : 'Draw'
        for (const [index, row] of board.slice(0, 4).entries()) {
          const line = document.createElement('div')
          const title = document.createElement('span'), score = document.createElement('b')
          title.textContent = (index + 1) + '   ' + row.name + (row.bot ? '  ·  Bot' : '')
          score.textContent = row.fitted + ' / ' + SHARD_SLOTS + ' outer'
          line.append(title, score); podium.append(line)
        }
        const mine = board.findIndex(a => a.id === me)
        const row = board[mine]
        $('myResult').textContent = row
          ? 'Your mirror  ·  ' + (row.hasCenter ? row.fitted + ' / ' + SHARD_SLOTS + ' outer shards fitted' : 'Empty frame')
          : 'You’re in the next Shard Race'
      } else {
        const [best, second] = board
        const mine = board.findIndex(a => a.id === me && !a.bot && a.name === p.name)
        const tied = second && best.score === second.score && best.banks === second.banks && best.fades === second.fades
        $('resultHeading').textContent = 'SOIRÉE ' + round.number + '   ◆   FINAL STANDINGS'
        $('victor').textContent = !best?.score ? 'No winner' : tied ? 'A shared victory' : mine === 0 ? 'You won' : best.name + ' wins'
        for (const [index, row] of board.slice(0, 3).entries()) {
          const line = document.createElement('div')
          const title = document.createElement('span'), score = document.createElement('b')
          title.textContent = (index + 1) + '   ' + row.name + (row.bot ? '  ·  Bot' : '')
          score.textContent = row.score + ' pts'
          line.append(title, score); podium.append(line)
        }
        const n = mine, row = board[n]
        $('myResult').textContent = row ? 'Your place  ' + (n + 1) + ' / ' + board.length + '    ·    ' + row.score + ' points    ·    ' + row.banks + ' mirror catches    ·    ' + row.fades + ' fades' : 'You’re in the next soirée'
      }
    }
    $('nextRound').textContent = (shard ? 'Next Shard Race in ' : 'Next soirée in ') + time + 's'
  }

  function map(p: Person) {
    const c = $<HTMLCanvasElement>('fp').getContext('2d')!, floor = p.y >= HEIGHT - .01 ? HEIGHT : 0
    c.setTransform(17, 0, 0, 17, 420, 367.5); c.fillStyle = '#092126'; c.fillRect(-25, -22, 50, 44)
    const id = roomId(p.x, p.y, p.z)
    c.fillStyle = '#1c4848'; c.fillRect(id % 3 * 16 - 24, Math.floor(id % 9 / 3) * 14 - 21, 16, 14)
    for (const b of [...pieces, ...fittings, ...walls]) if (b.y === floor) {
      c.fillStyle = 'kind' in b ? '#4b4c48' : '#d8b988'; c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
    }
    c.fillStyle = '#7af4df'
    for (const m of mirrors) if (m.y === floor) {
      const w = m.nx ? .35 : m.w, d = m.nz ? .35 : m.w; c.fillRect(m.x - w / 2, m.z - d / 2, w, d)
    }
    c.fillStyle = '#cb8c42'
    for (const a of stairs) for (let z = a.top; z < a.foot; z += .57) c.fillRect(a.x - a.w / 2, z, a.w, .26)
    if (isShardMode() && round.shard) {
      // Ballroom skylight zone on Upper Floor.
      if (floor >= HEIGHT - 0.5) {
        c.strokeStyle = '#ffe28a'; c.lineWidth = .24
        c.beginPath(); c.arc(BALLROOM_LIGHT.x, BALLROOM_LIGHT.z, BALLROOM_LIGHT.radius, 0, Math.PI * 2); c.stroke()
        c.fillStyle = '#ffe58833'; c.fill()
      }
      // Show outer pedestals (and starter center pedestals ONLY if local guest still has empty frame).
      for (const ped of PEDESTALS) {
        if (Math.abs(ped.y - floor) > 0.5) continue
        if (ped.phase === 2 && !round.shard.upstairsOpen) continue
        c.strokeStyle = '#9d7d4a'; c.lineWidth = .14
        c.beginPath(); c.moveTo(ped.x, ped.z - .52); c.lineTo(ped.x + .52, ped.z); c.lineTo(ped.x, ped.z + .52); c.lineTo(ped.x - .52, ped.z); c.closePath(); c.stroke()
      }
      if (!p.hasCenter && floor < 0.5) {
        for (const cp of CENTER_PEDESTALS) {
          c.strokeStyle = '#ffdf8a'; c.lineWidth = .14
          c.beginPath(); c.arc(cp.x, cp.z, .45, 0, Math.PI * 2); c.stroke()
        }
      }
      // Never broadcast enemy positions through walls — show available glass only!
      for (const s of round.shard.shards) {
        if (s.state === 'carried' || Math.abs(s.y - floor) > 0.5) continue
        if (s.kind === 'center' && p.hasCenter) continue
        if (s.state === 'pedestal') {
          c.fillStyle = s.kind === 'center' ? '#ffdf88' : '#9cfef0'
          c.beginPath(); c.moveTo(s.x, s.z - .68); c.lineTo(s.x + .68, s.z); c.lineTo(s.x, s.z + .68); c.lineTo(s.x - .68, s.z); c.closePath(); c.fill()
        } else {
          c.strokeStyle = '#ffe084'; c.lineWidth = .22
          c.beginPath(); c.arc(s.x, s.z, .65, 0, Math.PI * 2); c.stroke()
          c.fillStyle = '#fff5cc'; c.beginPath(); c.arc(s.x, s.z, .26, 0, Math.PI * 2); c.fill()
        }
      }
      $('fpLegend').innerHTML = (!p.hasCenter ? '◆ You &nbsp; · &nbsp; Gold Starter Centers &nbsp; · &nbsp; ' : '◆ You &nbsp; · &nbsp; ') + '◇ Outer shards &nbsp; · &nbsp; ◎ Dropped glass &nbsp; · &nbsp; ○ Ballroom Light (Upstairs) &nbsp; · &nbsp; M to close'
    } else if (!touring()) {
      c.fillStyle = '#ffd977'
      for (const [idx, d] of drawers.entries()) {
        if (d.y !== floor || (round.looted & (1 << idx))) continue
        c.beginPath(); c.arc(d.x, d.z, .42, 0, Math.PI * 2); c.fill()
      }
      if (tubPiece && tubPiece.y === floor) {
        c.strokeStyle = '#88f6ea'; c.lineWidth = .22
        c.beginPath(); c.arc(tubPiece.x, tubPiece.z, .92, 0, Math.PI * 2); c.stroke()
      }
      $('fpLegend').innerHTML = '◆ You &nbsp; · &nbsp; Turquoise mirrors &nbsp; · &nbsp; Gold stairs &amp; watches &nbsp; · &nbsp; M to close'
    }
    c.fillStyle = '#fff0cf'; c.textAlign = 'center'; c.font = '700 1.1px "Alegreya Sans"'
    for (let i = 0; i < 9; i++) c.fillText(rooms[i + (floor ? 9 : 0)], i % 3 * 16 - 16, Math.floor(i / 3) * 14 - 17)
    c.save(); c.translate(p.x, p.z); c.rotate(yaw); c.fillStyle = '#fff4aa'; c.beginPath(); c.moveTo(0, -1.08); c.lineTo(.62, .75); c.lineTo(0, .43); c.lineTo(-.62, .75); c.fill(); c.restore()
    $('fpTitle').textContent = floor ? 'Upper floor  ·  Ballroom South' : 'Ground floor'
  }

  function frame(now: number) {
    if (!active || !view) return
    const dt = Math.max(.001, Math.min((now - tLast) / 1000, .18)); tLast = now
    if ((panel.open || isHostPaused()) && !link) {
      musicDirector.update(sound, {
        active: true, paused: true, lobby: false, alone: agents.length <= 1,
        hasTargetInView: false, raised: false, locking: false, danger: false, caughtThisTick: false,
        roomName: $('place').textContent || '', nowMs: now,
        shardRace: isShardMode(), ballroomLighting: false, roundEnded: round.phase === 'results',
      })
      requestAnimationFrame(frame); return
    }
    if (link && link.status !== netStatus) {
      netStatus = link.status
      if (netStatus === 'closed') { modal('error', 'House unavailable', '<p id="problem"></p>' + button('quit', 'Back to title')); $('problem').textContent = link.error; return }
      if (netStatus === 'live') {
        const meNow = link.players.find(a => a.id === link!.me)
        if (meNow) yaw = meNow.yaw
        if (!netReady) {
          history.replaceState(null, '', location.pathname + '?manor=' + link.code)
          netReady = true
          if (!isShardMode()) announce('House ' + link.code + '  ·  Press P to invite friends', 6)
        }
      } else { $('arrival').hidden = false; $('arrival').textContent = netStatus === 'connecting' ? 'Joining the house…' : 'Reconnecting…'; arrival = true }
    }
    yaw += dt * (Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))) * (pos?.raised ? 1.26 : 2.22)
    bank += dt * HZ; while (bank >= 1) { tick(); bank-- }
    const p = pos
    if (p && (!link || link.status === 'live')) {
      if (arrival) { $('arrival').hidden = true; arrival = false; started = performance.now() }
      const shard = isShardMode()
      const aim = view.draw(
        p, agents, yaw, dt,
        keys.has('ShiftLeft') || keys.has('ShiftRight'),
        opts.reduced, round.open, round.looted, round.phase === 'playing',
        shard, round.shard?.shards ?? [], round.shard?.apertureGrowth ?? false,
        round.shard?.upstairsOpen ?? false
      )
      const id = roomId(p.x, p.y, p.z), onStairs = p.y > .001 && p.y < HEIGHT - .01
      const place = onStairs ? (p.x > 15 ? 'Service Stair' : 'Grand Stair') : rooms[id]
      const lock = document.pointerLockElement === canvas
      roundUI(p, now)
      renderFeed(now)
      const bots = agents.filter(a => a.bot).length
      const rank = touring() ? 0 : standings(agents, round.mode).findIndex(a => a.id === me) + 1
      const label = [place, round.phase, round.mode, bots, agents.length, p.score, p.hasCenter, p.fitted, p.carrying > 0, p.fit > 0, p.light > 0, rank, danger, p.immune > 0, Math.ceil(p.immune / HZ), p.raised, lock, now - started < 9000, now < portraitTimer ? message : '', !!link, opts.toggle].join('/')
      if (label !== stamp) {
        stamp = label
        $('storey').textContent = onStairs ? 'Between floors' : id >= 9 ? 'Upper floor' : 'Ground floor'
        const placeEl = $('place')
        if (place !== lastRoomShown) {
          lastRoomShown = place; placeEl.textContent = place
          placeEl.classList.remove('arrive'); void placeEl.offsetWidth; placeEl.classList.add('arrive')
        }
        $('crowd').textContent = link
          ? 'House ' + link.code + '  ·  ' + (agents.length - bots) + ' online' + (bots ? ' + ' + bots + ' bots' : '')
          : agents.length === 1 ? 'Free exploration' : 'You + ' + (agents.length - 1) + ' bots'
        if (shard) {
          if (!p.hasCenter) {
            $('portraitCount').textContent = ''
          } else if (p.fitted >= SHARD_SLOTS) {
            $('portraitCount').textContent = '3 / ' + SHARD_SLOTS + '  ·  Ballroom'
          } else {
            $('portraitCount').textContent = p.fitted + ' / ' + SHARD_SLOTS + (p.carrying > 0 ? '  +1' : '')
          }
        } else {
          $('portraitCount').textContent = touring() ? 'Bellweather Manor' : p.score + (p.score === 1 ? ' point' : ' points')
        }
        const rp = $('rankPill'), cr = $('crest')
        const lead = shard ? (rank === 1 && p.fitted > 0) : (rank === 1 && p.score > 0 && !touring())
        rp.textContent = touring() || !rank ? '' : (rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : rank + 'th') + ' / ' + agents.length
        rp.classList.toggle('lead', lead); cr.classList.toggle('lead', lead)
        $('notices').textContent = now < portraitTimer ? message : ''
        $('warning').textContent = danger ? 'In their mirror  ·  Move!' : p.immune ? 'Protected  ·  ' + Math.ceil(p.immune / HZ) + 's' : ''
        holder.classList.toggle('danger', danger)
        if (shard) {
          $('instruction').textContent = p.light > 0 ? 'Hold E  ·  Move to cancel'
            : p.fit > 0 ? 'Hold E  ·  Move to cancel'
              : p.raised ? 'Hold steady  ·  Move to cancel'
                : !p.hasCenter ? ''
                  : 'WASD  Move     Shift  Run     E  Pick up / Fit     Space  Frame     M  Map     P  Menu'
        } else {
          $('instruction').textContent = p.raised ? 'Hold steady  ·  Move to cancel' : now - started < 9000 ?
            'WASD  Move     Shift  Run     ' + (lock ? 'Mouse' : 'Right drag') + '  Look     ' + (agents.length > 1 ? 'Space  Frame     E  Use     J  Jump     ' : ' E  Use    J  Jump    [  ]  Visit rooms     ') + 'M  Map     P  Menu' :
            (lock ? '' : 'Right drag  Look     ') + (agents.length > 1 ? 'E  Use     J  Jump     Stand still + ' + (opts.toggle ? 'tap' : 'hold') + ' Space     Tab  Scores     ' : ' E  Use    J  Jump    [  ]  Visit rooms     ') + 'M  Map     P  Menu'
        }
      }
      const other = agents.find(v => v.id === aim?.target), mark = $('mark')
      const focus = other && aim ? view.focus(p, other, aim.via) : null
      mark.hidden = !focus || round.phase === 'results'; $('bead').hidden = !!focus || round.phase === 'results'
      mark.classList.toggle('mirror', !!aim && aim.via >= 0)
      if (focus && other && aim) {
        mark.style.transform = 'translate(' + Math.round(focus.x) + 'px,' + Math.round(focus.y) + 'px)'
        if (shard) {
          const wallBreak = aim.via >= 0 && round.shard?.damageRule === 'wall-breaks-fitted' && !other.carrying && other.fitted > 0
          const tag = other.light > 0 ? (wallBreak ? ' · Break & Stop!' : ' · Stop Ballroom!')
            : other.carrying > 0 ? ' · Knock loose'
              : wallBreak ? ' · Wall break'
                : aim.via >= 0 ? ' · Wall mirror' : ''
          $('aimlabel').textContent = other.name + tag
        } else {
          $('aimlabel').textContent = other.name + (aim.via >= 0 ? ' · Mirror +3' : '')
        }
        $('ret').style.setProperty('--lock', p.lock / HOLD * 360 + 'deg')
      }
      musicDirector.update(sound, {
        active: true,
        paused: panel.open && !link,
        lobby: round.phase === 'waiting',
        alone: agents.length <= 1,
        hasTargetInView: !!focus,
        raised: p.raised,
        locking: p.lock > 0,
        danger,
        caughtThisTick: caughtThisFrame,
        roomName: place,
        nowMs: now,
        shardRace: shard,
        ballroomLighting: shard && p.light > 0,
        roundEnded: round.phase === 'results',
      })
      caughtThisFrame = false
      $('ranking').hidden = !keys.has('Tab')
      if (keys.has('Tab')) {
        const board = standings(agents, round.mode)
        $('ranking').textContent = shard
          ? 'Shard Race  ·  Outer / ' + SHARD_SLOTS + '  ·  ♙ Bot\n' + board.map((a, i) => (i + 1) + '.  ' + a.name + (a.bot ? ' ♙' : '') + (a.id === me ? ' ◆' : '') + '    ' + (a.hasCenter ? a.fitted + '/' + SHARD_SLOTS : 'Empty')).join('\n')
          : 'Points  ·  ♙ House guest\n' + board.map((a, i) => (i + 1) + '.  ' + a.name + (a.bot ? ' ♙' : '') + (a.id === me ? ' ◆' : '') + '    ' + a.score).join('\n')
      }
      if (mapOpen) map(p)
    }
    requestAnimationFrame(frame)
  }

  Object.defineProperty(window, 'manorState', {
    value: () => ({
      active, mode: panelMode, gameMode: round.mode,
      round: { ...round, shard: round.shard ? { ...round.shard, shards: round.shard.shards.map(s => ({ ...s })) } : undefined },
      seats: agents.map(a => a.seat),
      me, place: $('place').textContent, people: agents.length, status: link?.status, code: link?.code,
      frames: view?.frames, draws: view?.gl.info.render.calls, tris: view?.gl.info.render.triangles,
      arm: view?.arm, mirrors: view?.mirrors.filter(m => m.visible).length, yaw,
      p: pos ? { ...pos } : null,
      agents: agents.map(a => ({ id: a.id, name: a.name, x: a.x, y: a.y, z: a.z, yaw: a.yaw, hasCenter: a.hasCenter, fitted: a.fitted, carrying: a.carrying, fit: a.fit, light: a.light, raised: a.raised, immune: a.immune, bot: a.bot })),
    })
  })

  Object.defineProperty(window, 'shardDev', {
    value: {
      get damageRule() { return round.shard?.damageRule ?? shardDamageRule },
      get apertureGrowth() { return round.shard?.apertureGrowth ?? shardApertureGrowth },
      get upstairsEnabled() { return round.shard?.upstairsEnabled ?? shardUpstairsEnabled },
      telemetry: () => ({ ...telemetry }),
      setDamageRule(rule: DamageRule) {
        shardDamageRule = rule === 'loose-only' ? 'loose-only' : 'wall-breaks-fitted'
        if (round.shard) round.shard.damageRule = shardDamageRule
      },
      setApertureGrowth(on: boolean) {
        shardApertureGrowth = !!on
        if (round.shard) round.shard.apertureGrowth = shardApertureGrowth
      },
      setUpstairsEnabled(on: boolean) {
        shardUpstairsEnabled = !!on
        if (round.shard) round.shard.upstairsEnabled = shardUpstairsEnabled
      },
      startShardRace(count = 4, rule?: DamageRule) {
        if (rule) shardDamageRule = rule
        if (active) quit()
        start(count, '', 'shard-race')
      },
      setCameraYaw(rad: number) { yaw = rad },
    }
  })
}
