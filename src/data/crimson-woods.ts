import { noise } from '../world/terrain.ts'
import type { Point } from '../world/layout.ts'
import type { ItemId } from './items.ts'

export type CrimsonEnemyId = 'crimson_sprout' | 'crimson_elder'

export type CrimsonEnemyDef = {
  id: CrimsonEnemyId
  name: string
  hp: number
  damage: number
  speed: number
  radius: number
  windup: number
  attacks: ('root_snare_line' | 'leaf_volley' | 'sap_pulse')[]
  goldRange: [number, number]
  drops: ItemId[]
}

export const CRIMSON_WOODS_REGION = {
  /** Retângulo de cantos redondos onde crescem as árvores carmesins. */
  center: { x: -354, z: -88 } satisfies Point,
  half: { x: 146, z: 128 },
  /** Raio dos cantos do lado da falésia e do lado do rio. */
  corner: { west: 16, east: 60 },
  /** A única entrada: sai da estrada do norte e termina na falésia. */
  road: [[-4, -172], [-47, -152], [-121, -144], [-181, -118], [-226, -101], [-289, -91], [-320, -77], [-370, -63], [-430, -36], [-470, -17], [-497, 0], [-513, 11]].map(([x, z]): Point => ({ x, z })),
  /** Altura do topo da falésia e da laje da torre; o mar fica em -9. */
  level: 34,
  towerAt: { x: -532, z: 23 } satisfies Point,
  shelf: { x: -529, z: 21.5, r: 12 },
  /** Ninhos dos Brotos, espalhados em até 98 m de (-320, -70) e longe da clareira do Ancião. */
  nests: [[-240, -84], [-262, -46], [-275, -118], [-300, -22], [-306, -78], [-300, -150], [-338, -48], [-352, -84], [-372, -30], [-384, -100], [-398, -56], [-330, 8]].map(([x, z]): Point => ({ x, z })),
  elder: { x: -343, z: -133 } satisfies Point,
  atmosphere: {
    fog: 0x9a6a58,
    near: 45,
    far: 330,
    sky: 0xffc899,
    ground: 0x3b242c,
    skyInt: 1.2,
    sun: 0xffd2a0,
    sunInt: 1.8,
  },
  /** Na beira da falésia o ar abre e a vista vai longe sobre o mar. */
  cliffAir: { fog: 0xa6d2e0, near: 160, far: 1050, sky: 0xffd9b8, ground: 0x4a3338, skyInt: 1.25, sun: 0xffe0b8, sunInt: 2 },
}
const { center, half, corner, road, shelf } = CRIMSON_WOODS_REGION

const segment = (x: number, z: number, a: Point, b: Point): number => {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t)
}
/** Distância até a borda do bosque, negativa dentro dele. */
export function groveEdge(x: number, z: number): number {
  const r = x < center.x ? corner.west : corner.east
  const [dx, dz] = [Math.abs(x - center.x) - half.x + r, Math.abs(z - center.z) - half.z + r]
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r
}
/** O mesmo, com a faixa até a beira da falésia contada como bosque. */
export const groveLand = (x: number, z: number): number => groveEdge(Math.max(x, center.x - half.x + 40), z)
/** Positivo dentro do paredão de 16 m que cerca o bosque, aberto só na estrada. */
export function groveWall(x: number, z: number): number {
  // Do lado do mar quem fecha é a falésia, não a montanha.
  const edge = groveLand(x, z)
  let best = Math.min(edge, 16 - edge)
  // A folga de 4 m abre também a beira do paredão, senão ela roça em quem passa pela estrada.
  for (let i = 1; i < road.length && best > -4; i++) best = Math.min(best, segment(x, z, road[i - 1], road[i]) - 8)
  return best
}
/** Metros além da falésia, já sobre o mar. Ela avança num promontório na altura da torre. */
export const cliffEdge = (x: number, z: number): number =>
  -500 - 16 * Math.exp(-(((z - 14) / 24) ** 2)) + (noise(z / 11, 3) - 0.5) * 7 * Math.min(1, Math.abs(z - 14) / 30) - x
/** Trecho da costa que virou falésia: 1 em frente ao bosque, 0 onde a praia natural volta. */
export const cliffSpan = (z: number): number => Math.max(0, Math.min(1, (half.z + 70 - Math.abs(z - center.z)) / 50))
/** Laje da torre e o pescoço de rocha até ela, negativo onde se pisa. */
export const shelfEdge = (x: number, z: number): number =>
  Math.min(Math.hypot(x - shelf.x, z - shelf.z) - shelf.r, segment(x, z, road[road.length - 2], shelf) - 3.6)

export const inCrimsonWoods = (x: number, z: number): boolean => (groveLand(x, z) < 4 && cliffEdge(x, z) < 2) || shelfEdge(x, z) < 6

export const CRIMSON_ENEMIES: Record<CrimsonEnemyId, CrimsonEnemyDef> = {
  crimson_sprout: {
    id: 'crimson_sprout',
    name: 'Broto Carmesim',
    hp: 95,
    damage: 12,
    speed: 3.1,
    radius: 0.75,
    windup: 0.85,
    attacks: ['leaf_volley'],
    goldRange: [6, 14],
    drops: ['wood', 'sap_drop', 'crimson_leaf'],
  },
  crimson_elder: {
    id: 'crimson_elder',
    name: 'Ancião de Casca',
    hp: 560,
    damage: 30,
    speed: 2.2,
    radius: 1.5,
    windup: 1.15,
    attacks: ['root_snare_line', 'sap_pulse'],
    goldRange: [40, 75],
    drops: ['crimson_core', 'bark_plate', 'pedraluz', 'crimson_leaf'],
  },
}
