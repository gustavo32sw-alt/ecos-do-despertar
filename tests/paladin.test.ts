import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLASSES, VOWS, type VowId } from '../src/data/creation.ts'
import { maxHp, newGame, parseSave, vowEffect, type GameState } from '../src/game/state.ts'

const paladin = (vow: VowId | null = null): GameState => ({ ...newGame('a', { class: 'paladino' }), vow })

test('Paladino usa lâmina e escudo, com os números do plano', () => {
  const p = CLASSES.paladino
  assert.deepEqual([p.arm, p.shield, p.hp, p.pace, p.move, p.light, p.heavy, p.guard, p.parry], ['blade', true, 1.15, 0.93, 0.96, 0.95, 1.05, 0.8, 1.1])
  assert.equal(CLASSES.guardiao.shield, true)
  assert.equal(maxHp({ level: 1, class: 'paladino' }), 115)
})

test('sem voto não há bônus; cada voto muda uma coisa só', () => {
  const neutral = { guard: 1, heal: 0, power: 1 }
  assert.deepEqual(vowEffect(paladin()), neutral)
  assert.deepEqual(vowEffect(paladin('muralha')), { ...neutral, guard: 0.7 })
  assert.deepEqual(vowEffect(paladin('vigilia')), { ...neutral, heal: 0.06 })
  const burden = paladin('fardo')
  assert.deepEqual(vowEffect(burden), neutral)
  burden.hp = maxHp(burden) * 0.39
  assert.deepEqual(vowEffect(burden), { ...neutral, power: 1.25 })
  assert.equal(Object.keys(VOWS).length, 3)
})

test('voto só vale para Paladino e sobrevive ao save', () => {
  const state = paladin('vigilia')
  assert.equal(parseSave(JSON.stringify(state)).vow, 'vigilia')
  assert.equal(parseSave(JSON.stringify({ ...state, class: 'arqueiro' })).vow, null)
  assert.equal(parseSave(JSON.stringify({ ...state, vow: 'nada' })).vow, null)
  assert.deepEqual(vowEffect({ ...state, class: 'guardiao' }), { guard: 1, heal: 0, power: 1 })
})

test('Paladino sem nome vira Cassian ou Lívia; um nome digitado vale', () => {
  assert.equal(newGame('', { class: 'paladino' }).name, 'Cassian')
  assert.equal(newGame('  ', { class: 'paladino', gender: 'f', body: 'viajante_f' }).name, 'Lívia')
  assert.equal(newGame('Guss', { class: 'paladino' }).name, 'Guss')
  assert.equal(newGame('', { class: 'samurai' }).name, 'Viajante')
})
