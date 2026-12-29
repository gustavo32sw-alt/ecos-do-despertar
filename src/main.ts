import './ui/style.css'
import * as THREE from 'three'
import { Effects } from './combat/effects.ts'
import { CREATURES, type CreatureId } from './data/creatures.ts'
import { NPCS, TALKS, type NpcId } from './data/dialogue.ts'
import { ITEMS } from './data/items.ts'
import { Actor, loadAssets } from './engine/assets.ts'
import { applyVolume, sound, startAudio } from './engine/audio.ts'
import { OrbitCamera } from './engine/camera.ts'
import { createInput } from './engine/input.ts'
import { uTime } from './engine/sculpt.ts'
import { settings, storeSettings } from './engine/settings.ts'
import { createStage } from './engine/stage.ts'
import { Hero } from './entities/hero.ts'
import { Bestiary } from './entities/monsters.ts'
import { Player } from './entities/player.ts'
import { locomotion } from './entities/poses.ts'
import { current, deliver, delivery, emit, tracked, type QuestNews } from './game/quests.ts'
import { BODIES, START, addItem, gainXp, load, maxHp, newGame, save, type BodyId, type GameState } from './game/state.ts'
import { createUi } from './ui/ui.ts'
import { addCircle } from './world/colliders.ts'
import { buildGrass, buildSky, buildTerrain, cullByDistance, paintGround, uPlayer } from './world/ground.ts'
import { PLACES, at, height, inVillage, type PlaceId, type Point } from './world/layout.ts'
import { buildNature, updateNature } from './world/nature.ts'
import { TARGETS, buildProps, type Spot } from './world/props.ts'
import { buildVillage, occupied } from './world/village.ts'

type Mode = 'title' | 'play' | 'talk' | 'menu' | 'fallen'

const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const groundMap = paintGround()
const ui = createUi(document.querySelector<HTMLElement>('#ui')!, groundMap)

