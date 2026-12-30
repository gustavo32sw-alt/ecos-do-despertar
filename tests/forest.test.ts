import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Effects } from '../src/combat/effects.ts'
import { CREATURES, type Creature, type CreatureId } from '../src/data/creatures.ts'
import type { ItemId } from '../src/data/items.ts'
import { Bestiary, type Monster } from '../src/entities/monsters.ts'
import type { Player, Strike } from '../src/entities/player.ts'
import { POND, height, inHaven, at } from '../src/world/layout.ts'

const FOREST = ['boar', 'sap', 'beetle', 'hare', 'mudling', 'fox'] as const
const LIGHT: Strike = { damage: 20, reach: 2.15, arc: 1.25, heavy: false, flame: false, root: false }
const HEAVY: Strike = { ...LIGHT, heavy: true }
const FIELD = at(70, 180)

/** Um bicho, um jogador parado e a simulação de verdade, sem navegador. */
function scene(kind: CreatureId, away = 2, home = FIELD) {
  const hits: number[] = []
  const notes: string[] = []
  const kills: ItemId[][] = []
  const beasts = new Bestiary({ effects: new Effects(), damaged() {}, note: (_, text) => notes.push(text), killed: (_, drops) => kills.push(drops) })
  beasts.spawn(kind, home, 0)
  const player = { position: new THREE.Vector3(home.x, height(home.x, home.z + away), home.z + away), mode: 'free', yaw: Math.PI, mired: 0, receive: (damage: number) => (hits.push(damage), 'hit') } as unknown as Player
  const run = (seconds: number, until?: () => boolean) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      beasts.update(1 / 60, player)
      if (until?.()) return true
    }
    return false
  }
  const beast: Monster = beasts.monsters[0]
  return { beast, beasts, player, hits, notes, kills, run }
}

test('as seis criaturas da floresta atacam, morrem uma vez só e deixam os dois drops do GDD', () => {
  for (const kind of FOREST) {
    const { beast, hits, kills, run, player } = scene(kind)
    assert.equal(CREATURES[kind].drops.length, 2)
    assert.ok(run(12, () => hits.length > 0), `${kind} nunca acertou um alvo parado`)
    assert.equal(hits[0], CREATURES[kind].damage)
    for (let i = 0; i < 40 && beast.alive; i++) {
      beast.hurt(20, HEAVY, player.position)
      run(0.1)
    }
    assert.equal(beast.alive, false)
    assert.equal(beast.hurt(20, HEAVY, player.position), false)
    assert.equal(kills.length, 1)
  }
})

test('nenhuma delas nasce em zona segura, e o lago fica plano', () => {
  assert.equal(inHaven(POND.x, POND.z), false)
  for (let a = 0; a < 6.28; a += 0.5) assert.ok(Math.abs(height(POND.x + Math.cos(a) * POND.r, POND.z + Math.sin(a) * POND.r) - height(POND.x, POND.z)) < 0.05)
})

test('Besouro: a frente segura o golpe leve; o flanco e o golpe pesado passam', () => {
  const front = scene('beetle').beast
  front.hurt(20, LIGHT, { x: FIELD.x, z: FIELD.z + 2 })
  assert.equal(front.hp, CREATURES.beetle.hp - 4)
  assert.equal(front.mode, 'idle')
  const flank = scene('beetle').beast
  flank.hurt(20, LIGHT, { x: FIELD.x, z: FIELD.z - 2 })
  assert.equal(flank.hp, CREATURES.beetle.hp - 20)
  const heavy = scene('beetle').beast
  heavy.hurt(20, HEAVY, { x: FIELD.x, z: FIELD.z + 2 })
  assert.equal(heavy.hp, CREATURES.beetle.hp - 20)
  assert.equal(heavy.mode, 'stagger')
})

test('fraqueza a fogo: dói mais, queima em dobro e atravessa a casca', () => {
  const kind = CREATURES.beetle as Creature
  kind.weak = 'fire'
  const { beast, notes, run } = scene('beetle')
  beast.hurt(20, { ...LIGHT, flame: true }, { x: FIELD.x, z: FIELD.z + 2 })
  assert.equal(beast.hp, kind.hp - 32)
  assert.ok(notes.includes('fraco a fogo') && !notes.includes('casca'))
  run(1.1)
  assert.equal(beast.hp, kind.hp - 32 - 8)
  delete kind.weak
})

test('Ancião: as raízes alcançam quem está longe e o pulso, quem encosta', () => {
  // O modelo só abre no navegador: os números do Ancião vão no corpo do besouro.
  const beetle = { ...CREATURES.beetle }
  Object.assign(CREATURES.beetle, CREATURES.crimson_elder, { model: undefined, texture: undefined })
  try {
    for (const away of [3.5, 9]) {
      const { hits, run } = scene('beetle', away)
      assert.ok(run(12, () => hits.length > 0), `a ${away} m`)
    }
  } finally {
    for (const key of Object.keys(CREATURES.beetle)) delete (CREATURES.beetle as Record<string, unknown>)[key]
    Object.assign(CREATURES.beetle, beetle)
  }
})

test('Raposa: salta do primeiro golpe e fica exposta ao segundo', () => {
  const { beast, player, notes, run } = scene('fox')
  assert.equal(beast.hurt(20, LIGHT, player.position), false)
  assert.equal(beast.hp, CREATURES.fox.hp)
  assert.deepEqual(notes, ['esquivou'])
  run(0.45)
  assert.ok(Math.abs(beast.position.x - FIELD.x) > 1)
  assert.equal(beast.hurt(20, LIGHT, player.position), true)
  assert.equal(beast.hp, CREATURES.fox.hp - 20)
})

test('Lebre: foge primeiro e revida depois', () => {
  const { beast, player, hits, run } = scene('hare', 4)
  const gap = () => Math.hypot(beast.position.x - player.position.x, beast.position.z - player.position.z)
  run(1.5)
  assert.ok(gap() > 7, `só abriu ${gap().toFixed(1)} m`)
  assert.equal(hits.length, 0)
  const cornered = scene('hare', 2)
  cornered.beast.hurt(5, LIGHT, cornered.player.position)
  assert.ok(cornered.run(3, () => cornered.beast.mode === 'windup'))
})

test('Gota de Seiva: a poça prende os pés de quem pisa e depois seca', () => {
  const { beast, player, run } = scene('sap')
  assert.ok(run(8, () => player.mired > 0))
  beast.hurt(999, HEAVY, player.position)
  run(7)
  player.mired = 0
  run(0.1)
  assert.equal(player.mired, 0)
})

test('Barrolho: refaz-se dentro do lago, não fora dele', () => {
  for (const [home, heals] of [[POND, true], [FIELD, false]] as const) {
    const { beast, player, run } = scene('mudling', 2, home)
    beast.hurt(40, HEAVY, player.position)
    const hurt = beast.hp
    run(2)
    assert.equal(beast.hp > hurt, heals)
  }
})
