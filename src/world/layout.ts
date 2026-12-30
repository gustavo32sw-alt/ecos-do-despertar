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
  clearing: { name: 'Primeira clareira', ...at(55, 130) },
  fork: { name: 'Bifurcação', ...at(68, 158) },
  gather_glade: { name: 'Clareira das ervas', ...at(28, 190) },
  hunters_camp: { name: 'Acampamento dos caçadores', ...at(115, 178) },
  crystal: { name: 'Clareira do cristal', ...at(95, 230) },
  mine_trail: { name: 'Trilha da mina', ...at(156, 208.5) },
  mine_yard: { name: 'Pátio abandonado', ...at(172, 211) },
  ruins_trail: { name: 'Trilha das ruínas', ...at(14, 213) },
  ruin_hall: { name: 'Salão dos Selos', ...at(-27, 239) },
  ruin_arena: { name: 'Arena do Guardião', ...at(-62, 250) },
  ruin_vault: { name: 'Câmara do Mapa', ...at(-66, 284) },
  safe_glade: { name: 'Clareira das Cinco Pedras', ...at(58, 214) },
  shadow_market: { name: 'Mercado das Sombras', ...at(-106, -80) },
  mine_gallery: { name: 'Galeria de minério', ...at(266, 220) },
  mine_branch: { name: 'Ramal norte', ...at(262, 249) },
  mine_chamber: { name: 'Câmara de cristais', ...at(318, 254) },
  mine_door: { name: 'Porta antiga', ...at(316, 284) },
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
  // Dōjō e pátio.
  { width: 2.6, points: [p(46, 11), p(54, 28), p(66, 39)] },
  { width: 13, points: [p(63, 40), p(69, 40)] },
  // Capela e adro.
  { width: 3, points: [p(-16, 14), p(-22, 30), p(-33, 43)] },
  { width: 13, points: [p(-36, 42), p(-31, 42)] },
  { width: 3, points: [p(68, 158), p(48, 176), p(28, 190), p(14, 213)] },
  { width: 3, points: [p(68, 158), p(92, 164), p(115, 178)] },
  { width: 3, points: [p(68, 158), p(80, 195), p(95, 230)] },
  { width: 3, points: [p(95, 230), p(124, 222), p(148, 208), p(156, 208.5), p(184, 211.5)] },
  { width: 2.4, points: [p(80, 195), p(71, 203), p(64.5, 208.5)] },
  { width: 2, points: [p(-52, -26), p(-55, -44), p(-64, -57), p(-78, -60)] },
  { width: 2.4, points: [p(-78, -60), p(-99, -75)] },
  { width: 13, points: [p(168, 209), p(176, 213)] },
]
export const CLEARINGS: (Point & { r: number })[] = [
  { ...PLACES.clearing, r: 19 },
  { ...PLACES.fork, r: 11 },
  { ...PLACES.gather_glade, r: 17 },
  { ...PLACES.hunters_camp, r: 18 },
  { ...PLACES.crystal, r: 17 },
  { ...PLACES.mine_yard, r: 14 },
  // Diante da boca da mina e do arco por onde a passagem antiga sai.
  { ...at(188, 212), r: 9 },
  { ...at(25, 214), r: 6 },
  { ...PLACES.safe_glade, r: 12 },
]

/**
 * Clareira segura: cinco pedras rúnicas em volta de um chão plano e vazio.
 * shortcut: uma só, em ponto fixo; escolher por semente entre vários pontos quando houver servidor.
 */
