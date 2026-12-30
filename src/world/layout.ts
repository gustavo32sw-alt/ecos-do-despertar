/**
 * Geografia do Vale em dados. O GDD usa X = leste e Z = norte; em Three.js (Y para cima,
 * mão direita) o norte precisa ser -Z, senão o leste fica espelhado. A conversão é só aqui.
 */
import { PACK, SEA_LEVEL, elevation, fromPack, noise, riverDistance, biomeOf, BIOMES, RIVERS } from './terrain.ts'
import { CRIMSON_WOODS_REGION, cliffEdge, cliffSpan, groveEdge, groveWall, inCrimsonWoods, shelfEdge } from '../data/crimson-woods.ts'

export { noise }
export type Point = { x: number; z: number }

/** O mundo aberto mudou floresta, castelo e mina de lugar, cada região inteira de uma vez. */
export const FOREST_SHIFT = { east: -177, north: 282 }
export const CASTLE_SHIFT = { east: -97, north: 363 }
export const MINE_SHIFT = 500
/** Leva um ponto do mapa antigo (leste, norte) para o mundo atual. Também migra saves. */
export function at(east: number, north: number): Point {
  if (east > 228) return { x: east + MINE_SHIFT, z: -north }
  if (north <= 100) return { x: east, z: -north }
  const shift = north >= 318 && east > 20 ? CASTLE_SHIFT : FOREST_SHIFT
  return { x: east + shift.east, z: -(north + shift.north) }
}

/** Separa a floresta de Valebruma sem deslocar a vila nem a mina (x > 228). */
export const NORTH_GAP = 75
export const forestAt = (east: number, north: number): Point => at(east, north + NORTH_GAP)

export const BOUNDS = { minX: -600 - PACK.x, maxX: 600 - PACK.x, minZ: -600 - PACK.z, maxZ: 600 - PACK.z }
export const WIDTH = BOUNDS.maxX - BOUNDS.minX
export const DEPTH = BOUNDS.maxZ - BOUNDS.minZ

export const PLACES = {
  caravan: { name: 'Chegada da caravana', ...at(0, -90) },
  square: { name: 'Praça do Poço', ...at(0, 0) },
  tavern: { name: 'Taverna de Mira', ...at(-34, -24) },
  forge: { name: 'Ferraria de Boris', ...at(40, -20) },
  guild: { name: 'Posto da Guilda', ...at(30, 37) },
  market: { name: 'Lotes de comércio', ...at(-33, 28) },
  training: { name: 'Campo de treino', ...at(70, 18) },
  stable: { name: 'Estábulo', ...at(-70, -46) },
  eldric_home: { name: 'Arquivo de Eldric', ...at(-62, 47) },
  garden: { name: 'Hortas', ...at(-73, 5) },
  dojo: { name: 'Dōjō de Daiki', ...at(66, 51) },
  chapel: { name: 'Capela do Campanário', ...at(-34, 54) },
  gate_north: { name: 'Portão da floresta', ...at(30, 85) },
  clearing: { name: 'Primeira clareira', ...forestAt(55, 130) },
  fork: { name: 'Bifurcação', ...forestAt(68, 158) },
  gather_glade: { name: 'Clareira das ervas', ...forestAt(28, 190) },
  hunters_camp: { name: 'Acampamento dos caçadores', ...forestAt(115, 178) },
  crystal: { name: 'Clareira do cristal', ...forestAt(95, 230) },
  mine_trail: { name: 'Trilha da mina', ...forestAt(156, 208.5) },
  mine_yard: { name: 'Pátio abandonado', ...forestAt(172, 211) },
  ruins_trail: { name: 'Trilha das ruínas', ...forestAt(14, 213) },
  ruin_hall: { name: 'Salão dos Selos', ...forestAt(-27, 239) },
  ruin_arena: { name: 'Arena do Guardião', ...forestAt(-62, 250) },
  ruin_vault: { name: 'Câmara do Mapa', ...forestAt(-66, 284) },
  safe_glade: { name: 'Clareira das Cinco Pedras', ...forestAt(58, 214) },
  blight_wood: { name: 'Bosque Apodrecido', ...at(72, 378) },
  castle_gate: { name: 'Portões do Rei Caído', ...at(75, 416) },
  castle_keep: { name: 'Castelo do Rei Caído', ...at(75, 442) },
  dark_wood: { name: 'Floresta Sombria', ...at(-138, -138) },
  shadow_market: { name: 'Mercado das Sombras', ...at(-208, -218) },
  crimson_woods: { name: 'Bosque Carmesim', ...CRIMSON_WOODS_REGION.center },
  mine_gallery: { name: 'Galeria de minério', ...at(266, 220) },
  mine_branch: { name: 'Ramal norte', ...at(262, 249) },
  mine_chamber: { name: 'Câmara de cristais', ...at(318, 254) },
  mine_door: { name: 'Porta antiga', ...at(316, 284) },
  vila_pantano: { name: 'Vila do Pântano', ...fromPack(360, 40) },
  porto_nevoa: { name: 'Porto das Névoas', ...fromPack(395, 75) },
  caverna_neve: { name: 'Caverna da Serra Nevada', ...fromPack(-180, -480) },
  mina_abandonada: { name: 'Mina Abandonada', ...fromPack(-380, -260) },
  ruinas_bosque: { name: 'Ruínas do Bosque', ...fromPack(120, -420) },
  templo_submerso: { name: 'Templo Submerso', ...fromPack(430, 240) },
  torre_mago: { name: 'Torre do Mago Carmesim', ...CRIMSON_WOODS_REGION.towerAt },
  arena_perdida: { name: 'Arena Perdida', ...fromPack(300, 330) },
  cripta_mira: { name: 'Cripta do Cemitério', ...fromPack(92, 455) },
  acamp_bandidos: { name: 'Acampamento de Bandidos', ...fromPack(132, 65) },
  coracao_bosque: { name: 'Coração do Bosque', ...fromPack(142, -535) },
  tesouro_pico: { name: 'Tesouro do Pico', ...fromPack(-280, -430) },
} as const
export type PlaceId = keyof typeof PLACES

