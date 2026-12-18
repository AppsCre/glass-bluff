import * as T from 'three'
import { contact, visible, HOLD, SHARD_FULL_DEG, type Person } from '../../../../packages/manor/sim'
import { paint, glow } from '../materials'
import { CENTER_PIECE, SLOT_PIECES, type Pt } from './mirror-shape'

const fullTan = Math.tan(SHARD_FULL_DEG * Math.PI / 180)

// Magnified detail of the hand glass. Uses the exact same 1-center + 3-removable
// polygon partition as the 3D prop and HUD silhouette so empty areas, hairline
// joins, and one-piece breakaways match vertex-for-vertex.
export class Hand {
  private target = new T.WebGLRenderTarget(192, 192, { samples: 2 })
  private stage = new T.Scene()
  private blank = new T.Scene()
  private eye = new T.OrthographicCamera(-.62, .62, .62, -.62, .01, 10)
  private camera = new T.OrthographicCamera(0, 1, 1, 0, 0, 5)
  private circle = new T.Group()
  private painted=new Map<T.Mesh,T.Material|T.Material[]>()
  private face = new T.MeshBasicMaterial({ map: this.target.texture })
  private preview = this.face.clone()
  private rim = new T.RingGeometry(.92, .98, 96)
  private rimMat = new T.MeshBasicMaterial({ color: 0x8affeb })
  private flashMat = new T.MeshBasicMaterial({ color: 0xfff2c2, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })
  private slotMasks: T.Mesh[] = []
  private glassOutlines: T.Mesh[] = []
  private breakMeshes: T.Mesh[] = []
  private centerOutline: T.Mesh
  private froze = 0
  private selfStart = -10
  private selfUntil = 0
  private breakStart = -10
  private breakSlot = -1
  private last = 0
  private earned = 0
  private scalePop = 0
  private bankHit = false
  private ink = new T.Color(0x153343)
  private selfInk = new T.Color(0x1b3644)
  private old = new T.Color()
  private fwd = new T.Vector3()
  private ready = false
  constructor() {
    this.preview.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2(.5-position.x/.2475,.5+position.y/.3375);')
    }
    this.camera.position.z = 2
    const circle = this.circle
    const disk = new T.CircleGeometry(.844, 72)
    const uv = disk.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setX(j, 1 - uv.getX(j))
    circle.add(new T.Mesh(disk, this.face))

    const R = 160 // inner glass disk radius in 384px texture (160/192 ~= 0.833)
    const trace = (c: CanvasRenderingContext2D, pts: readonly Pt[]) => {
      c.beginPath()
      pts.forEach(([u, v], i) => {
        const x = u * R, y = -v * R
        if (i === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      })
      c.closePath()
    }

    // 1. Pure uninterrupted dark matte recessed masks for missing outer slots (0, 1, 2).
    // No white stroke on empty-to-empty joins so Starter (0/3) has clean, solid dark missing areas!
    for (const piece of SLOT_PIECES) {
      const tex = paint(384, 384, c => {
        c.translate(192, 192)
        c.save()
        c.beginPath(); c.arc(0, 0, R + 2, 0, Math.PI * 2); c.clip()
        trace(c, piece.points)
        const g = c.createRadialGradient(-24, -30, 14, 0, 0, R)
        g.addColorStop(0, '#362721')
        g.addColorStop(1, '#1d1412')
        c.fillStyle = g
        c.fill()
        // Slight overlap fill on seam so adjacent dark masks never show a 1px crack.
        c.strokeStyle = '#261b17'
        c.lineWidth = 2.0
        c.stroke()
        c.restore()
      })
      const m = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      )
      m.position.z = .024
      m.visible = false
      circle.add(m)
      this.slotMasks.push(m)
    }

