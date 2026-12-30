/** Relevo, biomas e rios do mundo aberto. Sem imports: é a base de `layout.ts`. */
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

function fractal(x: number, z: number, octaves: number, ridged = false): number {
  let value = 0, amp = 0.5, freq = 1, sum = 0
  for (let i = 0; i < octaves; i++) {
    let n = noise(x * freq, z * freq)
    if (ridged) n = (1 - Math.abs(n * 2 - 1)) ** 2
    value += n * amp
    sum += amp
    amp *= 0.5
    freq *= 2.07
  }
  return value / sum
}

/** Coordenadas do pack (Vila de Mira em 20, 320) para as do jogo, onde a praça é a origem. */
export const PACK = { x: 22, z: 305 }
export const fromPack = (x: number, z: number) => ({ x: x - PACK.x, z: z - PACK.z })
const HALF = 600

/** Serras no norte e noroeste, colinas no centro, bacia a leste e mar no sul. Negativo abaixo de -9 é água. */
export function elevation(x: number, z: number): number {
  const [nx, nz] = [(x + PACK.x) / HALF, (z + PACK.z) / HALF]
  const north = Math.max(0, -nz - 0.15) * 1.4
  const northWest = Math.max(0, -nx * 0.6 - nz * 0.8 - 0.15) * 1.2
  const mountain = fractal(nx * 2.1 + 10, nz * 2.1 - 5, 4, true) * (north + northWest) * 75
  const hills = (fractal(nx * 1.5 + 3, nz * 1.5 + 7, 3) - 0.5) * 28
  const land = mountain + hills - Math.max(0, nx - 0.35) * 28 - Math.max(0, nz - 0.62) * 60 - 2
  // Costa recortada: perto da borda o terreno afunda no mar e o mapa vira um continente.
  const shore = (nx ** 4 + nz ** 4) ** 0.25 + (fractal(nx * 4 + 20, nz * 4 + 20, 3) - 0.5) * 0.24
  const coast = Math.max(0, Math.min(1, (shore - 0.9) / 0.1))
  const h = land * (1 - coast) - 17 * coast
  return h < -14 ? -14 + (h + 14) * 0.25 : h
}
export const SEA_LEVEL = -9

export const RIVERS: [number, number][][] = [
  [[-330, -880], [-370, -700], [-340, -520], [-330, -380], [-260, -260], [-170, -190], [-60, -200], [60, -190], [150, -120], [165, 0], [195, 110], [235, 200], [265, 295]],
  [[-60, -200], [60, -310], [180, -300], [290, -220], [420, -170], [560, -150]],
]
/** O ponto do leito deste rio mais perto de (x, z). */
export function onRiver(river: [number, number][], x: number, z: number): [number, number] {
  let best: [number, number] = river[0]
  for (let i = 1; i < river.length; i++) {
    const [ax, az] = river[i - 1]
    const [dx, dz] = [river[i][0] - ax, river[i][1] - az]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    const at: [number, number] = [ax + dx * t, az + dz * t]
    if (Math.hypot(x - at[0], z - at[1]) < Math.hypot(x - best[0], z - best[1])) best = at
  }
  return best
}
export function riverDistance(x: number, z: number): number {
  let best = Infinity
  for (const river of RIVERS)
    for (let i = 1; i < river.length; i++) {
      const [ax, az] = river[i - 1]
      const [dx, dz] = [river[i][0] - ax, river[i][1] - az]
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
    }
  return best
}

export const BIOMES = {
  meadow: { name: 'Prado de Mira', color: '#8fbf5a', trees: 0.05 },
  forest: { name: 'Mata Fechada', color: '#3f7a48', trees: 0.55 },
  rocky: { name: 'Planalto Rochoso', color: '#8f9094', trees: 0.04 },
  swamp: { name: 'Pântano das Névoas', color: '#5e6e3a', trees: 0.18 },
  savanna: { name: 'Colinas de Outono', color: '#c9a44b', trees: 0.1 },
  snow: { name: 'Serra do Norte', color: '#dfe9f2', trees: 0.16 },
  desert: { name: 'Dunas de Âmbar', color: '#d9bd7e', trees: 0.004 },
  beach: { name: 'Costa', color: '#e3d2a0', trees: 0 },
} as const
export type Biome = keyof typeof BIOMES

export function biomeOf(x: number, z: number): Biome {
  const [nx, nz] = [(x + PACK.x) / HALF, (z + PACK.z) / HALF]
  const h = elevation(x, z)
  if (h < SEA_LEVEL + 3) return 'beach'
  if (nx > 0.3 && nz < -0.34 && h < 40) return 'desert'
  const temperature = (nz + 1) * 0.5 * 0.85 + Math.max(0, -nx) * 0.2 - h / 260
  if (temperature < 0.12 || h > 38) return 'snow'
  const moisture = fractal(nx * 2 + 100, nz * 2 + 100, 4) * 0.65 + Math.max(0, 1 - riverDistance(x, z) / 85) * 0.4 + Math.max(0, nx - 0.2) * 0.45
  if (moisture > 0.66 && nx > 0.12) return 'swamp'
  if (moisture > 0.48 && nz < -0.05) return 'forest'
  if (h > 22 || (nx < -0.3 && nz < -0.1)) return 'rocky'
  if (temperature > 0.55 && nx < -0.1) return 'savanna'
  return 'meadow'
}
