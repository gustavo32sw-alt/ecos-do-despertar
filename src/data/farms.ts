import type { CreatureId } from './creatures.ts'
import type { ItemId } from './items.ts'
import type { RuneId } from './recipes.ts'
import { PLACES, POND, at, forestAt, type Point } from '../world/layout.ts'

export type EliteAffixId = 'bruto' | 'veloz' | 'ignea' | 'casca'

export type EliteAffix = {
  id: EliteAffixId
  name: string
  tint: number
  hpMult: number
  dmgMult: number
  speedMult: number
  windupMult: number
  recoverMult: number
  burnDps?: number
  burnSec?: number
  armorShell?: boolean
  goldBonus: number
}

export const ELITE_AFFIXES: Record<EliteAffixId, EliteAffix> = {
  bruto: {
    id: 'bruto', name: 'Bruto', tint: 0xc97062,
    hpMult: 2.2, dmgMult: 1.35, speedMult: 0.9, windupMult: 1.15, recoverMult: 1.1,
    goldBonus: 18,
  },
  veloz: {
    id: 'veloz', name: 'Veloz', tint: 0x82d8ff,
    hpMult: 1.5, dmgMult: 1.1, speedMult: 1.35, windupMult: 0.72, recoverMult: 0.75,
    goldBonus: 15,
  },
  ignea: {
    id: 'ignea', name: 'Ígnea', tint: 0xff8a3a,
    hpMult: 1.75, dmgMult: 1.2, speedMult: 1.05, windupMult: 0.95, recoverMult: 0.95,
    burnDps: 4, burnSec: 2.5, goldBonus: 20,
  },
  casca: {
    id: 'casca', name: 'Casca', tint: 0x9fa8c4,
    hpMult: 2.0, dmgMult: 1.15, speedMult: 0.95, windupMult: 1.05, recoverMult: 1.0,
    armorShell: true, goldBonus: 22,
  },
}

export type FarmZone = {
  id: string
  name: string
  center: Point
  radius: number
  minLevel: number
  pack: CreatureId[]
  eliteChance: number
  affixes: EliteAffixId[]
  goldRange: [number, number]
  runePool: { rune: RuneId; chance: number }[]
  bonusDrops: { item: ItemId; chance: number }[]
  respawnSec: number
}

