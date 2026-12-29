/**
 * Geografia do Vale em dados. O GDD usa X = leste e Z = norte; em Three.js (Y para cima,
 * mão direita) o norte precisa ser -Z, senão o leste fica espelhado. A conversão é só aqui.
 */
export type Point = { x: number; z: number }
export const at = (east: number, north: number): Point => ({ x: east, z: -north })

export const BOUNDS = { minX: -150, maxX: 210, minZ: -310, maxZ: 150 }
export const WIDTH = BOUNDS.maxX - BOUNDS.minX
export const DEPTH = BOUNDS.maxZ - BOUNDS.minZ

export const PLACES = {
  caravan: { name: 'Chegada da caravana', ...at(0, -90) },
  square: { name: 'Praça do Poço', ...at(0, 0) },
  tavern: { name: 'Taverna de Mira', ...at(-34, -24) },
  forge: { name: 'Ferraria de Borin', ...at(40, -20) },
  guild: { name: 'Posto da Guilda', ...at(30, 37) },
  market: { name: 'Lotes de comércio', ...at(-33, 28) },
  training: { name: 'Campo de treino', ...at(70, 18) },
  stable: { name: 'Estábulo', ...at(-70, -46) },
  eldric_home: { name: 'Arquivo de Eldric', ...at(-62, 47) },
  garden: { name: 'Hortas', ...at(-73, 5) },
  gate_north: { name: 'Portão da floresta', ...at(30, 85) },
  clearing: { name: 'Primeira clareira', ...at(55, 130) },
  fork: { name: 'Bifurcação', ...at(68, 158) },
  gather_glade: { name: 'Clareira das ervas', ...at(28, 190) },
  hunters_camp: { name: 'Acampamento dos caçadores', ...at(115, 178) },
  crystal: { name: 'Clareira do cristal', ...at(95, 230) },
  mine_trail: { name: 'Trilha da mina', ...at(148, 208) },
  ruins_trail: { name: 'Trilha das ruínas', ...at(14, 213) },
} as const
export type PlaceId = keyof typeof PLACES

const p = (east: number, north: number) => at(east, north)
export const PATHS: { width: number; points: Point[] }[] = [
  { width: 5, points: [p(0, -100), p(-2, -70), p(3, -40), p(0, 0)] },
  { width: 5, points: [p(0, 0), p(8, 28), p(22, 60), p(30, 85), p(40, 108), p(55, 130), p(68, 158)] },
  { width: 3.4, points: [p(0, -8), p(-18, -12), p(-32, -13)] },
  { width: 3.4, points: [p(0, -8), p(20, -9), p(38, -9)] },
  { width: 3, points: [p(9, 30), p(20, 28), p(30, 27)] },
  { width: 3, points: [p(0, 4), p(-16, 14), p(-33, 18), p(-50, 30), p(-61, 36)] },
  { width: 3, points: [p(-34, 18), p(-52, 8), p(-64, 5)] },
  { width: 3, points: [p(-32, -13), p(-52, -26), p(-64, -36)] },
  { width: 3, points: [p(10, 2), p(36, 8), p(60, 16)] },
  { width: 3, points: [p(68, 158), p(48, 176), p(28, 190), p(14, 213)] },
  { width: 3, points: [p(68, 158), p(92, 164), p(115, 178)] },
  { width: 3, points: [p(68, 158), p(80, 195), p(95, 230)] },
  { width: 3, points: [p(95, 230), p(124, 222), p(148, 208)] },
]
export const CLEARINGS: (Point & { r: number })[] = [
  { ...PLACES.clearing, r: 19 },
  { ...PLACES.fork, r: 11 },
  { ...PLACES.gather_glade, r: 17 },
  { ...PLACES.hunters_camp, r: 18 },
  { ...PLACES.crystal, r: 17 },
  // Onde Tharok aguarda, já além da barreira das ruínas.
  { ...at(4, 227), r: 8 },
]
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

const hash = (x: number, z: number) => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return n - Math.floor(n)
}
export function noise(x: number, z: number): number {
  const [ix, iz] = [Math.floor(x), Math.floor(z)]
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const [fx, fz] = [smooth(x - ix), smooth(z - iz)]
  const top = hash(ix, iz) * (1 - fx) + hash(ix + 1, iz) * fx
  const bottom = hash(ix, iz + 1) * (1 - fx) + hash(ix + 1, iz + 1) * fx
  return top * (1 - fz) + bottom * fz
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
/** Distância até a borda da trilha mais próxima (negativa dentro dela). */
export function pathDistance(x: number, z: number): number {
  let best = Math.hypot(x, z) - PLAZA_RADIUS
  for (const { width, points } of PATHS)
    for (let i = 1; i < points.length; i++) best = Math.min(best, segmentDistance(x, z, points[i - 1], points[i]) - width / 2)
  return best
}

const village = at(0, 0)
const forest = at(80, 180)
/** Distância com sinal até o limite jogável: negativa dentro, positiva na serra que cerca o vale. */
export function edgeDistance(x: number, z: number): number {
  return Math.min(
    Math.hypot(x - village.x, z - village.z) - 101,
    Math.hypot(x - forest.x, z - forest.z) - 80,
    segmentDistance(x, z, at(30, 80), at(52, 125)) - 13,
  )
}
export const inVillage = (x: number, z: number) => Math.hypot(x, z) < 96 && z > -88

export function height(x: number, z: number): number {
  const wild = smoothstep(82, 130, -z)
  const rolling = (noise(x / 26, z / 26) - 0.5) * (0.5 + wild * 2.4)
  const rise = smoothstep(80, 250, -z) * 7
  const edge = edgeDistance(x, z)
  const ridge = smoothstep(0, 46, edge) * (24 + noise(x / 22, z / 22) * 22)
  return rolling + rise + ridge
}

export type Area = 'Valebruma' | 'Floresta dos Sussurros'
export const areaAt = (x: number, z: number): Area => (inVillage(x, z) ? 'Valebruma' : 'Floresta dos Sussurros')