const p = (east: number, north: number) => at(east, north)
const f = (east: number, north: number) => forestAt(east, north)

/** Quebra trechos longos em curvas. */
function winding(points: Point[]): Point[] {
  return points.flatMap((a, i) => {
    const b = points[i + 1]
    if (!b) return [a]
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    const length = Math.hypot(dx, dz)
    const steps = length > 60 ? Math.ceil(length / 30) : 1
    const wobble = (noise(a.x * 0.07, b.z * 0.07) - 0.5) * Math.min(46, length * 0.22)
    return Array.from({ length: steps }, (_, k) => {
      const t = k / steps
      const off = (Math.sin(t * Math.PI) * wobble) / (length || 1)
      return { x: a.x + dx * t - dz * off, z: a.z + dz * t + dx * off }
    })
  })
}

export const PATHS: { width: number; points: Point[] }[] = [
  { width: 5, points: [p(0, -100), p(-2, -70), p(3, -40), p(0, 0)] },
  { width: 5, points: [p(0, 0), p(8, 28), p(22, 60), p(30, 85), { x: 14, z: -128 }, { x: -4, z: -172 }, p(36, 108), p(62, 136), p(28, 166), p(48, 188), f(55, 130), f(64, 145), f(68, 158)] },
  { width: 3.4, points: [p(0, -8), p(-18, -12), p(-32, -13)] },
  { width: 3.4, points: [p(0, -8), p(20, -9), p(38, -9)] },
  { width: 3, points: [p(9, 30), p(20, 28), p(30, 27)] },
  { width: 3, points: [p(0, 4), p(-16, 14), p(-33, 18), p(-50, 30), p(-61, 36)] },
  { width: 3, points: [p(-34, 18), p(-52, 8), p(-64, 5)] },
  { width: 3, points: [p(-32, -13), p(-52, -26), p(-64, -36)] },
  { width: 3, points: [p(10, 2), p(36, 8), p(60, 16)] },
  { width: 2.6, points: [p(46, 11), p(54, 28), p(66, 39)] },
  { width: 13, points: [p(63, 40), p(69, 40)] },
  { width: 3, points: [p(-16, 14), p(-22, 30), p(-33, 43)] },
  { width: 13, points: [p(-36, 42), p(-31, 42)] },
  { width: 3, points: [f(68, 158), f(52, 167), f(42, 181), f(28, 190), f(20, 203), f(14, 213)] },
  { width: 3, points: [f(68, 158), f(86, 162), f(99, 174), f(115, 178)] },
  { width: 3, points: [f(68, 158), f(74, 178), f(88, 196), f(84, 214), f(95, 230)] },
  { width: 3, points: [f(95, 230), f(118, 224), f(139, 214), f(156, 208.5), f(184, 211.5)] },
  { width: 2.4, points: [f(84, 214), f(72, 206), f(64.5, 208.5)] },
  { width: 3.4, points: [f(95, 230), p(92, 336), p(70, 360), p(84, 384), p(75, 404), p(75, 425)] },
  { width: 2, points: [p(-52, -26), p(-55, -44), p(-64, -57), p(-78, -60)] },
  { width: 2.6, points: [p(-78, -60), p(-105, -92), p(-138, -118), p(-152, -162), p(-185, -198), p(-202, -212)] },
  { width: 4, points: CRIMSON_WOODS_REGION.road },
  { width: 13, points: [f(168, 209), f(176, 213)] },
]

