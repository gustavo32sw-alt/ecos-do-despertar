import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CREATURES } from '../src/data/creatures.ts'
import { talkOf } from '../src/data/dialogue.ts'
import { emit, side, wanted } from '../src/game/quests.ts'
import { newGame, parseSave, training, type GameState } from '../src/game/state.ts'

const samurai = () => newGame('a', { class: 'samurai' })
const times = (s: GameState, event: string, n: number) => { for (let i = 0; i < n; i++) emit(s, event) }

test('o prólogo é só do Samurai e as lições vêm em ordem', () => {
  assert.deepEqual(side(samurai()), ['P2'])
  assert.equal(newGame('a', { class: 'paladino' }).quests.P2.status, 'Locked')
  const s = samurai()
  times(s, 'combo:mark', 3)
  emit(s, 'kill:sensei')
  assert.deepEqual(s.quests.P2.progress, {})
  emit(s, 'talk:daiki')
  assert.equal(wanted(s, 'dodge:striker'), true)
  assert.equal(wanted(s, 'combo:mark'), false)
  times(s, 'dodge:striker', 3)
  assert.equal(wanted(s, 'combo:mark'), true)
  times(s, 'combo:mark', 3)
  assert.equal(wanted(s, 'kill:sensei'), true)
})

test('a bokken vale do primeiro encontro até o fim do prólogo', () => {
  const s = samurai()
  assert.equal(training(s), false)
  emit(s, 'talk:daiki')
  assert.equal(training(s), true)
  times(s, 'dodge:striker', 3)
  times(s, 'combo:mark', 3)
  emit(s, 'kill:sensei')
  assert.equal(s.quests.P2.status, 'ReadyToTurnIn')
  assert.match(talkOf('daiki', s).lines.join(' '), /forja/i)
  assert.deepEqual(parseSave(JSON.stringify(s)), s)
  emit(s, 'talk:daiki')
  assert.equal(s.quests.P2.status, 'Completed')
  assert.equal(training(s), false)
})

test('quem treina não tira vida do aluno, menos o duelo', () => {
  assert.equal(CREATURES.striker.damage, 0)
  assert.equal(CREATURES.mark.sight, 0)
  assert.ok(CREATURES.sensei.damage > 0)
  for (const id of ['striker', 'mark', 'sensei'] as const) assert.ok(CREATURES[id].prologue)
})
