import { buildChapel, YARD } from './world/chapel.ts'
import { DOJO, buildDojo } from './world/dojo.ts'
import './ui/style.css'
import * as THREE from 'three'
import { Effects } from './combat/effects.ts'
import { CREATURES, type CreatureId } from './data/creatures.ts'
import { ENDING, NPCS, THANKS, talkOf, type NpcId, forging } from './data/dialogue.ts'
import { ITEMS } from './data/items.ts'
import { RECIPES, type Recipe, type RecipeId } from './data/recipes.ts'
import { loadAssets, type CharacterName } from './engine/assets.ts'
import { applyVolume, setCave, sound, startAudio } from './engine/audio.ts'
import { OrbitCamera } from './engine/camera.ts'
import { createInput } from './engine/input.ts'
import { uTime } from './engine/sculpt.ts'
import { keyName, settings, storeSettings } from './engine/settings.ts'
import { createStage } from './engine/stage.ts'
import { PieceCuller, ViewCuller, actorDetail, actorHidden, mineOccludes } from './engine/visibility.ts'
import { Hero, tint } from './entities/hero.ts'
import { Bestiary, SENSEI_LOOK, SENSEI_TINT } from './entities/monsters.ts'
import { Player } from './entities/player.ts'
import { locomotion } from './entities/poses.ts'
import { Tharok } from './entities/tharok.ts'
import { current, deliver, delivery, emit, side, tracked, ways, type QuestNews, wanted } from './game/quests.ts'
import { BLADES, ESSENCES, type Choice } from './data/creation.ts'
import { START, addItem, count, craft, gainXp, load, maxHp, newGame, packCamp, pitchCamp, save, type GameState } from './game/state.ts'
import { createUi, type MenuTab } from './ui/ui.ts'
import { buildCamp } from './world/camp.ts'
import { addCircle } from './world/colliders.ts'
import { buildGrass, buildSky, buildTerrain, cullByDistance, paintGround, uPlayer } from './world/ground.ts'
import { PLACES, POND, areaAt, at, clamp, height, inGlade, inMine, mineEdge, ruinEdge, type PlaceId, type Point } from './world/layout.ts'
import { VAREK, buildMarket } from './world/market.ts'
import { buildMine, paintMine } from './world/mine.ts'
import { buildNature, updateNature } from './world/nature.ts'
import { TARGETS, buildProps, type Spot } from './world/props.ts'
import { CHECKPOINT, buildRuins } from './world/ruins.ts'
import { buildVillage, occupied } from './world/village.ts'
import { buildWater } from './world/water.ts'

type Mode = 'title' | 'play' | 'talk' | 'menu' | 'forge' | 'fallen' | 'ending'

const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const groundMap = paintGround()
const ui = createUi(document.querySelector<HTMLElement>('#ui')!, groundMap, paintMine())

/** `model` e `tint`: corpo emprestado e tingido, até o morador ter o dele. */
const PEOPLE: Record<NpcId, { place: Point; yaw: number; prop?: 'hammer' | 'staff' | 'bow'; model?: CharacterName; tint?: number; who?: Choice }> = {
  mira: { place: { x: -31.5, z: 16.2 }, yaw: Math.PI },
  borin: { place: { x: 39.4, z: 20.6 }, yaw: Math.PI, prop: 'hammer' },
  lyra: { place: { x: 27.5, z: -30.5 }, yaw: 0, prop: 'bow' },
  eldric: { place: { x: -59, z: -41.5 }, yaw: 0, prop: 'staff' },
  bento: { place: at(296.5, 240.4), yaw: -0.8, prop: 'hammer' },
  varek: VAREK,
  tomas: { place: YARD.tomas, yaw: 0, model: 'eldric', tint: 0xb9a184, prop: 'staff' },
  daiki: { place: DOJO.daiki, yaw: 0, model: 'samurai', tint: SENSEI_TINT, who: SENSEI_LOOK },
}
const HERDS: [CreatureId, number, number][] = [
  ['dummy', 67, 15], ['dummy', 71, 20], ['dummy', 75, 15],
  ['goblin', 47, 138], ['goblin', 66, 128], ['goblin', 80, 172], ['goblin', 40, 190],
  ['herbalist', 24, 199], ['herbalist', 36, 178], ['cervine', 80, 200], ['cervine', 100, 208], ['cervine', 102, 164],
  ['hollow', 73, 186], ['hollow', 87, 220], ['hollow', 22, 180],
  ['wolf', 126, 224], ['greywolf', 138, 212], ['alpha', 134, 219],
  ['goblin', 168, 203],
  ['hare', 44, 118], ['hare', 62, 146], ['hare', 58, 184], ['boar', 48, 164], ['boar', 104, 192], ['boar', 72, 238],
  ['sap', 32, 168], ['sap', 50, 200], ['beetle', 86, 152], ['beetle', 128, 196], ['fox', 126, 168], ['fox', 112, 238],
  ['mudling', 110, 148], ['mudling', 115, 144],
  ['goblin', 274, 214], ['hollow', 262, 226], ['goblin', 264, 252], ['hollow', 328, 246], ['hollow', 323, 266],
]