export const GLADE = { ...PLACES.safe_glade, r: 8.5 }
/** Para onde a abertura entre as pedras olha: a trilha do cristal. */
export const GLADE_DOOR = Math.atan2(at(80, 195).x - GLADE.x, at(80, 195).z - GLADE.z)
export const inGlade = (x: number, z: number): boolean => Math.hypot(x - GLADE.x, z - GLADE.z) < GLADE.r
/** Lago raso na mata, a leste da bifurcação: a toca dos Barrolhos. */
export const POND = { ...at(112, 146), r: 6 }
const POND_LEVEL = 1.6
export const inPond = (x: number, z: number): boolean => Math.hypot(x - POND.x, z - POND.z) < POND.r
/** Mercado das Sombras: um vão na serra a sudoeste, atrás do estábulo. */
export const MARKET = { ...PLACES.shadow_market, r: 11 }
export const MARKET_MOUTH = at(-78, -60)

/**
 * A mina é um setor à parte, a leste do vale (perto da coordenada do GDD), ligado a ele por portas.
 * Salas e galerias são círculos e corredores; paredes, teto, mapa e colisão saem da mesma conta.
 */
export const inMine = (x: number): boolean => x > 228
export const MINE_BOUNDS = { minX: 234, maxX: 342, minZ: -302, maxZ: -196 }
type Room = Point & { r: number }
const room = (east: number, north: number, r: number): Room => ({ ...at(east, north), r })
export const ROOMS = { mouth: room(246, 214, 5.5), gallery: room(266, 220, 12), branch: room(262, 249, 8), front: room(292, 236, 8.5), chamber: room(318, 254, 15), door: room(316, 284, 7) }
const TUNNELS: [Room, Room, number][] = [
  [ROOMS.mouth, ROOMS.gallery, 3.2], [ROOMS.gallery, ROOMS.branch, 2.8], [ROOMS.gallery, ROOMS.front, 3.4],
  [ROOMS.front, ROOMS.chamber, 3.2], [ROOMS.chamber, ROOMS.door, 3.2],
]
/** Ruínas de Kael'Thar: a céu aberto, a oeste da trilha. Escadaria → átrio → selos → arena → câmara. */
export const RUINS = { court: room(-6, 228, 9), hall: { ...PLACES.ruin_hall, r: 11 }, arena: { ...PLACES.ruin_arena, r: 18 }, vault: { ...PLACES.ruin_vault, r: 8 } }
export const RUIN_HALLS: [Point, Point, number][] = [
  [PLACES.ruins_trail, RUINS.court, 3.2], [RUINS.court, RUINS.hall, 3.4], [RUINS.hall, RUINS.arena, 3.4], [RUINS.arena, RUINS.vault, 3.4],
]
/** Negativa dentro das ruínas, positiva fora dos muros. */
export function ruinEdge(x: number, z: number): number {
  let best = Infinity
  for (const r of Object.values(RUINS)) best = Math.min(best, Math.hypot(x - r.x, z - r.z) - r.r)
  for (const [a, b, half] of RUIN_HALLS) best = Math.min(best, segmentDistance(x, z, a, b) - half)
  return best
}
const RUIN_LEVEL = 8.4
const GLADE_LEVEL = 6.4
/** Distância desde o começo da trilha das ruínas; a escadaria sobe entre 4 e 16 m. */
export const climb = (x: number, z: number): number => Math.hypot(x - PLACES.ruins_trail.x, z - PLACES.ruins_trail.z)