export const CLEARINGS: (Point & { r: number })[] = [
  { ...PLACES.clearing, r: 19 },
  { ...PLACES.fork, r: 11 },
  { ...PLACES.gather_glade, r: 17 },
  { ...PLACES.hunters_camp, r: 18 },
  { ...PLACES.crystal, r: 17 },
  { ...PLACES.mine_yard, r: 14 },
  { ...forestAt(188, 212), r: 9 },
  { ...forestAt(25, 214), r: 6 },
  { ...PLACES.safe_glade, r: 12 },
  { ...PLACES.blight_wood, r: 12 },
  { ...CRIMSON_WOODS_REGION.elder, r: 18 },
]

export const GLADE = { ...PLACES.safe_glade, r: 8.5 }
export const GLADE_DOOR = Math.atan2(forestAt(84, 214).x - GLADE.x, forestAt(84, 214).z - GLADE.z)
export const inGlade = (x: number, z: number): boolean => Math.hypot(x - GLADE.x, z - GLADE.z) < GLADE.r

export const POND = { ...forestAt(112, 146), r: 6 }
const POND_LEVEL = 5.2
export const inPond = (x: number, z: number): boolean => Math.hypot(x - POND.x, z - POND.z) < POND.r

export const MARKET = { ...PLACES.shadow_market, r: 13 }
export const MARKET_MOUTH = at(-78, -60)

export function darkWoodFactor(x: number, z: number): number {
  const d = Math.min(
    segmentDistance(x, z, p(-88, -72), p(-138, -118)),
    segmentDistance(x, z, p(-138, -118), p(-152, -162)),
    segmentDistance(x, z, p(-152, -162), p(-208, -218)),
  )
  return smoothstep(42, 12, d)
}
export const inDarkWood = (x: number, z: number): boolean => darkWoodFactor(x, z) > 0.35

export const CASTLE = { ...PLACES.castle_keep, r: 30, level: 22 }
export const castleEdge = (x: number, z: number): number => Math.hypot(x - CASTLE.x, z - CASTLE.z) - CASTLE.r
export const inCastle = (x: number, z: number): boolean => Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.r + 12

export function blightFactor(x: number, z: number): number {
  const north = -z - CASTLE_SHIFT.north
  const around = smoothstep(78, 30, Math.hypot(x - CASTLE.x, north - 398))
  const band = smoothstep(322, 365, north) * smoothstep(24, 95, 195 - Math.abs(x - CASTLE.x))
  return clamp(Math.max(around, band), 0, 1)
}
export const inBlight = (x: number, z: number): boolean => blightFactor(x, z) > 0.35

export const inMine = (x: number): boolean => x > 700
export const MINE_BOUNDS = { minX: 234 + MINE_SHIFT, maxX: 342 + MINE_SHIFT, minZ: -302, maxZ: -196 }
type Room = Point & { r: number }
const room = (east: number, north: number, r: number): Room => ({ ...at(east, north), r })
const forestRoom = (east: number, north: number, r: number): Room => ({ ...forestAt(east, north), r })
export const ROOMS = { mouth: room(246, 214, 5.5), gallery: room(266, 220, 12), branch: room(262, 249, 8), front: room(292, 236, 8.5), chamber: room(318, 254, 15), door: room(316, 284, 7) }
const TUNNELS: [Room, Room, number][] = [
  [ROOMS.mouth, ROOMS.gallery, 3.2], [ROOMS.gallery, ROOMS.branch, 2.8], [ROOMS.gallery, ROOMS.front, 3.4],
  [ROOMS.front, ROOMS.chamber, 3.2], [ROOMS.chamber, ROOMS.door, 3.2],
]

