import { BODIES, CLASSES, ESSENCES, EYES, HAIRS, SIZE, SKINS, VOWS, BLADES, defaultLook, defaultName, raceOf, stylesFor, type Choice, type ClassId, type EssenceId, type VowId, type BladeId } from '../data/creation.ts'
import { ITEMS, type ItemId } from '../data/items.ts'
import { ALL_QUESTS, QUESTS, QUEST_ORDER, type Quest, type QuestId } from '../data/quests.ts'
import { RECIPES, RINGS, RUNES, WEAPONS, type Recipe, type RecipeId, type RingId, type RuneId, type Weapon, type WeaponId } from '../data/recipes.ts'
import { GLADE, at, type Point } from '../world/layout.ts'

export type QuestStatus = 'Locked' | 'Available' | 'Active' | 'ReadyToTurnIn' | 'Completed'
const STATUSES: QuestStatus[] = ['Locked', 'Available', 'Active', 'ReadyToTurnIn', 'Completed']
export type QuestState = { status: QuestStatus; progress: Record<string, number>; turnIn?: string }

export type Camp = Point & { yaw: number }
export const SAVE_VERSION = 2
export type GameState = Choice & {
  version: number
  name: string
  weapon: WeaponId
  rune: RuneId | null
  /** 2º encaixe de runa (até 1 Pulsante equipada por vez). */
  rune2: RuneId | null
  ring: RingId | null
  /** Acampamento montado; enquanto existe, o kit não está na mochila. */
  camp: Camp | null
  /** Só o Paladino faz voto. */
  vow: VowId | null
  /** A lâmina que Daiki forjou para o Samurai. */
  blade: BladeId | null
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
export const maxHp = (state: Pick<GameState, 'level' | 'class'>) => Math.round((100 + (state.level - 1) * 12) * CLASSES[state.class].hp)
/** O que o voto muda agora: gasto da defesa, cura ao aparar e força do golpe. */
export function vowEffect(state: GameState): { guard: number; heal: number; power: number } {
  const vow = state.class === 'paladino' ? state.vow : null
  return { guard: vow === 'muralha' ? 0.7 : 1, heal: vow === 'vigilia' ? 0.06 : 0, power: vow === 'fardo' && state.hp < maxHp(state) * 0.4 ? 1.25 : 1 }
}
/** O Samurai treina de madeira: da primeira conversa com Daiki até o fim do prólogo. */
export const training = (state: GameState): boolean => state.class === 'samurai' && state.quests.P2.status !== 'Completed' && !!state.quests.P2.progress.meet
/** Sem lâmina escolhida, vale a Média. */
export const bladeOf = (state: GameState) => BLADES[(state.class === 'samurai' && state.blade) || 'media']
export const xpToNext = (level: number) => 50 + level * 30

export function newGame(name: string, choice: Partial<Choice> = {}): GameState {
  const quests = Object.fromEntries(ALL_QUESTS.map((id) => [id, { status: 'Locked', progress: {} }])) as unknown as GameState['quests']
  quests.Q01.status = 'Active'
  const { body = 'viajante', class: role = 'espadachim' } = choice
  for (const id of ALL_QUESTS) if ((QUESTS[id] as Quest).classes?.includes(role)) quests[id].status = 'Active'
  return { version: SAVE_VERSION, name: name.trim().slice(0, 18) || defaultName(role, choice.gender ?? (body === 'viajante_f' ? 'f' : 'm')), body, gender: body === 'viajante_f' ? 'f' : 'm', class: role, essence: 'flame', look: defaultLook(body), ...choice, weapon: 'travel', rune: null, rune2: null, ring: null, camp: null, vow: null, blade: null, level: 1, xp: 0, hp: maxHp({ level: 1, class: role }), gold: 0, items: {}, quests, discovered: [], position: { ...START } }
}

/** Soma experiência e devolve quantos níveis subiu. */
export function gainXp(state: GameState, amount: number): number {
  const before = state.level
  state.xp += amount
  while (state.xp >= xpToNext(state.level)) state.xp -= xpToNext(state.level++)
  if (state.level > before) state.hp = maxHp(state)
  return state.level - before
}

export function addGold(state: GameState, amount: number): number {
  const gained = Math.max(0, Math.round(amount))
  state.gold += gained
  return gained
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

export const owns = (state: GameState, id: WeaponId): boolean => {
  const { item }: Weapon = WEAPONS[id]
  return !item || count(state, item) > 0
}
export const offered = (state: GameState, { quest }: Recipe): boolean => !quest || state.quests[quest].status === 'Active'
/** Peça única que o jogador já tem; o kit montado também conta. */
export const had = (state: GameState, { once, gives }: Recipe): boolean => !!once && !!gives && (count(state, gives) > 0 || (gives === 'camp_kit' && !!state.camp))
export function canCraft(state: GameState, id: RecipeId): boolean {
  const recipe: Recipe = RECIPES[id]
  const { needs, price = 0 } = recipe
  return offered(state, recipe) && !had(state, recipe) && state.gold >= price && Object.entries(needs).every(([item, amount]) => count(state, item as ItemId) >= amount)
}
/** Gasta os materiais e entrega o resultado; sem material suficiente, nada muda. */
export function craft(state: GameState, id: RecipeId): boolean {
  if (!canCraft(state, id)) return false
  const { needs, gives, gold = 0, price = 0, amount: made = 1 }: Recipe = RECIPES[id]
  for (const [item, amount] of Object.entries(needs)) removeItem(state, item as ItemId, amount)
  if (gives) addItem(state, gives, made)
  state.gold += gold - price
  return true
}

export const activeRunes = (state: GameState): RuneId[] =>
  [state.rune, state.rune2].filter((id): id is RuneId => !!id)

export const hasRune = (state: GameState, id: RuneId): boolean =>
  state.rune === id || state.rune2 === id

export const canRune = (state: GameState, id: RuneId): boolean =>
  count(state, RUNES[id].item) > 0 && count(state, 'rune_socket') > 0

/** Permite até 2 runas diferentes (slot 1 e 2), mas no máximo 1 Pulsante equipada. */
export function canEquipRune(state: GameState, id: RuneId, slot: 1 | 2): boolean {
  if (!canRune(state, id)) return false
  const other = slot === 1 ? state.rune2 : state.rune
  if (other === id) return false
  if (other && RUNES[other].grade === 'pulsante' && RUNES[id].grade === 'pulsante') return false
  return true
}

export const canRing = (state: GameState, id: RingId): boolean => count(state, RINGS[id].item) > 0

/** Raio do conjunto montado: tenda, cordas e fogueira. */
export const CAMP_RADIUS = 2.9
/** O acampamento inteiro cabe dentro das cinco pedras? */
export const campFits = ({ x, z }: Point): boolean => Math.hypot(x - GLADE.x, z - GLADE.z) + CAMP_RADIUS <= GLADE.r - 0.3
export function pitchCamp(state: GameState, camp: Camp): boolean {
  if (state.camp || !campFits(camp) || !removeItem(state, 'camp_kit', 1)) return false
  state.camp = camp
  return true
}
export function packCamp(state: GameState): boolean {
  if (!state.camp) return false
  state.camp = null
  addItem(state, 'camp_kit')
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
  const state = newGame(typeof data.name === 'string' ? data.name : '', { body: BODIES.find((id) => id === data.body) ?? 'viajante' })
  // Nos humanos o corpo já diz o gênero; o goblin tem um corpo só para os dois.
  if (state.body === 'goblin' && data.gender === 'f') state.gender = 'f'
  state.class = (Object.keys(CLASSES) as ClassId[]).find((id) => id === data.class) ?? state.class
  state.essence = (Object.keys(ESSENCES) as EssenceId[]).find((id) => id === data.essence) ?? state.essence
  const look = record(data.look)
  state.look.size = number(look.size, 1, SIZE.min, SIZE.max)
  state.look.skin = Math.floor(number(look.skin, 0, 0, SKINS[raceOf(state.body)].length - 1))
  state.look.eyes = Math.floor(number(look.eyes, 0, 0, EYES.length - 1))
  state.look.style = stylesFor(state.body).find((id) => id === look.style) ?? state.look.style
  state.look.hair = Math.floor(number(look.hair, state.look.hair, 0, HAIRS.length - 1))
  state.level = Math.floor(number(data.level, 1, 1, 99))
  state.xp = number(data.xp, 0)
  state.hp = number(data.hp, maxHp(state), 1, maxHp(state))
  state.gold = Math.floor(number(data.gold, 0))
  for (const [id, amount] of Object.entries(record(data.items))) if (id in ITEMS && number(amount, 0) >= 1) state.items[id as ItemId] = Math.floor(number(amount, 0))
  const weapon = (Object.keys(WEAPONS) as WeaponId[]).find((id) => id === data.weapon)
  if (weapon && owns(state, weapon)) state.weapon = weapon
  const rune = (Object.keys(RUNES) as RuneId[]).find((id) => id === data.rune)
  if (rune && canRune(state, rune)) state.rune = rune
  const rune2 = (Object.keys(RUNES) as RuneId[]).find((id) => id === data.rune2)
  if (rune2 && canEquipRune(state, rune2, 2)) state.rune2 = rune2
  const ring = (Object.keys(RINGS) as RingId[]).find((id) => id === data.ring)
  if (ring && canRing(state, ring)) state.ring = ring
  if (state.class === 'paladino') state.vow = (Object.keys(VOWS) as VowId[]).find((id) => id === data.vow) ?? null
  if (state.class === 'samurai') state.blade = (Object.keys(BLADES) as BladeId[]).find((id) => id === data.blade) ?? null
  // Saves do mapa antigo: os pontos vão junto com a região.
  const moved = (p: Point): Point => ((data.version as number) < 2 ? at(p.x, -p.z) : p)
  if (data.camp) {
    const { x, z, yaw } = record(data.camp)
    const camp = { ...moved({ x: number(x, NaN, -1e3), z: number(z, NaN, -1e3) }), yaw: number(yaw, 0, -1e3) }
    // Clareira mudou de lugar ou dado ruim: o kit volta para a mochila em vez de sumir.
    if (campFits(camp)) state.camp = camp
    else if (!count(state, 'camp_kit')) addItem(state, 'camp_kit')
  }
  const quests = record(data.quests)
  for (const id of ALL_QUESTS) {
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
  for (const id of ALL_QUESTS) {
    const { after }: Quest = QUESTS[id]
    if (after && state.quests[id].status === 'Locked' && state.quests[after as QuestId].status === 'Completed') state.quests[id].status = 'Available'
  }
  // Save de antes da missão de classe: quem já passou da chegada não volta ao prólogo.
  for (const id of ALL_QUESTS) if (!(id in quests) && (QUESTS[id] as Quest).classes?.includes(state.class)) state.quests[id].status = state.quests.Q01.status === 'Completed' ? 'Completed' : 'Active'
  if (state.class === 'samurai' && !('P2' in quests) && state.quests.P2.status === 'Completed') state.blade = 'media'
  // Quem parou no duelo, antes de a mina existir no prólogo, segue para ela.
  const p2 = state.quests.P2
  if (p2.status === 'ReadyToTurnIn' && !p2.progress.alpha) p2.status = 'Active'
  if (Array.isArray(data.discovered)) state.discovered = data.discovered.filter((id): id is string => typeof id === 'string')
  const position = record(data.position)
  state.position = moved({ x: number(position.x, START.x, -1e3, 1e3), z: number(position.z, START.z, -1e3, 1e3) })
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
