import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addItem, craft, newGame, owns, parseSave } from '../src/game/state.ts'
import { CREATURES } from '../src/data/creatures.ts'
import { ITEMS } from '../src/data/items.ts'
test('novas armas exigem posse e sobrevivem ao save', () => {
 const state = newGame('Arcanista')
 assert.equal(owns(state, 'arcane'), false)
 addItem(state, 'wood', 4); addItem(state, 'pedraluz', 3); addItem(state, 'spore_flask', 2)
 assert.equal(craft(state, 'staff'), true)
 state.weapon = 'arcane'
 assert.equal(parseSave(JSON.stringify(state)).weapon, 'arcane')
 assert.equal(craft(state, 'staff'), false)
 addItem(state, 'greatsword_guardian'); state.weapon = 'guardian'
 assert.equal(parseSave(JSON.stringify(state)).weapon, 'guardian')
})
test('drops apontam para itens existentes e chances validas', () => {
 for (const mob of Object.values(CREATURES)) for (const drop of mob.drops) {
  assert.ok(drop.item in ITEMS); assert.ok(drop.chance > 0 && drop.chance <= 1)
 }
})