    // 2. Crisp silver-white fractured glass bevel rim drawn ONLY on actual fitted glass pieces
    //    (center always + fitted outer slots). Creates delicate join hairlines between fitted pieces
    //    and crisp bright broken-glass catchlights wherever glass meets dark missing space!
    const makeGlassOutline = (pts: readonly Pt[], isCenter: boolean) => {
      const tex = paint(384, 384, c => {
        c.translate(192, 192)
        c.save()
        c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.clip()
        c.lineJoin = 'round'
        trace(c, pts)
        c.strokeStyle = '#140e0c99'
        c.lineWidth = isCenter ? 3.2 : 2.2
        c.stroke()
        c.strokeStyle = isCenter ? '#f4ffffe8' : '#e6fbffaa'
        c.lineWidth = isCenter ? 1.8 : 1.3
        c.stroke()
        c.restore()
      })
      const m = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      )
      m.position.z = .031
      m.visible = false
      circle.add(m)
      return m
    }
    this.centerOutline = makeGlassOutline(CENTER_PIECE.points, true)
    for (const piece of SLOT_PIECES) {
      this.glassOutlines.push(makeGlassOutline(piece.points, false))
    }

    // 3. Exact-shape breakaway glass shards (one per removable slot) that pull free from their exact gap!
    for (const piece of SLOT_PIECES) {
      const tex = paint(384, 384, c => {
        c.translate(192, 192)
        c.save()
        trace(c, piece.points)
        c.shadowColor = '#050304cc'
        c.shadowBlur = 12
        c.shadowOffsetX = 4
        c.shadowOffsetY = 6
        const g = c.createLinearGradient(-R, -R, R, R)
        g.addColorStop(0, '#f5ffff')
        g.addColorStop(.42, '#c8e4ea')
        g.addColorStop(.52, '#ffffff')
        g.addColorStop(1, '#8fb4be')
        c.fillStyle = g
        c.fill()
        c.shadowColor = 'transparent'
        c.strokeStyle = '#ffffff'
        c.lineWidth = 3.0
        c.stroke()
        c.restore()
      })
      const m = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      )
      m.position.z = .12
      m.visible = false
      circle.add(m)
      this.breakMeshes.push(m)
    }

    const rim = paint(384, 384, c => {
      c.translate(192, 192)
      for (const [r, w, col] of [[.99, 3, '#241020'], [.938, 18, '#784b2d'], [.966, 3, '#ffe5a7'], [.866, 14, '#d59546'], [.847, 4, '#ffeba6'], [.831, 4, '#201621']] as const) {
        c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r * 190, 0, Math.PI * 2); c.stroke()
      }
      c.save(); c.beginPath(); c.arc(0, 0, 158, 0, Math.PI * 2); c.clip()
      glow(c, -105, -120, 134, '#c2ffff66')
      const g = c.createLinearGradient(-144, -151, 117, 153); g.addColorStop(0, '#6ac0ff14'); g.addColorStop(.32, '#edffff38'); g.addColorStop(.33, '#e0ffff06'); g.addColorStop(.9, '#26daee08'); g.addColorStop(1, '#7acdde44')
      c.fillStyle = g; c.fillRect(-158, -158, 316, 316); c.restore()
      c.fillStyle = '#fff4c7'
      for (let i = 0; i < 32; i++) { c.rotate(Math.PI / 16); c.beginPath(); c.moveTo(-3, 168); c.lineTo(0, 162); c.lineTo(3, 168); c.lineTo(0, 172); c.fill() }
    })
    const art = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: rim, transparent: true }))
    art.position.z = .04; circle.add(art)
    this.rim.rotateZ(Math.PI / 2)
    const ring = new T.Mesh(this.rim, this.rimMat)
    ring.position.z = .09; circle.add(ring)
    const flashDisk = new T.Mesh(new T.CircleGeometry(.85, 48), this.flashMat)
    flashDisk.position.z = .08; circle.add(flashDisk)
    this.stage.add(circle); this.eye.layers.set(4)
  }
  triggerCatch(now: number, isBank: boolean) {
    this.bankHit = isBank
    this.froze = now + 1.45
  }
  triggerSelfReflection(now: number, playerId: number) {
    this.last = playerId
    this.selfStart = now
    this.selfUntil = now + 2.45
    this.scalePop = Math.max(this.scalePop, .25)
    this.ready = true
  }
  triggerBreakaway(now: number, slotIndex: number, playerId: number) {
    if (slotIndex < 0 || slotIndex >= 3) return
    this.last = playerId
    this.breakSlot = slotIndex
    this.breakStart = now
    this.scalePop = Math.max(this.scalePop, .92)
    this.ready = true
  }
  draw(
    gl: T.WebGLRenderer, scene: T.Scene, p: Person, people: Person[],
    rigs: Map<number, { root: T.Group }>, w: number, h: number, now: number,
    shardMode = false
  ) {
    if (p.id !== this.last || (!shardMode && p.score < this.earned)) this.reset(p)
    if (!shardMode && this.earned < p.score) {
      this.bankHit = p.score - this.earned >= 3
      this.froze = now + 1.45
      this.earned = p.score
    }
    const breakAge = now - this.breakStart
    const breaking = shardMode && this.breakSlot >= 0 && breakAge >= 0 && breakAge < 1.15
    const held = now < this.froze
    const selfAge = now - this.selfStart
    const selfReflecting = shardMode && !p.raised && !held && !breaking && now < this.selfUntil && p.hasCenter
    // Only the local mirror borrows the preview. Restore all materials
    // before changing actor, piece count or mode.
    for(const [m,mat] of this.painted)m.material=mat
    this.painted.clear()
    const want = p.raised || held || breaking || selfReflecting ? 1 : 0
    this.scalePop += (want - this.scalePop) * (breaking ? .42 : selfReflecting ? .24 : .28)
    if (this.scalePop < .02 && !want) { this.scalePop = 0; return }
    // In Shard Race, even if a rival drifts past the fitted glass into the dark backing
    // (dropping lock), still preview any visible rival within the outer brass oval so the
    // player can watch them slide behind the dark backing and feel why lock broke!
    let q = people.find(a => a.id === p.target)
    let via = p.via
    if (!q && shardMode && p.raised) {
      const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw)
      let bestU = 1.05
      for (const other of people) {
        if (other.id === p.id || other.immune || other.safe) continue
        const dx = other.x - p.x, dz = other.z - p.z
        const along = dx * sx + dz * sz
        if (along <= 0.2) continue
        const uAbs = Math.abs(-dx * sz + dz * sx) / (along * fullTan)
        if (uAbs < bestU && visible(p, other)) { bestU = uAbs; q = other; via = -1 }
      }
    }
    const root = q && rigs.get(q.id)?.root
    if (!held && p.raised) {
      gl.getClearColor(this.old); gl.setClearColor(this.ink); gl.setRenderTarget(this.target); gl.clear()
      if (q && root) {
        const a = via >= 0 ? contact(p, q, via) : p
        if (a) {
          const ang = Math.atan2(a.z - q.z, a.x - q.x), v = root.position
          // Shift the reflected portrait laterally by true signed angular error so
          // moving rivals visibly slide across the active glass and behind the dark backing!
          let uShift = 0
          if (shardMode) {
            const dest = via >= 0 ? a : q
            const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw)
            const dx = dest.x - p.x, dz = dest.z - p.z
            const along = Math.max(0.1, dx * sx + dz * sz)
            const signedRight = -dx * sz + dz * sx
            uShift = Math.max(-1.15, Math.min(1.15, signedRight / (along * fullTan)))
          }
          // Camera right axis is (sin(ang), 0, -cos(ang)); +right shifts into +u after UV mirror flip.
          const rx = Math.sin(ang) * uShift * .56
          const rz = -Math.cos(ang) * uShift * .56
          this.eye.position.set(v.x + Math.cos(ang) * 3 + rx, v.y + 1.57, v.z + Math.sin(ang) * 3 + rz)
          this.eye.lookAt(v.x + rx, v.y + 1.08, v.z + rz)
          root.traverse(obj => obj.layers.enable(4))
          gl.render(scene, this.eye)
          root.traverse(obj => obj.layers.disable(4))
        }
      }
      gl.setRenderTarget(null); gl.setClearColor(this.old); this.ready = true
    } else if (selfReflecting) {
      // First click of the starter center glass: reveal the player's own live
      // 3D porcelain face looking back through the newly seated center shard.
      gl.getClearColor(this.old); gl.setClearColor(this.selfInk); gl.setRenderTarget(this.target); gl.clear()
      const selfRoot = rigs.get(p.id)?.root
      if (selfRoot) {
        const v = selfRoot.position
        this.fwd.set(0, 0, 1).applyQuaternion(selfRoot.quaternion).normalize()
        this.eye.zoom = 1.24
        this.eye.updateProjectionMatrix()
        this.eye.position.set(v.x + this.fwd.x * 2.5, v.y + 1.48, v.z + this.fwd.z * 2.5)
        this.eye.lookAt(v.x, v.y + 1.18, v.z)
        const wasVis = selfRoot.visible
        selfRoot.visible = true
        selfRoot.traverse(obj => obj.layers.enable(4))
        gl.render(scene, this.eye)
        selfRoot.traverse(obj => obj.layers.disable(4))
        selfRoot.visible = wasVis
        this.eye.zoom = 1
        this.eye.updateProjectionMatrix()
      }
      gl.setRenderTarget(null); gl.setClearColor(this.old); this.ready = true
    } else if (breaking) {
      // Render an empty scene so the MSAA target resolves to bright reflective silver glass,
      // making the newly exposed dark matte gap pop unmistakably under the flying piece!
      gl.getClearColor(this.old); gl.setClearColor(0xa6cbd4); gl.setRenderTarget(this.target); gl.render(this.blank, this.eye)
      gl.setRenderTarget(null); gl.setClearColor(this.old); this.ready = true
    }
    // Finish rendering the portrait before sampling it on the hand mirror.
    if(held||selfReflecting||(p.raised&&p.target)){
      const owner=rigs.get(p.id)?.root
      for(const key of shardMode?[CENTER_PIECE,...SLOT_PIECES].map(x=>'mirror_'+x.id):['GlassOrigin_PlayableSilver']){
        const m=owner?.getObjectByName(key)
        if(!(m instanceof T.Mesh)||!m.visible||!m.parent?.visible||m.parent.name==='carried_shard')continue
        this.painted.set(m,m.material)
        m.material=m.parent.name.startsWith('fitted_')?this.preview:this.face
      }
    }
    if (!this.ready) return

    this.centerOutline.visible = shardMode
    for (let k = 0; k < 3; k++) {
      this.slotMasks[k].visible = shardMode && p.fitted <= k
      this.glassOutlines[k].visible = shardMode && p.fitted > k
      const bm = this.breakMeshes[k]
      if (breaking && k === this.breakSlot) {
        const t = breakAge / 1.15
        const ease = 1 - Math.pow(1 - t, 2.5)
        const out = SLOT_PIECES[k].outward
        bm.visible = true
        // Pull the exact matching piece cleanly outward past the brass rim (matching Panel 04!).
        bm.position.set(out[0] * .62 * ease, out[1] * .52 * ease, .12)
        bm.rotation.z = -.24 * ease * Math.sign(out[0] || 1)
        ;(bm.material as T.MeshBasicMaterial).opacity = t < .65 ? 1 : Math.max(0, 1 - (t - .65) / .35)
      } else {
        bm.visible = false
      }
    }

    const rem = held ? Math.max(0, (this.froze - now) / 1.45) : 0
    const selfFlash = selfReflecting && selfAge >= 0 && selfAge < .45 ? Math.pow(1 - selfAge / .45, 2.2) : 0
    const pulse = held ? 1 + .08 * Math.pow(rem, 2.4) : selfReflecting ? 1 + .05 * selfFlash : 1
    const baseR = selfReflecting ? Math.min(h * .138, w * .118) : Math.min(h * .112, w * .096)
    const r = baseR * this.scalePop * pulse
    this.circle.position.set(w - r * 1.52, r * 1.48 + Math.min(h * .15, 110), 0); this.circle.scale.set(r, r, 1)
    this.rimMat.color.setHex(breaking ? 0xffb366 : selfReflecting ? 0xffe494 : held ? (this.bankHit ? 0xffdf80 : 0x9affea) : (p.via >= 0 ? 0xffdc7a : 0x8affeb))
    this.flashMat.opacity = held ? Math.pow(rem, 5.5) * .62 : selfReflecting ? selfFlash * .55 : (breaking && breakAge < .2 ? (1 - breakAge / .2) * .35 : 0)
    this.rim.setDrawRange(0, (held || selfReflecting) ? 576 : breaking ? 0 : Math.ceil(96 * p.lock / HOLD) * 6)
    this.camera.right = w; this.camera.top = h; this.camera.updateProjectionMatrix()
    gl.autoClear = false; gl.clearDepth(); gl.render(this.stage, this.camera); gl.autoClear = true
  }
  reset(p: Person) { this.last = p.id; this.earned = p.score; this.ready = false; this.froze = 0; this.selfUntil = 0; this.breakSlot = -1; this.scalePop = 0; this.bankHit = false }
}
