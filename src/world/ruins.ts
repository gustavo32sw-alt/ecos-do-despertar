import * as THREE from 'three'
import { SEALS, touchSeal, wanted, ways, type Seal } from '../game/quests.ts'
import { addItem, count, removeItem, type GameState } from '../game/state.ts'
import { Sculpt, glow, place, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { RUIN_PLAN, dungeonCells } from './dungeon.ts'
import { PLACES, RUINS, RUIN_HALLS, climb, edgeDistance, height, noise, random, ruinEdge, type Point } from './layout.ts'
import { arch, glyph, shard } from './mine.ts'
import type { Spot } from './props.ts'
import { barriers, reserve } from './village.ts'

const STONE = [0x9d99a6, 0x8f8b9a, 0xa9a5b0]
const MOSS = 0x8a957f
const NAMES: Record<Seal, string> = { root: 'Raiz', flame: 'Chama', star: 'Estrela' }

const along = (a: Point, b: Point, distance: number): Point => {
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  return { x: a.x + ((b.x - a.x) * distance) / length, z: a.z + ((b.z - a.z) * distance) / length }
}
const facing = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z)

/** Onde se volta depois de cair contra Tharok: diante da porta da arena. */
export const CHECKPOINT = along(RUINS.hall, RUINS.arena, 9.5)

export type Outcome = { text: string; good: boolean; event?: string }

