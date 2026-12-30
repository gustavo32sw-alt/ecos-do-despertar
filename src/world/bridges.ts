/** Uma ponte em cada cruzamento de estrada e rio: de madeira, menos a de pedra ao norte de Valebruma. */
import * as THREE from 'three'
import { Sculpt, tube, v } from '../engine/sculpt.ts'
import { addBox } from './colliders.ts'
import { BRIDGES, bed, deckAt, type Bridge } from './layout.ts'
import { stoneMaterial } from './stone.ts'

const [WOOD, DARK, STONE, CAP] = [0x7b4f32, 0x553524, 0xa7a39b, 0x85827d]
const PLANKS = [0xa9774a, 0x9b6d44, 0xb08255]

/** No desenho, +z corre ao longo da ponte e `u` vai de -half a half. */
const deckLine = (b: Bridge, x: number, lift: number) =>
  Array.from({ length: 17 }, (_, i) => { const u = (i / 8 - 1) * b.half; return v(x, deckAt(b, u) + lift, u) })

function wooden(b: Bridge): THREE.Group {
  const s = new Sculpt()
  const count = Math.round((b.half * 2) / 0.55)
  const step = (b.half * 2) / count
  for (let i = 0; i < count; i++) {
    const u = -b.half + (i + 0.5) * step
    const slope = (deckAt(b, u + 0.1) - deckAt(b, u - 0.1)) / 0.2
    s.box(b.width + (i % 3) * 0.08, 0.16, step - 0.05, PLANKS[(i * 7) % 3], { at: [0, deckAt(b, u) - 0.05, u], rot: [-Math.atan(slope), 0, 0] })
  }
  const side = b.width / 2
  const posts = Math.round((b.half * 2) / 2.6)
  for (const x of [-side, side]) {
    s.add(tube(deckLine(b, x * 0.75, -0.32), Array(17).fill(0.2), 6), DARK)
    s.add(tube(deckLine(b, x, 1), Array(17).fill(0.1), 6), WOOD).add(tube(deckLine(b, x, 0.55), Array(17).fill(0.07), 6), WOOD)
    for (let i = 0; i <= posts; i++) {
      const u = (i / posts) * 2 * b.half - b.half
      s.box(0.24, 1.6, 0.24, DARK, { at: [x, deckAt(b, u) + 0.4, u] })
    }
  }
  // Estacas até o leito.
  for (const u of [-0.38, 0, 0.38].map((k) => k * b.half)) {
    const top = deckAt(b, u) - 0.3
    const foot = bed(b.x + b.dx * u, b.z + b.dz * u) - 1
    for (const x of [-side * 0.75, side * 0.75]) s.add(new THREE.CylinderGeometry(0.2, 0.24, top - foot, 7), DARK, { at: [x, (top + foot) / 2, u] })
    s.box(b.width, 0.26, 0.3, DARK, { at: [0, top - 0.2, u] })
  }
  return s.mesh()
}

function stone(b: Bridge): THREE.Group {
  const s = new Sculpt()
  // Perfil lateral (u, y) esticado na largura da ponte.
  const slab = (outline: THREE.Vector2[], width: number, x: number, color: number) =>
    s.add(new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2).rotateY(-Math.PI / 2), color, { at: [x, 0, 0] })
  const line = (lift: number) => deckLine(b, 0, lift).map((p) => new THREE.Vector2(p.z, p.y))
  const spring = bed(b.x, b.z) - 0.3
  const low = spring - 2
  const span = b.half * 0.55
  const arch = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI
    return new THREE.Vector2(Math.cos(a) * span, spring + Math.sin(a) * (deckAt(b, 0) - 0.7 - spring))
  })
  const at = (u: number, y: number) => new THREE.Vector2(u, y)
  slab([...line(0.03), at(b.half, low), at(span, low), ...arch, at(-span, low), at(-b.half, low)], b.width + 0.7, 0, STONE)
  for (const x of [-1, 1].map((k) => k * (b.width / 2 + 0.1))) {
    slab([...line(0.9), ...line(0).reverse()], 0.45, x, STONE)
    slab([...line(1.06), ...line(0.9).reverse()], 0.62, x, CAP)
    for (const u of [-b.half, b.half]) s.box(0.85, 2.4, 0.85, STONE, { at: [x, deckAt(b, u) + 0.3, u] }).box(1.05, 0.22, 1.05, CAP, { at: [x, deckAt(b, u) + 1.6, u] })
  }
  const mesh = s.mesh()
  ;(mesh.children[0] as THREE.Mesh).material = stoneMaterial(spring)
  return mesh
}

export function buildBridges(): THREE.Group {
  const group = new THREE.Group()
  for (const b of BRIDGES) {
    const turn = Math.atan2(b.dx, b.dz)
    const mesh = b.stone ? stone(b) : wooden(b)
    mesh.position.set(b.x, 0, b.z)
    mesh.rotation.y = turn
    group.add(mesh)
    // Os guarda-corpos também impedem subir na ponte pelo lado, vindo do leito.
    for (const k of [-1, 1]) {
      const x = k * (b.width / 2 + 0.1)
      addBox(b.x + x * b.dz, b.z - x * b.dx, 0.4, b.half * 2, turn, 1.1)
    }
  }
  return group
}
