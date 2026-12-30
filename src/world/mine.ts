import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { wanted, ways } from '../game/quests.ts'
import type { GameState } from '../game/state.ts'
import { Sculpt, glow, place, toon, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { MINE_PLAN, dungeonCells } from './dungeon.ts'
import { MINE_BOUNDS, PLACES, ROOMS, at, ceiling, height, mineEdge, noise, random, smoothstep, type Point } from './layout.ts'
import { MAP_SCALE } from './ground.ts'
import type { Spot } from './props.ts'
import { barriers, reserve } from './village.ts'

const WOOD = 0x7b4f32
const PLANK = 0xa9774a
const IRON = 0x4b5160
const ROCK = [0x8d8a96, 0x7a7786, 0x9a96a0]

/** Portas entre os setores: cada lado sabe onde o outro deixa o jogador. */
export const DOORS = {
  mouth: { outside: at(182.5, 211.6), inside: at(244.6, 214) },
  passage: { outside: at(25, 211.6), inside: at(316, 286) },
}

export function pickaxe(): THREE.Group {
  return new Sculpt(false)
    .add(tube([v(0, 0, -0.16), v(0, 0, 0.62)], [0.02, 0.024], 7), WOOD)
    .add(tube([v(0, -0.34, 0.5), v(0, -0.16, 0.6), v(0, 0, 0.63), v(0, 0.16, 0.6), v(0, 0.34, 0.5)], [0.006, 0.026, 0.036, 0.026, 0.006], 6), 0x8a93a3)
    .mesh()
}

export function paintMine(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = (MINE_BOUNDS.maxX - MINE_BOUNDS.minX) * MAP_SCALE
  canvas.height = (MINE_BOUNDS.maxZ - MINE_BOUNDS.minZ) * MAP_SCALE
  const c = canvas.getContext('2d')!
  for (let px = 0; px < canvas.width; px++)
    for (let py = 0; py < canvas.height; py++) {
      const edge = mineEdge(MINE_BOUNDS.minX + px / MAP_SCALE, MINE_BOUNDS.minZ + py / MAP_SCALE)
      c.fillStyle = edge < -0.5 ? '#a08a6c' : edge < 0 ? '#c9b48f' : edge < 1.4 ? '#4d4961' : '#2b2a3d'
      c.fillRect(px, py, 1, 1)
    }
  const plan = dungeonCells(MINE_PLAN.width, MINE_PLAN.height, MINE_PLAN.seed)
  for (let row = 0; row < MINE_PLAN.height; row++) for (let col = 0; col < MINE_PLAN.width; col++) {
    if (!plan[row * MINE_PLAN.width + col]) continue
    const x = ROOMS.chamber.x + col - 13
    const z = ROOMS.chamber.z + row - 13
    if (mineEdge(x, z) > -2 || Math.hypot(x - ROOMS.chamber.x, z - ROOMS.chamber.z) < 5) continue
    c.fillStyle = '#c4ad88'
    c.fillRect((x - MINE_BOUNDS.minX) * MAP_SCALE, (z - MINE_BOUNDS.minZ) * MAP_SCALE, MAP_SCALE, MAP_SCALE)
  }
  return canvas
}

/** Chão e teto em malhas facetadas que se cruzam dentro da parede: a rocha fecha sozinha. */
function cave(): THREE.Group {
  const step = 0.9
  const [nx, nz] = [Math.ceil((MINE_BOUNDS.maxX - MINE_BOUNDS.minX) / step), Math.ceil((MINE_BOUNDS.maxZ - MINE_BOUNDS.minZ) / step)]
  type Corner = { x: number; z: number; edge: number; low: number; high: number }
  const corners: Corner[] = []
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const [gx, gz] = [MINE_BOUNDS.minX + i * step, MINE_BOUNDS.minZ + j * step]
      const rough = smoothstep(-1.5, 0.5, mineEdge(gx, gz)) * 0.55
      const [x, z] = [gx + (noise(gx * 1.7, gz * 1.7) - 0.5) * rough, gz + (noise(gz * 1.7 + 9, gx * 1.7) - 0.5) * rough]
      const edge = mineEdge(x, z)
      corners.push({ x, z, edge, low: height(x, z), high: ceiling(x, z) })
    }
  const group = new THREE.Group()
  const color = new THREE.Color()
  const [earth, trodden, rock, dark] = [new THREE.Color(0x8f7a66), new THREE.Color(0xb39a78), new THREE.Color(0x77718a), new THREE.Color(0x5a5570)]
  for (const roof of [false, true]) {
    const [position, colors]: number[][] = [[], []]
    const triangle = (a: Corner, b: Corner, c: Corner) => {
      if (Math.min(a.edge, b.edge, c.edge) > 1.6) return
      const edge = (a.edge + b.edge + c.edge) / 3
      for (const p of roof ? [a, b, c] : [a, c, b]) position.push(p.x, roof ? p.high : p.low, p.z)
      const shade = 0.9 + noise(a.x * 3, a.z * 3) * 0.22
      if (roof) color.copy(dark)
      else color.copy(earth).lerp(trodden, smoothstep(-0.8, -2.4, edge) * 0.8).lerp(rock, smoothstep(-0.25, 0.25, edge))
      color.multiplyScalar(shade)
      for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b)
    }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * (nx + 1) + i
        const [a, b, c, d] = [corners[k], corners[k + 1], corners[k + nx + 1], corners[k + nx + 2]]
        triangle(a, b, c)
        triangle(b, d, c)
      }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, toon({ vertexColors: true }))
    mesh.receiveShadow = !roof
    group.add(mesh)
  }
  return group
}