export const RUINS = { court: forestRoom(-6, 228, 9), hall: { ...PLACES.ruin_hall, r: 11 }, arena: { ...PLACES.ruin_arena, r: 18 }, vault: { ...PLACES.ruin_vault, r: 8 } }
export const RUIN_HALLS: [Point, Point, number][] = [
  [PLACES.ruins_trail, RUINS.court, 3.2], [RUINS.court, RUINS.hall, 3.4], [RUINS.hall, RUINS.arena, 3.4], [RUINS.arena, RUINS.vault, 3.4],
]
export function ruinEdge(x: number, z: number): number {
  let best = Infinity
  for (const r of Object.values(RUINS)) best = Math.min(best, Math.hypot(x - r.x, z - r.z) - r.r)
  for (const [a, b, half] of RUIN_HALLS) best = Math.min(best, segmentDistance(x, z, a, b) - half)
  return best
}
const RUIN_LEVEL = 12.2
const GLADE_LEVEL = 9.4
export const climb = (x: number, z: number): number => Math.hypot(x - PLACES.ruins_trail.x, z - PLACES.ruins_trail.z)

export function mineEdge(x: number, z: number): number {
  let best = Infinity
  for (const r of Object.values(ROOMS)) best = Math.min(best, Math.hypot(x - r.x, z - r.z) - r.r)
  for (const [a, b, half] of TUNNELS) best = Math.min(best, segmentDistance(x, z, a, b) - half)
  return best + (noise((x - MINE_SHIFT) / 2.7, z / 2.7) - 0.5) * 1.1
}
export const mineFloor = (x: number, z: number): number => -0.045 * clamp(x - MINE_SHIFT - 246, 0, 90) + (noise((x - MINE_SHIFT) / 5, z / 5) - 0.5) * 0.35
export const ceiling = (x: number, z: number): number =>
  inMine(x) ? mineFloor(x, z) + 3.7 + clamp(-mineEdge(x, z), 0, 10) * 0.55 + (noise((x - MINE_SHIFT) / 3 + 7, z / 3) - 0.5) * 0.9 - smoothstep(-0.9, 1.7, mineEdge(x, z)) * 7 : Infinity

export const PLAZA_RADIUS = 14

export function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const smoothstep = (min: number, max: number, value: number) => {
  const t = clamp((value - min) / (max - min), 0, 1)
  return t * t * (3 - 2 * t)
}

export function segmentDistance(x: number, z: number, a: Point, b: Point): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t)
}
export function pathDistance(x: number, z: number): number {
  let best = Math.hypot(x, z) - PLAZA_RADIUS
  for (const { width, points } of PATHS)
    for (let i = 1; i < points.length; i++) best = Math.min(best, segmentDistance(x, z, points[i - 1], points[i]) - width / 2)
  return best
}

const SITES = (
  [['vila_pantano', 24], ['porto_nevoa', 12], ['caverna_neve', 12], ['mina_abandonada', 12], ['ruinas_bosque', 14], ['templo_submerso', 14], ['torre_mago', 10], ['arena_perdida', 17], ['cripta_mira', 12], ['acamp_bandidos', 12], ['coracao_bosque', 14], ['tesouro_pico', 6]] as const
).map(([id, r]) => ({ ...PLACES[id], id, r, level: rise(PLACES[id].x, PLACES[id].z) + Math.max(-6, elevation(PLACES[id].x, PLACES[id].z)) }))
export const LANDMARKS: readonly (Point & { id: PlaceId; r: number; level: number; name: string })[] = SITES
const nearSite = (x: number, z: number) => SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 4)

