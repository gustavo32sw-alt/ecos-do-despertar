import { QUESTS, QUEST_ORDER, type Objective, type Quest, type QuestId, type Route } from '../data/quests.ts'
import { count, gainXp, removeItem, type GameState } from './state.ts'

export type QuestNews = { type: 'progress' | 'ready' | 'completed' | 'started'; quest: QuestId; text: string; levels?: number }

const quest = (id: QuestId): Quest => QUESTS[id]
const isDone = (state: GameState, id: QuestId, o: Objective) => (state.quests[id].progress[o.id] ?? 0) >= o.count
export const current = (state: GameState): QuestId | undefined =>
  QUEST_ORDER.find((id) => state.quests[id].status === 'Active' || state.quests[id].status === 'ReadyToTurnIn')

/** Aplica um evento de gameplay. Eventos que nenhuma quest ativa espera são ignorados. */
export function emit(state: GameState, event: string): QuestNews[] {
  const news: QuestNews[] = []
  for (const id of QUEST_ORDER) {
    const entry = state.quests[id]
    if (entry.status === 'Active') {
      for (const route of quest(id).routes) {
        for (const objective of route.objectives) {
          if (objective.event !== event || isDone(state, id, objective)) continue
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
  if (id === 'Q05') removeItem(state, 'pulse_crystal', 1)
  state.gold += quest(id).reward.gold
  const news: QuestNews[] = [{ type: 'completed', quest: id, text: quest(id).done, levels: gainXp(state, quest(id).reward.xp) }]
  const next = QUEST_ORDER[QUEST_ORDER.indexOf(id) + 1]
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

export type Tracked = { route?: string; text: string; done: boolean; target: string }
export function tracked(state: GameState, id: QuestId): Tracked[] {
  const entry = state.quests[id]
  if (entry.status === 'ReadyToTurnIn') return [{ text: `Voltar e falar com ${entry.turnIn === 'eldric' ? 'Eldric' : 'Lyra'}`, done: false, target: entry.turnIn! }]
  return quest(id).routes.flatMap((route) =>
    route.objectives.map((o) => ({
      route: route.name,
      text: describe(state, id, o),
      done: isDone(state, id, o),
      // Com os itens na mão, o marcador passa a apontar para quem recebe.
      target: o.needs && count(state, o.needs.item) >= o.needs.count ? receiver(o) : o.target,
    })),
  )
}

const receiver = (o: Objective) => (o.event === 'deliver:herb' ? 'mira' : 'borin')

/** Entrega disponível agora com este NPC, se houver. */
export function delivery(state: GameState, npc: string): Objective | undefined {
  const id = current(state)
  if (!id || state.quests[id].status !== 'Active') return undefined
  return quest(id).routes.flatMap((r: Route) => r.objectives).find((o) => o.needs && receiver(o) === npc && count(state, o.needs.item) >= o.needs.count)
}
export function deliver(state: GameState, objective: Objective): QuestNews[] {
  if (!objective.needs || !removeItem(state, objective.needs.item, objective.needs.count)) return []
  return emit(state, objective.event)
}
