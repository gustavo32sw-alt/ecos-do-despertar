import * as THREE from 'three'
import type { ItemId } from '../data/items.ts'
import { wanted, ways } from '../game/quests.ts'
import type { GameState } from '../game/state.ts'
import { parts, texture } from '../engine/assets.ts'
import { Sculpt, glow, toon, tube, v } from '../engine/sculpt.ts'
import { addCircle } from './colliders.ts'
import { PLACES, RUINS, at, height, type Point } from './layout.ts'

/** Algo com que o jogador interage pela tecla de ação. */
export type Spot = {
  id: string
  label: string
  kind: 'gather' | 'inspect' | 'door' | 'forge' | 'use'
  position: THREE.Vector3
  mesh: THREE.Object3D
  item?: ItemId
  text?: string
  /** Segundos até voltar a existir; ausente = não some. */
  regrow?: number
  /** Exige a picareta. */
  tool?: boolean
  /** Só existe neste ponto da história. */
  only?: (state: GameState) => boolean
  /** Porta: para onde leva e para onde o jogador fica virado. */
  to?: Point
  yaw?: number
  gone: number
}

const near = (place: Point, east: number, north: number): Point => ({ x: place.x + east, z: place.z - north })

/** Pontos que os marcadores de quest usam além de NPCs, lugares e objetos. */
export const TARGETS: Record<string, Point> = { woodpile: at(-57, -36), ruin_glyphs: RUINS.hall, sentinel: at(-40, 44), braziers: at(-31, 40), clapper: at(-28.5, 51), stones: at(266, 222), leader: at(272, 222), striker: at(60, 41), marks: at(72.7, 40), duel: at(66, 37) }

