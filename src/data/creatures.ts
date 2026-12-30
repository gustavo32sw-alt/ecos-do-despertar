import type { ModelName, TextureName } from '../engine/assets.ts'
import type { ItemId } from './items.ts'

type Creature = {
  name: string; model: ModelName; texture: TextureName; scale: number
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
  dummy: { name: 'Boneco de treino', model: 'mob_bolota', texture: 'mobs.webp', scale: 1, walk: 0, run: 0, style: 'melee', area: 0, ahead: 0, hp: 40, damage: 0, speed: 0, sight: 0, reach: 0, windup: 0, recover: 0, radius: 0.5, xp: 0, drops: [] },
} satisfies Record<string, Creature>
export type CreatureId = keyof typeof CREATURES