const stand = (p: Point, turn = 0, lift = 0): THREE.Matrix4 => place({ at: [p.x, height(p.x, p.z) + lift, p.z], rot: [0, turn, 0] })
const put = (group: THREE.Object3D, p: Point, turn = 0, lift = 0): THREE.Object3D => {
  group.position.set(p.x, height(p.x, p.z) + lift, p.z)
  group.rotation.y = turn
  return group
}

function rails(s: Sculpt, points: Point[]): void {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    const turn = Math.atan2(b.x - a.x, b.z - a.z)
    for (let d = 0.35; d < length; d += 0.8) {
      const m = stand({ x: a.x + ((b.x - a.x) * d) / length, z: a.z + ((b.z - a.z) * d) / length }, turn)
      s.add(new THREE.BoxGeometry(1.5, 0.09, 0.24), WOOD, m.clone().multiply(place({ at: [0, 0.05, 0] })))
      for (const side of [-0.5, 0.5]) s.add(new THREE.BoxGeometry(0.08, 0.1, 0.84), 0x7f8796, m.clone().multiply(place({ at: [side, 0.13, 0] })))
    }
  }
}

function cart(ore: number): THREE.Group {
  const s = new Sculpt()
  s.box(1.15, 0.72, 1.7, 0x6d5a4c, { at: [0, 0.82, 0] }).box(1.3, 0.1, 1.86, IRON, { at: [0, 1.2, 0] }).box(1.22, 0.1, 1.76, IRON, { at: [0, 0.5, 0] })
  for (const x of [-0.52, 0.52]) for (const z of [-0.55, 0.55]) s.add(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 12), IRON, { at: [x, 0.32, z], rot: [0, 0, Math.PI / 2] })
  for (let i = 0; i < 7; i++) s.add(new THREE.IcosahedronGeometry(0.3, 0), i % 3 ? 0x6a6470 : ore, { at: [Math.cos(i * 2.4) * 0.3, 1.24, Math.sin(i * 2.4) * 0.5], rot: [i, i * 2, 0] })
  return s.mesh()
}

/** Símbolos das três inscrições, os mesmos que os selos das ruínas vão usar. */
export function glyph(kind: 'root' | 'flame' | 'star', material: THREE.Material): THREE.Group {
  const group = new THREE.Group()
  const bar = (x: number, y: number, w: number, h: number, turn = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), material)
    mesh.position.set(x, y, 0)
    mesh.rotation.z = turn
    group.add(mesh)
  }
  if (kind === 'root') {
    bar(0, 0.16, 0.09, 0.62)
    for (const side of [-1, 1]) { bar(side * 0.13, -0.18, 0.08, 0.42, side * 0.6); bar(side * 0.3, -0.4, 0.07, 0.24, side * 0.2) }
    bar(0, -0.3, 0.08, 0.36)
  } else if (kind === 'flame') {
    for (const side of [-1, 1]) { bar(side * 0.17, -0.18, 0.08, 0.46, side * -0.35); bar(side * 0.13, 0.2, 0.08, 0.48, side * 0.5) }
    bar(0, -0.38, 0.32, 0.08)
    bar(0, -0.12, 0.08, 0.26)
  } else for (let i = 0; i < 4; i++) bar(0, 0, i % 2 ? 0.07 : 0.1, i % 2 ? 0.56 : 0.98, (i * Math.PI) / 4)
  return group
}