/** Onde a viagem rápida deixa você: um pouco ao sul do local, olhando para ele. */
export function arrival(id: PlaceId): Point {
  const site = SITES.find((s) => s.id === id)
  return { x: PLACES[id].x, z: PLACES[id].z + (site ? site.r * 0.75 : 2.5) }
}

const village = at(0, 0)
const forest = forestAt(80, 180)
const blightCenter = at(75, 375)

/** Distância até onde há conteúdo montado à mão, separada entre o que é aberto e o que a história fecha. */
function shapes(x: number, z: number): [open: number, gated: number] {
  const corridor = [
    segmentDistance(x, z, p(30, 80), p(36, 108)) - 13,
    segmentDistance(x, z, p(36, 108), p(62, 136)) - 14,
    segmentDistance(x, z, p(62, 136), p(28, 166)) - 14,
    segmentDistance(x, z, p(28, 166), p(48, 188)) - 14,
    segmentDistance(x, z, p(48, 188), f(55, 130)) - 16,
  ]
  const castleApproach = [
    segmentDistance(x, z, f(95, 230), p(92, 336)) - 16,
    segmentDistance(x, z, p(92, 336), p(70, 360)) - 22,
    segmentDistance(x, z, p(70, 360), p(84, 384)) - 24,
    segmentDistance(x, z, p(84, 384), p(75, 425)) - 18,
  ]
  const open = Math.min(
    Math.hypot(x - village.x, z - village.z) - 101,
    groveEdge(x, z),
    shelfEdge(x, z),
    Math.hypot(x - forest.x, z - forest.z) - 82,
    ...corridor,
    ...castleApproach,
    Math.hypot(x - blightCenter.x, z - blightCenter.z) - 42,
    Math.hypot(x - CASTLE.x, z - CASTLE.z) - (CASTLE.r + 6),
  )
  const gated = Math.min(
    segmentDistance(x, z, forestAt(140, 206), PLACES.mine_yard) - 4.6,
    segmentDistance(x, z, PLACES.mine_yard, forestAt(186, 211.8)) - 3.2,
    Math.hypot(x - PLACES.mine_yard.x, z - PLACES.mine_yard.z) - 14,
    ruinEdge(x, z),
    Math.hypot(x - MARKET.x, z - MARKET.z) - MARKET.r,
    segmentDistance(x, z, p(-78, -60), p(-105, -92)) - 14,
    segmentDistance(x, z, p(-105, -92), p(-138, -118)) - 18,
    segmentDistance(x, z, p(-138, -118), p(-152, -162)) - 18,
    segmentDistance(x, z, p(-152, -162), p(-185, -198)) - 16,
    segmentDistance(x, z, p(-185, -198), MARKET) - 10,
  )
  return [open, gated]
}

/** Negativo dentro das áreas montadas: guia grama, mata e relevo. */
export function contentEdge(x: number, z: number): number {
  if (inMine(x)) return mineEdge(x, z)
  return Math.min(...shapes(x, z))
}

const WALL = 14
/** Valebruma é uma redoma: um anel de montanhas em volta, aberto só onde passam as estradas. */
export const VALLEY = { in: 106, out: 152, pass: 10 }
export const PASSES: Point[][] = [
  [{ x: 30, z: -85 }, { x: 14, z: -128 }, { x: -4, z: -172 }],
  [{ x: 60, z: -16 }, { x: 112, z: -14 }, { x: 170, z: -10 }],
  [{ x: 0, z: 100 }, { x: 6, z: 140 }, { x: 12, z: 182 }],
]
/** Positivo dentro da montanha que fecha o vale; o corredor do mercado também a atravessa. */
export function valleyWall(x: number, z: number, gated = shapes(x, z)[1]): number {
  const r = Math.hypot(x, z)
  let best = Math.min(r - VALLEY.in, VALLEY.out - r, gated)
  if (best <= 0) return best
  for (const pass of PASSES)
    for (let i = 1; i < pass.length; i++) best = Math.min(best, segmentDistance(x, z, pass[i - 1], pass[i]) - VALLEY.pass)
  return best
}
/** Positivo dentro de rocha: paredões da história, montanhas do vale e do bosque. */
function rock(x: number, z: number, [open, gated] = shapes(x, z)): number {
  return Math.max(Math.min(gated, WALL - gated, open), valleyWall(x, z, gated), groveWall(x, z))
}
/** Além da falésia do bosque o chão some e só resta o mar; a laje da torre fica suspensa sobre ele. */
export const overSea = (x: number, z: number): number => smoothstep(0, 5, cliffEdge(x, z)) * cliffSpan(z)
/** Positivo = não se anda: fora do mundo, no mar, sobre o abismo ou dentro da rocha. */
export function edgeDistance(x: number, z: number): number {
  if (inMine(x)) return mineEdge(x, z)
  const world = Math.max(BOUNDS.minX + 8 - x, x - BOUNDS.maxX + 8, BOUNDS.minZ + 8 - z, z - BOUNDS.maxZ + 8)
  if (cliffEdge(x, z) > -0.6 && cliffSpan(z) > 0.15) return Math.max(world, shelfEdge(x, z) + 0.6)
  const shape = shapes(x, z)
  const sea = Math.min(...shape) > 60 && !nearSite(x, z) ? SEA_LEVEL - 1.2 - elevation(x, z) : -Infinity
  return Math.max(world, sea, rock(x, z, shape))
}