export function buildRuins() {
  const group = new THREE.Group()
  const spots: Spot[] = []
  const rnd = random(58)
  const stone = () => (rnd() < 0.12 ? MOSS : STONE[(rnd() * 3) | 0])
  const stand = (p: Point, turn = 0, lift = 0) => place({ at: [p.x, height(p.x, p.z) + lift, p.z], rot: [0, turn, 0] })
  const put = <T extends THREE.Object3D>(object: T, p: Point, turn = 0, lift = 0): T => {
    object.position.set(p.x, height(p.x, p.z) + lift, p.z)
    object.rotation.y = turn
    group.add(object)
    return object
  }
  const spot = (id: string, kind: Spot['kind'], label: string, p: Point, extra: Partial<Spot> = {}) =>
    spots.push({ id, kind, label, mesh: new THREE.Object3D(), position: new THREE.Vector3(p.x, height(p.x, p.z), p.z), gone: 0, ...extra })

  for (const room of Object.values(RUINS)) reserve(room, room.r + 1.5)
  for (const [a, b, half] of RUIN_HALLS) for (let d = 7; d < Math.hypot(b.x - a.x, b.z - a.z); d += 3) reserve(along(a, b, d), half + 1.5)

  // Piso de lajes gastas; onde falta uma, aparecem terra e musgo.
  const floor = new Sculpt()
  const size = RUIN_PLAN.tile
  const paving = dungeonCells(RUIN_PLAN.width, RUIN_PLAN.height, RUIN_PLAN.seed)
  for (let x = RUINS.arena.x - 19; x < 12; x += size)
    for (let z = RUINS.vault.z - 9; z < -216; z += size) {
      const col = Math.floor((x - (RUINS.arena.x - 19)) / size)
      const row = Math.floor((z - (RUINS.vault.z - 9)) / size)
      const open = paving[row * RUIN_PLAN.width + col]
      if (ruinEdge(x, z) > 0.1 || climb(x, z) < 16 || rnd() < 0.04 || (!open && rnd() < 0.65)) continue
      floor.add(new THREE.BoxGeometry(size - 0.07, 0.2, size - 0.07), open ? 0xb7ad9f : stone(), stand({ x, z }, (rnd() - 0.5) * 0.03, -0.075 + rnd() * 0.025))
    }
  const [foot, top] = [PLACES.ruins_trail, RUINS.court]
  for (let d = 5; d < 16.4; d += 0.6) {
    const p = along(foot, top, d)
    floor.add(new THREE.BoxGeometry(6.7, 0.5, 0.66), stone(), stand(p, facing(foot, top), -0.2))
  }
  group.add(floor.mesh(false))

  // Muros quebrados acompanham o limite caminhável; a colisão da câmera usa os mesmos blocos.
  const walls = new Sculpt()
  const block = (p: Point, turn: number) => {
    // Outro cômodo passa por aqui: é uma abertura, não um muro.
    if (edgeDistance(p.x, p.z) < 0.35) return
    const tall = 2.3 + noise(p.x / 5, p.z / 5) * 3 + rnd() * 0.5
    const base = stand(p, turn, -0.8)
    walls.add(new THREE.BoxGeometry(2.1, tall + 0.8, 0.95), stone(), base.clone().multiply(place({ at: [0, (tall + 0.8) / 2, 0], rot: [0, (rnd() - 0.5) * 0.06, 0] })))
    walls.add(new THREE.BoxGeometry(2.2, 0.55, 1.15), STONE[1], base.clone().multiply(place({ at: [0, 0.9, 0] })))
    if (tall > 4) walls.add(new THREE.BoxGeometry(2.25, 0.35, 1.2), STONE[2], base.clone().multiply(place({ at: [0, tall + 0.9, 0] })))
    addBox(p.x, p.z, 2.1, 0.95, turn, tall)
  }
  for (const { x, z, r } of Object.values(RUINS)) {
    const count = Math.round((Math.PI * 2 * (r + 0.6)) / 1.95)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      block({ x: x + Math.cos(a) * (r + 0.6), z: z + Math.sin(a) * (r + 0.6) }, -a - Math.PI / 2)
    }
  }
  for (const [a, b, half] of RUIN_HALLS) {
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    const [dx, dz] = [(b.x - a.x) / length, (b.z - a.z) / length]
    for (let d = 1; d < length; d += 1.95)
      for (const side of [-1, 1]) block({ x: a.x + dx * d - dz * side * (half + 0.6), z: a.z + dz * d + dx * side * (half + 0.6) }, Math.atan2(-dz, dx))
  }

  const column = (p: Point, tall: number, whole = false) => {
    const m = stand(p, rnd() * 3)
    walls.add(new THREE.BoxGeometry(1.5, 0.45, 1.5), STONE[1], m.clone().multiply(place({ at: [0, 0.15, 0] })))
    walls.add(new THREE.CylinderGeometry(0.46, 0.55, tall, 9), stone(), m.clone().multiply(place({ at: [0, tall / 2, 0] })))
    if (whole) walls.add(new THREE.BoxGeometry(1.35, 0.4, 1.35), STONE[2], m.clone().multiply(place({ at: [0, tall + 0.1, 0] })))
    else walls.add(new THREE.CylinderGeometry(0.2, 0.46, 0.5, 5), STONE[0], m.clone().multiply(place({ at: [0.08, tall + 0.2, 0], rot: [0.2, 0, 0.15] })))
    addCircle(p.x, p.z, 0.75)
  }
  const ring = (room: Point, r: number, degrees: number): Point => ({ x: room.x + Math.cos((degrees * Math.PI) / 180) * r, z: room.z - Math.sin((degrees * Math.PI) / 180) * r })
  for (const a of [25, 62, 192, 268]) column(ring(RUINS.court, 7, a), 2 + rnd() * 3)
  for (const a of [70, 115, 250, 295]) column(ring(RUINS.hall, 9, a), 4.6, a !== 115)
  for (const a of [15, 50, 125, 160, 195, 230, 265, 300]) column(ring(RUINS.arena, 15.8, a), 2.2 + rnd() * 4)
  for (const a of [0, 45, 135, 180, 225, 315]) column(ring(RUINS.vault, 6.6, a), 4.8, true)

  // Raízes de Tharok descendo pelos muros da arena.
  for (let i = 0; i < 26; i++) {
    const a = i * 14 + rnd() * 8
    const wall = ring(RUINS.arena, 18.9, a)
    // Nada na frente das passagens.
    if (edgeDistance(wall.x, wall.z) < 0.8) continue
    const [bend, reach, thick] = [(rnd() - 0.5) * 16, 14.6 + rnd() * 1.8, 0.16 + rnd() * 0.16]
    const curve = new THREE.CatmullRomCurve3([[19.2, 2.1], [18.1, 2.75], [17.35, 1.6], [16.9, 0.35], [(16.9 + reach) / 2, 0.06], [reach, -0.12]].map(([r, y], k) => {
      const p = ring(RUINS.arena, r, a + (bend * k * k) / 25)
      return v(p.x, height(RUINS.arena.x, RUINS.arena.z) + y, p.z)
    }))
    walls.add(tube(curve.getPoints(16), Array.from({ length: 17 }, (_, k) => thick * (1.05 - k / 17)), 7), [0x5f4a35, 0x6e5840, 0x6b6a3f][i % 3])
  }

  // Inscrições do átrio.
  const tablet = (p: Point, turn: number) => {
    const m = stand(p, turn)
    walls.add(new THREE.BoxGeometry(1.9, 2.5, 0.45), STONE[0], m.clone().multiply(place({ at: [0, 1.1, 0], rot: [-0.06, 0, 0] }))).add(new THREE.BoxGeometry(1.45, 1.7, 0.08), 0x56516b, m.clone().multiply(place({ at: [0, 1.3, 0.22], rot: [-0.06, 0, 0] })))
    for (let i = 0; i < 5; i++) walls.add(new THREE.BoxGeometry(0.8 + rnd() * 0.4, 0.07, 0.06), 0xb9b4c6, m.clone().multiply(place({ at: [0, 1.85 - i * 0.26, 0.24], rot: [-0.06, 0, 0] })))
    addCircle(p.x, p.z, 0.85)
  }
  const [first, second] = [ring(RUINS.court, 6.8, 105), ring(RUINS.court, 6.8, 228)]
  tablet(first, facing(first, RUINS.court))
  tablet(second, facing(second, RUINS.court))
  spot('ruin_words', 'inspect', 'Ler a inscrição do átrio', first, { text: '“A Raiz segura. A Chama move. A Estrela guia. Depois delas, a pedra que guarda luz. Fora de ordem, a casa esquece você.”' })
  spot('ruin_names', 'inspect', 'Ler os riscos na pedra', second, { text: 'Por cima das letras antigas, dois nomes riscados à faca. São os caçadores de Lyra. Embaixo: “Ele nos chamou pelo nome.”' })

  // Selos: a ordem no chão é embaralhada; a certa está gravada sobre a porta da arena.
  const [dim, bright] = [new THREE.MeshBasicMaterial({ color: 0x4b5670 }), glow(0x7fe9ff, 1.5)]
  const marks = new Map<Seal, THREE.Mesh[]>()
  const mark = (seal: Seal, scale: number) => {
    const symbol = glyph(seal, dim)
    symbol.scale.setScalar(scale)
    marks.set(seal, [...(marks.get(seal) ?? []), ...(symbol.children as THREE.Mesh[])])
    return symbol
  }
  for (const [seal, degrees] of [['star', 205], ['root', 272], ['flame', 92]] as const) {
    const p = ring(RUINS.hall, 7, degrees)
    const plinth = new Sculpt().box(1.5, 0.3, 1.5, STONE[1], { at: [0, 0.1, 0] }).box(1.05, 2.3, 0.7, STONE[0], { at: [0, 1.3, 0] }).box(0.86, 1.3, 0.1, 0x56516b, { at: [0, 1.62, 0.34] }).box(1.3, 0.28, 0.95, STONE[2], { at: [0, 2.5, 0] }).mesh()
    const symbol = mark(seal, 0.85)
    symbol.position.set(0, 1.62, 0.41)
    put(plinth.add(symbol), p, facing(p, RUINS.hall))
    addCircle(p.x, p.z, 0.85)
    spot(`seal_${seal}`, 'use', `Tocar o selo da ${NAMES[seal]}`, p, { only: (s) => wanted(s, 'solve:glyphs') })
  }
  const pedestal = put(new Sculpt().add(new THREE.CylinderGeometry(0.75, 1, 0.35, 8), STONE[1], { at: [0, 0.12, 0] }).add(new THREE.CylinderGeometry(0.4, 0.55, 1, 8), STONE[0], { at: [0, 0.7, 0] }).add(new THREE.CylinderGeometry(0.62, 0.42, 0.25, 8), STONE[2], { at: [0, 1.25, 0] }).mesh(), RUINS.hall)
  addCircle(RUINS.hall.x, RUINS.hall.z, 0.95)
  const violet = glow(0xb48bff, 1.4)
  violet.vertexColors = true
  const stoneSet = shard(0.9, 0.17, violet)
  stoneSet.position.y = 1.3
  pedestal.add(stoneSet)
  spot('ruin_socket', 'use', 'Encaixar uma Pedraluz', RUINS.hall, { only: (s) => wanted(s, 'solve:socket') && !wanted(s, 'solve:glyphs') })

  // Portas: a pedra dos lados fica; as folhas afundam quando a história abre.
  const gate = (p: Point, turn: number) => {
    const frame = arch(bright)
    const sides = new Sculpt()
    for (const side of [-1, 1]) {
      sides.box(2.6, 4.4, 0.9, STONE[1], { at: [side * 3.8, 2, 0] }).box(2.7, 0.5, 1.1, STONE[2], { at: [side * 3.8, 4.35, 0] })
      addBox(p.x + Math.cos(turn) * side * 3.35, p.z - Math.sin(turn) * side * 3.35, 3.5, 1.1, turn, 4.6)
    }
    const leaves = new Sculpt().box(1.52, 3.8, 0.4, 0x6f6a85, { at: [-0.78, 1.85, 0] }).box(1.52, 3.8, 0.4, 0x67627c, { at: [0.78, 1.85, 0] })
    for (const y of [0.7, 2, 3.3]) leaves.box(2.9, 0.16, 0.46, 0x56516b, { at: [0, y, 0] })
    const door = leaves.mesh()
    put(frame.add(sides.mesh(), door), p, turn)
    let clear: (() => void) | undefined = addBox(p.x, p.z, 3.4, 0.9, turn, 4.6)
    return {
      frame,
      open() {
        if (!clear) return false
        clear()
        clear = undefined
        door.visible = false
        return true
      },
    }
  }
  const arenaGate = gate(along(RUINS.hall, RUINS.arena, 14.8), facing(RUINS.arena, RUINS.hall))
  const vaultGate = gate(along(RUINS.arena, RUINS.vault, 22.2), facing(RUINS.vault, RUINS.arena))
  SEALS.forEach((seal, i) => {
    const symbol = mark(seal, 0.6)
    symbol.position.set((i - 1) * 1.15, 3.35, 0.72)
    symbol.position.y = 5.35
    arenaGate.frame.add(symbol)
  })
  arenaGate.frame.add(new Sculpt().box(3.9, 1.05, 1, 0x56516b, { at: [0, 5.35, 0.1] }).box(4.3, 0.28, 1.3, STONE[2], { at: [0, 6, 0.1] }).mesh())

  // Câmara do mapa: cinco selos ligados por luz; o quinto é só um aro vazio.
  const table = put(new Sculpt().add(new THREE.CylinderGeometry(2.1, 2.4, 0.4, 12), STONE[1], { at: [0, 0.15, 0] }).add(new THREE.CylinderGeometry(1.15, 1.45, 0.75, 12), STONE[0], { at: [0, 0.7, 0] }).add(new THREE.CylinderGeometry(1.3, 1.2, 0.16, 12), 0x56516b, { at: [0, 1.15, 0] }).mesh(), RUINS.vault)
  addCircle(RUINS.vault.x, RUINS.vault.z, 2)
  const chart = new THREE.Group()
  chart.position.y = 2.35
  chart.scale.setScalar(1.2)
  table.add(chart)
  const seals = [[0, -0.35, 0], [1.25, 0.25, 0.35], [0.45, 0.85, -0.6], [-0.95, 0.65, 0.4], [-1.3, -0.1, -0.5]].map(([x, y, z]) => v(x, y, z))
  const [starGlow, lineGlow] = [glow(0xffe7a0, 1.9), glow(0x7fe9ff, 1.2)]
  seals.forEach((p, i) => {
    const one = i ? new THREE.Mesh(new THREE.OctahedronGeometry(0.19), starGlow) : new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 20), new THREE.MeshBasicMaterial({ color: 0x2b2a3d }))
    one.position.copy(p)
    const next = seals[(i + 1) % seals.length]
    chart.add(one, new THREE.Mesh(tube([p.clone().lerp(next, 0.14), next.clone().lerp(p, 0.14)], [0.026, 0.026], 5), lineGlow))
  })
  for (let i = 0; i < 40; i++) {
    const speck = new THREE.Mesh(new THREE.OctahedronGeometry(0.018 + rnd() * 0.02), lineGlow)
    speck.position.set((rnd() - 0.5) * 3.4, (rnd() - 0.3) * 1.8, (rnd() - 0.5) * 2.2)
    chart.add(speck)
  }
  // O raio do pedestal afasta o jogador: o ponto de leitura fica do lado da porta.
  spot('star_map', 'inspect', 'Ler o mapa', along(RUINS.vault, RUINS.arena, 2.6), { only: (s) => ways(s).vault, text: 'Cinco pontos ligados por fios de luz, e o vale desenhado embaixo. Quatro brilham. O quinto, o daqui, é só um aro escuro. A poeira em volta dele foi mexida há pouco tempo.' })

  // Baú do Guardião: a primeira runa, para as duas rotas.
  const chestAt = ring(RUINS.vault, 5.4, 90)
  const chest = put(new Sculpt().box(1.5, 0.62, 0.95, 0x5f4a35, { at: [0, 0.36, 0] }).box(1.6, 0.12, 1.05, STONE[1], { at: [0, 0.06, 0] }).box(0.14, 0.66, 1.01, 0xc9a24e, { at: [-0.5, 0.36, 0] }).box(0.14, 0.66, 1.01, 0xc9a24e, { at: [0.5, 0.36, 0] }).box(1.34, 0.02, 0.8, 0x1d1720, { at: [0, 0.69, 0] }).mesh(), chestAt, facing(chestAt, RUINS.vault))
  const lid = new Sculpt().box(1.54, 0.34, 0.98, 0x6e5840, { at: [0, 0.17, 0.49] }).box(0.15, 0.38, 1.03, 0xc9a24e, { at: [-0.5, 0.17, 0.49] }).box(0.15, 0.38, 1.03, 0xc9a24e, { at: [0.5, 0.17, 0.49] }).box(0.26, 0.3, 0.08, 0xc9a24e, { at: [0, 0.06, 1] }).mesh()
  lid.position.set(0, 0.67, -0.49)
  const lidMark = glyph('root', glow(0x7dffb0, 1.5))
  lidMark.scale.setScalar(0.34)
  lidMark.position.set(0, 0.2, 1.06)
  chest.add(lid.add(lidMark))
  addBox(chestAt.x, chestAt.z, 1.6, 1.05, facing(chestAt, RUINS.vault), 1)
  spot('vault_chest', 'use', 'Abrir o Baú do Guardião', chestAt, { only: (s) => ways(s).vault && !count(s, 'rune_root') })

  // Amarras da rota de ofício: quatro correntes do chão até o corpo do guardião.
  const chains = new Sculpt()
  const heart = v(RUINS.arena.x, height(RUINS.arena.x, RUINS.arena.z), RUINS.arena.z)
  for (const a of [45, 135, 225, 315]) {
    const p = ring(RUINS.arena, 6, a)
    const [from, to] = [v(p.x, heart.y + 0.3, p.z), heart.clone().add(v((p.x - heart.x) * 0.22, 3.6, (p.z - heart.z) * 0.12))]
    chains.add(new THREE.CylinderGeometry(0.22, 0.3, 0.7, 6), 0x4b5160, { at: [p.x, heart.y + 0.2, p.z] })
    const turn = new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), to.clone().sub(from).normalize())
    for (let i = 0; i < 18; i++) {
      const spin = turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), (i % 2) * (Math.PI / 2)))
      const link = from.clone().lerp(to, i / 17)
      link.y -= Math.sin((i / 17) * Math.PI) * 0.35
      chains.add(new THREE.TorusGeometry(0.17, 0.045, 5, 9), i % 5 ? 0x6d7687 : 0xb48bff, new THREE.Matrix4().compose(link, spin, v(0.75, 0.75, 1.5)))
    }
  }
  const bindings = chains.mesh()
  bindings.visible = false
  group.add(bindings, walls.mesh())

  let lit: Seal[] = []
  const paint = () => marks.forEach((meshes, seal) => meshes.forEach((m) => (m.material = lit.includes(seal) ? bright : dim)))

  return {
    group, spots, chart: table.position.clone().add(v(0, 2.35, 0)),
    /** Põe portas, selos e correntes no ponto em que a história está; diz se algo se abriu. */
    open(state: GameState): boolean {
      const way = ways(state)
      const { progress } = state.quests.Q09
      if (way.ruins) {
        barriers.get('ruins_trail')?.()
        barriers.delete('ruins_trail')
      }
      if (way.arena || progress.glyphs) lit = [...SEALS]
      paint()
      stoneSet.visible = way.arena
      lid.rotation.x = count(state, 'rune_root') ? -1.75 : 0
      bindings.visible = way.vault && !progress.tharok
      const [arena, vault] = [way.arena && arenaGate.open(), way.vault && vaultGate.open()]
      return arena || vault
    },
    use(id: string, state: GameState): Outcome {
      if (id === 'vault_chest') {
        addItem(state, 'rune_root')
        lid.rotation.x = -1.75
        return { text: 'Runa da Raiz. Boris faz o encaixe na forja.', good: true }
      }
      if (id === 'ruin_socket') {
        if (!removeItem(state, 'pedraluz', 1)) return { text: 'O encaixe pede uma Pedraluz. Há veios violeta no fundo da mina.', good: false }
        return { text: 'A Pedraluz assenta e a porta desce.', good: true, event: 'solve:socket' }
      }
      const seal = id.replace('seal_', '') as Seal
      const before = lit.length
      lit = touchSeal(lit, seal)
      paint()
      if (lit.length === SEALS.length) return { text: 'Os três selos respondem. O pedestal no centro se abre.', good: true, event: 'solve:glyphs' }
      if (lit.at(-1) === seal) return { text: `O selo da ${NAMES[seal]} acende.`, good: true }
      return { text: before ? 'Os selos se apagam. A ordem está gravada sobre a porta.' : 'O selo não responde. Outro vem antes dele.', good: false }
    },
    animate(time: number) {
      chart.rotation.y = time * 0.18
      chart.position.y = 2.35 + Math.sin(time * 0.9) * 0.06
      bright.color.setRGB(0.42, 0.92, 1).multiplyScalar(1.3 + 0.3 * Math.sin(time * 1.3))
      starGlow.color.setRGB(1, 0.88, 0.55).multiplyScalar(1.6 + 0.35 * Math.sin(time * 2))
    },
  }
}