/** Cristal facetado; o material precisa de `vertexColors`. */
export const shard = (h: number, r: number, material: THREE.Material) => {
  const top = h - r * 1.5
  const geometry = mergeGeometries([new THREE.CylinderGeometry(r, r * 0.72, top, 6).translate(0, top / 2, 0), new THREE.ConeGeometry(r, r * 1.5, 6).translate(0, h - r * 0.75, 0)]).toNonIndexed()
  // Cada face tem um tom fixo, mais claro na ponta: brilho próprio, mas com volume.
  const tones: number[] = []
  const y = geometry.attributes.position
  const n = geometry.attributes.normal
  for (let i = 0; i < y.count; i++) {
    const face = i - (i % 3)
    const angle = Math.atan2(n.getX(face) + n.getX(face + 1) + n.getX(face + 2), n.getZ(face) + n.getZ(face + 1) + n.getZ(face + 2))
    const tone = 0.42 + 0.36 * (0.5 + 0.5 * Math.sin(Math.round((angle * 3) / Math.PI) * 2.3 + 1)) + 0.4 * (y.getY(i) / h)
    tones.push(tone * 0.9, tone, tone)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3))
  return new THREE.Mesh(geometry, material)
}
/** Arco de pedra com a estrela no alto. */
export const arch = (runeGlow: THREE.Material) => {
  const s = new Sculpt()
  for (const side of [-1, 1]) s.box(1, 4, 1.1, 0x8f8ba0, { at: [side * 2, 1.9, 0] }).box(1.3, 0.5, 1.4, 0x77738a, { at: [side * 2, 0.2, 0] }).box(1.2, 0.4, 1.3, 0x77738a, { at: [side * 2, 3.7, 0] })
  s.box(5.6, 0.9, 1.2, 0x9a96aa, { at: [0, 4.3, 0] }).box(1, 1.2, 1.35, 0xa9a5b8, { at: [0, 4.4, 0] })
  const group = s.mesh()
  const mark = glyph('star', runeGlow)
  mark.position.set(0, 4.42, 0.72)
  mark.scale.setScalar(0.85)
  return group.add(mark)
}