const PEOPLE: Record<NpcId, { place: Point; yaw: number; prop?: 'hammer' | 'staff' | 'bow' }> = {
  mira: { place: { x: -31.5, z: 16.2 }, yaw: Math.PI },
  borin: { place: { x: 39.4, z: 20.6 }, yaw: Math.PI, prop: 'hammer' },
  lyra: { place: { x: 27.5, z: -30.5 }, yaw: 0, prop: 'bow' },
  eldric: { place: { x: -59, z: -41.5 }, yaw: 0, prop: 'staff' },
}
const HERDS: [CreatureId, number, number][] = [
  ['dummy', 67, 15], ['dummy', 71, 20], ['dummy', 75, 15],
  ['goblin', 47, 138], ['goblin', 66, 128], ['goblin', 80, 172], ['goblin', 40, 190],
  ['herbalist', 24, 199], ['herbalist', 36, 178], ['cervine', 80, 200], ['cervine', 100, 208], ['cervine', 102, 164],
  ['hollow', 73, 186], ['hollow', 87, 220], ['hollow', 22, 180],
  ['wolf', 126, 224], ['greywolf', 138, 212], ['alpha', 134, 219],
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
  scene.add(buildSky(), buildTerrain(groundMap), buildVillage())
  const nature = buildNature(occupied)
  scene.add(...nature.trees, ...nature.small)
  const grass = buildGrass(groundMap, (x, z) => occupied(x, z, 0.4))
  scene.add(grass)
  const props = buildProps()
  scene.add(props.group)
  const effects = new Effects()
  scene.add(effects.group)

  const input = createInput(canvas)
  const orbit = new OrbitCamera(stage.camera)
  const people = (Object.keys(PEOPLE) as NpcId[]).map((id) => {
    const { place, yaw, prop } = PEOPLE[id]
    const hero = new Hero(id, prop)
    hero.group.position.set(place.x, height(place.x, place.z), place.z)
    hero.group.rotation.y = yaw
    scene.add(hero.group)
    addCircle(place.x, place.z, 0.42)
    return { id, name: NPCS[id].name, hero, yaw, position: hero.group.position, busy: false }
  })
  const tharok = new Actor('tharok', 'tharok.webp')
  const lair = at(4, 227)
  tharok.group.position.set(lair.x, height(lair.x, lair.z) - 0.2, lair.z)
  tharok.group.rotation.y = 0.35
  tharok.play('Idle').timeScale = 0.45
  scene.add(tharok.group)

  const models = BODIES.map((body) => {
    const hero = new Hero(body, 'sword')
    hero.group.position.set(START.x, height(START.x, START.z), START.z)
    hero.group.rotation.y = 0.35
    scene.add(hero.group)
    return { body, hero }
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
        if (n.quest === 'Q05') setTimeout(() => ui.toast('Fim desta etapa do Capítulo I. A mina e as ruínas ainda estão em construção.', 'good'), 5000)
      }
    }
    if (news.length) store()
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
  const targets = (): Point[] => {
    const id = current(state)
    if (!id) return []
    return tracked(state, id).filter((t) => !t.done).flatMap(({ target }) => people.find((p) => p.id === target)?.position ?? props.spots.find((s) => s.id === target)?.position ?? TARGETS[target] ?? PLACES[target as PlaceId] ?? [])
  }
  const openMenu = () => {
    setMode('menu')
    sound.menu()
    const on = {
      close: resume,
      title: () => { store(); location.reload() },
      settings: () => { storeSettings(); applyVolume(); ui.applySettings(); stage.setQuality(settings.quality) },
    }
    ui.menu(state, player, targets(), on)
  }

  function start(next: GameState): void {
    startAudio()
    state = next
    for (const { hero } of models) scene.remove(hero.group)
    player = new Player(state, effects, orbit)
    scene.add(player.body.group)
    beasts = new Bestiary({
      effects,
      damaged: (point, amount, strong) => ui.float(String(Math.round(amount)), point, strong ? 'strong' : ''),
      killed(monster, drops) {
        for (const item of drops) {
          addItem(state, item)
          ui.toast(`+1 ${ITEMS[item].name}`)
          effects.collect(monster.position.clone().setY(monster.position.y + 0.6), () => player.position.clone().setY(player.position.y + 1), 0xffe08a)
        }
        const { xp } = CREATURES[monster.kind]
        if (xp) ui.float(`+${xp} exp`, monster.position.clone().setY(monster.position.y + 1.7), 'good')
        levelUp(gainXp(state, xp))
        notify(emit(state, `kill:${monster.kind}`))
        store()
      },
    })
    for (const [kind, east, north] of HERDS) beasts.spawn(kind, at(east, north), kind === 'dummy' ? 0 : undefined)
    scene.add(beasts.group)
    player.onStrike = (strike) => {
      const hits = beasts.strike(player, strike)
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
      effects.burst(pending.position.clone().setY(pending.position.y + 0.5), item === 'pulse_crystal' ? 0x59c4ff : 0xc9ff9a, 14, { speed: 1.6, gravity: 1, bright: 1.6 })
      notify(emit(state, `pick:${id}`))
      store()
    }
    player.onDeath = () => setTimeout(() => {
      setMode('fallen')
      ui.fallen(() => {
        ui.fade(true)
        setTimeout(() => {
          player.revive({ x: 3, z: 9 })
          state.position = { x: 3, z: 9 }
          orbit.snap(player.position)
          store()
          resume()
          ui.fade(false)
        }, 480)
      })
    }, 1300)
    orbit.yaw = Math.PI
    orbit.snap(player.position)
    const crystal = props.spots.find((s) => s.id === 'crystal')!
    if (['ReadyToTurnIn', 'Completed'].includes(state.quests.Q05.status)) crystal.gone = Infinity
    setMode('play')
    ui.close()
    void input.lock()
    store()
    if (state.quests.Q01.status === 'Active' && !Object.keys(state.quests.Q01.progress).length) ui.banner('Ecos do Despertar', 'Capítulo I · Vale de Eldren')
  }

  /** O cristal só responde a quem já procura por ele. */
  const available = (s: Spot) => !s.gone && (s.id !== 'crystal' || state.quests.Q05.status === 'Active')

  function interact(): void {
    const { person, spot } = reachable()
    if (person) {
      player.face(person.position)
      const { id } = person
      const talk = TALKS.find((t) => t.npc === id && (!t.quest || state.quests[t.quest].status === t.status))!
      setMode('talk')
      sound.talk()
      ui.dialogue(NPCS[id].name, NPCS[id].role, talk.lines, () => {
        const ready = delivery(state, id)
        resume()
        if (ready) notify(deliver(state, ready))
        notify(emit(state, `talk:${id}`))
      })
    } else if (spot) {
      player.face(spot.position)
      if (spot.kind === 'gather') {
        pending = spot
        player.gather()
        return
      }
      setMode('talk')
      sound.pick()
      ui.dialogue(spot.label.replace(/^\S+ (o|a|os|as) /, '').replace(/^./, (c) => c.toUpperCase()), '', [spot.text!], () => {
        resume()
        notify(emit(state, `inspect:${spot.id}`))
      })
    }
  }
  function reachable(): { person?: (typeof people)[number]; spot?: Spot } {
    if (player.mode !== 'free') return {}
    const distance = (p: Point) => Math.hypot(p.x - player.position.x, p.z - player.position.z)
    const person = people.find((p) => distance(p.position) < 2.7)
    if (person) return { person }
    const [spot] = props.spots.filter((s) => available(s) && distance(s.position) < 2.3).sort((a, b) => distance(a.position) - distance(b.position))
    return { spot }
  }

  /** Câmera parada de frente para o personagem, deixando espaço para o painel à esquerda. */
  function portrait(focus: THREE.Vector3, yaw: number, dt: number, reach = 3.3): void {
    const front = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const side = new THREE.Vector3(front.z, 0, -front.x)
    const wide = innerWidth > 900 ? 1 : 0
    const want = focus.clone().addScaledVector(front, reach).addScaledVector(side, -0.25 * wide).add(new THREE.Vector3(0, 1.25, 0))
    want.y = Math.max(want.y, height(want.x, want.z) + 0.4)
    stage.camera.position.lerp(want, dt ? 1 - Math.exp(-7 * dt) : 1)
    stage.camera.lookAt(focus.clone().add(new THREE.Vector3(0, 0.95, 0)).addScaledVector(side, -0.95 * wide))
  }

  function step(real: number): void {
    const dt = Math.min(real, 0.05)
    clock += dt
    uTime.value = clock
    freeze = Math.max(0, freeze - dt)
    const focus = mode === 'title' ? models[0].hero.group.position : player.position
    if (mode === 'title') {
      for (const { hero } of models) hero.apply(locomotion(0, 0, clock, true), dt)
      portrait(focus, 0.55, 0, 3.4)
    } else if (mode === 'play') {
      // Impacto: o combate para por um instante, a câmera não.
      const beat = freeze ? dt * 0.06 : dt
      const before = state.hp
      if (input.pressed('interact')) interact()
      if (mode === 'play') {
        player.update(beat, clock, input, beasts.monsters)
        beasts.update(beat, player)
        effects.update(beat)
        orbit.update(player.position, input.look, dt)
        if (state.hp < before - 0.5) {
          ui.hurt()
          orbit.kick(0.6)
          ui.float(`-${Math.round(before - state.hp)}`, player.position.clone().setY(player.position.y + 1.6), 'bad')
        }
        if (input.pressed('menu')) openMenu()
      }
      explore(dt)
    } else if (mode === 'menu') {
      player.body.apply(locomotion(0, 0, clock, true), dt)
      portrait(player.position, player.yaw, dt)
    } else {
      if (mode === 'talk') player.body.apply(locomotion(0, 0, clock, true), dt)
      player.body.group.rotation.y = player.yaw
      effects.update(dt)
      orbit.update(player.position, { x: 0, y: 0, zoom: 0 }, dt)
    }

    uPlayer.value.copy(focus)
    for (const p of people) {
      const [dx, dz] = [focus.x - p.position.x, focus.z - p.position.z]
      const distance = Math.hypot(dx, dz)
      p.hero.group.visible = distance < 80
      if (distance > 80) continue
      const wanted = distance < 6 && mode !== 'title' ? Math.atan2(dx, dz) : p.yaw
      const turn = wanted - p.hero.group.rotation.y
      p.hero.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-6 * dt))
      p.hero.apply(locomotion(0, 0, clock + p.position.x, true), dt)
    }
    tharok.group.visible = Math.hypot(focus.x - lair.x, focus.z - lair.z) < 130
    if (tharok.group.visible) tharok.update(dt)
    for (const s of props.spots) {
      if (s.gone && mode === 'play') s.gone = Math.max(0, s.gone - dt)
      s.mesh.visible = available(s)
    }
    props.animate(clock)
    updateNature(nature, stage.camera.position)
    cullByDistance(grass, stage.camera.position, 62)
    if (mode === 'play' || mode === 'talk') {
      const goals = targets()
      for (const p of people) p.busy = goals.includes(p.position)
      ui.frame(dt, state, player, beasts.monsters, goals, stage.camera, people)
      const { person, spot } = mode === 'play' ? reachable() : {}
      ui.prompt(person ? `Falar com ${person.name}` : spot?.label)
    }
    input.endFrame()
    stage.render(focus)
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
          if (id !== 'caravan') ui.banner(place.name, inVillage(place.x, place.z) ? 'Valebruma' : 'Floresta dos Sussurros')
        }
        notify(emit(state, `reach:${id}`))
      }
    }
    // Só guarda a posição longe do perigo, para um recarregar nunca cair no meio de uma luta.
    if (saveIn <= 0) {
      saveIn = 10
      if (player.mode !== 'dead' && !beasts.monsters.some((m) => m.engaged)) state.position = { x: player.position.x, z: player.position.z }
      store()
    }
  }

  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && mode === 'play') openMenu()
  })
  addEventListener('keydown', (event) => {
    if (event.repeat) return
    if (mode === 'talk' && event.code === settings.keys.interact) document.querySelector<HTMLButtonElement>('.talk button')?.click()
    else if (mode === 'menu' && (event.code === 'Escape' || event.code === settings.keys.menu)) {
      event.preventDefault()
      resume()
    }
  })
  addEventListener('pagehide', () => mode !== 'title' && save(state))

  stage.setQuality(settings.quality)
  const saved = load()
  ui.title(saved.state, saved.error && `O progresso salvo não pôde ser lido (${saved.error}). Uma cópia dele foi guardada.`, {
    pick: (body: BodyId) => models.forEach((m) => (m.hero.group.visible = m.body === body)),
    start: (name, body) => start(newGame(name, body)),
    resume: () => start(saved.state!),
  })
  if (saved.state) saved.state.hp = Math.max(saved.state.hp, maxHp(saved.state.level) * 0.3)

  let last = performance.now()
  stage.renderer.setAnimationLoop((now) => {
    step((now - last) / 1000)
    last = now
  })
  // Só em desenvolvimento: permite avançar a simulação quadro a quadro nos testes de navegador.
  if (import.meta.env.DEV) Object.assign(window, { game: { step, stage, input, orbit, props, people, get state() { return state }, get player() { return player }, get beasts() { return beasts }, get mode() { return mode } } })
}

void boot()