export const inVillage = (x: number, z: number) => Math.hypot(x, z) < 96 && z > -88
const approach = (x: number, z: number) => segmentDistance(x, z, MARKET_MOUTH, MARKET) < 5
export const inMarket = (x: number, z: number) => Math.hypot(x - MARKET.x, z - MARKET.z) < MARKET.r + 2
export const inHaven = (x: number, z: number) => inVillage(x, z) || inGlade(x, z) || inMarket(x, z) || approach(x, z)

const mouth = forestAt(192, 212)
export const nearMouth = (x: number, z: number) => smoothstep(20, 9, Math.hypot(x - mouth.x, z - mouth.z))

/** O norte sobe em degraus até o platô do castelo. */
function rise(x: number, z: number): number {
  return smoothstep(367, 607, -z) * 8.5 + smoothstep(703, 775, -z) * smoothstep(110, 45, Math.abs(x - PLACES.castle_keep.x)) * 12.5
}

/** Ponte sobre um rio: centro, direção da estrada, meio comprimento e a altura do chão em cada ponta. */
export type Bridge = Point & { dx: number; dz: number; half: number; width: number; from: number; to: number; stone: boolean }
export const BRIDGES: Bridge[] = []
/** Altura do piso a `u` metros do centro, com o arco no meio. */
export function deckAt(b: Bridge, u: number): number {
  const t = clamp((u / b.half + 1) / 2, 0, 1)
  return b.from + (b.to - b.from) * t + Math.sin(t * Math.PI) * (b.stone ? 1.7 : 1)
}
/** 1 em volta de uma ponte: ali o rio corre aberto, sem vau e mesmo dentro de área montada. */
export const bridgeReach = (x: number, z: number) => BRIDGES.reduce((most, b) => Math.max(most, smoothstep(44, 34, Math.hypot(x - b.x, z - b.z))), 0)
export const underBridge = (x: number, z: number) => bridgeReach(x, z) > 0 && riverDistance(x, z) < 8

/** Onde se pisa: o piso das pontes ou o terreno. */
export function height(x: number, z: number): number {
  for (const b of BRIDGES) {
    const [ex, ez] = [x - b.x, z - b.z]
    const u = ex * b.dx + ez * b.dz
    if (Math.abs(u) <= b.half && Math.abs(ex * b.dz - ez * b.dx) <= b.width / 2 + 0.3) return deckAt(b, u)
  }
  return shelfEdge(x, z) < 0.6 && cliffEdge(x, z) > -2 ? CRIMSON_WOODS_REGION.level : bed(x, z)
}