/** Negativa dentro da mina, positiva na rocha. */
export function mineEdge(x: number, z: number): number {
  let best = Infinity
  for (const r of Object.values(ROOMS)) best = Math.min(best, Math.hypot(x - r.x, z - r.z) - r.r)
  for (const [a, b, half] of TUNNELS) best = Math.min(best, segmentDistance(x, z, a, b) - half)
  return best + (noise(x / 2.7, z / 2.7) - 0.5) * 1.1
}
/** Chão que desce devagar para o fundo da mina. */
export const mineFloor = (x: number, z: number): number => -0.045 * clamp(x - 246, 0, 90) + (noise(x / 5, z / 5) - 0.5) * 0.35
/** Altura livre: baixa nas galerias, alta no meio das salas. Fora da mina não há teto. */
export const ceiling = (x: number, z: number): number =>
  inMine(x) ? mineFloor(x, z) + 3.7 + clamp(-mineEdge(x, z), 0, 10) * 0.55 + (noise(x / 3 + 7, z / 3) - 0.5) * 0.9 - smoothstep(-0.9, 1.7, mineEdge(x, z)) * 7 : Infinity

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
  if (inMine(x)) return mineEdge(x, z)
  return Math.min(
    Math.hypot(x - village.x, z - village.z) - 101,
    Math.hypot(x - forest.x, z - forest.z) - 80,
    segmentDistance(x, z, at(30, 80), at(52, 125)) - 13,
    segmentDistance(x, z, at(140, 206), PLACES.mine_yard) - 4.6,
    segmentDistance(x, z, PLACES.mine_yard, at(186, 211.8)) - 3.2,
    Math.hypot(x - PLACES.mine_yard.x, z - PLACES.mine_yard.z) - 14,
    ruinEdge(x, z),
    Math.hypot(x - MARKET.x, z - MARKET.z) - MARKET.r,
    segmentDistance(x, z, MARKET_MOUTH, MARKET) - 2.7,
  )
}
export const inVillage = (x: number, z: number) => Math.hypot(x, z) < 96 && z > -88
/** Do fim da vila até a clareira do mercado. */
const approach = (x: number, z: number) => segmentDistance(x, z, MARKET_MOUTH, MARKET) < 5
export const inMarket = (x: number, z: number) => Math.hypot(x - MARKET.x, z - MARKET.z) < MARKET.r + 2
/** Lugares onde nenhuma criatura fere ninguém. */
export const inHaven = (x: number, z: number) => inVillage(x, z) || inGlade(x, z) || inMarket(x, z) || approach(x, z)

const mouth = at(192, 212)
/** 1 no paredão da entrada da mina, 0 longe dele. */
export const nearMouth = (x: number, z: number) => smoothstep(20, 9, Math.hypot(x - mouth.x, z - mouth.z))
export function height(x: number, z: number): number {
  if (inMine(x)) return mineFloor(x, z) + smoothstep(0, 1.8, mineEdge(x, z)) * 9
  const wild = smoothstep(82, 130, -z)
  const rolling = (noise(x / 26, z / 26) - 0.5) * (0.5 + wild * 2.4)
  const rise = smoothstep(80, 250, -z) * 7
  const edge = edgeDistance(x, z)
  const ridge = smoothstep(0, 46, edge) * (24 + noise(x / 22, z / 22) * 22)
  // Paredão da entrada da mina: ali a serra sobe de uma vez.
  const cliff = smoothstep(0, 4, edge) * nearMouth(x, z) * 10
  const paved = smoothstep(5, 0, ruinEdge(x, z)) * smoothstep(4, 16, climb(x, z))
  const flat = smoothstep(GLADE.r + 11, GLADE.r + 3, Math.hypot(x - GLADE.x, z - GLADE.z))
  const shore = smoothstep(POND.r + 8, POND.r + 2, Math.hypot(x - POND.x, z - POND.z))
  const ground = ((rolling + rise) * (1 - paved) + RUIN_LEVEL * paved) * (1 - flat) + GLADE_LEVEL * flat
  return ground * (1 - shore) + POND_LEVEL * shore + ridge + cliff
}

export type Area = 'Valebruma' | 'Floresta dos Sussurros' | 'Mina de Pedraluz' | 'Ruínas de Kael’Thar' | 'Clareira segura' | 'Mercado das Sombras'
export const areaAt = (x: number, z: number): Area => (inMine(x) ? 'Mina de Pedraluz' : ruinEdge(x, z) < 1 && climb(x, z) > 8 ? 'Ruínas de Kael’Thar' : inMarket(x, z) ? 'Mercado das Sombras' : inVillage(x, z) || approach(x, z) ? 'Valebruma' : inGlade(x, z) ? 'Clareira segura' : 'Floresta dos Sussurros')