export const FARM_ZONES: FarmZone[] = [
  {
    id: 'glade_herbs', name: 'Clareira das Ervas', center: PLACES.gather_glade, radius: 18, minLevel: 1,
    pack: ['goblin', 'goblin', 'herbalist', 'hare'],
    eliteChance: 0.14, affixes: ['veloz', 'ignea'],
    goldRange: [4, 11],
    runePool: [{ rune: 'ember', chance: 0.08 }, { rune: 'surge', chance: 0.08 }],
    bonusDrops: [{ item: 'glow_spore', chance: 0.25 }, { item: 'herb', chance: 0.45 }],
    respawnSec: 42,
  },
  {
    id: 'hunters_woods', name: 'Acampamento & Mata Leste', center: PLACES.hunters_camp, radius: 20, minLevel: 3,
    pack: ['cervine', 'boar', 'hollow', 'fox'],
    eliteChance: 0.18, affixes: ['bruto', 'veloz', 'ignea'],
    goldRange: [8, 18],
    runePool: [{ rune: 'ember', chance: 0.1 }, { rune: 'surge', chance: 0.1 }, { rune: 'aim', chance: 0.12 }],
    bonusDrops: [{ item: 'split_tusk', chance: 0.22 }, { item: 'crystal_spine', chance: 0.18 }],
    respawnSec: 48,
  },
  {
    id: 'pond_lair', name: 'Toca do Lago', center: POND, radius: 14, minLevel: 4,
    pack: ['mudling', 'mudling', 'sap', 'beetle'],
    eliteChance: 0.18, affixes: ['casca', 'bruto'],
    goldRange: [9, 20],
    runePool: [{ rune: 'anchor', chance: 0.14 }, { rune: 'beacon', chance: 0.12 }],
    bonusDrops: [{ item: 'clay_heart', chance: 0.24 }, { item: 'clear_core', chance: 0.2 }],
    respawnSec: 48,
  },
  {
    id: 'serra_pack', name: 'Alcateia da Serra', center: forestAt(134, 219), radius: 18, minLevel: 6,
    pack: ['wolf', 'greywolf', 'alpha'],
    eliteChance: 0.26, affixes: ['veloz', 'bruto', 'casca'],
    goldRange: [15, 32],
    runePool: [{ rune: 'aim', chance: 0.14 }, { rune: 'beacon', chance: 0.12 }, { rune: 'coldstar', chance: 0.09 }],
    bonusDrops: [{ item: 'white_pelt', chance: 0.12 }, { item: 'wolf_pelt', chance: 0.45 }],
    respawnSec: 55,
  },
  {
    id: 'mine_gallery', name: 'Galeria da Mina', center: at(266, 220), radius: 18, minLevel: 5,
    pack: ['goblin', 'hollow', 'goblin'],
    eliteChance: 0.24, affixes: ['bruto', 'casca', 'ignea'],
    goldRange: [12, 28],
    runePool: [{ rune: 'anchor', chance: 0.12 }, { rune: 'rupture', chance: 0.1 }],
    bonusDrops: [{ item: 'moss_shard', chance: 0.35 }, { item: 'pedraluz', chance: 0.28 }],
    respawnSec: 50,
  },
  {
    id: 'blight_approach', name: 'Bosque Apodrecido', center: PLACES.blight_wood, radius: 24, minLevel: 9,
    pack: ['hollow', 'wolf', 'greywolf', 'alpha'],
    eliteChance: 0.32, affixes: ['ignea', 'bruto', 'veloz', 'casca'],
    goldRange: [22, 46],
    runePool: [{ rune: 'rupture', chance: 0.14 }, { rune: 'coldstar', chance: 0.14 }, { rune: 'bark', chance: 0.08 }],
    bonusDrops: [{ item: 'moss_shard', chance: 0.3 }, { item: 'white_pelt', chance: 0.18 }],
    respawnSec: 60,
  },
]

export type WorldEventKind = 'goblin_cache' | 'blue_rift' | 'pack_ambush'

export type WorldEventDef = {
  kind: WorldEventKind
  title: string
  subtitle: string
  durationSec: number
  zoneIds: string[]
  bonusGold: [number, number]
  bonusXp: number
  runeReward?: { rune: RuneId; chance: number }
}

export const WORLD_EVENTS: WorldEventDef[] = [
  {
    kind: 'goblin_cache',
    title: 'Goblin Saqueador',
    subtitle: 'Um batedor carregando espólios fugiu para a clareira',
    durationSec: 55,
    zoneIds: ['glade_herbs', 'hunters_woods', 'mine_gallery'],
    bonusGold: [35, 65],
    bonusXp: 90,
    runeReward: { rune: 'surge', chance: 0.35 },
  },
  {
    kind: 'blue_rift',
    title: 'Fenda Pulsante',
    subtitle: 'Cristais azuis abriram uma onda de caça na mata',
    durationSec: 85,
    zoneIds: ['hunters_woods', 'pond_lair', 'blight_approach'],
    bonusGold: [30, 55],
    bonusXp: 120,
    runeReward: { rune: 'rupture', chance: 0.3 },
  },
  {
    kind: 'pack_ambush',
    title: 'Emboscada da Alcateia',
    subtitle: 'Predadores avançaram com bônus de experiência',
    durationSec: 75,
    zoneIds: ['serra_pack', 'blight_approach'],
    bonusGold: [28, 50],
    bonusXp: 140,
    runeReward: { rune: 'coldstar', chance: 0.25 },
  },
]

export function rollGold(range: [number, number], isElite: boolean, affix?: EliteAffixId): number {
  const [min, max] = range
  const base = min + Math.floor(Math.random() * (max - min + 1))
  if (!isElite) return base
  const extra = affix ? ELITE_AFFIXES[affix].goldBonus : 15
  return Math.round(base * 2 + extra)
}

export function rollFarmRune(zone: FarmZone, isElite: boolean): RuneId | null {
  const mult = isElite ? 2.1 : 0.45
  for (const entry of zone.runePool) {
    if (Math.random() < Math.min(0.75, entry.chance * mult)) return entry.rune
  }
  return null
}