/** O terreno em si, que passa por baixo das pontes e da laje da torre. */
export function bed(x: number, z: number): number {
  if (inMine(x)) return mineFloor(x, z) + smoothstep(0, 1.8, mineEdge(x, z)) * 9
  const north = -z
  const wild = Math.max(smoothstep(86, 175, north), smoothstep(0, -40, groveEdge(x, z)) * 0.8)
  const rolling =
    (noise(x / 26, z / 26) - 0.5) * (0.65 + wild * 4.6) +
    (noise(x / 11 + 17, z / 11) - 0.5) * (0.2 + wild * 1.0)
  const ridgePass = north > 367 && north < 447 ? Math.sin(((north - 367) / 80) * Math.PI) * smoothstep(3.5, 13, pathDistance(x, z)) * 3.8 : 0
  const content = contentEdge(x, z)
  const land = content > 6 ? elevation(x, z) * smoothstep(6, 60, content) : 0
  const edge = rock(x, z)
  const ridge = smoothstep(0, 7, edge) * smoothstep(420, 300, content) * (12 + noise(x / 22, z / 22) * 10)
  const cliff = smoothstep(0, 4, edge) * nearMouth(x, z) * 10
  const around = Math.hypot(x, z)
  const peaks = around > VALLEY.in && around < VALLEY.out ? smoothstep(0, 20, valleyWall(x, z)) * (22 + noise(x / 16, z / 16) * 24) : smoothstep(0, 7, groveWall(x, z)) * (10 + noise(x / 16, z / 16) * 14)
  const paved = smoothstep(5, 0, ruinEdge(x, z)) * smoothstep(4, 16, climb(x, z))
  const flat = smoothstep(GLADE.r + 11, GLADE.r + 3, Math.hypot(x - GLADE.x, z - GLADE.z))
  const shore = smoothstep(POND.r + 8, POND.r + 2, Math.hypot(x - POND.x, z - POND.z))
  const castleFlat = smoothstep(CASTLE.r + 18, CASTLE.r + 3, Math.hypot(x - CASTLE.x, z - CASTLE.z))
  const darkDip = darkWoodFactor(x, z) * -2.2
  // Leito raso: dá para atravessar andando. Junto das pontes é mais fundo, para a água cobrir mesmo com uma margem mais alta.
  const open = bridgeReach(x, z)
  const river = content > 8 || open > 0 ? smoothstep(10, 3, riverDistance(x, z)) * (content > 8 ? 1 : open) : 0
  const carve = river > 0 ? river * Math.max(open, smoothstep(1, 7, pathDistance(x, z))) * (2.2 + open * 0.9) : 0
  const ground = (((rolling + rise(x, z) + ridgePass + darkDip + land - carve) * (1 - paved) + RUIN_LEVEL * paved) * (1 - flat) + GLADE_LEVEL * flat)
  let base = ground * (1 - shore) + POND_LEVEL * shore
  for (const site of SITES) {
    const d = Math.hypot(x - site.x, z - site.z)
    if (d < site.r + 16) base += (site.level - base) * smoothstep(site.r + 16, site.r + 2, d)
  }
  // O bosque sobe até o topo da falésia.
  const top = CRIMSON_WOODS_REGION
  const headland = smoothstep(34, 14, Math.hypot(x - top.shelf.x, z - top.shelf.z))
  base += (top.level + rolling * 0.5 * (1 - headland) - base) * smoothstep(-352, -484, x) * smoothstep(40, 0, groveEdge(x, z))
  const level = base * (1 - castleFlat) + CASTLE.level * castleFlat + Math.max(ridge, peaks) + cliff
  return level + (SEA_LEVEL - 15 - level) * overSea(x, z)
}

export type Area =
  | 'Valebruma'
  | 'Floresta dos Sussurros'
  | 'Mina de Pedraluz'
  | 'Ruínas de Kael’Thar'
  | 'Clareira segura'
  | 'Floresta Sombria'
  | 'Bosque Carmesim'
  | 'Mercado das Sombras'
  | 'Bosque Apodrecido'
  | 'Castelo do Rei Caído'
  | (typeof BIOMES)[keyof typeof BIOMES]['name']

export const areaAt = (x: number, z: number): Area =>
  inMine(x)
    ? 'Mina de Pedraluz'
    : inCastle(x, z)
      ? 'Castelo do Rei Caído'
      : inCrimsonWoods(x, z)
        ? 'Bosque Carmesim'
      : inBlight(x, z)
        ? 'Bosque Apodrecido'
        : ruinEdge(x, z) < 1 && climb(x, z) > 8
          ? 'Ruínas de Kael’Thar'
          : inMarket(x, z)
            ? 'Mercado das Sombras'
            : inDarkWood(x, z)
              ? 'Floresta Sombria'
            : inVillage(x, z) || approach(x, z)
              ? 'Valebruma'
              : inGlade(x, z)
                ? 'Clareira segura'
                : contentEdge(x, z) < 14
                  ? 'Floresta dos Sussurros'
                  : BIOMES[biomeOf(x, z)].name