async function boot(): Promise<void> {
  ui.loading('Abrindo os portões de Valebruma…', 0)
  try {
    await loadAssets((done, total) => ui.loading('Abrindo os portões de Valebruma…', done / total))
  } catch (error) {
    return ui.loading(`${(error as Error).message}. Confira a conexão e tente de novo.`, 0, () => void boot())
  }
  ui.loading('Plantando a floresta…', 1)
  // Deixa o navegador desenhar o aviso antes do trabalho pesado.
  await new Promise((done) => setTimeout(done, 30))
  try {
    run()
  } catch (error) {
    console.error(error)
    ui.loading(`O mundo não pôde ser montado: ${(error as Error).message}. O jogo precisa de WebGL 2 com aceleração de vídeo.`, 0, () => location.reload())
  }
}

function run(): void {
  const stage = createStage(canvas)
  const { scene } = stage
  /** Tudo que some enquanto o jogador está debaixo da terra. */
  const surface = new THREE.Group()
  const village = buildVillage()
  // Antes da natureza: cada cenário reserva o próprio espaço.
  const mine = buildMine()
  const ruins = buildRuins()
  const camp = buildCamp()
  const market = buildMarket()
  const water = buildWater()
  const chapel = buildChapel()
  const dojo = buildDojo()
  const pond = buildWater(POND, POND.r)
  mine.inside.add(market.minePaper)
  surface.add(buildSky(), buildTerrain(groundMap), village, mine.outside, ruins.group, camp.group, market.group, chapel.group, dojo, water.group, pond.group)
  scene.add(surface, mine.inside)
  const reserved = (x: number, z: number, margin: number) => occupied(x, z, margin) || water.contains(x, z, margin)
  const nature = buildNature(reserved)
  surface.add(...nature.trees, ...nature.small)
  const grass = buildGrass(groundMap, (x, z) => reserved(x, z, 0.4) || pond.contains(x, z, 0.8))
  surface.add(grass)
  const props = buildProps()
  surface.add(props.group)
  mine.inside.add(props.mineGroup)
  const spots = [...props.spots, ...mine.spots, ...ruins.spots, ...camp.spots, ...market.spots, ...chapel.spots]
  const pieces = new PieceCuller([village, mine.outside, ruins.group, camp.group, market.group, chapel.group, dojo, props.group, water.group, pond.group])
  const effects = new Effects()
  scene.add(effects.group)

  const input = createInput(canvas)
  const orbit = new OrbitCamera(stage.camera)
  const view = new ViewCuller()
  const people = (Object.keys(PEOPLE) as NpcId[]).map((id) => {
    const { place, yaw, prop, model = id as CharacterName, tint: color, who } = PEOPLE[id]
    const hero = new Hero(model, prop, who)
    if (color) tint(hero.group, color)
    hero.group.position.set(place.x, height(place.x, place.z), place.z)
    hero.group.rotation.y = yaw
    scene.add(hero.group)
    addCircle(place.x, place.z, 0.42)
    return { id, name: NPCS[id].name, hero, yaw, position: hero.group.position, busy: false }
  })
  const boss = new Tharok({
    effects,
    damaged: (point, amount, strong) => ui.float(String(amount), point, strong ? 'strong' : ''),
    shielded: (point) => ui.float('protegido', point, 'good'),
    say: (title, text) => ui.banner(title, text),
    defeated(drops) {
      for (const item of drops) {
        addItem(state, item)
        ui.toast(`+1 ${ITEMS[item].name}`, 'good')
        effects.loot(item, boss.position.clone().setY(boss.position.y + 2), () => player.position.clone().setY(player.position.y + 1))
      }
      orbit.kick(1)
      notify(emit(state, 'kill:tharok'))
    },
  })
  surface.add(boss.group)

  /** Personagem em criação: refeito a cada escolha, menos no tamanho, que muda sem parar enquanto se arrasta. */
  let preview: Hero | undefined
  let previewOf = ''
  const stand = new THREE.Vector3(START.x, height(START.x, START.z), START.z)
  let facing = 0.35
  const clearPreview = () => {
    preview?.group.traverse((node) => node instanceof THREE.SkinnedMesh && node.skeleton.dispose())
    preview?.group.removeFromParent()
  }
  const show = (choice: Choice) => {
    const key = JSON.stringify([choice.body, choice.class, { ...choice.look, size: 0 }])
    if (key !== previewOf) {
      previewOf = key
      clearPreview()
      preview = new Hero(choice.body, 'sword', choice)
      preview.group.position.copy(stand)
      scene.add(preview.group)
    }
    preview!.group.scale.setScalar(choice.look.size)
  }
  canvas.addEventListener('pointermove', (event) => {
    if (mode === 'title' && event.buttons) facing += event.movementX * 0.01
  })

  let mode: Mode = 'title'
  let state: GameState = newGame('')
  let player!: Player
  let beasts!: Bestiary
  let pending: Spot | undefined
  let freeze = 0
  let [saveIn, reachIn] = [10, 0]
  let saveWarned = false
  let clock = 0
  let deep = false
  let crossing = false
  /** Escolhendo onde montar o acampamento. */
  let placing = false

  const store = () => {
    if (save(state) || saveWarned) return
    saveWarned = true
    ui.toast('O navegador recusou salvar o progresso. Ele vale só até fechar a página.', 'bad')
  }
  const levelUp = (levels = 0) => {
    if (!levels) return
    ui.banner(`Nível ${state.level}`, 'Vida restaurada e aumentada')
    sound.quest()
    effects.ring(player.position, 2.6, 0xffd873)
  }
  function notify(news: QuestNews[]): void {
    for (const n of news) {
      if (n.type === 'progress') ui.toast(n.text)
      else if (n.type === 'ready') ui.toast(`${n.text}: volte para entregar`, 'good')
      else if (n.type === 'started') setTimeout(() => ui.toast(`Nova missão: ${n.text}`, 'good'), 2500)
      else {
        ui.banner('Missão concluída', n.text)
        sound.quest()
        if (n.levels) setTimeout(() => levelUp(n.levels), 3700)
        if (n.quest === 'Q10') setTimeout(ending, 2600)
        // A Essência desperta e o voto é feito na página de Habilidades.
        if (n.quest === 'P1') {
          chapel.sync(state)
          effects.ring(player.position, 3.2, ESSENCES[state.essence].color)
          effects.burst(player.position.clone().setY(player.position.y + 1.2), ESSENCES[state.essence].color, 40, { speed: 3, gravity: -1.5, bright: 2 })
          if (!state.vow) setTimeout(() => mode === 'play' && openMenu('habilidades'), 2600)
        }
        if (n.quest === 'P2' && !state.blade) setTimeout(() => mode === 'play' && openMenu('habilidades'), 2600)
      }
    }
    if (!news.length) return
    // As duas precisam rodar: cada uma abre as suas portas.
    const opened = [mine.open(state), ruins.open(state), market.open(state)]
    if (opened.includes(true)) {
      sound.heavy()
      orbit.kick(1)
    }
    store()
  }

  const setMode = (next: Mode) => {
    mode = next
    input.enabled = next === 'play'
    ui.visible = next === 'play' || next === 'talk'
    if (next !== 'play' && document.pointerLockElement) document.exitPointerLock()
  }
  const resume = () => {
    ui.close()
    setMode('play')
    void input.lock()
  }
  const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
  /** Objetivo do outro lado de uma porta: aponta para a porta que deixa mais perto. */
  const route = (goal: Point): Point => {
    if (inMine(goal.x) === deep) return goal
    const doors = spots.filter((s) => s.to && inMine(s.position.x) === deep && available(s))
    const length = (s: Spot) => apart(player.position, s.position) + apart(s.to!, goal)
    return doors.sort((a, b) => length(a) - length(b))[0]?.position ?? goal
  }
  const targets = (): Point[] => {
    const main = current(state)
    return [...(main ? [main] : []), ...side(state)].flatMap((id) => tracked(state, id)).filter((t) => !t.done && !t.later).flatMap(({ target }) => people.find((p) => p.id === target)?.position ?? spots.find((s) => s.id === target)?.position ?? TARGETS[target] ?? PLACES[target as PlaceId] ?? []).map(route)
  }
  const openMenu = (tab?: MenuTab) => {
    setMode('menu')
    sound.menu()
    const on = {
      close: resume,
      title: () => { store(); location.reload() },
      camp: () => { resume(); placing = true },
      forged: () => {
        resume()
        setMode('talk')
        sound.heavy()
        ui.dialogue(NPCS.daiki.name, NPCS.daiki.role, forging(state.blade!), () => {
          resume()
          ui.toast(`Katana ${BLADES[state.blade!].name} forjada`, 'good')
          store()
        })
      },
      settings: () => { storeSettings(); applyVolume(); ui.applySettings(); stage.setQuality(settings.quality) },
    }
    ui.menu(state, player, targets(), on, tab)
  }

  const openTrade = (shop?: Recipe['shop']) => {
    setMode('forge')
    ui.trade(state, shop, (id: RecipeId) => {
      if (!craft(state, id)) return
      const { name, gold, price }: Recipe = RECIPES[id]
      if (id === 'sword') state.weapon = 'pedraluz'
      ui.toast(gold ? `+${gold} moedas` : `${price ? 'Comprado' : 'Forjado'}: ${name}`, 'good')
      if (shop) sound.pick()
      else sound.mine()
      store()
    }, resume)
  }
  const campAim = () => camp.aim(player, people.map((p) => p.position))
  const pitch = () => {
    const aim = campAim()
    if (aim.refusal || !pitchCamp(state, aim.camp)) return sound.block()
    placing = false
    camp.settle(state)
    sound.heavy()
    effects.ring(aim.camp, 3, 0x9fe8ff)
    ui.toast('Acampamento montado', 'good')
    store()
  }
  /** Cena final: a câmera volta à câmara do mapa enquanto as legendas passam. */
  const ending = () => {
    setMode('ending')
    ui.fade(true)
    setTimeout(() => {
      ui.fade(false)
      ui.ending(ENDING, () => {
        ui.fade(true)
        setTimeout(() => {
          orbit.snap(player.position)
          resume()
          ui.fade(false)
        }, 480)
      })
    }, 480)
  }
  const cross = (door: Spot) => {
    crossing = true
    ui.fade(true)
    setTimeout(() => {
      crossing = false
      ui.fade(false)
      if (player.mode === 'dead') return
      player.travel(door.to!, door.yaw!)
      orbit.yaw = door.yaw!
      orbit.snap(player.position)
    }, 480)
  }

  function start(next: GameState): void {
    startAudio()
    state = next
    mine.open(state)
    ruins.open(state)
    market.open(state)
    camp.settle(state)
    chapel.sync(state)
    boss.settle(!!state.quests.Q09.progress.tharok)
    clearPreview()
    ui.hero(state)
    player = new Player(state, effects, orbit)
    scene.add(player.body.group)
    beasts = new Bestiary({
      effects,
      damaged: (point, amount, strong) => ui.float(String(Math.round(amount)), point, strong ? 'strong' : ''),
      note: (point, text) => ui.float(text, point, 'good'),
      defended(monster) {
        if (monster.kind !== 'sentinel') return
        notify(emit(state, 'block:sentinel'))
        store()
      },
      evaded(monster) {
        if (monster.kind !== 'striker') return
        notify(emit(state, 'dodge:striker'))
        store()
      },
      finished() {
        notify(emit(state, 'combo:mark'))
        store()
      },
      killed(monster, drops) {
        for (const item of drops) {
          addItem(state, item)
          ui.toast(`+1 ${ITEMS[item].name}`)
          effects.loot(item, monster.position.clone().setY(monster.position.y + 0.6), () => player.position.clone().setY(player.position.y + 1))
        }
        const { xp } = CREATURES[monster.kind]
        if (xp) ui.float(`+${xp} exp`, monster.position.clone().setY(monster.position.y + 1.7), 'good')
        levelUp(gainXp(state, xp))
        notify(emit(state, `kill:${monster.kind}`))
        if (monster.kind !== 'dummy' && !monster.stats.prologue) notify(emit(state, 'kill:wild'))
        store()
      },
    })
    beasts.spawn('sentinel', YARD.sentinel, 0.9)
    for (const place of YARD.specters) beasts.spawn('specter', place)
    beasts.spawn('striker', DOJO.striker, 1.2)
    for (const place of DOJO.marks) beasts.spawn('mark', place, -1.2)
    beasts.spawn('sensei', DOJO.duel, 0)
    beasts.spawn('leader', at(272, 222), -1.4)
    // Os da mina chegam com a Q05: antes disso só o prólogo do Samurai entra lá, ainda no nível 1.
    const mineOpen = () => state.quests.Q05.status === 'Completed'
    for (const [kind, east, north] of HERDS) beasts.spawn(kind, at(east, north), kind === 'dummy' ? 0 : undefined, inMine(at(east, north).x) ? mineOpen : undefined)
    scene.add(beasts.group)
    player.onStrike = (strike) => {
      const hits = beasts.strike(player, strike) + boss.strike(player, strike)
      if (!hits) return
      freeze = strike.heavy ? 0.085 : 0.045
      orbit.kick(strike.heavy ? 0.7 : 0.3)
      sound.hit()
    }
    player.onGathered = () => {
      if (!pending || pending.gone) return
      const { item, id, regrow } = pending
      pending.gone = regrow ?? Infinity
      pending.mesh.visible = false
      sound.pick()
      if (item) {
        addItem(state, item)
        ui.toast(`+1 ${ITEMS[item].name}`)
      }
      effects.burst(pending.position.clone().setY(pending.position.y + 0.5), item === 'pulse_crystal' ? 0x59c4ff : item === 'pedraluz' ? 0xb48bff : 0xc9ff9a, 14, { speed: 1.6, gravity: 1, bright: 1.6 })
      if (id.startsWith('stone_')) {
        state.quests.P2.progress[`got_${id.slice(6)}`] = 1
        notify(emit(state, 'pick:prologue_stone'))
      } else notify(emit(state, `pick:${id}`))
      store()
    }
    player.onDeath = () => setTimeout(() => {
      setMode('fallen')
      const atRuins = ruinEdge(player.position.x, player.position.z) < 1
      const wake = atRuins ? CHECKPOINT : { x: 3, z: 9 }
      ui.fallen(() => {
        ui.fade(true)
        setTimeout(() => {
          player.revive(wake)
          state.position = { x: wake.x, z: wake.z }
          orbit.snap(player.position)
          store()
          resume()
          ui.fade(false)
        }, 480)
      }, atRuins)
    }, 1300)
    orbit.yaw = Math.PI
    orbit.snap(player.position)
    setMode('play')
    ui.close()
    void input.lock()
    store()
    if (state.quests.Q01.status === 'Active' && !Object.keys(state.quests.Q01.progress).length) ui.banner('Ecos do Despertar', 'Capítulo I · Vale de Eldren')
  }

  const available = (s: Spot) => !s.gone && (!s.only || s.only(state))

  function interact(): void {
    if (placing) return pitch()
    const { person, spot, pitchable } = reachable()
    if (pitchable) return void (placing = true)
    if (person) {
      player.face(person.position)
      const { id } = person
      const talk = talkOf(id, state)
      const ready = delivery(state, id)
      setMode('talk')
      sound.talk()
      ui.dialogue(NPCS[id].name, NPCS[id].role, (ready && THANKS[ready.id]) || talk.lines, () => {
        if (id !== 'varek') resume()
        if (ready) notify(deliver(state, ready))
        notify(emit(state, `talk:${id}`))
        // Depois da recompensa, para a banca já mostrar as moedas certas.
        if (id === 'varek') openTrade('varek')
      })
    } else if (spot) {
      player.face(spot.position)
      if (spot.kind === 'door') return cross(spot)
      if (spot.kind === 'forge') return openTrade()
      if (spot.id === 'camp_pack') {
        packCamp(state)
        camp.settle(state)
        ui.toast('Acampamento desmontado. O kit voltou para a mochila.', 'good')
        sound.pick()
        return store()
      }
      if (spot.id.startsWith('brazier_')) {
        state.quests.P1.progress[`lit_${spot.id.slice(8)}`] = 1
        chapel.sync(state)
        sound.pick()
        notify(emit(state, 'light:brazier'))
        return store()
      }
      if (spot.kind === 'use') {
        const { text, good, event } = ruins.use(spot.id, state)
        ui.toast(text, good ? 'good' : 'bad')
        if (good) sound.pick()
        else sound.block()
        if (event) notify(emit(state, event))
        return store()
      }
      if (spot.kind === 'gather') {
        if (spot.tool && !count(state, 'pickaxe')) return ui.toast('Precisa de uma picareta. Alguém largou uma no pátio.', 'bad')
        pending = spot
        player.gather(spot.tool)
        return
      }
      setMode('talk')
      sound.pick()
      ui.dialogue(spot.label.replace(/^\S+ (o|a|os|as) /, '').replace(/^./, (c) => c.toUpperCase()), '', [spot.text!], () => {
        resume()
        notify(emit(state, spot.id.startsWith('rumor_') ? 'inspect:rumor' : `inspect:${spot.id}`))
      })
    }
  }
  function reachable(): { person?: (typeof people)[number]; spot?: Spot; pitchable?: boolean } {
    if (player.mode !== 'free' || crossing) return {}
    const distance = (p: Point) => Math.hypot(p.x - player.position.x, p.z - player.position.z)
    const person = people.find((p) => distance(p.position) < 2.7 && !(p.id === 'daiki' && wanted(state, 'kill:sensei')))
    if (person) return { person }
    const [spot] = spots.filter((s) => available(s) && distance(s.position) < 2.3).sort((a, b) => distance(a.position) - distance(b.position))
    return spot ? { spot } : { pitchable: inGlade(player.position.x, player.position.z) && camp.ready(state, player.position) }
  }

  /** Câmera parada de frente para o personagem, deixando espaço para o painel à esquerda. */
  function portrait(focus: THREE.Vector3, yaw: number, dt: number, reach: number, shift: number): void {
    const front = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const side = new THREE.Vector3(front.z, 0, -front.x)
    const wide = innerWidth > 900 ? 1 : 0
    // Na mina, chega mais perto em vez de entrar na parede.
    while (inMine(focus.x) && reach > 1.3 && mineEdge(focus.x + front.x * reach, focus.z + front.z * reach) > -0.6) reach -= 0.2
    const want = focus.clone().addScaledVector(front, reach).addScaledVector(side, -0.25 * wide).add(new THREE.Vector3(0, 1.25, 0))
    want.y = Math.max(want.y, height(want.x, want.z) + 0.4)
    stage.camera.position.lerp(want, dt ? 1 - Math.exp(-7 * dt) : 1)
    const low = mode === 'title' && !wide
    stage.camera.lookAt(focus.clone().add(new THREE.Vector3(0, low ? 0.05 : 0.95, 0)).addScaledVector(side, -shift * wide))
  }

  function step(real: number): void {
    // O primeiro quadro pode ter hora anterior ao fim do carregamento: tempo negativo viraria câmera lenta.
    const dt = clamp(real, 0, 0.05)
    clock += dt
    uTime.value = clock
    freeze = Math.max(0, freeze - dt)
    const focus = mode === 'title' ? stand : mode === 'ending' ? ruins.chart : player.position
    if (mode === 'title') {
      preview?.apply(locomotion(0, 0, clock, true), dt)
      if (preview) preview.group.rotation.y = facing
      portrait(focus, 0.55, 0, innerWidth > 900 ? 3.4 : 5, 0.95)
    } else if (mode === 'play') {
      // Impacto: o combate para por um instante, a câmera não.
      const beat = freeze ? dt * 0.06 : dt
      const before = state.hp
      if (input.pressed('interact')) interact()
      if (mode === 'play') {
        player.update(beat, clock, input, [...beasts.monsters, ...boss.targets])
        beasts.update(beat, player, (event) => wanted(state, event))
        awaken()
        boss.update(beat, player, ways(state).arena && !ways(state).vault)
        effects.update(beat)
        orbit.wide = boss.engaged
        orbit.update(player.position, input.look, dt)
        boss.see(stage.camera.position, player.position, dt)
        if (state.hp < before - 0.5) {
          ui.hurt()
          orbit.kick(0.6)
          ui.float(`-${Math.round(before - state.hp)}`, player.position.clone().setY(player.position.y + 1.6), 'bad')
        }
        if (placing && (input.pressed('menu') || player.mode === 'dead' || !camp.ready(state, player.position))) placing = false
        else if (input.pressed('menu')) openMenu()
      }
      explore(dt)
    } else if (mode === 'menu') {
      player.body.apply(locomotion(0, 0, clock, true), dt)
      portrait(player.position, player.yaw, dt, 3.6, 1.45)
    } else if (mode === 'ending') {
      effects.update(dt)
      const turn = clock * 0.09
      stage.camera.position.set(focus.x + Math.sin(turn) * 5, focus.y + 0.7, focus.z + Math.cos(turn) * 5)
      stage.camera.lookAt(focus)
    } else {
      if (mode === 'talk' || mode === 'forge') player.body.apply(locomotion(0, 0, clock, true), dt)
      player.body.group.rotation.y = player.yaw
      effects.update(dt)
      orbit.update(player.position, { x: 0, y: 0, zoom: 0 }, dt)
    }

    uPlayer.value.copy(focus)
    // Encostado na parede a câmera fica quase dentro do personagem: melhor não desenhá-lo.
    if (mode !== 'title') player.body.group.visible = mode === 'menu' || stage.camera.position.distanceTo(focus) > 1.75
    if (deep !== inMine(focus.x)) {
      deep = !deep
      surface.visible = !deep
      mine.inside.visible = deep
      stage.setCave(deep)
      setCave(deep)
    }
    view.update(stage.camera)
    // Enquanto Daiki está no duelo, o morador sai de cena: não há dois.
    const dueling = mode !== 'title' && beasts.monsters.some((m) => m.kind === 'sensei' && m.onstage)
    for (const p of people) {
      const [dx, dz] = [focus.x - p.position.x, focus.z - p.position.z]
      const distance = Math.hypot(dx, dz)
      // No menu a câmera encara o personagem; quem estiver no meio sai da frente.
      p.hero.group.visible = distance < 80 && inMine(p.position.x) === deep && (mode !== 'menu' || p.position.distanceTo(stage.camera.position) > 2.6)
        && view.sees(p.position.x, p.position.y + 1.2, p.position.z, 2.4) && !mineOccludes(stage.camera.position, p.position)
      if (p.hero.group.visible && actorHidden(p.hero.group, stage.camera.position, p.position)) p.hero.group.visible = false
      if (dueling && p.id === 'daiki') p.hero.group.visible = false
      if (!p.hero.group.visible) continue
      actorDetail(p.hero.group, distance)
      const wanted = distance < 6 && mode !== 'title' ? Math.atan2(dx, dz) : p.yaw
      const turn = wanted - p.hero.group.rotation.y
      p.hero.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-6 * dt))
      p.hero.apply(locomotion(0, 0, clock + p.position.x, true), dt)
    }
    if (mode !== 'title') for (const monster of beasts.monsters) {
      if (!monster.body.group.visible) continue
      const { x, y, z } = monster.position
      monster.body.group.visible = view.sees(x, y + 1.2, z, 2.5) && !mineOccludes(stage.camera.position, monster.position)
        && !actorHidden(monster.body.group, stage.camera.position, monster.position)
      actorDetail(monster.body.group, stage.camera.position.distanceTo(monster.position))
    }
    for (const s of spots) {
      if (s.gone && mode === 'play') s.gone = Math.max(0, s.gone - dt)
      s.mesh.visible = available(s)
    }
    mine.animate(clock)
    if (!deep) {
      props.animate(clock)
      ruins.animate(clock)
      camp.animate(clock)
      market.animate(clock)
      chapel.animate(clock)
      updateNature(nature, stage.camera.position, view)
      cullByDistance(grass, stage.camera.position, 62, view)
      pieces.update(stage.camera, stage.lines)
    }
    if (mode === 'play' || mode === 'talk') {
      const goals = targets()
      for (const p of people) p.busy = goals.includes(p.position)
      ui.frame(dt, state, player, beasts.monsters, goals, stage.camera, dueling ? people.filter((p) => p.id !== 'daiki') : people, boss)
      const aim = placing && mode === 'play' ? campAim() : undefined
      camp.preview(aim)
      const { person, spot, pitchable } = mode === 'play' && !aim ? reachable() : {}
      ui.prompt(aim ? `${aim.refusal ?? 'Montar aqui'} · ${keyName('menu')} cancela` : person ? `Falar com ${person.name}` : spot ? spot.label : pitchable ? 'Montar acampamento' : undefined)
    } else camp.preview()
    input.endFrame()
    stage.render(focus)
  }

  /** No meio da luta com o Lobo Líder, a skill escolhida na criação desperta. */
  function awaken(): void {
    if (state.quests.P2.status !== 'Active' || state.quests.P2.progress.awake) return
    if (!beasts.monsters.some((m) => m.kind === 'leader' && m.onstage && m.alive && m.hp <= m.stats.hp / 2)) return
    state.quests.P2.progress.awake = 1
    player.essence = 100
    const { color, skill } = ESSENCES[state.essence]
    effects.ring(player.position, 3.2, color)
    effects.burst(player.position.clone().setY(player.position.y + 1.2), color, 40, { speed: 3, gravity: -1.5, bright: 2 })
    sound.quest()
    ui.banner('Sua Essência despertou', `${skill}: ${keyName('essence')}`)
  }

  function explore(dt: number): void {
    reachIn -= dt
    saveIn -= dt
    if (reachIn <= 0) {
      reachIn = 0.4
      for (const [id, place] of Object.entries(PLACES)) {
        if (Math.hypot(place.x - player.position.x, place.z - player.position.z) > 14) continue
        if (!state.discovered.includes(id)) {
          state.discovered.push(id)
          if (id !== 'caravan') ui.banner(place.name, areaAt(place.x, place.z) === place.name ? 'Zona segura' : areaAt(place.x, place.z))
        }
        notify(emit(state, `reach:${id}`))
      }
    }
    // Só guarda a posição longe do perigo, para um recarregar nunca cair no meio de uma luta.
    if (saveIn <= 0) {
      saveIn = 10
      if (player.mode !== 'dead' && !boss.engaged && !beasts.monsters.some((m) => m.engaged)) state.position = { x: player.position.x, z: player.position.z }
      store()
    }
  }

  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && mode === 'play') openMenu()
  })
  addEventListener('keydown', (event) => {
    if (event.repeat) return
    if (mode === 'talk' && event.code === settings.keys.interact) document.querySelector<HTMLButtonElement>('.talk button')?.click()
    // Com o mouse capturado o navegador consome o Esc; sem captura, ele chega aqui.
    else if (mode === 'play' && event.code === 'Escape') openMenu()
    else if ((mode === 'menu' || mode === 'forge') && (event.code === 'Escape' || event.code === settings.keys.menu)) {
      event.preventDefault()
      resume()
    }
  })
  addEventListener('pagehide', () => mode !== 'title' && save(state))

  stage.setQuality(settings.quality)
  const saved = load()
  ui.title(saved.state, saved.error && `O progresso salvo não pôde ser lido (${saved.error}). Uma cópia dele foi guardada.`, {
    show,
    start: (name, choice) => start(newGame(name, choice)),
    resume: () => start(saved.state!),
  })
  if (saved.state) saved.state.hp = Math.max(saved.state.hp, maxHp(saved.state) * 0.3)

  let last = performance.now()
  stage.renderer.setAnimationLoop((now) => {
    step((now - last) / 1000)
    last = now
  })
  // Só em desenvolvimento: permite avançar a simulação quadro a quadro nos testes de navegador.
  if (import.meta.env.DEV) Object.assign(window, { game: { step, stage, input, orbit, spots, mine, ruins, camp, market, boss, people, get state() { return state }, get player() { return player }, get beasts() { return beasts }, get mode() { return mode } } })
}

void boot()
