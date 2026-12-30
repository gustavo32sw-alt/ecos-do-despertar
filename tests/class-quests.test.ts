import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ALL_QUESTS, QUESTS, QUEST_ORDER, inChapter, type Quest, type QuestId } from '../src/data/quests.ts'
import { current, deliver, delivery, emit, side, tracked } from '../src/game/quests.ts'
import { addItem, newGame, parseSave, type GameState } from '../src/game/state.ts'

// Missão de classe só para estes testes: os prólogos de verdade chegam nas próximas etapas.
const PX = 'PX' as QuestId
const fixture: Quest = {
  title: 'Prólogo de teste', summary: '', done: 'ok', reward: { gold: 7, xp: 0 }, classes: ['arqueiro'],
  routes: [{ ordered: true, objectives: [
    { id: 'go', text: 'Ir', event: 'test:go', count: 1, target: 'mira' },
    { id: 'herb', text: 'Entregar', event: 'test:herb', count: 1, target: 'mira', needs: { item: 'herb', count: 1, to: 'mira' } },
  ] }],
}
;(QUESTS as Record<string, Quest>)[PX] = fixture
ALL_QUESTS.push(PX)

const quest = (s: GameState) => s.quests[PX]

test('o capítulo continua sendo Q01 a Q10, sem missão de classe nem opcional', () => {
  assert.deepEqual(QUEST_ORDER, ['Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08', 'Q09', 'Q10'])
  assert.equal(inChapter(fixture), false)
})

test('só a classe certa recebe a missão, ao lado da Q01', () => {
  const samurai = newGame('a', { class: 'arqueiro' })
  assert.equal(quest(samurai).status, 'Active')
  assert.equal(current(samurai), 'Q01')
  assert.deepEqual(side(samurai), [PX])
  const other = newGame('b', { class: 'vanguarda' })
  assert.equal(quest(other).status, 'Locked')
  assert.deepEqual(side(other), [])
})

test('concluir a missão de classe paga, entrega item e não mexe no capítulo', () => {
  const state = newGame('a', { class: 'arqueiro' })
  for (const e of ['talk:mira', 'talk:lyra', 'talk:borin']) emit(state, e)
  emit(state, 'test:go')
  assert.equal(tracked(state, PX)[0].done, true)
  const gold = state.gold
  addItem(state, 'herb', 1)
  const news = deliver(state, delivery(state, 'mira')!)
  assert.equal(quest(state).status, 'Completed')
  assert.equal(state.gold, gold + 7)
  assert.equal(current(state), 'Q02')
  assert.equal(state.quests.Q01.status, 'Completed')
  assert.ok(!news.some((n) => n.type === 'started'))
})

test('save guarda o andamento; save antigo recebe ou pula conforme a Q01', () => {
  const state = newGame('a', { class: 'arqueiro' })
  emit(state, 'test:go')
  assert.deepEqual(parseSave(JSON.stringify(state)), state)

  const old = (s: GameState) => {
    const raw = structuredClone(s) as unknown as { quests: Record<string, unknown> }
    delete raw.quests[PX]
    return quest(parseSave(JSON.stringify(raw))).status
  }
  assert.equal(old(newGame('a', { class: 'arqueiro' })), 'Active')
  const later = newGame('a', { class: 'arqueiro' })
  for (const e of ['talk:mira', 'talk:lyra', 'talk:borin']) emit(later, e)
  assert.equal(old(later), 'Completed')
  assert.equal(old(newGame('b', { class: 'guardiao' })), 'Locked')
})