/** Estradas entre os locais novos: árvore mínima, sem atravessar os paredões. */
function roads(): Point[][] {
  const nodes: Point[] = [...PASSES.map((pass) => pass[pass.length - 1]), PLACES.hunters_camp, PLACES.blight_wood, ...SITES.filter((s) => s.id !== 'tesouro_pico' && s.id !== 'torre_mago')]
  const through = (a: Point, b: Point) => {
    const points = winding([a, b])
    for (let i = 1; i < points.length; i++)
      for (let t = 0; t <= 1; t += 0.2) {
        const [x, z] = [points[i - 1].x + (points[i].x - points[i - 1].x) * t, points[i - 1].z + (points[i].z - points[i - 1].z) * t]
        if (edgeDistance(x, z) > 0) return 1e6
      }
    return 0
  }
  const cost = nodes.map((a) => nodes.map((b) => Math.hypot(a.x - b.x, a.z - b.z) + through(a, b)))
  const linked = [0]
  const result: Point[][] = []
  while (linked.length < nodes.length) {
    let best = [0, 0]
    let least = Infinity
    for (const i of linked) for (let j = 0; j < nodes.length; j++) if (!linked.includes(j) && cost[i][j] < least) [least, best] = [cost[i][j], [i, j]]
    linked.push(best[1])
    if (least < 1e6) result.push(winding([nodes[best[0]], nodes[best[1]]]))
  }
  return result
}
PATHS.push(...PASSES.map((points) => ({ width: 3.4, points })))
for (const path of PATHS) path.points = winding(path.points)
PATHS.push(...roads().map((points) => ({ width: 3, points })))

/** Segue a estrada a partir de `start` até sair do leito, emendando na seguinte se ela acabar no caminho. */
function bank(start: Point, ahead: Point[]): Point {
  let from = start
  for (const to of ahead) {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) * 2)
    for (let i = 1; i <= steps; i++) {
      const at = { x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps }
      if (riverDistance(at.x, at.z) > 8.5) return at
    }
    from = to
  }
  const onward = PATHS.flatMap(({ points }) => [points, [...points].reverse()])
    .find(([a, b]) => Math.hypot(a.x - from.x, a.z - from.z) < 0.1 && (b.x - a.x) * (a.x - start.x) + (b.z - a.z) * (a.z - start.z) > 0)
  return onward ? bank(from, onward.slice(1)) : from
}
for (const { width, points } of [...PATHS])
  for (let i = 1; i < points.length; i++)
    RIVERS.forEach((river, r) => {
      for (let k = 1; k < river.length; k++) {
        const [a, b] = [points[i - 1], points[i]]
        const [[cx, cz], [ex, ez]] = [river[k - 1], river[k]]
        const cross = (b.x - a.x) * (ez - cz) - (b.z - a.z) * (ex - cx)
        const t = ((cx - a.x) * (ez - cz) - (cz - a.z) * (ex - cx)) / cross
        const s = ((cx - a.x) * (b.z - a.z) - (cz - a.z) * (b.x - a.x)) / cross
        if (!(t >= 0 && t < 1 && s >= 0 && s < 1)) continue
        const middle = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
        // Duas estradas no mesmo ponto do rio dividem a ponte.
        if (BRIDGES.some((o) => Math.hypot(o.x - middle.x, o.z - middle.z) < 10)) continue
        const [p, q] = [bank(middle, points.slice(0, i).reverse()), bank(middle, points.slice(i))]
        const length = Math.hypot(q.x - p.x, q.z - p.z)
        BRIDGES.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, dx: (q.x - p.x) / length, dz: (q.z - p.z) / length, half: length / 2, width: width + 1.4, from: 0, to: 0, stone: width === 5 && r === 0 })
      }
    })
// Só depois de todas existirem o leito está no lugar certo para apoiar as pontas.
for (const b of BRIDGES) {
  b.from = bed(b.x - b.dx * b.half, b.z - b.dz * b.half)
  b.to = bed(b.x + b.dx * b.half, b.z + b.dz * b.half)
}
