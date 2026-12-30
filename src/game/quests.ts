import { NPCS, type NpcId } from '../data/dialogue.ts'
import { ALL_QUESTS, QUESTS, QUEST_ORDER, inChapter, type Objective, type Quest, type QuestId, type Route } from '../data/quests.ts'
import { count, gainXp, removeItem, type GameState } from './state.ts'

export type QuestNews = { type: 'progress' | 'ready' | 'completed' | 'started'; quest: QuestId; text: string; levels?: number }

const quest = (id: QuestId): Quest => QUESTS[id]
const isDone = (state: GameState, id: QuestId, o: Objective) => (state.quests[id].progress[o.id] ?? 0) >= o.count
export const current = (state: GameState): QuestId | undefined =>
  QUEST_ORDER.find((id) => state.quests[id].status === 'Active' || state.quests[id].status === 'ReadyToTurnIn')
/** Opcionais e missões de classe em andamento, fora da ordem do capítulo. */
export const side = (state: GameState): QuestId[] => ALL_QUESTS.filter((id) => !inChapter(quest(id)) && (state.quests[id].status === 'Active' || state.quests[id].status === 'ReadyToTurnIn'))

const waiting = (state: GameState, id: QuestId, route: Route, o: Objective) => !!route.strict && route.objectives.slice(0, route.objectives.indexOf(o)).some((before) => !isDone(state, id, before))

/** Aplica um evento de gameplay. Eventos que nenhuma quest ativa espera são ignorados. */
export function emit(state: GameState, event: string): QuestNews[] {
  const news: QuestNews[] = []
  for (const id of ALL_QUESTS) {
    const entry = state.quests[id]
    if (entry.status === 'Available' && quest(id).starts === event) {
      entry.status = 'Active'
      return [{ type: 'started', quest: id, text: quest(id).title }]
    }
    if (entry.status === 'Active') {
      for (const route of quest(id).routes) {
        for (const objective of route.objectives) {
          if (objective.event !== event || isDone(state, id, objective) || waiting(state, id, route, objective)) continue
          entry.progress[objective.id] = (entry.progress[objective.id] ?? 0) + 1
          news.push({ type: 'progress', quest: id, text: describe(state, id, objective) })
          if (!route.objectives.every((o) => isDone(state, id, o))) continue
          if (!route.turnIn) return [...news, ...complete(state, id)]
          entry.status = 'ReadyToTurnIn'
          entry.turnIn = route.turnIn
          news.push({ type: 'ready', quest: id, text: quest(id).title })
          return news
        }
      }
    } else if (entry.status === 'ReadyToTurnIn' && event === `talk:${entry.turnIn}`) return complete(state, id)
  }
  return news
}

function complete(state: GameState, id: QuestId): QuestNews[] {
  state.quests[id].status = 'Completed'
  for (const item of quest(id).consumes ?? []) removeItem(state, item, 1)
  state.gold += quest(id).reward.gold
  const news: QuestNews[] = [{ type: 'completed', quest: id, text: quest(id).done, levels: gainXp(state, quest(id).reward.xp) }]
  for (const other of ALL_QUESTS) if (quest(other).after === id && state.quests[other].status === 'Locked') state.quests[other].status = 'Available'
  const next = !inChapter(quest(id)) ? undefined : QUEST_ORDER[QUEST_ORDER.indexOf(id) + 1]
  if (next && state.quests[next].status === 'Locked') {
    state.quests[next].status = 'Active'
    news.push({ type: 'started', quest: next, text: quest(next).title })
  }
  return news
}

export function describe(state: GameState, id: QuestId, o: Objective): string {
  if (o.needs && !isDone(state, id, o)) return `${o.text} (${Math.min(count(state, o.needs.item), o.needs.count)}/${o.needs.count})`
  return o.count > 1 ? `${o.text} (${Math.min(state.quests[id].progress[o.id] ?? 0, o.count)}/${o.count})` : o.text
}

export type Tracked = { route?: string; text: string; done: boolean; target: string; later?: boolean }
export function tracked(state: GameState, id: QuestId): Tracked[] {
  const entry = state.quests[id]
  if (entry.status === 'ReadyToTurnIn') return [{ text: `Falar com ${NPCS[entry.turnIn as NpcId].name}`, done: false, target: entry.turnIn! }]
  return quest(id).routes.flatMap((route) =>
    route.objectives.map((o, i) => ({
      route: route.name,
      text: describe(state, id, o),
      done: isDone(state, id, o),
      // Com os itens na mão, o marcador passa a apontar para quem recebe.
      target: o.needs && count(state, o.needs.item) >= o.needs.count ? o.needs.to : o.target,
      ...(route.ordered && route.objectives.slice(0, i).some((before) => !isDone(state, id, before)) && { later: true }),
    })),
  )
}

/** Alguma quest ativa ainda espera por este evento? Decide quando um objeto de história aparece. */
export function wanted(state: GameState, event: string): boolean {
  return ALL_QUESTS.some((id) => state.quests[id].status === 'Active' && quest(id).routes.some((r) => r.objectives.some((o) => o.event === event && !isDone(state, id, o) && !waiting(state, id, r, o))))
}

/** Os selos das ruínas acendem na ordem das inscrições. Um toque errado apaga tudo; a Raiz sempre recomeça. */
export const SEALS = ['root', 'flame', 'star'] as const
export type Seal = (typeof SEALS)[number]
export const touchSeal = (lit: Seal[], seal: Seal): Seal[] => (SEALS[lit.length] === seal ? [...lit, seal] : seal === 'root' ? ['root'] : [])

/** Caminhos que a história abre; derivados das quests, para o save não precisar guardá-los. */
export function ways(state: GameState): { mine: boolean; deep: boolean; passage: boolean; ruins: boolean; arena: boolean; vault: boolean; market: boolean } {
  const done = (id: QuestId) => state.quests[id].status === 'Completed'
  const { progress } = state.quests.Q07
  const seal = state.quests.Q09.progress
  return {
    // O prólogo do Samurai abre a entrada antes, e ela não volta a fechar.
    mine: done('Q05') || !!state.quests.P2.progress.orders, deep: done('Q06'), passage: done('Q07') || !!(progress.root && progress.flame && progress.star),
    ruins: done('Q08'), arena: done('Q09') || !!(seal.glyphs && seal.socket), vault: done('Q09'),
    market: done('QO1') || !!state.quests.QO1.progress.ivy,
  }
}

/** Entrega disponível agora com este NPC, se houver. */
export function delivery(state: GameState, npc: string): Objective | undefined {
  const main = current(state)
  return [...(main ? [main] : []), ...side(state)]
    .filter((id) => state.quests[id].status === 'Active')
    .flatMap((id) => quest(id).routes.flatMap((r: Route) => r.objectives.filter((o) => !isDone(state, id, o))))
    .find((o) => o.needs?.to === npc && count(state, o.needs.item) >= o.needs.count)
}
export function deliver(state: GameState, objective: Objective): QuestNews[] {
  if (!objective.needs || !removeItem(state, objective.needs.item, objective.needs.count)) return []
  return emit(state, objective.event)
}
