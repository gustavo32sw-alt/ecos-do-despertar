import assert from 'node:assert/strict'
import { test } from 'node:test'
import { current, deliver, delivery, emit, side, tracked, wanted, ways, touchSeal, type Seal } from '../src/game/quests.ts'
import { addItem, campFits, count, craft, gainXp, maxHp, newGame, packCamp, parseSave, pitchCamp, type GameState } from '../src/game/state.ts'
import { ARMS, CLASSES, EYES, HAIRS, RACES, SIZE, SKINS, defaultLook, outfits, raceOf, stylesFor, weaponName, type Choice, type RaceId } from '../src/data/creation.ts'
import { THANKS, talkOf } from '../src/data/dialogue.ts'
import { QUESTS, type Objective } from '../src/data/quests.ts'
import { RECIPES, type Recipe } from '../src/data/recipes.ts'
import { GLADE, edgeDistance, inHaven, pathDistance } from '../src/world/layout.ts'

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

const atQ06 = () => {
  const state = atQ02()
  run(state, 'kill:dummy', 'kill:dummy', 'kill:dummy', 'talk:lyra', 'reach:clearing', 'inspect:fork_sign', 'inspect:clue_bow', 'inspect:clue_pack', 'inspect:clue_tracks', 'pick:crystal', 'talk:eldric')
  return state
}
const atQ08 = () => {
  const state = atQ06()
  run(state, 'pick:tool_pick', 'pick:tool_lamp', 'pick:tool_hammer', 'talk:bento', 'inspect:rune_star', 'inspect:rune_root', 'inspect:rune_flame', 'reach:ruins_trail')
  return state
}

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
  assert.equal(current(state), 'Q06')
})

