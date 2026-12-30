import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CREATURES } from '../src/data/creatures.ts'
import { talkOf } from '../src/data/dialogue.ts'
import { current, emit, side, wanted } from '../src/game/quests.ts'
import { count, addItem, newGame, parseSave, type GameState } from '../src/game/state.ts'

const paladin = () => newGame('', { class: 'paladino' })
const times = (s: GameState, event: string, n: number) => { for (let i = 0; i < n; i++) emit(s, event) }
const step = (s: GameState) => s.quests.P1

test('o prólogo é só do Paladino e corre ao lado da Q01', () => {
  assert.equal(step(paladin()).status, 'Active')
  assert.equal(current(paladin()), 'Q01')
  assert.deepEqual(side(paladin()), ['P1'])
  assert.equal(step(newGame('a', { class: 'guardiao' })).status, 'Locked')
})

test('cada passo só conta depois do anterior', () => {
  const s = paladin()
  times(s, 'light:brazier', 3)
  times(s, 'kill:specter', 3)
  assert.deepEqual(step(s).progress, {})
  assert.equal(wanted(s, 'block:sentinel'), false)
  emit(s, 'talk:tomas')
  assert.equal(wanted(s, 'block:sentinel'), true)
  assert.equal(wanted(s, 'light:brazier'), false)
  times(s, 'block:sentinel', 3)
  assert.equal(wanted(s, 'light:brazier'), true)
  assert.equal(wanted(s, 'kill:specter'), false)
})

test('do começo ao voto: entrega o Badalo a Tomás', () => {
  const s = paladin()
  emit(s, 'talk:tomas')
  times(s, 'block:sentinel', 3)
  times(s, 'light:brazier', 3)
  times(s, 'kill:specter', 3)
  assert.equal(wanted(s, 'pick:silver_clapper'), true)
  addItem(s, 'silver_clapper')
  emit(s, 'pick:silver_clapper')
  assert.equal(step(s).status, 'ReadyToTurnIn')
  assert.match(talkOf('tomas', s).lines.join(' '), /voto/i)
  assert.deepEqual(parseSave(JSON.stringify(s)), s)
  emit(s, 'talk:tomas')
  assert.equal(step(s).status, 'Completed')
  assert.equal(count(s, 'silver_clapper'), 0)
  assert.equal(current(s), 'Q01')
})

test('criaturas do prólogo têm evento próprio e o boneco não fere', () => {
  assert.equal(CREATURES.sentinel.prologue, 'block:sentinel')
  assert.equal(CREATURES.sentinel.damage, 0)
  assert.equal(CREATURES.specter.prologue, 'kill:specter')
})
