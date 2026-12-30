import * as THREE from 'three'
import { wanted, ways } from '../game/quests.ts'
import type { GameState } from '../game/state.ts'
import { Sculpt, glow, place, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { MARKET, MARKET_MOUTH, at, height, random, type Point } from './layout.ts'
import type { Spot } from './props.ts'
import { reserve } from './village.ts'

const [DARK, WOOD, PLANK, IRON] = [0x3b2c3a, 0x5a3d33, 0x7d5a48, 0x3a3d4c]
const CLOTH = [0x4a3a6b, 0x3a2f58, 0x5c4580, 0x2f4a5c]
const LEAVES = [0x3f6b43, 0x4d7d49, 0x35593d]

const length = Math.hypot(MARKET.x - MARKET_MOUTH.x, MARKET.z - MARKET_MOUTH.z)
const along = (d: number, side = 0): Point => {
  const [dx, dz] = [(MARKET.x - MARKET_MOUTH.x) / length, (MARKET.z - MARKET_MOUTH.z) / length]
  return { x: MARKET_MOUTH.x + dx * d - dz * side, z: MARKET_MOUTH.z + dz * d + dx * side }
}
const inward = Math.atan2(MARKET.x - MARKET_MOUTH.x, MARKET.z - MARKET_MOUTH.z)
/** Ponto em volta do centro: 0 = fundo do mercado, de frente para quem chega. */
const around = (turn: number, r: number): Point => ({ x: MARKET.x + Math.sin(inward + turn) * r, z: MARKET.z + Math.cos(inward + turn) * r })

/** Atrás da própria banca, virado para a entrada. */
export const VAREK = { place: around(0, 7.35), yaw: inward + Math.PI }

export function buildMarket() {
  const group = new THREE.Group()
  const spots: Spot[] = []
  const rnd = random(83)
  const [violet, teal, warm] = [glow(0x8a4dff, 1.2), glow(0x3fc9bd, 1.2), glow(0xffa347, 1.2)]
  const add = (object: THREE.Object3D, p: Point, turn = 0, lift = 0) => {
    object.position.set(p.x, height(p.x, p.z) + lift, p.z)
    object.rotation.y = turn
    group.add(object)
    return object
  }
  const spot = (id: string, label: string, p: Point, text: string, only: Spot['only'], mesh: THREE.Object3D = new THREE.Object3D()) =>
    spots.push({ id, kind: 'inspect', label, text, only, mesh, position: v(p.x, height(p.x, p.z), p.z), gone: 0 })

  reserve(MARKET, MARKET.r - 0.5)
  for (let d = 2; d < length; d += 3) reserve(along(d), 2)

  // A hera: pedras dos lados ficam; a cortina de folhas sai quando o rumor é seguido.
  const doorAt = along(4.6)
  const doorTurn = inward
  const rocks = new Sculpt()
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) rocks.add(new THREE.IcosahedronGeometry(1.25 + rnd() * 0.7, 1), [0x868c94, 0x9aa0a6, 0x79808a][i % 3], { at: [k * (2.5 + i * 0.85), 0.5 + rnd() * 1.9 - i * 0.2, (rnd() - 0.5) * 0.9], rot: [rnd() * 3, rnd() * 3, 0], scale: [1, 1.15, 0.85] })
  rocks.add(tube([v(-3.6, 2.7, 0), v(-1.2, 3.6, 0.1), v(1.3, 3.55, -0.1), v(3.6, 2.6, 0)], [0.36, 0.3, 0.3, 0.38], 7), 0x5f4a35)
  add(rocks.mesh(), doorAt, doorTurn)
  for (const k of [-1, 1]) { const p = along(4.6, k * 4.1); addBox(p.x, p.z, 4.2, 1.6, doorTurn, 3) }
  const leaves = new Sculpt()
  for (let i = 0; i < 17; i++) {
    const x = -2.1 + i * 0.262
    const drop = 2.8 + rnd() * 0.7
    leaves.add(tube([v(x, 3.5, 0), v(x + (rnd() - 0.5) * 0.3, 3.5 - drop / 2, 0.12), v(x + (rnd() - 0.5) * 0.4, 3.5 - drop, 0)], [0.035, 0.03, 0.015], 4), 0x4c5a35)
    for (let k = 0; k < 13; k++) leaves.add(new THREE.OctahedronGeometry(0.2 + rnd() * 0.12), LEAVES[(rnd() * 3) | 0], { at: [x + (rnd() - 0.5) * 0.3, 3.55 - (k / 12) * drop, (rnd() - 0.5) * 0.3], rot: [rnd() * 3, rnd() * 3, rnd() * 3], scale: [1, 1.2, 0.35] })
  }
  const curtain = add(leaves.mesh(), doorAt, doorTurn)
  let clear: (() => void) | undefined = addBox(doorAt.x, doorAt.z, 4.4, 0.9, doorTurn, 3.2)
  spot('ivy', 'Afastar a hera', doorAt, 'A hera cede como uma cortina: foi amarrada por alguém. Atrás dela, um corredor de pedra e uma luz violeta.', (s) => wanted(s, 'inspect:ivy'))
  spot('ivy_shut', 'Olhar a hera', doorAt, 'Hera grossa entre duas pedras. Cresceu reta demais. Sem saber o que procurar, parece só mato.', (s) => !ways(s).market && !wanted(s, 'inspect:ivy'))

  // Bilhetes: um na varanda da taverna, outro na galeria da mina.
  const note = (spin: number) => {
    const s = new Sculpt(false).box(0.3, 0.38, 0.015, 0xe9dcb8, { rot: [0, 0, 0.08] }).box(0.045, 0.045, 0.07, 0x7a4fb0, { at: [0, 0.15, 0.02] })
    for (let i = 0; i < 4; i++) s.box(0.2 - (i % 2) * 0.05, 0.016, 0.006, 0x5b4a63, { at: [-0.01, 0.07 - i * 0.065, 0.012], rot: [0, 0, 0.08] })
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), violet)
    spark.position.y = 0.4
    const sheet = new THREE.Group().add(s.mesh(false), spark)
    sheet.rotation.y = spin
    return new THREE.Group().add(sheet)
  }
  const rumor = (id: string, label: string, p: Point, mesh: THREE.Object3D, lift: number, text: string) => {
    mesh.position.set(p.x, height(p.x, p.z) + lift, p.z)
    spot(id, label, p, text, (s) => s.quests.QO1.status === 'Available', mesh)
  }
  const words = '“Quem procura o que não se vende na praça passa do estábulo, a sudoeste, e puxa a hera. Pergunte por V.”'
  const [post, wall] = [note(Math.PI), note(0.4)]
  group.add(post)
  rumor('rumor_tavern', 'Ler o bilhete no poste', { x: -35.7, z: 17.02 }, post, 1.55, words)
  wall.children[0].rotation.x = -1.2
  rumor('rumor_mine', 'Pegar o papel amassado', at(263, 214), wall, 0.18, `Entre as pedras, um papel dobrado em quatro. ${words}`)

  // Corredor: lanternas baixas de um lado só.
  const lantern = (p: Point, y: number, material: THREE.Material) => {
    const cage = new Sculpt(false).box(0.26, 0.05, 0.26, IRON, { at: [0, 0.2, 0] }).box(0.24, 0.05, 0.24, IRON, { at: [0, -0.2, 0] }).add(new THREE.ConeGeometry(0.2, 0.16, 4), IRON, { at: [0, 0.3, 0], rot: [0, 0.785, 0] }).mesh()
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.32, 0.17), material)
    add(cage.add(light), p, inward, y)
  }
  const wood = new Sculpt()
  const stand = (p: Point, turn = 0) => place({ at: [p.x, height(p.x, p.z), p.z], rot: [0, turn, 0] })
  const pole = (p: Point, tall: number, thick = 0.12) => {
    wood.add(tube([v(0, -0.4, 0), v(0.05, tall / 2, 0), v(0, tall, 0)], [thick * 1.2, thick, thick * 0.8], 6), WOOD, stand(p, rnd() * 3))
    addCircle(p.x, p.z, thick + 0.08)
  }
  for (const [d, side] of [[9, 2.2], [15, -2.2], [21, 2.2]]) {
    const p = along(d, side)
    pole(p, 2.3, 0.08)
    lantern(along(d, side * 0.86), 2.1, d === 15 ? teal : violet)
  }

  // Panos escuros entre postes altos: a sombra deles é a "noite" do mercado.
  const drapes = new Sculpt()
  const posts = [-2.55, -1.75, -0.85, 0.85, 1.75, 2.55].map((turn) => around(turn, 9.7))
  posts.forEach((p) => pole(p, 5.4, 0.16))
  const top = height(MARKET.x, MARKET.z) + 5.2
  const strip = (a: Point, b: Point, wide: number, sag: number, color: number) => {
    const curve = Array.from({ length: 11 }, (_, i) => v(a.x + ((b.x - a.x) * i) / 10, top - Math.sin((i / 10) * Math.PI) * sag, a.z + ((b.z - a.z) * i) / 10))
    drapes.add(tube(curve, curve.map(() => [wide, 0.03] as [number, number]), 6, v(-(b.z - a.z), 0, b.x - a.x).normalize()), color)
  }
  posts.forEach((p, i) => {
    if (i < posts.length - 1) strip(p, posts[i + 1], 1.7, 0.7, CLOTH[i % 4])
    if (i < 3) strip(p, posts[i + 3], 0.75, 1.2, CLOTH[(i + 2) % 4])
  })
  group.add(drapes.mesh())

  /** Banca com balcão, fundo e toldo; `goods` enche o balcão. */
  const stall = (turn: number, r: number, color: number, goods?: (s: Sculpt) => void) => {
    const p = around(turn, r)
    const s = new Sculpt()
    s.box(3.4, 0.12, 0.9, PLANK, { at: [0, 1, 0] }).box(3.2, 0.95, 0.1, DARK, { at: [0, 0.5, 0.36] })
    for (const x of [-1.65, 1.65]) s.box(0.14, 2.9, 0.14, WOOD, { at: [x, 1.3, 0.4] }).box(0.14, 3.3, 0.14, WOOD, { at: [x, 1.5, -2.2] })
    for (let i = 0; i < 6; i++) s.box(0.64, 0.07, 3.1, i % 2 ? color : DARK, { at: [-1.6 + i * 0.64, 2.95, -0.85], rot: [0.14, 0, 0] }).box(0.6, 0.32, 0.05, i % 2 ? color : DARK, { at: [-1.6 + i * 0.64, 2.56, 0.68] })
    goods?.(s)
    add(s.mesh(), p, inward + turn + Math.PI)
    addBox(p.x, p.z, 3.5, 1, inward + turn + Math.PI, 1.1)
    for (const k of [-1.35, 1.35]) {
      const c = inward + turn + Math.PI
      lantern({ x: p.x + Math.cos(c) * k + Math.sin(c) * 0.55, z: p.z - Math.sin(c) * k + Math.cos(c) * 0.55 }, 2.15, goods ? (k < 0 ? violet : warm) : teal)
    }
    return p
  }
  stall(0, 5.8, CLOTH[2], (s) => {
    // Mochila do kit, anel numa almofada, minério, Pedraluz e frascos.
    s.box(0.42, 0.5, 0.3, 0xb9a06a, { at: [-1.2, 1.31, -0.05] }).box(0.46, 0.18, 0.34, 0x8a5a36, { at: [-1.2, 1.52, -0.05] }).add(tube([v(-1.46, 1.68, -0.05), v(-0.94, 1.68, -0.05)], [0.08, 0.08], 8), 0x3f7a55)
    s.box(0.3, 0.08, 0.26, 0x8a2f4a, { at: [-0.45, 1.1, 0.1] }).add(new THREE.TorusGeometry(0.06, 0.018, 6, 14), 0xf0c860, { at: [-0.45, 1.2, 0.1] })
    for (let i = 0; i < 5; i++) s.add(new THREE.IcosahedronGeometry(0.11 + rnd() * 0.04, 0), i % 2 ? 0x9a5a3c : 0x6a6470, { at: [0.15 + (i % 3) * 0.17, 1.14, -0.12 + (i >> 1) * 0.13], rot: [i, i, 0] })
    for (let i = 0; i < 3; i++) s.add(new THREE.OctahedronGeometry(0.1), 0xb48bff, { at: [0.82 + i * 0.13, 1.17, (i % 2) * 0.16], scale: [0.7, 1.4, 0.7] })
    for (let i = 0; i < 3; i++) s.add(new THREE.CylinderGeometry(0.05, 0.09, 0.2, 7), [0x8fd6a0, 0xd9a05a, 0x8fb8e8][i], { at: [1.25 + i * 0.16, 1.16, -0.15 + i * 0.09] })
    s.box(3.2, 2, 0.1, DARK, { at: [0, 1.3, -2.2] })
    for (const y of [1.1, 1.8]) s.box(3, 0.08, 0.4, PLANK, { at: [0, y, -2] })
    for (let i = 0; i < 12; i++) s.box(0.16 + rnd() * 0.12, 0.24 + rnd() * 0.16, 0.2, [0x7a4fb0, 0x8a5a36, 0x3f7a75, 0xb08a4a][i % 4], { at: [-1.35 + (i % 6) * 0.53, (i < 6 ? 1.1 : 1.8) + 0.18, -2] })
  })
  const closed = [stall(-1.45, 7, CLOTH[3]), stall(1.45, 7, CLOTH[0])]
  closed.forEach((p, i) => {
    const c = inward + (i ? 1.45 : -1.45) + Math.PI
    spot(`stall_${i}`, 'Olhar a banca vazia', { x: p.x + Math.sin(c) * 0.8, z: p.z + Math.cos(c) * 0.8 }, 'Só poeira e um cartão: “Reservado”. Lojas de outros jogadores e o mercado noturno dependem do modo online, que ainda não existe.', undefined)
  })

  // Braseiro no centro e caixas nos cantos.
  wood.add(new THREE.CylinderGeometry(0.55, 0.3, 0.35, 8), IRON, stand(MARKET).multiply(place({ at: [0, 0.85, 0] })))
  for (let i = 0; i < 3; i++) wood.add(tube([v(Math.cos(i * 2.1) * 0.55, 0, Math.sin(i * 2.1) * 0.55), v(Math.cos(i * 2.1) * 0.25, 0.8, Math.sin(i * 2.1) * 0.25)], [0.05, 0.05], 5), IRON, stand(MARKET))
  addCircle(MARKET.x, MARKET.z, 0.7)
  const flames = new THREE.Group()
  for (const [x, z, r, h] of [[0, 0, 0.26, 0.75], [0.2, 0.08, 0.15, 0.5], [-0.17, 0.12, 0.15, 0.45], [0.02, -0.2, 0.14, 0.42]]) flames.add(new THREE.Mesh(new THREE.ConeGeometry(r, h, 7).translate(x, h / 2, z), violet))
  add(flames, MARKET, 0, 1)
  for (const [turn, r, size] of [[-0.62, 8.2, 0.9], [-0.5, 9, 0.7], [0.62, 8.3, 0.85], [2.2, 8.8, 0.8], [-2.2, 8.9, 0.9]]) {
    const p = around(turn, r)
    const m = stand(p, rnd() * 3)
    wood.add(new THREE.BoxGeometry(size, size, size), PLANK, m.clone().multiply(place({ at: [0, size / 2, 0] })))
    for (const y of [0.06, size - 0.06]) wood.add(new THREE.BoxGeometry(size * 1.06, 0.1, size * 1.06), WOOD, m.clone().multiply(place({ at: [0, y, 0] })))
    addCircle(p.x, p.z, size * 0.62)
  }
  group.add(wood.mesh())

  // Árvores mortas retorcidas fechando o mercado (a entrada fica livre).
  const dead = new Sculpt()
  for (const turn of [-2.3, -1.15, -0.45, 0.45, 1.15, 2.3]) {
    const p = around(turn, 11.4)
    const lean = rnd() - 0.5
    const m = stand(p, rnd() * 6)
    dead.add(tube([v(0, -0.4, 0), v(lean, 2, 0.2), v(-lean * 0.6, 4, -0.2), v(lean * 1.4, 6, 0.1)], [0.55, 0.34, 0.22, 0.07], 6), 0x3a3340, m)
    for (const k of [-1, 1]) {
      const y = 2.6 + rnd() * 2
      dead.add(tube([v(0, y, 0), v(k * 1.3, y + 0.8, lean), v(k * 2, y + 2, lean * 1.6)], [0.17, 0.09, 0.03], 5), 0x3a3340, m)
      dead.add(new THREE.IcosahedronGeometry(0.5, 0), 0x2d4a4a, m.clone().multiply(place({ at: [k * 2, y + 2, lean * 1.6], scale: [1.3, 0.6, 1.1] })))
    }
    addCircle(p.x, p.z, 0.55)
  }
  group.add(dead.mesh())

  // Cogumelos ciano ao pé das árvores.
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), glow(0x7fffd4, 1.15), 36)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < caps.count; i++) {
    const p = around([-2.3, -1.15, -0.45, 0.45, 1.15, 2.3][i % 6] + (rnd() - 0.5) * 0.22, 10.4 + rnd() * 1.3)
    const size = 0.45 + rnd() * 0.8
    dummy.position.set(p.x, height(p.x, p.z) + size * 0.2, p.z)
    dummy.scale.setScalar(size)
    dummy.updateMatrix()
    caps.setMatrixAt(i, dummy.matrix)
  }
  group.add(caps)

  // Runas que pulsam no chão.
  const rune = new THREE.MeshBasicMaterial({ color: 0xa070ff, transparent: true, opacity: 0.6, depthWrite: false })
  for (const [turn, r, size] of [[0, 2.6, 0.9], [2.2, 4.5, 0.6], [-2.2, 4.5, 0.6]]) {
    for (const [inner, outer, sides] of [[0.82, 1, 32], [0.45, 0.55, 3]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(inner * size, outer * size, sides).rotateX(-Math.PI / 2), rune)
      add(ring, around(turn, r), turn, 0.09)
    }
  }

  // Fogos-fátuos subindo devagar.
  const home = Array.from({ length: 90 }, () => {
    const p = around(rnd() * 6.28, rnd() * 11)
    return [p.x, height(p.x, p.z) + 0.4 + rnd() * 3.6, p.z, rnd() * 20]
  })
  const spores = new THREE.BufferGeometry().setFromPoints(home.map(([x, y, z]) => v(x, y, z)))
  const motes = new THREE.Points(spores, new THREE.PointsMaterial({ color: 0xc0ffe0, size: 0.16, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }))
  motes.frustumCulled = false
  group.add(motes)

  for (const [color, turn, r] of [[0xff9a4a, -1.45, 5.5], [0xa070ff, 0, 1], [0x7fffd4, 1.45, 8.5]]) {
    const light = new THREE.PointLight(color, 14, 20, 1.6)
    add(light, around(turn, r), 0, 3)
  }

  return {
    group, spots,
    /** O papel da mina mora na camada da mina, não na superfície. */
    minePaper: wall,
    open(state: GameState): boolean {
      if (!ways(state).market || !clear) return false
      clear()
      clear = undefined
      curtain.visible = false
      return true
    },
    animate(time: number) {
      flames.children.forEach((c, i) => c.scale.set(1, 0.8 + 0.3 * Math.sin(time * (7 + i * 2.3) + i), 1))
      violet.color.setRGB(0.4, 0.13, 1).multiplyScalar(1.35 + 0.2 * Math.sin(time * 1.7))
      rune.opacity = 0.45 + 0.3 * Math.sin(time * 1.3)
      const at = spores.attributes.position
      home.forEach(([x, y, z, seed], i) => at.setXYZ(i, x + Math.sin(time * 0.4 + seed) * 0.6, y + Math.sin(time * 0.7 + seed * 2) * 0.4, z + Math.cos(time * 0.35 + seed) * 0.6))
      at.needsUpdate = true
    },
  }
}
