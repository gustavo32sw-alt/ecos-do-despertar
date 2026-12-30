import * as THREE from 'three'
import { Sculpt, glow, place, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { PLACES, at, height, random, type Point } from './layout.ts'

const C = {
  plaster: 0xf3e3c3, plasterWarm: 0xecd0a4, wood: 0x7b4f32, woodDark: 0x553524, plank: 0xa9774a, stone: 0xa7a39b, stoneDark: 0x85827d,
  roof: [0x3d8b69, 0x46997a, 0x35795f], iron: 0x4b5160, gold: 0xe7b94c, glass: 0xffe39a, cloth: 0xf4ead2, red: 0xc9503f, blue: 0x3f78b5,
}
/** Barreiras que a história retira, por lugar. */
export const barriers = new Map<string, () => void>()
/** Outros cenários também reservam espaço, para árvores e grama não nascerem dentro. */
export const reserve = (place: Point, r: number) => void footprints.push({ x: place.x, z: place.z, r })
const footprints: { x: number; z: number; r: number }[] = []
export const occupied = (x: number, z: number, margin: number) => footprints.some((f) => Math.hypot(x - f.x, z - f.z) < f.r + margin)

const rnd = random(77)
const lanternSpots: THREE.Vector3[] = []
const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)]

function set(group: THREE.Object3D, spot: Point, turn = 0): THREE.Object3D {
  group.position.set(spot.x, height(spot.x, spot.z), spot.z)
  group.rotation.y = turn
  return group
}
const local = (spot: Point, turn: number, x: number, z: number): Point => ({
  x: spot.x + x * Math.cos(turn) + z * Math.sin(turn),
  z: spot.z - x * Math.sin(turn) + z * Math.cos(turn),
})

function gable(w: number, h: number, d: number): THREE.BufferGeometry {
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)])
  return new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)
}

function roof(s: Sculpt, w: number, h: number, d: number, y: number, colors = C.roof): void {
  const rows = 6
  const slope = Math.atan2(h, w / 2)
  const length = Math.hypot(h, w / 2) + 0.95
  for (const side of [-1, 1])
    for (let i = 0; i < rows; i++) {
      const t = ((i + 0.5) / rows) * length
      const flare = i === rows - 1 ? 0.2 : i === rows - 2 ? 0.08 : 0
      const tiles = Math.round(d / 1.15)
      for (let k = 0; k < tiles; k++) {
        const width = (d + 1.3) / tiles
        s.box(length / rows + 0.24, 0.17, width - 0.035, pick(colors), {
          at: [side * Math.cos(slope) * t, y + h + 0.14 - Math.sin(slope) * t + flare * 0.7, -(d + 1.3) / 2 + (k + 0.5) * width],
          rot: [(rnd() - 0.5) * 0.03, 0, -side * (slope - 0.13 - flare)],
        })
      }
    }
  s.add(tube([v(0, y + h + 0.24, -d / 2 - 0.85), v(0, y + h + 0.24, d / 2 + 0.85)], [0.2, 0.2], 7), C.wood)
  for (const end of [-1, 1])
    for (const side of [-1, 1])
      s.box(length - 0.2, 0.26, 0.17, C.wood, {
        at: [side * Math.cos(slope) * (length / 2 - 0.1), y + h - 0.12 - Math.sin(slope) * (length / 2 - 0.1), end * (d / 2 + 0.55)],
        rot: [0, 0, -side * slope],
      })
}

function windowAt(s: Sculpt, x: number, y: number, z: number, turn = 0, flowers = true): void {
  const m = place({ at: [x, y, z], rot: [0, turn, 0] })
  const put = (w: number, h: number, d: number, color: number, px: number, py: number, pz: number) =>
    s.add(new THREE.BoxGeometry(w, h, d), color, m.clone().multiply(place({ at: [px, py, pz] })))
  put(0.95, 1.1, 0.06, C.glass, 0, 0, 0.02)
  put(0.09, 1.1, 0.12, C.wood, 0, 0, 0.04)
  put(0.95, 0.09, 0.12, C.wood, 0, 0.1, 0.04)
  for (const side of [-1, 1]) {
    put(0.14, 1.34, 0.2, C.wood, side * 0.54, 0, 0.04)
    put(0.42, 1.16, 0.09, 0x4f8f86, side * 0.86, 0, 0.07)
  }
  put(1.26, 0.14, 0.24, C.wood, 0, 0.62, 0.05)
  put(1.36, 0.16, 0.34, C.wood, 0, -0.64, 0.1)
  if (!flowers) return
  put(1.2, 0.24, 0.3, C.plank, 0, -0.5, 0.26)
  for (let i = 0; i < 7; i++)
    s.add(new THREE.IcosahedronGeometry(0.13, 0), i % 2 ? 0x5da04a : pick([0xff8fb0, 0xffd45e, 0xffffff, 0xe85f55]), m.clone().multiply(place({ at: [-0.5 + i * 0.166, -0.31 + rnd() * 0.08, 0.28 + rnd() * 0.08] })))
}

