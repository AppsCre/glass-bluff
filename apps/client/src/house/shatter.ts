import * as T from 'three'

// Porcelain debris and glaze sparks. Two instanced pools, so any number of bursts costs two draws.
export type BurstKind = 'double' | 'bluff' | 'fade' | 'portrait' | 'win' | 'gilded'
const { sin, cos, random, PI } = Math
const spread = (k: number) => (random() - .5) * k

type Bit = {
  x: number, y: number, z: number, vx: number, vy: number, vz: number
  rx: number, ry: number, rz: number, wx: number, wy: number, wz: number
  age: number, life: number, floor: number, size: number, gravity: number, drag: number
}

class Pool {
  mesh: T.InstancedMesh
  private bits: (Bit | null)[]
  private next = 0
  private live = 0
  private dummy = new T.Object3D()
  constructor(geometry: T.BufferGeometry, material: T.Material, private size: number) {
    this.mesh = new T.InstancedMesh(geometry, material, size)
    this.mesh.frustumCulled = false
    this.mesh.layers.mask = 13
    this.bits = Array(size).fill(null)
    this.dummy.scale.setScalar(0)
    this.dummy.updateMatrix()
    const white = new T.Color(1, 1, 1)
    for (let i = 0; i < size; i++) { this.mesh.setMatrixAt(i, this.dummy.matrix); this.mesh.setColorAt(i, white) }
    this.mesh.visible = false
  }
  add(bit: Bit, color: T.Color) {
    const i = this.next
    this.next = (this.next + 1) % this.size
    if (!this.bits[i]) this.live++
    this.bits[i] = bit
    this.mesh.setColorAt(i, color)
    this.mesh.instanceColor!.needsUpdate = true
    this.mesh.visible = true
  }
  update(dt: number, time: number) {
    if (!this.live) return
    const d = this.dummy
    for (let i = 0; i < this.size; i++) {
      const b = this.bits[i]
      if (!b) continue
      b.age += dt
      if (b.age >= b.life) {
        this.bits[i] = null
        this.live--
        d.scale.setScalar(0)
      } else {
        const k = Math.exp(-b.drag * dt)
        b.vx *= k; b.vz *= k
        b.vy = b.vy * k - b.gravity * dt
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
        if (b.y < b.floor) {
          b.y = b.floor
          b.vy = Math.abs(b.vy) > .7 ? -b.vy * .34 : 0
          b.vx *= .55; b.vz *= .55; b.wx *= .5; b.wy *= .5; b.wz *= .5
          if (!b.vy) { b.rx = PI / 2; b.wx = b.wz = 0 }
        }
        b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt
        d.position.set(b.x + (b.drag > 1 ? sin(time * 5 + i) * .004 : 0), b.y, b.z)
        d.rotation.set(b.rx, b.ry, b.rz)
        d.scale.setScalar(b.size * Math.min(1, (b.life - b.age) / (b.life * .28)))
      }
      d.updateMatrix()
      this.mesh.setMatrixAt(i, d.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    if (!this.live) this.mesh.visible = false
  }
  clear() {
    this.dummy.scale.setScalar(0)
    this.dummy.updateMatrix()
    for (let i = 0; i < this.size; i++) { this.bits[i] = null; this.mesh.setMatrixAt(i, this.dummy.matrix) }
    this.mesh.instanceMatrix.needsUpdate = true
    this.live = 0
    this.mesh.visible = false
  }
}

// A curved, irregular chip of glazed china.
function chip() {
  const g = new T.BufferGeometry()
  const a = [-.9, -.55, 0], b = [.85, -.4, .05], c = [.15, 1, -.04], d = [0, .02, .3]
  g.setAttribute('position', new T.Float32BufferAttribute([a, c, b, a, b, d, b, c, d, c, a, d].flat(), 3))
  g.computeVertexNormals()
  return g
}

const color = (r: number, g: number, b: number) => new T.Color(r, g, b)
const china = [new T.Color(0xf6efe0), new T.Color(0xf6efe0), new T.Color(0xeadfce), new T.Color(0x6f98ad), new T.Color(0xd8ae5a)]
const gold = [color(3.2, 2.35, .9), color(2.7, 1.9, .55), color(3, 2.8, 2)]
const aqua = [color(.9, 2.6, 2.5), color(2.2, 2.7, 2.6)]
const festive = [...gold, color(2.4, .8, 1.2), color(.7, 2.2, 2.6), color(2.6, 2.6, 2.4)]
const pick = <V>(list: V[]) => list[Math.floor(random() * list.length)]

export class Shatter {
  private china: Pool
  private spark: Pool
  private time = 0
  constructor(scene: T.Scene) {
    this.china = new Pool(chip(), new T.MeshStandardMaterial({ roughness: .2, metalness: .12, side: T.DoubleSide, emissive: 0x1a1512 }), 360)
    const flake = new T.OctahedronGeometry(1, 0).scale(1, 1.7, .25)
    this.spark = new Pool(flake, new T.MeshBasicMaterial({ transparent: true, opacity: .92, depthWrite: false, blending: T.AdditiveBlending }), 520)
    scene.add(this.china.mesh, this.spark.mesh)
  }
  private bit(x: number, y: number, z: number, floor: number, size: number, life: number, v: [number, number, number], gravity = 7.5, drag = .35): Bit {
    return {
      x, y, z, vx: v[0], vy: v[1], vz: v[2], rx: random() * 6, ry: random() * 6, rz: random() * 6,
      wx: spread(14), wy: spread(14), wz: spread(14), age: 0, life, floor: floor + .012, size, gravity, drag
    }
  }
  // (x, y, z) is the guest's feet.
  burst(kind: BurstKind, x: number, y: number, z: number, reduced = false) {
    const scale = reduced ? .35 : 1
    const ring = (n: number, pool: Pool, colors: T.Color[], h0: number, h: number, out: number, up: number, size: number, life: number, gravity: number, drag: number) => {
      for (let i = 0; i < n * scale; i++) {
        const a = random() * PI * 2, r = random() * .22, s = out * (.35 + random() * .65)
        pool.add(this.bit(x + cos(a) * r, y + h0 + random() * h, z + sin(a) * r, y, size * (.55 + random() * .9), life * (.7 + random() * .6),
          [cos(a) * s, up * (.3 + random()), sin(a) * s], gravity, drag), pick(colors))
      }
    }
    if (kind === 'double') {
      // The whole porcelain guest comes apart.
      ring(96, this.china, china, .1, 1.55, 2.6, 2.2, .075, 3.4, 8.5, .3)
      ring(42, this.spark, gold, .3, 1.3, 3.2, 2.4, .022, 1.1, 4, .8)
    } else if (kind === 'portrait') {
      ring(16, this.spark, aqua, 1, .35, 2.1, 1.4, .028, .75, 5, 1)
    } else if (kind === 'bluff') {
      ring(30, this.spark, aqua, .05, 1.5, 1.1, .5, .022, .75, -.4, 2.4)
    } else if (kind === 'fade') {
      ring(26, this.china, china, .1, 1.4, .7, .3, .04, 1.6, 6, .5)
      ring(20, this.spark, aqua, .1, 1.4, .8, .8, .018, .9, 1, 2)
    } else if (kind === 'gilded') {
      ring(46, this.spark, gold, .1, .9, 2.2, 3, .03, 1.5, 5, .9)
    } else {
      ring(130, this.spark, festive, 1.4, 1, 3.4, 4.2, .022, 4.2, 3.2, 1.5)
      ring(80, this.spark, festive, 2.8, .9, 2.2, 1.4, .018, 4.6, 1.4, 1.8)
    }
  }
  update(dt: number) {
    this.time += dt
    this.china.update(dt, this.time)
    this.spark.update(dt, this.time)
  }
  clear() {
    this.china.clear()
    this.spark.clear()
  }
}