export function buildMine() {
  const [outside, inside] = [new THREE.Group(), new THREE.Group()]
  const spots: Spot[] = []
  const rnd = random(31)
  const add = (where: THREE.Group, spot: Omit<Spot, 'position' | 'gone'>, p: Point, turn = 0, lift = 0) => {
    where.add(put(spot.mesh, p, turn, lift))
    spots.push({ ...spot, position: new THREE.Vector3(p.x, height(p.x, p.z), p.z), gone: 0 })
  }
  const nothing = () => new THREE.Object3D()
  const lampGlow = glow(0xffc266, 1.7)
  const runeGlow = glow(0x7fe9ff, 1.35)
  const crystalGlow = glow(0x59c4ff, 1.5)
  const lightstone = glow(0xb48bff, 1.35)
  crystalGlow.vertexColors = lightstone.vertexColors = true

  inside.add(cave())
  const wood = new Sculpt()
  const lamp = (where: THREE.Group, p: THREE.Vector3, light = 0) => {
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), lampGlow)
    flame.position.copy(p)
    where.add(flame)
    if (!light) return
    const point = new THREE.PointLight(0xffb463, light, 17, 1.5)
    point.position.copy(p).setY(p.y - 0.3)
    where.add(point)
  }

  // Escoras de madeira ao longo das galerias.
  const frame = (from: Point, to: Point, t: number, half: number, light = 0) => {
    const p = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }
    const turn = Math.atan2(to.x - from.x, to.z - from.z)
    const m = stand(p, turn)
    const tall = 3.5
    for (const side of [-1, 1]) {
      const foot = { x: p.x + Math.cos(turn) * side * half, z: p.z - Math.sin(turn) * side * half }
      wood.add(new THREE.BoxGeometry(0.36, tall + 1, 0.36), WOOD, m.clone().multiply(place({ at: [side * half, tall / 2 - 0.4, 0], rot: [0, 0, side * 0.05] })))
      wood.add(new THREE.BoxGeometry(0.2, 1.3, 0.2), PLANK, m.clone().multiply(place({ at: [side * (half - 0.45), tall - 0.45, 0], rot: [0, 0, side * -0.8] })))
      addCircle(foot.x, foot.z, 0.26)
    }
    wood.add(new THREE.BoxGeometry(half * 2 + 0.9, 0.4, 0.42), WOOD, m.clone().multiply(place({ at: [0, tall, 0] })))
    const hook = new THREE.Vector3(half - 0.75, tall - 0.75, 0.32).applyMatrix4(m)
    wood.add(new THREE.BoxGeometry(0.3, 0.07, 0.3), IRON, place({ at: [hook.x, hook.y + 0.2, hook.z] })).add(new THREE.BoxGeometry(0.3, 0.07, 0.3), IRON, place({ at: [hook.x, hook.y - 0.2, hook.z] }))
    lamp(inside, hook, light)
  }
  frame(ROOMS.mouth, ROOMS.gallery, 0.3, 3.15, 15)
  frame(ROOMS.gallery, ROOMS.branch, 0.5, 2.8)
  frame(ROOMS.gallery, ROOMS.branch, 0.68, 2.8, 24)
  frame(ROOMS.gallery, ROOMS.front, 0.43, 3.35, 30)
  frame(ROOMS.gallery, ROOMS.front, 0.62, 3.35, 24)
  frame(ROOMS.front, ROOMS.chamber, 0.32, 3.15, 26)
  rails(wood, [at(242.5, 213.6), at(256, 217), at(268, 221), at(281, 230), at(291, 235)])
  inside.add(wood.mesh())
  // rot-js desenha uma malha secundária de entulho na câmara, sem fechar o percurso da missão.
  const debrisPlan = dungeonCells(MINE_PLAN.width, MINE_PLAN.height, MINE_PLAN.seed)
  const debrisRnd = random(318254)
  const looseStone = new Sculpt(false)
  for (let row = 0; row < 27; row++) for (let col = 0; col < 27; col++) {
    if (!debrisPlan[row * 27 + col] || (row + col) % 3 || debrisRnd() > 0.55) continue
    const p = { x: ROOMS.chamber.x + col - 13, z: ROOMS.chamber.z + row - 13 }
    if (mineEdge(p.x, p.z) > -2 || Math.hypot(p.x - ROOMS.chamber.x, p.z - ROOMS.chamber.z) < 5) continue
    const size = 0.12 + debrisRnd() * 0.22
    looseStone.add(new THREE.IcosahedronGeometry(size, 0), ROCK[(debrisRnd() * ROCK.length) | 0], stand(p, debrisRnd() * 6, size * 0.35))
  }
  inside.add(looseStone.mesh(false))
  const wagon = at(272.5, 224.2)
  inside.add(put(cart(0x9a5a3c), wagon, 0.95, 0.1))
  addCircle(wagon.x, wagon.z, 1)
  const daylight = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), glow(0xfff1cf, 1.25))
  inside.add(put(daylight, at(240.7, 213.6), Math.PI / 2, 1.6))
  const day = new THREE.PointLight(0xfff0d0, 9, 15, 1.2)
  inside.add(put(day, at(241.6, 213.8), 0, 2.6))

  // Entulho solto junto das paredes.
  const debris = new Sculpt()
  for (let i = 0; i < 260; i++) {
    const p = { x: MINE_BOUNDS.minX + rnd() * 108, z: MINE_BOUNDS.minZ + rnd() * 106 }
    const edge = mineEdge(p.x, p.z)
    if (edge > 0.2 || edge < -1.1) continue
    const size = 0.16 + rnd() * rnd() * 0.75
    debris.add(new THREE.IcosahedronGeometry(size, 0), ROCK[(rnd() * 3) | 0], stand(p, rnd() * 6, size * 0.2).multiply(place({ scale: [1.2, 0.8, 1] })))
  }
  inside.add(debris.mesh())

  // Desabamento entre a frente de trabalho e a câmara.
  const block = at(303.2, 243.8)
  const collapse = new Sculpt()
  for (let i = 0; i < 26; i++) {
    const size = 0.75 + rnd() * 0.85
    collapse.add(new THREE.IcosahedronGeometry(size, 0), ROCK[(rnd() * 3) | 0], { at: [(rnd() - 0.5) * 7.4, rnd() * 4.4, (rnd() - 0.5) * 2.2], rot: [rnd() * 6, rnd() * 6, 0] })
  }
  collapse.add(tube([v(-3.2, 0.3, 1.6), v(2.4, 3.1, 1)], [0.2, 0.2], 6), WOOD).add(tube([v(3, 0.2, 1.9), v(-0.6, 2.3, 1.2)], [0.18, 0.18], 6), PLANK)
  const rubble = put(collapse.mesh(), block, -0.964)
  inside.add(rubble)
  const clearRubble = addBox(block.x, block.z, 9, 3, -0.964, 8)

  // Minério: ferro nas galerias, Pedraluz (violeta) mais no fundo. O azul é só da história.
  const vein = (iron: boolean) => {
    const s = new Sculpt()
    for (let i = 0; i < 4; i++) s.add(new THREE.IcosahedronGeometry(0.62 - i * 0.09, 0), iron ? [0x575361, 0x4b4855][i % 2] : [0x7d7694, 0x6c6584][i % 2], { at: [Math.cos(i * 2.2) * 0.42, 0.25 + i * 0.16, Math.sin(i * 2.2) * 0.36], rot: [i * 2, i, 0] })
    if (iron) for (let i = 0; i < 9; i++) s.add(new THREE.OctahedronGeometry(0.13 + rnd() * 0.07), i % 3 ? 0xc06a3a : 0xe9a56a, { at: [Math.cos(i * 0.7) * 0.68, 0.32 + (i % 4) * 0.24, Math.sin(i * 0.7) * 0.6], rot: [i, i, 0] })
    const group = s.mesh()
    if (!iron) for (let i = 0; i < 6; i++) {
      const one = shard(0.5 + rnd() * 0.5, 0.12 + rnd() * 0.05, lightstone)
      one.position.set(Math.cos(i * 1.05) * 0.4, 0.42, Math.sin(i * 1.05) * 0.36)
      one.rotation.set(Math.sin(i * 1.05) * 0.6, 0, -Math.cos(i * 1.05) * 0.6)
      group.add(one)
    }
    return group
  }
  const wall = (r: { x: number; z: number; r: number }, degrees: number): Point => ({ x: r.x + Math.cos((degrees * Math.PI) / 180) * (r.r - 1.5), z: r.z - Math.sin((degrees * Math.PI) / 180) * (r.r - 1.5) })
  const veins: [boolean, Point][] = [
    ...[-100, -60, -25, 150, 172].map((a): [boolean, Point] => [true, wall(ROOMS.gallery, a)]),
    ...[20, 160].map((a): [boolean, Point] => [true, wall(ROOMS.branch, a)]), ...[-80, -40, 120].map((a): [boolean, Point] => [true, wall(ROOMS.front, a)]),
    [false, wall(ROOMS.branch, 75)], [false, wall(ROOMS.front, 90)], ...[-70, -30, 10, 158, 192].map((a): [boolean, Point] => [false, wall(ROOMS.chamber, a)]),
  ]
  veins.forEach(([iron, p], i) => {
    add(inside, { id: `vein_${i}`, kind: 'gather', label: iron ? 'Minerar ferro' : 'Minerar Pedraluz', mesh: vein(iron), item: iron ? 'iron_ore' : 'pedraluz', regrow: 90, tool: true }, p, i)
  })

  // Câmara: o conjunto azul que responde, e as inscrições.
  const heart = new THREE.Group()
  for (let i = 0; i < 11; i++) {
    const far = i ? 0.8 + (i % 3) * 0.45 : 0
    const one = shard(i ? 1.3 + rnd() * 2.2 : 5.2, i ? 0.24 + rnd() * 0.2 : 0.75, crystalGlow)
    one.position.set(Math.cos(i * 2.4) * far, -0.2, Math.sin(i * 2.4) * far)
    one.rotation.set(Math.sin(i * 2.4) * far * 0.3, 0, -Math.cos(i * 2.4) * far * 0.3)
    heart.add(one)
  }
  const core = at(321, 253)
  inside.add(put(heart, core))
  addCircle(core.x, core.z, 2)
  const blue = new THREE.PointLight(0x59c4ff, 60, 26, 1.4)
  inside.add(put(blue, core, 0, 3.4))
  add(inside, { id: 'chamber_heart', kind: 'inspect', label: 'Observar os cristais', mesh: nothing(), text: 'Eles pulsam no mesmo ritmo do fragmento da floresta. No chão, dois pares de pegadas entram na luz e não saem.' }, { x: core.x - 1.4, z: core.z + 1.8 })

  const tablet = (kind: 'root' | 'flame') => {
    const group = new Sculpt().box(1.7, 2.7, 0.42, 0x8f8ba0, { at: [0, 1.15, 0], rot: [-0.06, 0, 0] }).box(2.1, 0.4, 0.8, 0x77738a, { at: [0, 0.1, 0] }).box(1.3, 1.6, 0.06, 0x56516b, { at: [0, 1.4, 0.21], rot: [-0.06, 0, 0] }).mesh()
    const mark = glyph(kind, runeGlow)
    mark.position.set(0, 1.42, 0.25)
    mark.rotation.x = -0.06
    return group.add(mark)
  }
  const slab = (kind: 'root' | 'flame', p: Point, turn: number, name: string, text: string) => {
    add(inside, { id: `rune_${kind}`, kind: 'inspect', label: `Ler a inscrição da ${name}`, mesh: tablet(kind), text }, p, turn)
    addCircle(p.x, p.z, 0.8)
  }
  slab('root', at(309, 263), 2.4, 'Raiz', '“Primeiro a Raiz: o que segura não se move.” O traço é fundo e muito mais velho que a vila.')
  slab('flame', at(328, 262), -2.4, 'Chama', '“Depois a Chama: o que move não se apaga.” A sua Essência esquenta quando você passa a mão.')

  // Porta antiga, no fim. As duas folhas descem quando as três inscrições foram lidas.
  const gateAt = at(316, 289.4)
  const voidMaterial = new THREE.MeshBasicMaterial({ color: 0x0f1220 })
  const beyond = (w: number, h: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.1, 0), voidMaterial)
  const gate = arch(runeGlow)
  const hollow = beyond(3.2, 4)
  hollow.position.z = -0.3
  const leaves = new Sculpt().box(1.52, 3.8, 0.4, 0x6f6a85, { at: [-0.78, 1.85, 0] }).box(1.52, 3.8, 0.4, 0x67627c, { at: [0.78, 1.85, 0] })
  for (const y of [0.7, 2, 3.3]) leaves.box(2.9, 0.16, 0.46, 0x56516b, { at: [0, y, 0] })
  const doorLeaves = leaves.mesh()
  gate.add(hollow, doorLeaves)
  inside.add(put(gate, gateAt, 0))
  addBox(gateAt.x, gateAt.z, 5.4, 1.2, 0, 5)
  const gateLight = new THREE.PointLight(0x7fe9ff, 9, 13, 1.2)
  inside.add(put(gateLight, at(316, 286.5), 0, 3))
  add(inside, { id: 'rune_star', kind: 'inspect', label: 'Ler a inscrição na porta antiga', mesh: nothing(), text: '“Por último a Estrela: o que não se apaga, guia.” Raiz, Chama, Estrela. Algo pesado se mexe atrás da porta.', only: (s) => !ways(s).passage }, at(316, 287.9))
  add(inside, { id: 'passage_in', kind: 'door', label: 'Seguir pela passagem antiga', mesh: nothing(), to: DOORS.passage.outside, yaw: 0, only: (s) => ways(s).passage }, at(316, 287.9))
  add(inside, { id: 'mine_exit', kind: 'door', label: 'Sair da mina', mesh: nothing(), to: DOORS.mouth.outside, yaw: -Math.PI / 2 }, at(242.6, 213.7))

  // Lado de fora: boca da mina, pátio e o arco onde a passagem termina.
  const front = at(187, 211.8)
  const mouth = new Sculpt()
  for (const side of [-1, 1]) mouth.box(0.55, 4.6, 0.55, WOOD, { at: [side * 2.3, 1.9, 0] }).box(0.3, 1.8, 0.3, PLANK, { at: [side * 1.6, 3.4, 0.05], rot: [0, 0, side * -0.8] })
  mouth.box(6, 0.6, 0.65, WOOD, { at: [0, 4.2, 0] }).box(2.9, 0.75, 0.14, PLANK, { at: [0, 4.95, 0.3] })
  for (let i = 0; i < 34; i++) {
    const angle = -0.35 + (i / 33) * (Math.PI + 0.7)
    const reach = 4 + (i % 3) * 1.1 + rnd() * 0.5
    const size = 1.2 + rnd() * 0.9
    mouth.add(new THREE.IcosahedronGeometry(size, 1), [0x9aa0a6, 0x868c94, 0xa9adb0][(rnd() * 3) | 0], { at: [Math.cos(angle) * reach, Math.sin(angle) * reach * 1.05 + 0.5, -0.9 - rnd() * 1.6], rot: [rnd() * 6, rnd() * 6, 0], scale: [1, 0.85, 1] })
  }
  const entrance = mouth.mesh()
  const black = beyond(5, 4.6)
  black.position.z = -0.5
  entrance.add(black)
  outside.add(put(entrance, front, -Math.PI / 2))
  addBox(front.x + 1.2, front.z, 13, 2.2, -Math.PI / 2, 8)
  add(outside, { id: 'mine_mouth', kind: 'door', label: 'Entrar na mina', mesh: nothing(), to: DOORS.mouth.inside, yaw: Math.PI / 2 }, at(185, 211.8))

  const yard = PLACES.mine_yard
  const old = new Sculpt()
  rails(old, [at(166, 207.5), at(176, 210), at(186.4, 211.8)])
  const lampAt = (p: Point) => {
    const m = stand(p)
    old.add(new THREE.BoxGeometry(0.2, 3.2, 0.2), WOOD, m.clone().multiply(place({ at: [0, 1.5, 0] }))).add(new THREE.BoxGeometry(0.9, 0.14, 0.14), WOOD, m.clone().multiply(place({ at: [0.35, 3, 0] })))
    old.add(new THREE.BoxGeometry(0.3, 0.07, 0.3), IRON, m.clone().multiply(place({ at: [0.7, 2.86, 0] })))
    lamp(outside, new THREE.Vector3(0.7, 2.64, 0).applyMatrix4(m))
    addCircle(p.x, p.z, 0.2)
  }
  lampAt(at(181.5, 206.5))
  lampAt(at(180.5, 217.5))
  const pile = (p: Point, count: number) => {
    for (let i = 0; i < count; i++) old.add(new THREE.IcosahedronGeometry(0.4 + rnd() * 0.5, 0), i % 4 ? ROCK[i % 3] : 0xc06a3a, stand({ x: p.x + (rnd() - 0.5) * 2.4, z: p.z + (rnd() - 0.5) * 2.4 }, i, rnd() * 0.5))
    addCircle(p.x, p.z, 1.5)
  }
  pile(at(166.5, 201.5), 14)
  pile(at(181, 220.5), 11)
  outside.add(old.mesh(), put(cart(0x9a5a3c), at(171.6, 208.9), 1.33, 0.1))
  addCircle(171.6, -208.9, 1)

  // Barracão com telhado caído.
  const shed = new Sculpt()
  shed.box(4.6, 2.6, 0.2, PLANK, { at: [0, 1.2, -1.7] }).box(0.2, 2.6, 3.4, 0x94683f, { at: [-2.2, 1.2, 0] }).box(4.9, 0.18, 2.3, 0x6d7f5a, { at: [0, 2.7, -0.85], rot: [0.3, 0, 0] }).box(3.4, 0.18, 1.9, 0x7c8f66, { at: [0.9, 1.3, 1.1], rot: [0.95, 0.1, 0.12] })
  for (const [x, z] of [[2.2, -1.6], [2.2, 1.5], [-2.2, 1.6]]) shed.box(0.26, 2.7, 0.26, WOOD, { at: [x, 1.2, z] })
  shed.box(0.9, 0.9, 0.9, PLANK, { at: [-1.3, 0.4, -0.9] }).box(0.7, 0.7, 0.7, 0x94683f, { at: [-0.4, 0.3, -1.1], rot: [0, 0.4, 0] })
  const shedAt = at(168.5, 220.6)
  outside.add(put(shed.mesh(), shedAt, 0.35))
  addBox(shedAt.x, shedAt.z, 4.8, 3.6, 0.35, 2.8)

  const exit = arch(runeGlow)
  const shade = beyond(3.2, 4)
  shade.position.z = -0.3
  const stones = new Sculpt()
  for (let i = 0; i < 12; i++) stones.add(new THREE.IcosahedronGeometry(1.1 + rnd() * 0.7, 1), ROCK[(rnd() * 3) | 0], { at: [(i / 11 - 0.5) * 8, 0.6 + Math.sin((i / 11) * Math.PI) * 3.4, -1.5 - rnd()], rot: [rnd() * 6, rnd() * 6, 0] })
  exit.add(shade, stones.mesh())
  const exitAt = at(25, 215)
  outside.add(put(exit, exitAt, 0))
  addBox(exitAt.x, exitAt.z - 0.8, 8, 2.6, 0, 5)
  reserve(exitAt, 5)
  reserve(front, 8)
  reserve(yard, 12)
  add(outside, { id: 'passage_out', kind: 'door', label: 'Entrar na passagem antiga', mesh: nothing(), to: DOORS.passage.inside, yaw: Math.PI, only: (s) => ways(s).passage }, at(25, 213.4))
  add(outside, { id: 'passage_shut', kind: 'inspect', label: 'Olhar o arco', mesh: nothing(), text: 'Um arco de pedra fechado por dentro. No alto, uma estrela de quatro pontas, apagada.', only: (s) => !ways(s).passage }, at(25, 213.4))

  // Ferramentas de Bento.
  const tool = (where: THREE.Group, id: string, label: string, item: Spot['item'], mesh: THREE.Object3D, p: Point, turn: number, lift: number) => {
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), glow(0xffd873, 1.6))
    spark.position.y = 1.1
    add(where, { id, kind: 'gather', label, item, mesh: new THREE.Group().add(mesh, spark), only: (s) => wanted(s, `pick:${id}`) }, p, turn, lift)
  }
  const axe = pickaxe()
  axe.rotation.set(-1.15, 0, 0.3)
  axe.position.y = 0.3
  tool(outside, 'tool_pick', 'Pegar a picareta', 'pickaxe', axe, at(173.5, 218.5), 0.6, 0)
  const lantern = new Sculpt(false).add(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 8), IRON, { at: [0, 0.05, 0] }).add(new THREE.CylinderGeometry(0.1, 0.17, 0.12, 8), IRON, { at: [0, 0.47, 0] }).add(new THREE.TorusGeometry(0.12, 0.016, 5, 12, Math.PI), IRON, { at: [0, 0.52, 0] }).mesh()
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 8).translate(0, 0.25, 0), lampGlow)
  tool(inside, 'tool_lamp', 'Pegar o lampião', 'miner_lamp', new THREE.Group().add(lantern, wick), at(268.5, 228.4), 0, 0)
  const sledge = new Sculpt(false).add(tube([v(0, 0.1, -0.5), v(0, 0.16, 0.45)], [0.026, 0.028], 6), WOOD).box(0.34, 0.18, 0.18, 0x6d7687, { at: [0, 0.16, 0.45] }).mesh()
  tool(inside, 'tool_hammer', 'Pegar a marreta', 'miner_hammer', sledge, at(258.6, 252.6), 1, 0)

  inside.visible = false
  return {
    outside, inside, spots,
    /** Põe barreiras e porta no ponto em que a história está; diz se algo se abriu dentro da mina. */
    open(state: GameState): boolean {
      const way = ways(state)
      const opened = (way.deep && !!rubble.parent) || (way.passage && doorLeaves.visible)
      if (way.mine) {
        barriers.get('mine_trail')?.()
        barriers.delete('mine_trail')
      }
      if (way.deep && rubble.parent) {
        inside.remove(rubble)
        clearRubble()
      }
      doorLeaves.visible = !way.passage
      return opened
    },
    animate(time: number) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.2)
      crystalGlow.color.setRGB(0.1, 0.55, 1).multiplyScalar(1.15 + pulse * 0.6)
      blue.intensity = 48 + pulse * 26
      runeGlow.color.setRGB(0.42, 0.92, 1).multiplyScalar(1.1 + 0.35 * Math.sin(time * 1.3))
      for (const s of spots) if (s.id.startsWith('tool_')) {
        const spark = s.mesh.children[1]
        spark.position.y = 1.1 + Math.sin(time * 2.4) * 0.08
        spark.rotation.y = time * 2
      }
    },
  }
}