function door(s: Sculpt, x: number, z: number, wide = 1.3): void {
  s.box(wide + 0.4, 2.7, 0.2, C.woodDark, { at: [x, 1.75, z] })
  for (let i = 0; i < 4; i++) s.box(wide / 4 - 0.03, 2.3, 0.14, i % 2 ? 0x9a5f38 : 0x8a5331, { at: [x - wide / 2 + (i + 0.5) * (wide / 4), 1.6, z + 0.1] })
  for (const y of [0.95, 2.25]) s.box(wide - 0.06, 0.12, 0.08, C.iron, { at: [x, y, z + 0.18] })
  s.add(new THREE.SphereGeometry(0.075, 8, 6), C.gold, { at: [x + wide * 0.36, 1.55, z + 0.22] })
  s.box(wide + 1, 0.22, 1.1, C.stone, { at: [x, 0.3, z + 0.6] }).box(wide + 1.5, 0.2, 1.7, C.stoneDark, { at: [x, 0.08, z + 0.8] })
}

type House = { w: number; d: number; h: number; wall?: number; roofs?: number[]; chimney?: boolean; sign?: 'mug' | 'shield' | 'book'; doorX?: number; porch?: boolean }
function house(o: House): Sculpt {
  const s = new Sculpt()
  const { w, d, h, wall = C.plaster } = o
  const base = 0.55
  s.box(w + 0.36, base + 1.2, d + 0.36, C.stone, { at: [0, base / 2 - 0.6, 0] })
  for (let i = 0; i < 34; i++) {
    const front = i % 2 === 0
    const along = (rnd() - 0.5) * (front ? w : d)
    const side = rnd() < 0.5 ? -1 : 1
    s.box(0.5 + rnd() * 0.4, 0.24 + rnd() * 0.14, 0.12, pick([C.stoneDark, 0xb9b4a9, 0x96928c]), {
      at: front ? [along, 0.08 + rnd() * 0.38, side * (d / 2 + 0.2)] : [side * (w / 2 + 0.2), 0.08 + rnd() * 0.38, along],
      rot: [0, front ? 0 : Math.PI / 2, 0],
    })
  }
  s.box(w, h, d, wall, { at: [0, base + h / 2, 0] })
  const rise = w * 0.62
  s.add(gable(w, rise, d), wall, { at: [0, base + h, 0] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(0.34, h, 0.34, C.wood, { at: [x * w / 2, base + h / 2, z * d / 2] })
  for (const z of [-1, 1]) {
    for (const y of [0.12, h - 0.06]) s.box(w + 0.42, 0.28, 0.3, C.wood, { at: [0, base + y, z * d / 2] })
    s.box(0.24, rise - 0.3, 0.2, C.wood, { at: [0, base + h + rise / 2 - 0.2, z * (d / 2 + 0.02)] })
    s.box(w * 0.56, 0.22, 0.2, C.wood, { at: [0, base + h + rise * 0.42, z * (d / 2 + 0.03)] })
    for (const x of [-1, 1]) {
      s.box(0.2, h * 0.5, 0.18, C.wood, { at: [x * (w / 2 - 0.62), base + h * 0.72, z * (d / 2 + 0.02)], rot: [0, 0, x * 0.62 * -1] })
      s.box(0.2, rise * 0.42, 0.16, C.wood, { at: [x * w * 0.13, base + h + rise * 0.2, z * (d / 2 + 0.04)], rot: [0, 0, x * 0.5] })
    }
  }
  for (const x of [-1, 1]) {
    for (const y of [0.12, h - 0.06]) s.box(0.3, 0.28, d + 0.3, C.wood, { at: [x * w / 2, base + y, 0] })
    s.box(0.22, h, 0.24, C.wood, { at: [x * w / 2, base + h / 2, 0] })
    for (const z of [-1, 1]) windowAt(s, x * (w / 2 + 0.02), base + h * 0.55, (z * d) / 4, (x * Math.PI) / 2)
  }
  const doorX = o.doorX ?? 0
  door(s, doorX, d / 2 + 0.1)
  for (const x of [-1, 1]) if (Math.abs(x * w * 0.32 - doorX) > 1.6) windowAt(s, x * w * 0.32, base + h * 0.55, d / 2 + 0.03)
  windowAt(s, 0, base + h + rise * 0.24, d / 2 + 0.1, 0, false)
  roof(s, w, rise, d, base + h, o.roofs)
  if (o.chimney !== false) {
    s.box(0.95, rise + 1.7, 0.95, C.stoneDark, { at: [w * 0.27, base + h + rise * 0.5 + 0.35, -d * 0.22] })
    s.box(1.2, 0.26, 1.2, C.stone, { at: [w * 0.27, base + h + rise + 1.2, -d * 0.22] })
  }
  if (o.porch) {
    const reach = 2.3
    for (const x of [-1, 1]) s.box(0.24, 2.7, 0.24, C.wood, { at: [doorX + x * 1.7, 1.35, d / 2 + reach] })
    for (let i = 0; i < 5; i++) s.box(4.3, 0.14, 0.62, pick(C.roof), { at: [doorX, 3.22 - i * 0.15, d / 2 + 0.25 + i * 0.52], rot: [0.32, 0, 0] })
  }
  if (o.sign) {
    const x = doorX + 1.7
    s.box(0.12, 0.12, 1.25, C.iron, { at: [x, 3.1, d / 2 + 0.6] })
    s.box(0.12, 0.95, 0.95, C.woodDark, { at: [x, 2.45, d / 2 + 0.75] }).box(0.16, 0.78, 0.78, 0xd9b57e, { at: [x, 2.45, d / 2 + 0.75] })
    if (o.sign === 'mug') s.add(new THREE.CylinderGeometry(0.17, 0.2, 0.4, 8), C.gold, { at: [x, 2.42, d / 2 + 0.7], scale: [1.2, 1, 1] }).add(new THREE.TorusGeometry(0.12, 0.035, 6, 10), C.gold, { at: [x, 2.43, d / 2 + 0.94], rot: [0, Math.PI / 2, 0], scale: [1, 1, 2] })
    if (o.sign === 'shield') s.add(new THREE.CylinderGeometry(0.27, 0.05, 0.22, 5), C.blue, { at: [x, 2.45, d / 2 + 0.75], rot: [0, 0, Math.PI / 2] })
    if (o.sign === 'book') s.box(0.24, 0.42, 0.5, 0x7a55b0, { at: [x, 2.45, d / 2 + 0.75] }).box(0.26, 0.34, 0.06, C.gold, { at: [x, 2.45, d / 2 + 0.75] })
  }
  return s
}

function putHouse(world: THREE.Group, spot: Point, turn: number, options: House): void {
  world.add(set(house(options).mesh(), spot, turn))
  addBox(spot.x, spot.z, options.w + 0.4, options.d + 0.4, turn, options.h + options.w * 0.45, options.h)
  footprints.push({ ...spot, r: Math.hypot(options.w, options.d) / 2 + 1 })
  const lamp = local(spot, turn, (options.doorX ?? 0) - 1.35, options.d / 2 + 0.45)
  lanternSpots.push(v(lamp.x, height(spot.x, spot.z) + 2.75, lamp.z))
}

function barrel(s: Sculpt, x: number, z: number, scale = 1): void {
  s.add(tube([v(x, 0, z), v(x, 0.45 * scale, z), v(x, 0.95 * scale, z)], [0.3 * scale, 0.4 * scale, 0.31 * scale], 10), C.plank)
  for (const y of [0.2, 0.72]) s.add(new THREE.TorusGeometry(0.37 * scale, 0.035, 5, 12), C.iron, { at: [x, y * scale, z], rot: [Math.PI / 2, 0, 0] })
}
function crate(s: Sculpt, x: number, z: number, size = 0.8, y = 0, turn = 0): void {
  s.box(size, size, size, C.plank, { at: [x, y + size / 2, z], rot: [0, turn, 0] })
  for (const k of [-1, 1]) s.box(size * 1.05, 0.1, size * 1.05, C.wood, { at: [x, y + size / 2 + k * (size / 2 - 0.05), z], rot: [0, turn, 0] })
}
function fence(world: THREE.Group, points: Point[]): void {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
    const turn = Math.atan2(-(b.z - a.z), b.x - a.x)
    const s = new Sculpt()
    const posts = Math.max(2, Math.round(length / 2) + 1)
    for (let k = 0; k < posts; k++) s.box(0.17, 1.35, 0.17, C.wood, { at: [-length / 2 + (k * length) / (posts - 1), 0.45, 0], rot: [0, rnd() * 0.3, 0] })
    for (const y of [0.45, 0.85]) s.box(length, 0.13, 0.08, C.plank, { at: [0, y, 0.05], rot: [0, 0, (rnd() - 0.5) * 0.01] })
    world.add(set(s.mesh(), middle, turn))
    addBox(middle.x, middle.z, length, 0.25, turn, 1)
  }
}

export function signpost(texts: number): THREE.Group {
  const s = new Sculpt()
  s.add(tube([v(0, -0.4, 0), v(0, 2.5, 0)], [0.13, 0.1], 7), C.wood)
  for (let i = 0; i < texts; i++) {
    const side = i % 2 ? -1 : 1
    s.box(1.15, 0.32, 0.1, C.plank, { at: [side * 0.42, 2.1 - i * 0.42, 0.1], rot: [0, side * 0.2, 0.03 * side] })
    s.add(new THREE.ConeGeometry(0.23, 0.3, 4), C.plank, { at: [side * 1.1, 2.1 - i * 0.42 + 0.015, 0.1 - 0.13], rot: [0, side * 0.2, (-side * Math.PI) / 2], scale: [1, 1, 0.3] })
  }
  return s.mesh()
}

function lampPost(world: THREE.Group, spot: Point): void {
  const s = new Sculpt()
  s.box(0.5, 0.4, 0.5, C.stoneDark, { at: [0, 0.1, 0] })
  s.add(tube([v(0, 0, 0), v(0, 2.9, 0)], [0.11, 0.08], 7), C.woodDark)
  s.box(0.9, 0.1, 0.1, C.woodDark, { at: [0.35, 2.85, 0] })
  world.add(set(s.mesh(), spot))
  addCircle(spot.x, spot.z, 0.28)
  lanternSpots.push(v(spot.x + 0.7, height(spot.x, spot.z) + 2.45, spot.z))
}

export function buildVillage(): THREE.Group {
  const world = new THREE.Group()
  const { tavern, forge, guild, market, training, stable, eldric_home, garden, gate_north } = PLACES

  putHouse(world, tavern, Math.PI, { w: 11, d: 9, h: 3.9, wall: C.plasterWarm, sign: 'mug', porch: true })
  putHouse(world, guild, 0, { w: 10, d: 8, h: 4.2, sign: 'shield', roofs: [0x3f78a5, 0x4a86b3, 0x356991] })
  putHouse(world, eldric_home, 0, { w: 7.5, d: 7, h: 5, sign: 'book', roofs: [0x6a55a5, 0x7864b5, 0x5b4892] })
  putHouse(world, stable, Math.atan2(6, -10), { w: 9, d: 8, h: 2.9, wall: 0xb58457, chimney: false })
  const homes: [number, number, number, number][] = [[-14, 50, 0.3, 7], [50, 58, -0.6, 7.5], [64, -46, -2.4, 7], [-24, -60, 2.7, 7.4], [26, -58, -2.9, 6.8], [-46, 72, 0.5, 6.6], [84, -10, -1.7, 6.6], [-86, -18, 1.4, 6.8]]
  for (const [e, n, turn, size] of homes) putHouse(world, at(e, n), turn, { w: size, d: size * 0.95, h: 3.1 + rnd() * 0.6, wall: pick([C.plaster, C.plasterWarm, 0xe9dccb]) })

  // Ferraria: oficina aberta, com telhado sobre pilares, forno, bigorna e bancada.
  const smithy = new Sculpt()
  smithy.box(11, 1.4, 8, C.stoneDark, { at: [0, -0.67, 0] }).box(11, 3.4, 0.6, C.stone, { at: [0, 1.8, -3.7] }).box(0.6, 3.4, 7.6, C.stone, { at: [-5.2, 1.8, 0] })
  for (let i = 0; i < 30; i++) smithy.box(0.7, 0.32, 0.1, pick([C.stoneDark, 0xb9b4a9]), { at: [-4.8 + rnd() * 9.6, 0.5 + rnd() * 2.8, -3.38] })
  for (const x of [-5, 0, 5]) smithy.box(0.4, 3.5, 0.4, C.wood, { at: [x, 1.8, 3.6] })
  smithy.box(0.4, 3.5, 0.4, C.wood, { at: [5, 1.8, -3.4] }).box(11.4, 0.36, 0.4, C.wood, { at: [0, 3.5, 3.6] }).box(0.4, 0.36, 7.6, C.wood, { at: [5, 3.5, 0] })
  roof(smithy, 11, 3.4, 8, 3.6, [0x8d4f3d, 0x9c5a45, 0x7d4436])
  smithy.add(gable(10.6, 3.2, 0.3), C.plank, { at: [0, 3.6, 3.7] }).add(gable(10.6, 3.2, 0.3), C.plank, { at: [0, 3.6, -3.7] })
  smithy.box(2.6, 1.5, 1.9, C.stoneDark, { at: [-3.4, 0.9, -2.3] }).box(2.2, 6.6, 1.3, C.stone, { at: [-3.4, 4.2, -2.7] }).box(1.3, 0.5, 0.4, 0x33231f, { at: [-3.4, 1.9, -1.9] })
  smithy.box(0.9, 0.6, 0.6, C.woodDark, { at: [0.6, 0.45, 0.6] }).box(0.5, 0.35, 0.42, C.iron, { at: [0.6, 0.9, 0.6] }).box(1.25, 0.26, 0.5, C.iron, { at: [0.6, 1.18, 0.6] })
  smithy.add(new THREE.ConeGeometry(0.2, 0.6, 7), C.iron, { at: [-0.3, 1.18, 0.6], rot: [0, 0, Math.PI / 2] })
  smithy.box(3, 0.16, 1, C.plank, { at: [3, 1.1, -2.6] })
  for (const x of [1.7, 4.3]) smithy.box(0.16, 1, 0.8, C.wood, { at: [x, 0.6, -2.6] })
  for (let i = 0; i < 4; i++) smithy.box(0.1, 1.2, 0.05, 0xc7d2dc, { at: [2 + i * 0.6, 2.4, -3.35] }).box(0.34, 0.08, 0.1, C.gold, { at: [2 + i * 0.6, 1.8, -3.33] })
  barrel(smithy, 4.2, 2.6)
  crate(smithy, -4.2, 2.5, 0.9, 0.15, 0.2)
  world.add(set(smithy.mesh(), forge, Math.PI))
  footprints.push({ ...forge, r: 8 })
  const forgeBox = (x: number, z: number, w: number, d: number, h: number) => {
    const p = local(forge, Math.PI, x, z)
    addBox(p.x, p.z, w, d, Math.PI, h)
  }
  forgeBox(0, -3.7, 11, 0.7, 4)
  forgeBox(-5.2, 0, 0.7, 7.6, 4)
  forgeBox(-3.4, -2.4, 2.7, 2.2, 6)
  forgeBox(0.6, 0.6, 1.3, 0.7, 1)
  forgeBox(3, -2.6, 3, 1, 1)
  for (const [x, z] of [[-5, 3.6], [0, 3.6], [5, 3.6], [5, -3.4], [4.2, 2.6], [-4.2, 2.5]]) {
    const p = local(forge, Math.PI, x, z)
    addCircle(p.x, p.z, 0.42)
  }
  const embers = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.34, 0.5), glow(0xff7a2a, 2.6))
  const emberSpot = local(forge, Math.PI, -3.4, -1.85)
  embers.position.set(emberSpot.x, height(forge.x, forge.z) + 1.87, emberSpot.z)
  world.add(embers)

  // Poço
  const well = new Sculpt()
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 12; i++) {
      const a = ((i + (row % 2) / 2) / 12) * 6.283
      well.box(0.78, 0.33, 0.42, pick([C.stone, 0xb9b4a9, C.stoneDark]), { at: [Math.cos(a) * 1.4, 0.16 + row * 0.34, Math.sin(a) * 1.4], rot: [0, -a + Math.PI / 2, 0] })
    }
  well.add(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 20), 0x3c86b8, { at: [0, 0.72, 0] })
  for (const x of [-1, 1]) well.box(0.22, 2.7, 0.22, C.wood, { at: [x * 1.35, 1.6, 0] })
  well.add(tube([v(-1.5, 2.3, 0), v(1.5, 2.3, 0)], [0.12, 0.12], 7), C.woodDark).box(0.05, 0.9, 0.05, 0xd8c49a, { at: [0, 1.85, 0] })
  well.add(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 8), C.plank, { at: [0, 1.32, 0] })
  roof(well, 2.4, 1.1, 2.4, 2.8)
  world.add(set(well.mesh(), at(0, 0), 0.4))
  addCircle(0, 0, 1.75)
  footprints.push({ x: 0, z: 0, r: 15 })

  // Lotes vazios
  for (let i = 0; i < 3; i++) {
    const spot = { x: market.x - 7 + i * 7, z: market.z - 1 }
    const s = new Sculpt()
    s.box(3.6, 0.16, 1.3, C.plank, { at: [0, 1, 0.5] }).box(3.4, 0.85, 0.1, C.wood, { at: [0, 0.5, 1.05] })
    for (const x of [-1.8, 1.8]) for (const z of [-1, 1.1]) s.box(0.16, z > 0 ? 2.6 : 3, 0.16, C.wood, { at: [x, z > 0 ? 1.2 : 1.4, z] })
    const stripe = [C.red, C.blue, 0x5a9a56][i]
    for (let k = 0; k < 8; k++) s.box(0.52, 0.08, 2.9, k % 2 ? stripe : C.cloth, { at: [-1.82 + k * 0.52, 2.72, 0.1], rot: [0.17, 0, 0] })
    for (let k = 0; k < 8; k++) s.box(0.5, 0.34, 0.06, k % 2 ? stripe : C.cloth, { at: [-1.82 + k * 0.52, 2.32, 1.52] })
    world.add(set(s.mesh(), spot))
    addBox(spot.x, spot.z + 0.5, 3.8, 1.5, 0, 1.1)
    footprints.push({ ...spot, r: 3 })
  }

  // Campo de treino, hortas, estábulo
  const corral = (center: Point, w: number, d: number, open: number): void => {
    const [x0, x1, z0, z1] = [center.x - w / 2, center.x + w / 2, center.z - d / 2, center.z + d / 2]
    fence(world, [{ x: x0, z: center.z + open }, { x: x0, z: z1 }, { x: x1, z: z1 }, { x: x1, z: z0 }, { x: x0, z: z0 }, { x: x0, z: center.z - open }])
    footprints.push({ ...center, r: Math.max(w, d) / 2 })
  }
  corral(training, 18, 16, 2.5)
  const [gx, gz] = [garden.x, garden.z]
  fence(world, [{ x: gx + 9, z: gz + 2 }, { x: gx + 9, z: gz + 9 }, { x: gx - 10, z: gz + 9 }, { x: gx - 10, z: gz - 10 }, { x: gx + 9, z: gz - 10 }, { x: gx + 9, z: gz - 2 }])
  footprints.push({ ...garden, r: 11 })
  const crops = new Sculpt()
  for (let row = 0; row < 6; row++)
    for (let i = 0; i < 9; i++) {
      const [x, z] = [-82 + 0.9 + i * 1.65 - gx, -13 + 0.85 + row * 2.6 - gz]
      if (row % 3 === 0) {
        for (let k = 0; k < 5; k++) crops.add(new THREE.SphereGeometry(0.24, 7, 5), k ? 0x79b84e : 0xa8d66b, { at: [x + Math.cos(k * 1.57) * (k ? 0.18 : 0), 0.2, z + Math.sin(k * 1.57) * (k ? 0.18 : 0)], scale: [1, 0.8, 1] })
      } else if (row % 3 === 1) {
        crops.add(new THREE.SphereGeometry(0.3, 9, 7), 0xe8872e, { at: [x, 0.2, z], scale: [1, 0.75, 1] }).box(0.07, 0.2, 0.07, 0x5f8f3a, { at: [x, 0.46, z] })
      }
    }
  world.add(set(crops.mesh(), garden))

  const hay = new Sculpt()
  for (const [x, y, z, r] of [[0, 0.5, 0, 0], [1.3, 0.5, 0.2, 0.2], [0.6, 1.4, 0.1, 0.6]]) hay.box(1.2, 0.9, 0.9, 0xe2bd5c, { at: [x, y, z], rot: [0, r, 0] }).box(0.1, 0.94, 0.94, C.wood, { at: [x, y, z], rot: [0, r, 0] })
  world.add(set(hay.mesh(), at(-61, -50), 0.4))
  addCircle(-60.4, 50, 1.3)

  // Caravana de chegada
  const wagon = new Sculpt()
  wagon.box(2.3, 0.7, 4.2, C.plank, { at: [0, 1.25, 0] }).box(2.5, 0.16, 4.4, C.wood, { at: [0, 1.62, 0] })
  wagon.add(new THREE.CylinderGeometry(1.32, 1.32, 4.1, 14, 1, false, -Math.PI / 2, Math.PI), C.cloth, { at: [0, 1.7, 0], rot: [Math.PI / 2, 0, Math.PI], scale: [1, 1, 1.15] })
  for (const z of [-2, 0, 2]) wagon.add(new THREE.TorusGeometry(1.36, 0.06, 5, 14, Math.PI), 0x4f8f6d, { at: [0, 1.7, z], scale: [1, 1.15, 1] })
  for (const x of [-1.32, 1.32])
    for (const z of [-1.4, 1.4]) {
      wagon.add(new THREE.TorusGeometry(0.72, 0.1, 6, 16), C.woodDark, { at: [x, 0.8, z], rot: [0, Math.PI / 2, 0] }).add(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 8), C.iron, { at: [x, 0.8, z], rot: [0, 0, Math.PI / 2] })
      for (let k = 0; k < 4; k++) wagon.box(0.08, 1.4, 0.1, C.wood, { at: [x, 0.8, z], rot: [(k * Math.PI) / 4, 0, 0] })
    }
  wagon.box(0.14, 0.14, 2.6, C.wood, { at: [-0.6, 0.9, 3.2], rot: [0.14, 0, 0] }).box(0.14, 0.14, 2.6, C.wood, { at: [0.6, 0.9, 3.2], rot: [0.14, 0, 0] })
  const wagonMesh = wagon.mesh()
  for (const [e, n, turn] of [[7.5, -89, 2.7], [-8, -84, 0.35]]) {
    const spot = at(e, n)
    world.add(set(wagonMesh.clone(), spot, turn))
    addBox(spot.x, spot.z, 3, 4.6, turn, 2.6)
    footprints.push({ ...spot, r: 4 })
  }
  const cargo = new Sculpt()
  crate(cargo, 0, 0, 0.9)
  crate(cargo, 1, 0.3, 0.7, 0, 0.4)
  crate(cargo, 0.2, 0.1, 0.6, 0.9, 0.3)
  barrel(cargo, -0.9, 0.5)
  const cargoMesh = cargo.mesh()
  for (const [e, n] of [[10.5, -84], [-26, -14.5], [21, 28]]) {
    world.add(set(cargoMesh.clone(), at(e, n), e))
    addCircle(e, -n, 1.35)
    footprints.push({ x: e, z: -n, r: 1.6 })
  }

  // Portão da floresta
  const gate = new Sculpt()
  for (const x of [-4.2, 4.2]) {
    gate.box(2, 6.2, 2, C.stone, { at: [x, 2.4, 0] }).box(2.4, 0.4, 2.4, C.stoneDark, { at: [x, 5.6, 0] })
    for (let i = 0; i < 26; i++) gate.box(0.65, 0.3, 0.1, pick([C.stoneDark, 0xbab5aa]), { at: [x - 0.6 + rnd() * 1.2, 0.3 + rnd() * 5, rnd() < 0.5 ? 1.02 : -1.02] })
    gate.add(new THREE.ConeGeometry(2, 2.2, 4), C.roof[0], { at: [x, 6.9, 0], rot: [0, Math.PI / 4, 0] }).add(new THREE.SphereGeometry(0.18, 8, 6), C.gold, { at: [x, 8.05, 0] })
    gate.box(0.9, 2.2, 0.06, C.blue, { at: [x, 3.6, 1.06] }).box(0.5, 0.5, 0.08, C.gold, { at: [x, 3.8, 1.08], rot: [0, 0, 0.785] })
    for (let i = 0; i < 16; i++) gate.add(new THREE.CylinderGeometry(0.3, 0.32, 3.6 + rnd() * 0.5, 7), pick([C.wood, C.plank, 0x8f6040]), { at: [Math.sign(x) * (5.6 + i * 0.6), 1.3, 0] }).add(new THREE.ConeGeometry(0.31, 0.6, 7), C.wood, { at: [Math.sign(x) * (5.6 + i * 0.6), 3.5, 0] })
  }
  gate.box(7, 0.6, 0.8, C.wood, { at: [0, 5, 0] }).box(7, 0.4, 0.6, C.woodDark, { at: [0, 4.3, 0] })
  gate.box(3, 1, 0.16, C.plank, { at: [0, 4.65, 0.45] })
  const gateTurn = Math.atan2(9, -24)
  world.add(set(gate.mesh(), gate_north, gateTurn))
  for (const side of [-1, 1]) {
    const tower = local(gate_north, gateTurn, side * 4.2, 0)
    addBox(tower.x, tower.z, 2.2, 2.2, gateTurn, 6)
    const wall = local(gate_north, gateTurn, side * 10.1, 0)
    addBox(wall.x, wall.z, 9.8, 0.8, gateTurn, 3.6)
    footprints.push({ ...wall, r: 5.2 })
  }
  footprints.push({ ...gate_north, r: 5 })

  for (const [e, n] of [[4.5, -76], [-5, -48], [4.6, -24], [-12, 11.5], [12.5, -11.5], [15, 52], [-12, -13], [24, 80], [-44, 21], [50, 14], [-54, -22]]) lampPost(world, at(e, n))

  const lantern = new Sculpt().box(0.36, 0.08, 0.36, C.iron, { at: [0, 0.27, 0] }).box(0.32, 0.07, 0.32, C.iron, { at: [0, -0.24, 0] }).add(new THREE.ConeGeometry(0.27, 0.2, 4), C.iron, { at: [0, 0.4, 0], rot: [0, 0.785, 0] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) lantern.box(0.04, 0.5, 0.04, C.iron, { at: [x * 0.14, 0, z * 0.14] })
  const cage = new THREE.InstancedMesh(lantern.geometry(), new THREE.MeshToonMaterial({ vertexColors: true }), lanternSpots.length)
  const flame = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.4, 0.24), glow(0xffb84d, 1.9), lanternSpots.length)
  lanternSpots.forEach((spot, i) => {
    const m = new THREE.Matrix4().setPosition(spot)
    cage.setMatrixAt(i, m)
    flame.setMatrixAt(i, m)
  })
  world.add(cage, flame)

  // Placas e barreiras honestas nas trilhas das próximas etapas
  const forkSign = set(signpost(3), at(63.5, 160.5), 0.4)
  world.add(forkSign)
  addCircle(63.5, -160.5, 0.35)
  for (const [id, turn] of [['mine_trail', -1.42], ['ruins_trail', 0.927]] as const) {
    // O entulho das ruínas fica na garganta da escadaria, onde não dá para contornar.
    const place = id === 'ruins_trail' ? at(5.5, 219.4) : PLACES[id]
    const s = new Sculpt()
    for (let i = 0; i < 8; i++) {
      const size = 0.8 + rnd() * 1.1
      s.add(new THREE.IcosahedronGeometry(size, 1), pick([0x9aa0a6, 0x868c94, 0xa9adb0]), { at: [-4.2 + i * 1.2, size * 0.3, (rnd() - 0.5) * 1.2], rot: [rnd() * 3, rnd() * 3, 0], scale: [1, 0.8, 1] })
    }
    s.add(tube([v(-4.5, 1.4, 0.6), v(4.5, 1, 0.3)], [0.28, 0.22], 7), C.wood)
    const rubble = set(s.mesh(), place, turn)
    world.add(rubble)
    const clear = addBox(place.x, place.z, 11, 1.6, turn, 1.5)
    barriers.set(id, () => { world.remove(rubble); clear() })
    footprints.push({ ...place, r: 5 })
  }
  return world
}