export function buildProps(): { group: THREE.Group; mineGroup: THREE.Group; spots: Spot[]; animate: (time: number) => void } {
  const group = new THREE.Group()
  /** O que fica debaixo da terra: some junto com a mina. */
  const mineGroup = new THREE.Group()
  const spots: Spot[] = []
  const put = (mesh: THREE.Object3D, { x, z }: Point, turn = 0, lift = 0): THREE.Vector3 => {
    mesh.position.set(x, height(x, z) + lift, z)
    mesh.rotation.y = turn
    group.add(mesh)
    return mesh.position
  }
  const spot = (id: string, kind: Spot['kind'], label: string, mesh: THREE.Object3D, place: Point, extra: Partial<Spot> = {}) =>
    spots.push({ id, kind, label, mesh, position: put(mesh, place, place.x * 3).clone(), gone: 0, ...extra })

  // Ervas: a planta do pacote de natureza com botões claros, para se destacar do mato.
  const leaf = toon({ map: texture('leaves.webp'), alphaTest: 0.45, side: THREE.DoubleSide, rim: 0.2 })
  const petal = toon({ map: texture('flowers.webp'), alphaTest: 0.45, side: THREE.DoubleSide })
  const herb = () => {
    const plant = new THREE.Group()
    for (const { material, geometry } of parts('flower_3_group')) plant.add(new THREE.Mesh(geometry, material === 'Leaves' ? leaf : petal))
    plant.scale.setScalar(0.36)
    const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), glow(0xc9ff9a, 1.25))
    bud.position.y = 0.78
    return new THREE.Group().add(plant, bud)
  }
  const herbs: Point[] = [
    ...[[-5, 3], [-1, 4.5], [4, 3], [5, -2], [0, -4.5], [-5, -3]].map(([e, n]) => near(PLACES.garden, e, n)),
    ...[[-7, 3], [-3, 8], [4, 7], [8, 1], [5, -6], [-4, -6]].map(([e, n]) => near(PLACES.gather_glade, e, n)),
  ]
  herbs.forEach((place, i) => spot(`herb_${i}`, 'gather', 'Colher erva', herb(), place, { item: 'herb', regrow: 60 }))

  const wood = () => {
    const s = new Sculpt()
    for (const [x, y, r] of [[-0.12, 0.1, 0.1], [0.13, 0.1, -0.08], [0.01, 0.27, 0.02]]) {
      s.add(tube([v(x, y, -0.45), v(x + r, y, 0.45)], [0.1, 0.09], 8), 0x8a5c3a)
      s.add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 8), 0xe3bd84, { at: [x + r, y, 0.455], rot: [Math.PI / 2, 0, 0] })
    }
    return s.mesh()
  }
  const logs: Point[] = [
    ...[[0, 0], [1.6, 1.4], [-1.8, 1], [2.8, -1.2], [-0.8, -2.2], [-3.2, -1.4]].map(([e, n]) => near(TARGETS.woodpile, e, n)),
    ...[[46, 118], [58, 141], [74, 165], [40, 182]].map(([e, n]) => at(e, n)),
  ]
  logs.forEach((place, i) => spot(`wood_${i}`, 'gather', 'Pegar lenha', wood(), place, { item: 'wood', regrow: 60 }))

  // Acampamento dos caçadores: barraca, fogueira fria e as três pistas.
  const camp = PLACES.hunters_camp
  const tent = new Sculpt()
  for (const side of [-1, 1]) tent.box(0.06, 2.7, 3, 0x9a7a4c, { at: [side * 0.8, 1.02, 0], rot: [0, 0, side * 0.66] })
  tent.add(tube([v(0, 2.05, -1.6), v(0, 2.05, 1.6)], [0.05, 0.05], 6), 0x5b3a26)
  for (const z of [-1.55, 1.55]) tent.add(tube([v(0, -0.2, z), v(0, 2.2, z)], [0.05, 0.05], 6), 0x5b3a26)
  tent.box(1.1, 0.12, 2.2, 0x6d4a5c, { at: [0, 0.08, 0] })
  const tentAt = near(camp, 6, 5)
  put(tent.mesh(), tentAt, 0.7)
  addCircle(tentAt.x, tentAt.z, 1.7)
  const fire = new Sculpt()
  for (let i = 0; i < 8; i++) fire.add(new THREE.IcosahedronGeometry(0.17, 0), 0x8d8f98, { at: [Math.cos(i * 0.785) * 0.6, 0.06, Math.sin(i * 0.785) * 0.6] })
  for (let i = 0; i < 3; i++) fire.add(tube([v(-0.4, 0.08, 0), v(0.4, 0.2, 0)], [0.07, 0.05], 6), 0x2f2624, { rot: [0, i * 1.1, 0] })
  put(fire.mesh(), near(camp, 0, 1))

  const bow = new Sculpt()
    .add(tube([v(-0.7, 0.05, 0.1), v(-0.4, 0.09, -0.06), v(-0.06, 0.05, 0)], [0.012, 0.028, 0.03], 6), 0x8a5331)
    .add(tube([v(0.1, 0.05, 0.12), v(0.42, 0.09, 0.02), v(0.7, 0.04, 0.3)], [0.03, 0.028, 0.012], 6), 0x8a5331)
    .add(tube([v(-0.7, 0.04, 0.1), v(-0.1, 0.02, 0.4), v(0.3, 0.02, 0.5)], [0.006, 0.006, 0.006], 4), 0xf0e6cf)
  spot('clue_bow', 'inspect', 'Examinar o arco', bow.mesh(), near(camp, -4, 3), { text: 'Partido ao meio, sem marca de lâmina. A madeira está fria e, onde quebrou, brilha um pó azul.' })

  const tracks = new THREE.Group()
  const print = glow(0x57c8ff, 1.5)
  for (let i = 0; i < 7; i++) {
    const foot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 10), print)
    foot.rotation.x = -Math.PI / 2
    foot.scale.set(0.7, 1.4, 1)
    foot.position.set((i % 2 ? 0.16 : -0.16) + i * 0.05, 0.04, -i * 0.55)
    tracks.add(foot)
  }
  spot('clue_tracks', 'inspect', 'Examinar os rastros', tracks, near(camp, 2, -5), { text: 'Pegadas de dois homens que ainda brilham. Eles não fugiram: andaram em linha reta, devagar, para o norte.' })
  tracks.rotation.y = 0.3

  const pack = new Sculpt()
    .add(new THREE.SphereGeometry(0.32, 10, 8), 0x9a6b3f, { at: [0, 0.28, 0], scale: [1, 0.95, 0.72] })
    .box(0.5, 0.14, 0.42, 0x6b4527, { at: [0, 0.52, 0.02], rot: [0.2, 0, 0] })
    .box(0.09, 0.2, 0.05, 0xdcae4c, { at: [0, 0.4, 0.24] })
    .add(tube([v(-0.3, 0.68, -0.05), v(0.3, 0.68, -0.05)], [0.1, 0.1], 8), 0x5b7a56)
  spot('clue_pack', 'inspect', 'Abrir a mochila', pack.mesh(), near(camp, 5, -1), { text: 'Comida para três dias, intocada. No bilhete: “A luz responde quando a gente chama. Vamos ver de perto.”' })

  // O cristal: um grande que fica e o fragmento que se recolhe.
  const crystalMaterial = glow(0x59c4ff, 1.55)
  const shard = (h: number, r: number) => new THREE.Mesh(new THREE.CylinderGeometry(0, r, h, 5).translate(0, h / 2, 0).toNonIndexed(), crystalMaterial)
  const cluster = new THREE.Group()
  for (const [x, z, h, r, lean] of [[0, 0, 2.6, 0.42, 0], [0.55, 0.2, 1.6, 0.28, -0.4], [-0.5, 0.25, 1.4, 0.26, 0.42], [0.1, -0.5, 1.2, 0.24, 0.1], [-0.2, 0.55, 0.8, 0.18, 0.2]]) {
    const one = shard(h, r)
    one.position.set(x, -0.15, z)
    one.rotation.set(z * 0.7, 0, lean)
    cluster.add(one)
  }
  const base = new THREE.Group().add(cluster)
  for (const { geometry } of parts('rock_medium_2')) {
    const rock = new THREE.Mesh(geometry, toon({ map: texture('rocks_diffuse.webp') }))
    rock.scale.set(0.8, 0.3, 0.8)
    rock.castShadow = rock.receiveShadow = true
    base.add(rock)
  }
  const light = new THREE.PointLight(0x59c4ff, 14, 14, 1.6)
  light.position.y = 1.8
  base.add(light)
  put(base, PLACES.crystal, 0.4)
  addCircle(PLACES.crystal.x, PLACES.crystal.z, 1.3)
  const piece = shard(0.62, 0.13)
  const floating = new THREE.Group().add(piece)
  piece.position.y = 0.5
  spot('crystal', 'gather', 'Recolher o cristal', floating, near(PLACES.crystal, 1.6, -1.6), { item: 'pulse_crystal', only: (s) => wanted(s, 'pick:crystal') })

  const sign = new THREE.Object3D()
  spot('fork_sign', 'inspect', 'Ler a placa', sign, at(63.5, 160.5), { text: 'Oeste: Clareira das ervas e ruínas. Leste: Acampamento dos caçadores. Norte: alguém riscou o nome e escreveu “luz”.' })

  spot('mine_trail', 'inspect', 'Olhar a barreira', new THREE.Object3D(), near(PLACES.mine_trail, -2.5, 1), { text: 'Pedra caída fecha a trilha da Mina de Pedraluz. Do outro lado, uma luz azul respira. Alguém da vila vai precisar abrir caminho.', only: (s) => !ways(s).mine })
  // Na fornalha, longe do alcance de conversa. Boris só empresta a forja depois que a mina volta a dar minério.
  spot('forge_fire', 'forge', 'Usar a forja', new THREE.Object3D(), { x: 43.7, z: 20.8 }, { only: (s) => ways(s).deep })
  spot('ruins_trail', 'inspect', 'Olhar a barreira', new THREE.Object3D(), at(8.2, 217.4), { text: 'Degraus antigos somem debaixo das pedras. Do outro lado, algo enorme respira muito devagar. Lyra está juntando gente para abrir a trilha.', only: (s) => !ways(s).ruins })

  // Prólogo do Samurai: três pedras soltas na galeria, que não pedem picareta nem entram na forja.
  const violet = glow(0xb48bff, 1.6)
  ;([[260, 224], [270, 213], [263, 228]] as const).forEach(([e, n], i) => {
    const stone = new THREE.Group()
    for (const [x, h, lean] of [[0, 0.55, 0], [0.18, 0.34, -0.4], [-0.16, 0.3, 0.45]]) {
      const shard = new THREE.Mesh(new THREE.CylinderGeometry(0, h * 0.24, h, 5).translate(0, h / 2, 0).toNonIndexed(), violet)
      shard.position.x = x
      shard.rotation.z = lean
      stone.add(shard)
    }
    const place = at(e, n)
    stone.position.set(place.x, height(place.x, place.z), place.z)
    mineGroup.add(stone)
    spots.push({ id: `stone_${i}`, kind: 'gather', label: 'Recolher a Pedraluz', mesh: stone, position: stone.position.clone(), gone: 0, only: (s) => wanted(s, 'pick:prologue_stone') && !s.quests.P2.progress[`got_${i}`] })
  })

  return {
    group, spots, mineGroup,
    animate(time) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.2)
      crystalMaterial.color.setRGB(0.1, 0.55, 1).multiplyScalar(1.2 + pulse * 0.7)
      light.intensity = 9 + pulse * 9
      piece.rotation.y = time * 0.9
      piece.position.y = 0.5 + Math.sin(time * 1.7) * 0.09
    },
  }
}
