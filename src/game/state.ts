import { ITEMS, type ItemId } from '../data/items.ts'
import { QUEST_ORDER, type QuestId } from '../data/quests.ts'

export type QuestStatus = 'Locked' | 'Available' | 'Active' | 'ReadyToTurnIn' | 'Completed'
const STATUSES: QuestStatus[] = ['Locked', 'Available', 'Active', 'ReadyToTurnIn', 'Completed']
export type QuestState = { status: QuestStatus; progress: Record<string, number>; turnIn?: string }

export const SAVE_VERSION = 1
/** Corpos jogáveis; mudam só a aparência. */
export const BODIES = ['viajante', 'viajante_f', 'goblin'] as const
export type BodyId = (typeof BODIES)[number]
export type GameState = {
  version: number
  name: string
  body: BodyId
  essence: 'flame'
  level: number
  xp: number
  hp: number
  gold: number
  items: Partial<Record<ItemId, number>>
  quests: Record<QuestId, QuestState>
  discovered: string[]
  position: { x: number; z: number }
}

export const START = { x: 0, z: 88 }
export const maxHp = (level: number) => 100 + (level - 1) * 12
export const xpToNext = (level: number) => 50 + level * 30

export function newGame(name: string, body: BodyId = 'viajante'): GameState {
  const quests = Object.fromEntries(QUEST_ORDER.map((id) => [id, { status: 'Locked', progress: {} }])) as unknown as GameState['quests']
  quests.Q01.status = 'Active'
  return { version: SAVE_VERSION, name: name.trim().slice(0, 18) || 'Viajante', body, essence: 'flame', level: 1, xp: 0, hp: maxHp(1), gold: 0, items: {}, quests, discovered: [], position: { ...START } }
}

/** Soma experiência e devolve quantos níveis subiu. */
export function gainXp(state: GameState, amount: number): number {
  const before = state.level
  state.xp += amount
  while (state.xp >= xpToNext(state.level)) state.xp -= xpToNext(state.level++)
  if (state.level > before) state.hp = maxHp(state.level)
  return state.level - before
}

export const count = (state: GameState, item: ItemId) => state.items[item] ?? 0
export function addItem(state: GameState, item: ItemId, amount = 1): void {
  state.items[item] = count(state, item) + amount
}
export function removeItem(state: GameState, item: ItemId, amount: number): boolean {
  if (count(state, item) < amount) return false
  state.items[item] = count(state, item) - amount
  if (!state.items[item]) delete state.items[item]
  return true
}

const number = (value: unknown, fallback: number, min = 0, max = 1e9) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {})

/** Lê um save de qualquer versão conhecida. Campo ausente ou inválido vira o valor inicial; save ilegível lança erro. */
export function parseSave(text: string): GameState {
  const raw: unknown = JSON.parse(text)
  const data = record(raw)
  if (typeof data.version !== 'number') throw new Error('Save sem versão')
  if (data.version > SAVE_VERSION) throw new Error('Save de uma versão mais nova do jogo')
  const state = newGame(typeof data.name === 'string' ? data.name : '', BODIES.find((id) => id === data.body))
  state.level = Math.floor(number(data.level, 1, 1, 99))
  state.xp = number(data.xp, 0)
  state.hp = number(data.hp, maxHp(state.level), 1, maxHp(state.level))
  state.gold = Math.floor(number(data.gold, 0))
  for (const [id, amount] of Object.entries(record(data.items))) if (id in ITEMS && number(amount, 0) >= 1) state.items[id as ItemId] = Math.floor(number(amount, 0))
  const quests = record(data.quests)
  for (const id of QUEST_ORDER) {
    const quest = record(quests[id])
    if (STATUSES.includes(quest.status as QuestStatus)) state.quests[id].status = quest.status as QuestStatus
    for (const [key, value] of Object.entries(record(quest.progress))) state.quests[id].progress[key] = number(value, 0)
    if (typeof quest.turnIn === 'string') state.quests[id].turnIn = quest.turnIn
    // Sem saber a quem entregar, a quest travaria: refaz os objetivos.
    else if (state.quests[id].status === 'ReadyToTurnIn') state.quests[id] = { status: 'Active', progress: {} }
  }
  // Quests acrescentadas depois que este save foi gravado precisam destravar a partir da última concluída.
  QUEST_ORDER.forEach((id, i) => {
    if (state.quests[id].status === 'Locked' && (i === 0 || state.quests[QUEST_ORDER[i - 1]].status === 'Completed')) state.quests[id].status = 'Active'
  })
  if (Array.isArray(data.discovered)) state.discovered = data.discovered.filter((id): id is string => typeof id === 'string')
  const position = record(data.position)
  state.position = { x: number(position.x, START.x, -1e3, 1e3), z: number(position.z, START.z, -1e3, 1e3) }
  return state
}

const KEY = 'ecos-do-despertar'
export function save(state: GameState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
export function load(): { state?: GameState; error?: string } {
  const text = localStorage.getItem(KEY)
  if (!text) return {}
  try {
    return { state: parseSave(text) }
  } catch (error) {
    // Guarda o original: começar um jogo novo não pode apagar um save que talvez dê para recuperar.
    localStorage.setItem(`${KEY}-ilegivel`, text)
    return { error: error instanceof Error ? error.message : String(error) }
  }
}