test('save sobrevive a ida e volta, inclusive entrega pendente', () => {
  const state = atQ02()
  Object.assign(state, { body: 'goblin', look: defaultLook('goblin') })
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

test('Q06 devolve as ferramentas, deixa a picareta e abre a mina aos poucos', () => {
  const state = atQ06()
  assert.deepEqual(ways(state), { mine: true, deep: false, passage: false, ruins: false, arena: false, vault: false, market: false })
  run(state, 'talk:bento')
  assert.equal(state.quests.Q06.status, 'Active')
  for (const item of ['pickaxe', 'miner_lamp', 'miner_hammer'] as const) addItem(state, item)
  assert.ok(wanted(state, 'pick:tool_lamp'))
  run(state, 'pick:tool_pick', 'pick:tool_lamp', 'pick:tool_hammer')
  assert.ok(!wanted(state, 'pick:tool_lamp'))
  assert.equal(tracked(state, 'Q06')[0].text, 'Falar com Bento')
  run(state, 'talk:bento')
  assert.deepEqual([count(state, 'pickaxe'), count(state, 'miner_lamp'), count(state, 'miner_hammer')], [1, 0, 0])
  assert.deepEqual(ways(state), { mine: true, deep: true, passage: false, ruins: false, arena: false, vault: false, market: false })
  run(state, 'inspect:rune_star', 'inspect:rune_root', 'inspect:rune_flame')
  assert.equal(current(state), 'Q07')
  assert.ok(ways(state).passage)
})

test('as três rotas de Q08 pagam igual; a de ofício não exige nenhuma luta', () => {
  const patrol = atQ08()
  run(patrol, ...Array(6).fill('kill:wild'), 'talk:lyra')
  const kit = atQ08()
  addItem(kit, 'iron_ore', 4)
  addItem(kit, 'pedraluz')
  assert.equal(craft(kit, 'kit'), false)
  assert.equal(count(kit, 'iron_ore'), 4)
  addItem(kit, 'wood', 3)
  assert.equal(craft(kit, 'kit'), true)
  assert.equal(tracked(kit, 'Q08')[1].target, 'lyra')
  deliver(kit, delivery(kit, 'lyra')!)
  const balm = atQ08()
  addItem(balm, 'herb', 8)
  deliver(balm, delivery(balm, 'mira')!)
  for (const state of [patrol, kit, balm]) {
    assert.equal(state.quests.Q08.status, 'Completed')
    assert.deepEqual([state.gold, state.xp, state.level], [patrol.gold, patrol.xp, patrol.level])
  }
})

test('espada de Pedraluz: forja uma vez só, e o save só a equipa se ela existir', () => {
  const state = atQ08()
  for (const [item, n] of [['iron_ore', 6], ['pedraluz', 8], ['wood', 4]] as const) addItem(state, item, n)
  assert.ok(craft(state, 'sword'))
  assert.equal(craft(state, 'sword'), false)
  state.weapon = 'pedraluz'
  assert.deepEqual(parseSave(JSON.stringify(state)), state)
  assert.equal(parseSave(JSON.stringify({ ...state, items: {} })).weapon, 'travel')
})

test('save de antes da mina, com Q05 concluída, continua em Q06', () => {
  const old = JSON.parse(JSON.stringify(atQ06()))
  delete old.weapon
  for (const id of ['Q06', 'Q07', 'Q08']) delete old.quests[id]
  const state = parseSave(JSON.stringify(old))
  assert.equal(current(state), 'Q06')
  assert.equal(state.weapon, 'travel')
})

test('toda encomenda tem fala de agradecimento', () => {
  for (const { routes } of Object.values(QUESTS)) for (const o of routes.flatMap((r) => r.objectives as Objective[])) if (o.needs) assert.ok(THANKS[o.id], o.id)
})

const atQ09 = () => {
  const state = atQ08()
  run(state, ...Array(6).fill('kill:wild'), 'talk:lyra')
  return state
}
test('Q09 e Q10: lutar ou forjar amarras abre a mesma câmara e paga igual', () => {
  const fighter = atQ09()
  assert.ok(ways(fighter).ruins && !ways(fighter).arena)
  assert.deepEqual(tracked(fighter, 'Q09').map((t) => !!t.later), [false, true, true, false])
  run(fighter, 'solve:glyphs', 'solve:socket')
  assert.ok(ways(fighter).arena && !ways(fighter).vault)
  run(fighter, 'kill:tharok')

  const smith = atQ09()
  for (const [item, n] of [['iron_ore', 4], ['pedraluz', 3], ['wood', 4]] as const) addItem(smith, item, n)
  assert.ok(!craft(smith, 'kit'), 'encomenda de missão concluída não gasta material')
  assert.ok(craft(smith, 'bindings'))
  deliver(smith, delivery(smith, 'lyra')!)

  const pay = (state: typeof smith) => [state.quests.Q09.status, state.gold, state.xp, state.level]
  assert.equal(smith.quests.Q09.status, 'Completed')
  assert.deepEqual(pay(smith), pay(fighter))
  for (const state of [fighter, smith]) {
    assert.ok(ways(state).vault && ways(state).arena)
    run(state, 'talk:eldric')
    assert.equal(state.quests.Q10.status, 'Active')
    run(state, 'inspect:star_map', 'talk:eldric')
    assert.equal(state.quests.Q10.status, 'Completed')
    assert.equal(current(state), undefined)
  }
})
test('selos resolvidos sobrevivem ao save; a luta interrompida recomeça', () => {
  const state = atQ09()
  run(state, 'solve:glyphs', 'solve:socket')
  const loaded = parseSave(JSON.stringify(state))
  assert.ok(ways(loaded).arena)
  assert.equal(loaded.quests.Q09.status, 'Active')
})
test('selos: só a ordem Raiz, Chama, Estrela acende os três', () => {
  const touch = (...order: Seal[]) => order.reduce(touchSeal, [] as Seal[])
  assert.deepEqual(touch('root', 'flame', 'star'), ['root', 'flame', 'star'])
  assert.deepEqual(touch('root', 'star'), [])
  assert.deepEqual(touch('star', 'root', 'root', 'flame'), ['root', 'flame'])
})

test('QO1 é opcional: só começa com o bilhete e não mexe na ordem do capítulo', () => {
  const early = atQ02()
  run(early, 'inspect:rumor', 'talk:varek')
  assert.equal(early.quests.QO1.status, 'Locked')

  const state = atQ06()
  assert.equal(state.quests.QO1.status, 'Available')
  assert.deepEqual(emit(state, 'inspect:rumor').map((n) => n.type), ['started'])
  assert.deepEqual([current(state), side(state)], ['Q06', ['QO1']])
  assert.ok(wanted(state, 'inspect:ivy') && !ways(state).market)
  assert.deepEqual(tracked(state, 'QO1').map((t) => !!t.later), [false, true])
  run(state, 'inspect:ivy')
  assert.ok(ways(state).market)
  assert.deepEqual(parseSave(JSON.stringify(state)), state)
  run(state, 'talk:varek')
  assert.deepEqual([state.quests.QO1.status, current(state), side(state)], ['Completed', 'Q06', []])
})
test('save de antes do mercado recebe o rumor se a Q05 já terminou', () => {
  const old = JSON.parse(JSON.stringify(atQ06()))
  for (const key of ['camp', 'rune', 'ring']) delete old[key]
  delete old.quests.QO1
  const state = parseSave(JSON.stringify(old))
  assert.deepEqual([state.quests.QO1.status, state.camp, state.rune, state.ring], ['Available', null, null, null])
})

const spot = (dx: number) => ({ x: GLADE.x + dx, z: GLADE.z, yaw: 1 })
test('acampamento: só dentro das pedras, um por vez, e desmontar devolve o kit', () => {
  const state = newGame('')
  assert.ok(!pitchCamp(state, spot(0)), 'sem kit')
  addItem(state, 'camp_kit')
  assert.ok(!pitchCamp(state, spot(GLADE.r - 2)), 'corda para fora do círculo')
  assert.ok(!pitchCamp(state, { x: 0, z: 0, yaw: 0 }), 'a vila é segura, mas não é clareira')
  assert.equal(count(state, 'camp_kit'), 1)
  assert.ok(pitchCamp(state, spot(3)))
  assert.equal(count(state, 'camp_kit'), 0)
  assert.deepEqual(parseSave(JSON.stringify(state)), state)
  state.gold = 500
  assert.ok(!craft(state, 'buy_camp'), 'kit montado também é kit')
  assert.ok(packCamp(state) && !packCamp(state))
  assert.equal(count(state, 'camp_kit'), 1)
})
test('acampamento salvo em lugar inválido vira kit na mochila', () => {
  for (const camp of [{ x: 0, z: 0, yaw: 0 }, { x: 'a' }, 7]) {
    const state = parseSave(JSON.stringify({ ...newGame(''), camp }))
    assert.deepEqual([state.camp, count(state, 'camp_kit')], [null, 1])
  }
})
test('a clareira fica vazia, segura e fora de trilhas', () => {
  assert.ok(campFits(GLADE) && inHaven(GLADE.x, GLADE.z))
  assert.ok(edgeDistance(GLADE.x, GLADE.z) < -GLADE.r - 10 && pathDistance(GLADE.x, GLADE.z) > GLADE.r - 2)
})

test('compras: sem moeda nada muda, e revender nunca dá lucro', () => {
  const state = newGame('')
  state.gold = 100
  assert.ok(!craft(state, 'buy_ring'))
  assert.ok(craft(state, 'buy_camp') && !craft(state, 'buy_camp'))
  assert.deepEqual([state.gold, count(state, 'camp_kit')], [10, 1])
  state.gold = 24
  assert.ok(craft(state, 'buy_iron'))
  assert.deepEqual([state.gold, count(state, 'iron_ore')], [0, 3])
  const recipes: Recipe[] = Object.values(RECIPES)
  for (const buy of recipes.filter((r) => r.price)) for (const sell of recipes.filter((r) => r.gold && r.needs[buy.gives!]))
    assert.ok(buy.price! / (buy.amount ?? 1) > sell.gold! / sell.needs[buy.gives!]!, buy.name)
})
test('runa só vale com encaixe, e o save não equipa o que não existe', () => {
  const state = newGame('')
  addItem(state, 'rune_root')
  addItem(state, 'ring_breath')
  Object.assign(state, { rune: 'root', ring: 'breath' })
  assert.deepEqual([parseSave(JSON.stringify(state)).rune, parseSave(JSON.stringify(state)).ring], [null, 'breath'])
  addItem(state, 'rune_socket')
  assert.deepEqual(parseSave(JSON.stringify(state)), state)
})

test('criação: escolhas voltam do save, valor ruim vira o inicial e save antigo continua valendo', () => {
  const choice: Choice = { gender: 'f', body: 'goblin', class: 'guardiao', essence: 'stone', look: { size: 1.06, skin: 3, eyes: 4, style: 'coque', hair: 4 } }
  const state = newGame('Nim', choice)
  assert.equal(state.hp, 125)
  assert.deepEqual(parseSave(JSON.stringify(state)), state)

  const broken = parseSave(JSON.stringify({ ...state, body: 'viajante_f', class: 'constructor', essence: 7, look: { size: 9, skin: 99, eyes: 99, style: 'coque', hair: -3 } }))
  assert.deepEqual([broken.gender, broken.class, broken.essence], ['f', 'espadachim', 'flame'])
  assert.deepEqual(broken.look, { size: SIZE.max, skin: SKINS.human.length - 1, eyes: EYES.length - 1, style: 'rabo', hair: 0 })

  const old = parseSave(JSON.stringify({ version: 1, name: 'Antigo', body: 'samurai', essence: 'flame', level: 3, hp: 124 }))
  assert.deepEqual([old.class, old.hp, maxHp(old)], ['espadachim', 124, 124])
  assert.deepEqual(old.look, defaultLook('samurai'))
})
test('criação: toda combinação tem traje, penteado e cor de verdade', () => {
  for (const race of Object.keys(RACES) as RaceId[]) for (const gender of ['m', 'f'] as const) for (const body of outfits(race, gender)) {
    const { style, hair, skin } = defaultLook(body)
    assert.equal(raceOf(body), race)
    assert.ok(stylesFor(body).includes(style) && HAIRS[hair] && SKINS[race][skin])
  }
})

test('classes: as novas entram com arma própria, vida coerente e voltam do save', () => {
  assert.deepEqual([CLASSES.arqueiro.arm, CLASSES.arcano.arm, CLASSES.samurai.arm], ['bow', 'staff', 'katana'])
  for (const id of ['samurai', 'arqueiro', 'arcano'] as const) {
    const state = newGame('Teste', { class: id })
    assert.equal(parseSave(JSON.stringify(state)).class, id)
    assert.ok(state.hp < 100)
    assert.ok(ARMS[CLASSES[id].arm].names)
  }
  assert.equal(weaponName('pedraluz', 'arqueiro'), 'Arco de Pedraluz')
  assert.equal(weaponName('pedraluz', 'guardiao'), 'Espada de Pedraluz')
})
test('save de antes da cor dos olhos abre com o olho original', () => {
  const { eyes: _, ...look } = defaultLook('viajante')
  assert.equal(parseSave(JSON.stringify({ version: 1, name: 'Antigo', body: 'viajante', look })).look.eyes, 0)
})

test('Eldric reconhece a Essência de cada jogador', () => {
  for (const [essence, word] of [['flame', 'chama'], ['life', 'vida'], ['stone', 'terra']] as const)
    assert.match(talkOf('eldric', newGame('Teste', { essence })).lines[0], new RegExp(`A sua é ${word}`))
})
