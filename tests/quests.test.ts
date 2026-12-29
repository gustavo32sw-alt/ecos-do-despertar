import assert from 'node:assert/strict'
import { test } from 'node:test'
import { current, deliver, delivery, emit, tracked } from '../src/game/quests.ts'
import { addItem, count, gainXp, newGame, parseSave, type GameState } from '../src/game/state.ts'

const run = (state: GameState, ...events: string[]) => events.forEach((event) => emit(state, event))
const atQ02 = () => {
  const state = newGame('Guss')
  run(state, 'talk:mira', 'talk:lyra', 'talk:borin')
  return state
}

test('Q01 conclui em qualquer ordem e abre Q02', () => {
  const state = atQ02()
  assert.equal(state.quests.Q01.status, 'Completed')
  assert.equal(current(state), 'Q02')
})

test('as três rotas de Q02 pagam igual e levam a Q03', () => {
  const herbs = atQ02()
  addItem(herbs, 'herb', 6)
  deliver(herbs, delivery(herbs, 'mira')!)
  assert.equal(count(herbs, 'herb'), 1)

  const wood = atQ02()
  addItem(wood, 'wood', 5)
  assert.equal(delivery(wood, 'mira'), undefined)
  deliver(wood, delivery(wood, 'borin')!)

  const training = atQ02()
  run(training, 'kill:dummy', 'kill:dummy', 'kill:dummy')
  assert.equal(training.quests.Q02.status, 'ReadyToTurnIn')
  assert.equal(tracked(training, 'Q02')[0].target, 'lyra')
  run(training, 'talk:lyra')

  for (const state of [herbs, wood, training]) {
    assert.equal(state.quests.Q02.status, 'Completed')
    assert.equal(current(state), 'Q03')
    assert.deepEqual([state.gold, state.xp, state.level], [herbs.gold, herbs.xp, herbs.level])
  }
})

test('entrega sem itens não avança e quest concluída não paga de novo', () => {
  const state = atQ02()
  assert.equal(delivery(state, 'mira'), undefined)
  run(state, 'kill:dummy', 'kill:dummy', 'kill:dummy', 'talk:lyra')
  const { gold } = state
  run(state, 'talk:lyra', 'kill:dummy', 'talk:mira')
  assert.equal(state.gold, gold)
})

test('Q03 a Q05 vão até o fim e consomem o cristal', () => {
  const state = atQ02()
  run(state, 'inspect:clue_bow', 'kill:dummy', 'kill:dummy', 'kill:dummy', 'talk:lyra', 'reach:clearing', 'inspect:fork_sign')
  assert.equal(current(state), 'Q04')
  run(state, 'inspect:clue_bow', 'inspect:clue_bow', 'inspect:clue_pack', 'inspect:clue_tracks')
  assert.equal(current(state), 'Q05')
  addItem(state, 'pulse_crystal')
  run(state, 'pick:crystal', 'talk:eldric')
  assert.equal(state.quests.Q05.status, 'Completed')
  assert.equal(count(state, 'pulse_crystal'), 0)
  assert.equal(current(state), undefined)
})

test('save sobrevive a ida e volta, inclusive entrega pendente', () => {
  const state = atQ02()
  addItem(state, 'moss_shard', 2)
  run(state, 'kill:dummy', 'kill:dummy', 'kill:dummy')
  const loaded = parseSave(JSON.stringify(state))
  assert.deepEqual(loaded, state)
  run(loaded, 'talk:lyra')
  assert.equal(current(loaded), 'Q03')
})

test('save danificado: campos ruins viram padrão, versão futura e lixo são recusados', () => {
  const loaded = parseSave(JSON.stringify({ version: 1, level: 'x', gold: -5, items: { herb: 2, falso: 9 }, quests: { Q01: { status: 'Completed' } }, position: null }))
  assert.deepEqual([loaded.level, loaded.gold, loaded.items], [1, 0, { herb: 2 }])
  assert.equal(current(loaded), 'Q02')
  assert.throws(() => parseSave('{"version":99}'))
  assert.throws(() => parseSave('nada'))
})

test('experiência sobe mais de um nível de uma vez', () => {
  const state = newGame('')
  assert.equal(gainXp(state, 80 + 110 + 5), 2)
  assert.deepEqual([state.level, state.xp, state.name], [3, 5, 'Viajante'])
})
