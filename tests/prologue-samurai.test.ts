import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BLADES } from '../src/data/creation.ts'
import { CREATURES } from '../src/data/creatures.ts'
import { talkOf } from '../src/data/dialogue.ts'
import { emit, side, wanted, ways } from '../src/game/quests.ts'
import { bladeOf, newGame, parseSave, training, type GameState } from '../src/game/state.ts'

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
  assert.match(talkOf('daiki', s).lines.join(' '), /mina/i)
  emit(s, 'talk:daiki')
  times(s, 'pick:prologue_stone', 3)
  emit(s, 'kill:leader')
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

/** Do primeiro encontro até o duelo vencido e o recado de Daiki. */
const afterOrders = () => {
  const s = samurai()
  emit(s, 'talk:daiki')
  times(s, 'dodge:striker', 3)
  times(s, 'combo:mark', 3)
  emit(s, 'kill:sensei')
  emit(s, 'talk:daiki')
  return s
}

test('o primeiro encontro não vale como recado da mina', () => {
  const s = samurai()
  emit(s, 'talk:daiki')
  assert.deepEqual(s.quests.P2.progress, { meet: 1 })
  assert.equal(ways(s).mine, false)
})

test('o recado abre só a entrada da mina, e ela continua aberta', () => {
  const s = afterOrders()
  assert.equal(ways(s).mine, true)
  assert.equal(ways(s).deep, false)
  assert.equal(wanted(s, 'pick:prologue_stone'), true)
  assert.equal(wanted(s, 'kill:leader'), false)
  times(s, 'pick:prologue_stone', 3)
  assert.equal(wanted(s, 'kill:leader'), true)
  emit(s, 'kill:leader')
  assert.match(talkOf('daiki', s).lines.join(' '), /bigorna/i)
  emit(s, 'talk:daiki')
  assert.equal(s.quests.P2.status, 'Completed')
  assert.equal(ways(s).mine, true)
})

test('o lobo do prólogo é mais fraco e não larga o Montante', () => {
  assert.ok(CREATURES.leader.hp < CREATURES.alpha.hp)
  assert.equal(CREATURES.leader.drops.length, 0)
})

test('três lâminas; sem escolha vale a Média', () => {
  const s = samurai()
  assert.deepEqual(bladeOf(s), BLADES.media)
  assert.ok(BLADES.curta.pace > 1 && BLADES.curta.reach < 0 && BLADES.curta.power === 0.9)
  assert.ok(BLADES.longa.pace < 1 && BLADES.longa.reach > 0 && BLADES.longa.power === 1.15)
  s.blade = 'longa'
  assert.equal(parseSave(JSON.stringify(s)).blade, 'longa')
  assert.deepEqual(bladeOf(s), BLADES.longa)
  assert.equal(parseSave(JSON.stringify({ ...s, class: 'arqueiro' })).blade, null)
  assert.deepEqual(bladeOf({ ...s, class: 'arqueiro' }), BLADES.media)
})

test('save antigo: quem já tinha passado fica com a Média; quem parou no duelo ganha a mina', () => {
  const later = newGame('a', { class: 'samurai' })
  for (const e of ['talk:mira', 'talk:lyra', 'talk:borin']) emit(later, e)
  const raw = JSON.parse(JSON.stringify(later))
  delete raw.quests.P2
  delete raw.blade
  assert.equal(parseSave(JSON.stringify(raw)).blade, 'media')

  const halfway = samurai()
  halfway.quests.P2 = { status: 'ReadyToTurnIn', progress: { meet: 1, breath: 3, cadence: 3, duel: 1 }, turnIn: 'daiki' }
  assert.equal(parseSave(JSON.stringify(halfway)).quests.P2.status, 'Active')
})
