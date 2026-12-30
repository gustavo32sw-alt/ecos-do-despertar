import type { ModelName, TextureName } from '../engine/assets.ts'
import type { ItemId } from './items.ts'
import { CRIMSON_ENEMIES, type CrimsonEnemyDef } from './crimson-woods.ts'

/**
 * guard: casca na frente, que só o golpe pesado ou o flanco vence. evade: salta de lado do primeiro golpe.
 * skittish: foge e só depois contra-ataca. sticky: deixa uma poça que prende os pés. mud: fica enterrado no lago e se refaz na água.
 */
export type Trait = 'guard' | 'evade' | 'skittish' | 'sticky' | 'mud'
export type Creature = {
  name: string
  /** Sem modelo importado, o corpo vem de `entities/forest-bodies.ts`. */
  model?: ModelName; texture?: TextureName; scale: number
  trait?: Trait
  /** Fogo dói 60% a mais, queima em dobro e atravessa a casca. */
  weak?: 'fire'
  attacks?: CrimsonEnemyDef['attacks']
  goldRange?: [number, number]
  /** Só existe enquanto uma missão espera por este evento, e luta mesmo dentro da vila. */
  prologue?: string
  /** Altura da barra de vida; ausente = 1,95 m. */
  tall?: number
  /** Distância máxima da toca antes de desistir; ausente = 30 m. */
  leash?: number
  /** Velocidade (m/s) em que o clipe de andar/correr não patina, com escala 1. */
  walk: number; run: number
  /** ranged atira e recua; charge investe em linha; melee bate numa área à frente. */
  style: 'ranged' | 'charge' | 'melee'
  area: number; ahead: number
  hp: number; damage: number; speed: number; sight: number; reach: number
  windup: number; recover: number; radius: number; xp: number; drops: { item: ItemId; chance: number }[]
}
/** Números de protótipo, para balancear. Nomes e drops da floresta vêm do bestiário do GDD; os lobos, do projeto Unity. */
export const CREATURES = {
  goblin: { name: 'Goblin Batedor', model: 'mob_bolota', texture: 'mobs.webp', scale: 1, walk: 1, run: 3.4, style: 'ranged', area: 0, ahead: 0, hp: 38, damage: 9, speed: 3.6, sight: 15, reach: 11, windup: 0.85, recover: 1.3, radius: 0.5, xp: 14, drops: [{ item: 'sling_part', chance: 0.6 }, { item: 'moss_shard', chance: 0.4 }] },
  herbalist: { name: 'Goblin Erveiro', model: 'mob_musgoso', texture: 'mobs.webp', scale: 1, walk: 0.8, run: 1.9, style: 'melee', area: 1.7, ahead: 1.2, hp: 58, damage: 12, speed: 2.6, sight: 11, reach: 2, windup: 0.9, recover: 1.3, radius: 0.6, xp: 18, drops: [{ item: 'herb', chance: 0.7 }, { item: 'spore_flask', chance: 0.45 }, { item: 'staff_arcane', chance: 0.08 }] },
  cervine: { name: 'Cervino de Espinhos', model: 'mob_galho', texture: 'mobs.webp', scale: 1, walk: 1.4, run: 5, style: 'charge', area: 0, ahead: 0, hp: 64, damage: 18, speed: 4.4, sight: 14, reach: 8.5, windup: 0.95, recover: 1.5, radius: 0.7, xp: 22, drops: [{ item: 'thorn_antler', chance: 0.55 }, { item: 'vine_fiber', chance: 0.6 }] },
  hollow: { name: 'Rastejante Oco', model: 'mob_cogumelao', texture: 'mobs.webp', scale: 1, walk: 0.8, run: 2.1, style: 'melee', area: 2.9, ahead: 0.4, hp: 82, damage: 15, speed: 2.5, sight: 5.5, reach: 2.4, windup: 1, recover: 1.4, radius: 0.8, xp: 26, drops: [{ item: 'bark_plate', chance: 0.6 }, { item: 'sap_drop', chance: 0.55 }] },
  wolf: { name: 'Lobo da Matilha', model: 'lobo_marrom', texture: 'lobos.webp', scale: 1, walk: 1.2, run: 4.4, style: 'melee', area: 1.2, ahead: 1.1, hp: 48, damage: 10, speed: 5.2, sight: 15, reach: 1.9, windup: 0.6, recover: 1.1, radius: 0.5, xp: 18, drops: [{ item: 'wolf_pelt', chance: 0.5 }] },
  greywolf: { name: 'Lobo da Matilha', model: 'lobo_cinza', texture: 'lobos.webp', scale: 1, walk: 1.2, run: 4.4, style: 'melee', area: 1.2, ahead: 1.1, hp: 48, damage: 10, speed: 5, sight: 15, reach: 1.9, windup: 0.6, recover: 1.1, radius: 0.5, xp: 18, drops: [{ item: 'wolf_pelt', chance: 0.5 }] },
  alpha: { name: 'Lobo Branco, líder da matilha', model: 'lobo_branco', texture: 'lobos.webp', scale: 1.35, walk: 1.4, run: 4.8, style: 'charge', area: 0, ahead: 0, hp: 240, damage: 22, speed: 5, sight: 18, reach: 8, windup: 0.8, recover: 1.2, radius: 0.85, xp: 90, drops: [{ item: 'greatsword_guardian', chance: 0.35 }, { item: 'white_pelt', chance: 1 }, { item: 'wolf_pelt', chance: 1 }] },
  boar: { name: 'Javali de Musgo', scale: 1, tall: 1.75, walk: 1.2, run: 4.6, style: 'charge', area: 0, ahead: 0, hp: 72, damage: 16, speed: 3.8, sight: 11, reach: 8, windup: 1.05, recover: 1.9, radius: 0.7, xp: 22, drops: [{ item: 'moss_bristle', chance: 0.6 }, { item: 'split_tusk', chance: 0.4 }] },
  sap: { name: 'Gota de Seiva', scale: 1, tall: 1.6, trait: 'sticky', walk: 1, run: 2.4, style: 'melee', area: 2.2, ahead: 0.6, hp: 44, damage: 8, speed: 2.4, sight: 10, reach: 2.3, windup: 0.95, recover: 1.5, radius: 0.55, xp: 14, drops: [{ item: 'sap_gel', chance: 0.65 }, { item: 'clear_core', chance: 0.25 }] },
  beetle: { name: 'Besouro Cogumelo', scale: 1, tall: 1.9, trait: 'guard', walk: 0.9, run: 2.2, style: 'melee', area: 1.5, ahead: 1.3, hp: 70, damage: 14, speed: 2.3, sight: 9, reach: 2.2, windup: 0.9, recover: 1.7, radius: 0.75, xp: 24, drops: [{ item: 'chitin_plate', chance: 0.55 }, { item: 'glow_spore', chance: 0.45 }] },
  hare: { name: 'Lebre de Espinhos', scale: 1, tall: 1.5, trait: 'skittish', walk: 1.3, run: 5.5, style: 'charge', area: 0, ahead: 0, hp: 30, damage: 9, speed: 5.9, sight: 8, reach: 8, windup: 0.6, recover: 1.1, radius: 0.4, xp: 13, drops: [{ item: 'fur_tuft', chance: 0.65 }, { item: 'thorn_vine', chance: 0.4 }] },
  mudling: { name: 'Barrolho', scale: 1, tall: 1.85, trait: 'mud', leash: 15, walk: 0.8, run: 1.9, style: 'melee', area: 1.9, ahead: 1, hp: 88, damage: 15, speed: 2.6, sight: 6.5, reach: 2.2, windup: 1, recover: 1.5, radius: 0.7, xp: 26, drops: [{ item: 'smooth_pebble', chance: 0.65 }, { item: 'clay_heart', chance: 0.3 }] },
  fox: { name: 'Raposa de Pedra', scale: 1, tall: 1.5, trait: 'evade', walk: 1.4, run: 5, style: 'melee', area: 1.1, ahead: 1.1, hp: 42, damage: 11, speed: 5, sight: 13, reach: 1.9, windup: 0.55, recover: 1.2, radius: 0.45, xp: 20, drops: [{ item: 'russet_fur', chance: 0.55 }, { item: 'crystal_spine', chance: 0.35 }] },
  crimson_sprout: { ...CRIMSON_ENEMIES.crimson_sprout, model: 'broto_carmesim', texture: 'carmesim.png', weak: 'fire', scale: 1, tall: 3.6, walk: 1.5, run: 3.4, style: 'ranged', area: 0, ahead: 0, sight: 17, reach: 11, recover: 1.4, xp: 32, drops: CRIMSON_ENEMIES.crimson_sprout.drops.map((item) => ({ item, chance: 0.6 })) },
  crimson_elder: { ...CRIMSON_ENEMIES.crimson_elder, model: 'anciao_casca', texture: 'carmesim.png', weak: 'fire', scale: 1.15, tall: 7.2, trait: 'guard', leash: 34, walk: 1.5, run: 3, style: 'melee', area: 5.5, ahead: 0, sight: 20, reach: 9, recover: 1.9, xp: 180, drops: CRIMSON_ENEMIES.crimson_elder.drops.map((item) => ({ item, chance: item === 'crimson_core' ? 1 : 0.7 })) },
  sentinel: { name: 'Boneco da capela', scale: 1, prologue: 'block:sentinel', walk: 0, run: 0, style: 'melee', area: 1.6, ahead: 1.2, hp: 100, damage: 0, speed: 0, sight: 5, reach: 2.6, windup: 0.9, recover: 1.2, radius: 0.5, xp: 0, drops: [] },
  specter: { name: 'Espectro de Cinza', scale: 1, tall: 2.1, prologue: 'kill:specter', walk: 1, run: 2.6, style: 'melee', area: 1.3, ahead: 1.1, hp: 34, damage: 7, speed: 2.6, sight: 16, reach: 1.9, windup: 0.85, recover: 1.4, radius: 0.5, xp: 10, drops: [] },
  striker: { name: 'Poste de treino', scale: 1, prologue: 'dodge:striker', walk: 0, run: 0, style: 'melee', area: 1.6, ahead: 1.2, hp: 100, damage: 0, speed: 0, sight: 5, reach: 2.6, windup: 0.9, recover: 1.2, radius: 0.5, xp: 0, drops: [] },
  mark: { name: 'Alvo do dōjō', scale: 1, prologue: 'combo:mark', walk: 0, run: 0, style: 'melee', area: 0, ahead: 0, hp: 100, damage: 0, speed: 0, sight: 0, reach: 0, windup: 0, recover: 0, radius: 0.5, xp: 0, drops: [] },
  sensei: { name: 'Daiki Kuroda', scale: 1, tall: 2.1, prologue: 'kill:sensei', leash: 14, walk: 1.2, run: 4, style: 'melee', area: 1.4, ahead: 1.1, hp: 90, damage: 8, speed: 2.8, sight: 14, reach: 2, windup: 0.75, recover: 1.2, radius: 0.45, xp: 0, drops: [] },
  leader: { name: 'Lobo Líder Branco', model: 'lobo_branco', texture: 'lobos.webp', scale: 1.2, prologue: 'kill:leader', leash: 20, walk: 1.4, run: 4.8, style: 'charge', area: 0, ahead: 0, hp: 115, damage: 12, speed: 4.6, sight: 14, reach: 7, windup: 0.95, recover: 1.5, radius: 0.75, xp: 40, drops: [] },
  dummy: { name: 'Boneco de treino', model: 'mob_bolota', texture: 'mobs.webp', scale: 1, walk: 0, run: 0, style: 'melee', area: 0, ahead: 0, hp: 40, damage: 0, speed: 0, sight: 0, reach: 0, windup: 0, recover: 0, radius: 0.5, xp: 0, drops: [] },
} satisfies Record<string, Creature>
export type CreatureId = keyof typeof CREATURES
