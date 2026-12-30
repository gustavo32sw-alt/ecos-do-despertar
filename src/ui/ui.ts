import * as THREE from 'three'
import { CREATURES } from '../data/creatures.ts'
import { ITEMS, type ItemId } from '../data/items.ts'
import { ALL_QUESTS, QUESTS, inChapter, type Quest } from '../data/quests.ts'
import { RECIPES, RINGS, RUNES, WEAPONS, type Charm, type Recipe, type RecipeId, type RingId, type RuneId, type WeaponId } from '../data/recipes.ts'
import { CLASS_SKILLS, ESSENCE_MOD_LABEL } from '../data/skills.ts'
import { ACTIONS, keyName, resetKeys, settings, type Action } from '../engine/settings.ts'
import type { Player } from '../entities/player.ts'
import type { Monster } from '../entities/monsters.ts'
import { BOSS, type Tharok } from '../entities/tharok.ts'
import { current, side, tracked, ways } from '../game/quests.ts'
import { ARMS, CLASSES, ESSENCES, EYES, HAIRS, OUTFITS, RACES, SIZE, SKINS, STYLES, VOWS, BLADES, defaultLook, defaultName, outfits, raceOf, stylesFor, weaponName, type Choice, type ClassId, type EssenceId, type VowId, type BladeId, type Gender, type RaceId } from '../data/creation.ts'
import { activeRunes, canCraft, canEquipRune, canRing, count, had, maxHp, offered, owns, xpToNext, type GameState } from '../game/state.ts'
import { MAP_SCALE } from '../world/ground.ts'
import { placeLabels } from './labels.ts'
import '@fontsource/alegreya-sc/700.css'
import { MAP_FONT } from './atlas.ts'
import { BOUNDS, MARKET, MARKET_MOUTH, MINE_BOUNDS, PLACES, areaAt, inHaven, inMine, type PlaceId, type Point } from '../world/layout.ts'
import { artCanvas, itemTier, type ArtId } from './canvas-art.ts'

type Child = Node | string | false | undefined
function h<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  if (className) element.className = className
  element.append(...children.filter((c): c is Node | string => c !== false && c !== undefined))
  return element
}
function button(text: string | Node[], onClick: () => void, className = ''): HTMLButtonElement {
  const b = h('button', className, ...(Array.isArray(text) ? text : [text]))
  b.type = 'button'
  b.onclick = onClick
  return b
}

const SVG_NS = 'http://www.w3.org/2000/svg'
type NavIcon = 'user' | 'quest' | 'map' | 'bag' | 'skills' | 'gear' | 'forge' | 'coin' | 'ok' | 'close'

const NAV_PATHS: Record<NavIcon, string[]> = {
  user: ['M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4z', 'M4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6'],
  quest: ['M12 3l2.4 6.2L20.5 12l-6.1 2.4L12 20.5l-2.4-6.1L3.5 12l6.1-2.8z'],
  map: ['M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0c0 5.4 6.5 11 6.5 11z', 'M12 12.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z'],
  bag: ['M6 8h12l1.2 12H4.8z', 'M9 8V6a3 3 0 0 1 6 0v2', 'M9.5 13h5'],
  skills: ['M5 19L19 5M14 5h5v5M7 14l3 3M4 20l3-3'],
  gear: [
    'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
    'M19.4 13.5l1.6-1.5-1.6-1.5.4-2.2-2.1-.6-1-2-2.1.5L12 4.5l-1.6 1.7-2.1-.5-1 2-2.1.6.4 2.2L4 12l1.6 1.5-.4 2.2 2.1.6 1 2 2.1-.5L12 19.5l1.6-1.7 2.1.5 1-2 2.1-.6z',
  ],
  forge: ['M4 10h16l-2.5 5H6.5z', 'M8 15l-1.5 5h11L16 15', 'M7 6h10v4H7z'],
  coin: ['M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 8v8'],
  ok: ['M12 18.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z'],
  close: ['M6.5 6.5l11 11M17.5 6.5l-11 11'],
}

function navIcon(name: NavIcon): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '2')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('ico')
  for (const d of NAV_PATHS[name]) {
    const p = document.createElementNS(SVG_NS, 'path')
    p.setAttribute('d', d)
    svg.append(p)
  }
  return svg
}

const saoDot = (kind: 'ok' | 'no') => h('span', `sao-dot ${kind}`, navIcon(kind === 'ok' ? 'ok' : 'close'))
const diamond = (cls = '') => h('i', `dia ${cls}`.trim())

function shortKey(action: Action): string {
  const full = keyName(action)
  if (full === 'Botão esq.') return 'M1'
  if (full === 'Botão dir.') return 'M2'
  if (full === 'Botão meio') return 'M3'
  if (full === 'Espaço') return 'ESP'
  if (full.startsWith('Shift')) return 'SHF'
  return full.length > 4 ? full.slice(0, 4).toUpperCase() : full
}

export type MenuTab = 'personagem' | 'missoes' | 'mapa' | 'inventario' | 'habilidades' | 'ajustes'
const TABS: [MenuTab, string, NavIcon][] = [
  ['personagem', 'Personagem', 'user'],
  ['missoes', 'Missões', 'quest'],
  ['mapa', 'Mapa', 'map'],
  ['inventario', 'Inventário', 'bag'],
  ['habilidades', 'Habilidades', 'skills'],
  ['ajustes', 'Configurações', 'gear'],
]

type LogKind = 'sys' | 'quest' | 'loot' | 'warn'
type LogFilter = 'geral' | 'missoes' | 'combate'
type LogEntry = { kind: LogKind; tag: string; text: string }
type InvFilter = 'todos' | 'equip' | 'recurso' | 'material' | 'historia'

export function createUi(root: HTMLElement, valley: HTMLCanvasElement, mine: HTMLCanvasElement) {
  const world = h('div', 'world')
  const hud = h('div', 'hud')
  const screen = h('div', 'screen')
  const toasts = h('div', 'toasts')
  toasts.setAttribute('role', 'status')
  const bannerBox = h('div', 'banner')
  const fade = h('div', 'fade')
  root.append(world, hud, screen, toasts, bannerBox, fade)

  const meter = (className: string, label: string) => {
    const fill = h('i')
    const box = h('div', `meter ${className}`, fill)
    box.setAttribute('aria-label', label)
    const readout = h('span', 'bar-val')
    let lastText = ''
    return {
      box, readout,
      set(now: number, max: number) {
        fill.style.transform = `scaleX(${Math.max(0, Math.min(1, now / max))})`
        const txt = `${Math.ceil(now)}/${max}`
        if (txt !== lastText) {
          lastText = txt
          readout.textContent = txt
        }
      },
    }
  }
  const [hp, stamina, essence, xp] = [
    meter('hp', 'Vida'),
    meter('stamina', 'Vigor'),
    meter('essence', 'Essência'),
    meter('xp', 'Experiência'),
  ]
  const whoName = h('strong')
  const role = h('span', 'role')
  const levelPill = h('span', 'lvl-pill', 'Nv.1')
  const emblem = h('div', 'emblem-wrap', h('div', 'emblem', h('div', 'emblem-in', artCanvas('crest', 52))), levelPill)
  const vitalsPlate = h(
    'div', 'vitals-plate',
    h('div', 'vitals-in',
      h('div', 'who-row', h('div', 'who-id', whoName, h('span', 'sep'), role)),
      h('div', 'bar-row', h('span', 'bar-tag', 'HP'), hp.box, hp.readout),
      h('div', 'bar-row', h('span', 'bar-tag vig', 'VIG'), stamina.box, stamina.readout),
      h('div', 'bar-row', h('span', 'bar-tag ess', 'ESS'), essence.box, essence.readout),
    ),
  )

  const mini = h('canvas', 'mini')
  mini.width = mini.height = 220
  const safePill = h('span', 'safe-pill', 'ZONA SEGURA')
  const areaName = h('span')
  const areaSafe = h('span', 'safe-txt')
  const coinNum = h('span', 'coin-num', '0')
  const menuHintKey = h('kbd')
  const radarHeader = h(
    'div', 'radar-header',
    h('div', 'loc-stack',
      safePill,
      h('div', 'loc-ribbon', h('div', 'loc-ribbon-in', areaName, areaSafe)),
      h('div', 'loc-ribbon sub', h('div', 'loc-ribbon-in', artCanvas('coin', 16), coinNum, h('span', '', 'Menu'), menuHintKey)),
    ),
    h('div', 'mini-wrap', h('span', 'compass-n', 'N'), mini),
  )
  const questBox = h('div', 'quest')
  const questWrap = h('div', 'quest-wrap', questBox)

  let logFilter: LogFilter = 'geral'
  const logs: LogEntry[] = [{ kind: 'sys', tag: '[Sistema]', text: 'Bem-vindo a Valebruma.' }]
  const logBody = h('div', 'log-in')
  const logDock = h('div', 'log-dock')
  let logIdleTimer: ReturnType<typeof setTimeout> | undefined

  const renderLog = () => {
    const visible = logs.filter((e) => {
      if (logFilter === 'geral') return true
      if (logFilter === 'missoes') return e.kind === 'quest' || e.kind === 'sys'
      return e.kind === 'loot' || e.kind === 'warn'
    })
    const recent = visible.slice(-4)
    if (!recent.length) {
      logBody.replaceChildren(h('div', 'log-empty', 'Nenhum registro nesta aba.'))
      return
    }
    logBody.replaceChildren(...recent.map((e) => h('div', `log-entry ${e.kind}`, h('span', 'tag', e.tag), e.text)))
  }
  const logTabDefs: [LogFilter, string][] = [['geral', 'Geral'], ['missoes', 'Missões'], ['combate', 'Espólio']]
  const logTabButtons = logTabDefs.map(([id, label]) => {
    const b = button(label, () => {
      logFilter = id
      logTabButtons.forEach((btn, i) => btn.setAttribute('aria-selected', String(logTabDefs[i][0] === id)))
      renderLog()
    }, 'log-tab')
    b.setAttribute('aria-selected', String(id === logFilter))
    return b
  })
  logDock.append(h('div', 'log-tabs', ...logTabButtons), h('div', 'log-plate', logBody))
  renderLog()

  const pushLog = (kind: LogKind, tag: string, text: string) => {
    logs.push({ kind, tag, text })
    if (logs.length > 36) logs.shift()
    renderLog()
    logDock.classList.remove('idle')
    clearTimeout(logIdleTimer)
    logIdleTimer = setTimeout(() => logDock.classList.add('idle'), 9000)
  }

  const slot = (action: Action, name: string, art: ArtId) => {
    const key = h('kbd')
    const cover = h('i')
    const box = h('div', `slot ${action}`, h('div', 'slot-core', artCanvas(art, 42), cover), key, h('small', '', name))
    box.title = `${name} (${keyName(action)})`
    return { box, action, name, key, cover }
  }
  const slots = [
    slot('attack', 'Leve', 'skill_attack'),
    slot('heavy', 'Pesado', 'skill_heavy'),
    slot('block', 'Defesa', 'skill_block'),
    slot('dodge', 'Esquiva', 'skill_dodge'),
    slot('essence', 'Centelha', 'skill_essence'),
    slot('skill', 'Técnica', 'skill_class'),
    slot('ult', 'Despertar', 'skill_ult'),
  ]
  const actionDock = h(
    'div', 'action-dock',
    h('div', 'slots-plate', h('div', 'slots', ...slots.map((s) => s.box))),
    h('div', 'xp-row', h('span', 'xp-label', 'EXP'), xp.box),
  )

  const promptIn = h('div', 'prompt-in')
  const prompt = h('div', 'prompt', promptIn)
  const [bossFill, bossNote] = [h('i'), h('small')]
  const bossBar = h('div', 'boss', h('div', 'boss-plate', h('div', 'boss-in', h('span', '', BOSS.name), h('div', 'boss-track', bossFill))), bossNote)

  hud.append(
    h('div', 'vitals', emblem, vitalsPlate),
    h('div', 'corner', radarHeader, questWrap),
    logDock, actionDock, prompt, bossBar,
  )

  const showKeys = () => {
    slots.forEach((s) => {
      s.key.textContent = shortKey(s.action)
      s.box.title = `${s.name} (${keyName(s.action)})`
    })
    menuHintKey.textContent = shortKey('menu')
  }
  showKeys()

  const rumored = document.createElement('canvas')
  ;[rumored.width, rumored.height] = [valley.width, valley.height]
  const cover = rumored.getContext('2d')!
  cover.drawImage(valley, 0, 0)
  cover.scale(MAP_SCALE, MAP_SCALE)
  cover.translate(-BOUNDS.minX, -BOUNDS.minZ)
  cover.beginPath()
  for (let t = 0.2; t < 1.05; t += 0.1) {
    const [x, z] = [MARKET_MOUTH.x + (MARKET.x - MARKET_MOUTH.x) * t, MARKET_MOUTH.z + (MARKET.z - MARKET_MOUTH.z) * t]
    const r = t > 0.95 ? MARKET.r + 3 : 5
    cover.moveTo(x + r, z)
    cover.arc(x, z, r, 0, 7)
  }
  cover.clip()
  cover.drawImage(valley, BOUNDS.minX, BOUNDS.minZ + 45, valley.width / MAP_SCALE, valley.height / MAP_SCALE)

  const sheet = (deep: boolean, state: GameState) => {
    const bounds = deep ? MINE_BOUNDS : BOUNDS
    return {
      map: deep ? mine : ways(state).market ? valley : rumored,
      toMap: (p: Point): [number, number] => [(p.x - bounds.minX) * MAP_SCALE, (p.z - bounds.minZ) * MAP_SCALE],
    }
  }
  const arrow = (c: CanvasRenderingContext2D, yaw: number, size: number, cone = false) => {
    c.save()
    c.rotate(Math.PI - yaw)
    if (cone) {
      const gr = c.createRadialGradient(0, 0, 4, 0, 0, 58)
      gr.addColorStop(0, 'rgba(130, 238, 255, 0.34)')
      gr.addColorStop(1, 'rgba(130, 238, 255, 0)')
      c.fillStyle = gr
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 58, -Math.PI * 0.72, -Math.PI * 0.28); c.closePath(); c.fill()
    }
    c.beginPath(); c.moveTo(0, -size); c.lineTo(size * 0.72, size * 0.82); c.lineTo(0, size * 0.36); c.lineTo(-size * 0.72, size * 0.82); c.closePath()
    c.fillStyle = '#79ebff'; c.strokeStyle = '#101b2b'; c.lineWidth = 2.2; c.fill(); c.stroke()
    c.restore()
  }
  const dot = (c: CanvasRenderingContext2D, x: number, y: number, color: string, r = 5) => {
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#121b2a'; c.stroke()
  }

  let questKey = ''
  let distSlots: HTMLElement[] = []

  function drawQuest(state: GameState, playerPos: Point, targets: Point[]): void {
    const id = current(state)
    const lines = id ? tracked(state, id) : []
    const extra = side(state).map((other) => ({ other, steps: tracked(state, other) }))
    const key = JSON.stringify([id, state.level, lines, extra])
    if (key !== questKey) {
      questKey = key
      distSlots = []
      const makeLine = (l: { route?: string; text: string; done: boolean; later?: boolean }) => {
        const dist = h('span', 'q-dist', l.done ? 'OK' : '')
        if (!l.done && !l.later) distSlots.push(dist)
        return h('div', `q-line${l.done ? ' done' : ''}${l.later ? ' later' : ''}`, diamond(l.done ? 'ok' : ''), h('span', 'q-txt', l.route ? h('em', '', `${l.route}: `) : false, l.text), dist)
      }
      const main = lines.map(makeLine)
      const more = extra.flatMap(({ other, steps }) => [
        h('div', 'q-subhead', diamond('solid'), `${(QUESTS[other] as Quest).classes ? 'Classe' : 'Opcional'}: ${QUESTS[other].title}`),
        ...steps.map(makeLine),
      ])
      if (!id) {
        questBox.replaceChildren(
          h('div', 'q-head', h('h3', '', diamond('ok'), 'Capítulo I concluído'), h('span', 'q-tag', 'OK')),
          h('div', 'q-body', h('div', 'q-line', diamond('ok'), h('span', 'q-txt', 'O vale continua aberto. Explore, minere e forje à vontade.'), h('span', 'q-dist')), ...more),
        )
      } else {
        const hint = lines.length > 1 && lines[0].route ? h('p', 'q-hint', id === 'Q09' ? 'Lute ou forje: os dois abrem a câmara.' : 'Escolha um caminho: todos pagam igual.') : false
        questBox.replaceChildren(h('div', 'q-head', h('h3', '', diamond('solid'), QUESTS[id].title), h('span', 'q-tag', `Nv.${state.level}`)), h('div', 'q-body', ...main, hint, ...more))
      }
    }
    for (let i = 0; i < distSlots.length; i++) {
      const t = targets[i]
      const txt = t ? `${Math.round(Math.hypot(t.x - playerPos.x, t.z - playerPos.z))}m` : ''
      if (distSlots[i].textContent !== txt) distSlots[i].textContent = txt
    }
  }

  const project = new THREE.Vector3()
  function pin(element: HTMLElement, at: THREE.Vector3, camera: THREE.Camera): boolean {
    project.copy(at).project(camera)
    const visible = project.z < 1 && Math.abs(project.x) < 1.1 && Math.abs(project.y) < 1.1
    element.hidden = !visible
    if (visible) element.style.transform = `translate(${((project.x + 1) / 2) * innerWidth}px, ${((1 - project.y) / 2) * innerHeight}px) translate(-50%, -50%)`
    return visible
  }
  type Float = { element: HTMLElement; at: THREE.Vector3; life: number }
  let floats: Float[] = []
  const bars = new Map<Monster, { box: HTMLElement; fill: HTMLElement }>()
  const labels = new Map<string, { box: HTMLElement; txt: HTMLElement }>()
  const marker = h('div', 'marker', h('i'), h('span'))
  const markers = [marker, ...Array.from({ length: 3 }, () => marker.cloneNode(true) as HTMLElement)]
  world.append(...markers)

  let bannerTimer: ReturnType<typeof setTimeout> | undefined
  let menuTab: MenuTab = 'personagem'
  let invFilter: InvFilter = 'todos'
  let selectedItem: ItemId | undefined
  let selectedRecipe: RecipeId | undefined
  let lastAreaKey = ''

  const ui = {
    set visible(value: boolean) {
      hud.classList.toggle('on', value)
      world.classList.toggle('on', value)
    },
    applySettings() {
      root.style.setProperty('--text', String(settings.text))
      root.classList.toggle('calm', settings.calm)
      showKeys()
    },

    hero(state: GameState) {
      role.textContent = CLASSES[state.class].name
      const { skill, art } = ESSENCES[state.essence]
      const s = slots.find((x) => x.action === 'essence')!
      s.name = skill
      s.box.querySelector('canvas')!.replaceWith(artCanvas(art, 42))
      s.box.querySelector('small')!.textContent = skill

      const classSkill = CLASS_SKILLS[state.class].skill
      const rs = slots.find((x) => x.action === 'skill')!
      rs.name = classSkill.name
      rs.box.querySelector('canvas')!.replaceWith(artCanvas(classSkill.art, 42))
      rs.box.querySelector('small')!.textContent = classSkill.name.split(' ')[0]

      const classUlt = CLASS_SKILLS[state.class].ult
      const vs = slots.find((x) => x.action === 'ult')!
      vs.name = classUlt.name
      vs.box.querySelector('canvas')!.replaceWith(artCanvas(classUlt.art, 42))
      vs.box.querySelector('small')!.textContent = classUlt.name.split(' ')[0]

      showKeys()
    },

    frame(dt: number, state: GameState, player: Player, monsters: Monster[], targets: Point[], camera: THREE.PerspectiveCamera, people: { id: string; name: string; position: THREE.Vector3; busy: boolean }[], boss: Tharok) {
      const topHp = maxHp(state)
      const hpRatio = state.hp / topHp
      hp.set(state.hp, topHp)
      stamina.set(player.stamina, 100)
      essence.set(player.essence, 100)
      xp.set(state.xp, xpToNext(state.level))

      if (whoName.textContent !== state.name) whoName.textContent = state.name
      const lvlStr = `Nv.${state.level}`
      if (levelPill.textContent !== lvlStr) levelPill.textContent = lvlStr
      const goldStr = String(state.gold)
      if (coinNum.textContent !== goldStr) coinNum.textContent = goldStr

      hp.box.classList.toggle('low', hpRatio < 0.3)
      hp.box.classList.toggle('mid', hpRatio >= 0.3 && hpRatio < 0.55)
      essence.box.classList.toggle('primed', player.charged)

      const skillDef = CLASS_SKILLS[state.class].skill
      const ultDef = CLASS_SKILLS[state.class].ult
      for (const s of slots) {
        const wait = s.action === 'essence'
          ? player.essenceWait / player.essenceCooldown
          : s.action === 'skill'
            ? player.skillWait / player.skillCooldown
            : s.action === 'ult'
              ? player.ultWait / player.ultCooldown
              : 0
        s.cover.style.transform = `scaleY(${Math.max(0, Math.min(1, wait))})`
        s.box.classList.toggle(
          'off',
          (s.action === 'essence' && player.essence < WEAPONS[state.weapon].essence) ||
          (s.action === 'skill' && (skillDef.costType === 'stamina' ? player.stamina < skillDef.cost : player.essence < skillDef.cost)) ||
          (s.action === 'ult' && player.essence < (ultDef.minEssence ?? ultDef.cost)) ||
          (s.action === 'heavy' && player.stamina < 26) ||
          (s.action === 'dodge' && player.stamina < player.dodgeCost),
        )
        s.box.classList.toggle(
          'lit',
          (s.action === 'essence' && player.charged) ||
          (s.action === 'ult' && player.buffLeft > 0) ||
          (s.action === 'block' && player.guarding) ||
          (s.action === 'dodge' && player.breath > 0),
        )
      }

      const place = areaAt(player.position.x, player.position.z)
      const safe = inHaven(player.position.x, player.position.z)
      const areaKey = `${place}|${safe}`
      if (areaKey !== lastAreaKey) {
        lastAreaKey = areaKey
        areaName.textContent = place
        areaSafe.textContent = safe && place !== 'Clareira segura' ? '- Segura' : ''
        safePill.textContent = safe ? 'ZONA SEGURA' : inMine(player.position.x) ? 'SUBTERRÂNEO' : 'ÁREA ABERTA'
        safePill.classList.toggle('wild', !safe)
      }

      drawQuest(state, player.position, targets)

      bossBar.hidden = !boss.engaged
      root.classList.toggle('fight', boss.engaged)
      if (boss.engaged) {
        bossFill.style.transform = `scaleX(${Math.max(0, boss.hp / BOSS.hp)})`
        bossBar.classList.toggle('shielded', boss.shielded)
        bossNote.textContent = boss.shielded ? `Protegido · ${boss.crystals.length} ${boss.crystals.length > 1 ? 'cristais' : 'cristal'}` : boss.mode === 'stunned' ? 'Guarda quebrada · Ataque!' : ''
      }

      const c = mini.getContext('2d')!
      const { map, toMap } = sheet(inMine(player.position.x), state)
      const [x, y] = toMap(player.position)
      const span = 300
      c.save()
      c.clearRect(0, 0, 220, 220)
      c.beginPath(); c.arc(110, 110, 108, 0, 7); c.clip()
      c.fillStyle = inMine(player.position.x) ? '#1f2538' : '#467458'
      c.fillRect(0, 0, 220, 220)
      c.drawImage(map, x - span / 2, y - span / 2, span, span, 0, 0, 220, 220)
      c.fillStyle = inMine(player.position.x) ? 'rgba(16, 24, 42, 0.24)' : 'rgba(14, 44, 54, 0.18)'
      c.fillRect(0, 0, 220, 220)
      c.strokeStyle = 'rgba(186, 240, 255, 0.24)'; c.lineWidth = 1
      for (const r of [40, 76]) { c.beginPath(); c.arc(110, 110, r, 0, 7); c.stroke() }
      c.beginPath()
      c.moveTo(110, 8); c.lineTo(110, 20); c.moveTo(110, 200); c.lineTo(110, 212)
      c.moveTo(8, 110); c.lineTo(20, 110); c.moveTo(200, 110); c.lineTo(212, 110); c.stroke()

      const local = (p: Point): [number, number] => {
        const [px, py] = toMap(p)
        return [((px - x) / span) * 220 + 110, ((py - y) / span) * 220 + 110]
      }
      for (const p of people) if (p.id !== 'varek' || ways(state).market) dot(c, ...local(p.position), '#7ce0ff', 4.2)
      for (const m of monsters) if (m.engaged) dot(c, ...local(m.position), '#f05548', 4.6)
      for (const t of boss.targets) dot(c, ...local(t.position), t === boss ? '#f05548' : '#7dffb0', t === boss ? 7 : 4.6)
      for (const t of targets) {
        let [tx, ty] = local(t)
        const far = Math.hypot(tx - 110, ty - 110)
        if (far > 95) [tx, ty] = [110 + ((tx - 110) / far) * 95, 110 + ((ty - 110) / far) * 95]
        c.save(); c.translate(tx, ty); c.rotate(Math.PI / 4)
        c.fillStyle = '#ffd25a'; c.strokeStyle = '#121b2a'; c.lineWidth = 1.6
        c.fillRect(-5, -5, 10, 10); c.strokeRect(-5, -5, 10, 10); c.restore()
      }
      c.translate(110, 110)
      arrow(c, player.yaw, 10, true)
      c.restore()

      floats = floats.filter((f) => {
        f.life -= dt; f.at.y += dt * 1.1
        if (f.life <= 0) f.element.remove()
        else { pin(f.element, f.at, camera); f.element.style.opacity = String(Math.min(1, f.life * 3)) }
        return f.life > 0
      })
      for (const m of monsters) {
        const show = m.alive && m.body.group.visible && (m.engaged || m.hp < CREATURES[m.kind].hp) && m.position.distanceTo(player.position) < 28
        let bar = bars.get(m)
        if (!show) { bar?.box.remove(); bars.delete(m); continue }
        if (!bar) {
          const fill = h('i')
          bar = { fill, box: h('div', `enemy ${m.kind}`, h('span', '', CREATURES[m.kind].name), h('div', '', fill)) }
          bars.set(m, bar); world.append(bar.box)
        }
        bar.fill.style.transform = `scaleX(${Math.max(0, m.hp / CREATURES[m.kind].hp)})`
        pin(bar.box, new THREE.Vector3(m.position.x, m.position.y + (m.kind === 'alpha' ? 2.5 : m.kind === 'dummy' ? 2.1 : m.stats.tall ?? 1.95), m.position.z), camera)
      }
      for (const p of people) {
        let entry = labels.get(p.id)
        if (!entry) {
          const txt = h('span')
          const box = h('div', 'name', diamond('solid'), txt)
          entry = { box, txt }; labels.set(p.id, entry); world.append(box)
        }
        if (entry.txt.textContent !== p.name) entry.txt.textContent = p.name
        entry.box.classList.toggle('busy', p.busy)
        const distance = p.position.distanceTo(player.position)
        if (distance < 16) pin(entry.box, new THREE.Vector3(p.position.x, p.position.y + 2.15, p.position.z), camera)
        else entry.box.hidden = true
      }
      markers.forEach((element, i) => {
        const t = targets[i]
        if (!t) return void (element.hidden = true)
        const distance = Math.hypot(t.x - player.position.x, t.z - player.position.z)
        element.lastElementChild!.textContent = `${Math.round(distance)} m`
        if (distance < 3) element.hidden = true
        else pin(element, new THREE.Vector3(t.x, player.position.y + 3.1 + Math.min(4, distance * 0.03), t.z), camera)
      })
    },

    hurt() { root.classList.remove('hurt'); void root.offsetWidth; root.classList.add('hurt') },
    float(text: string, at: THREE.Vector3, className = '') {
      const element = h('div', `float ${className}`, text)
      world.append(element)
      floats.push({ element, at: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.5, (Math.random() - 0.5) * 0.5)), life: 0.9 })
    },
    prompt(text?: string) {
      const wanted = text ? `${keyName('interact')}\u0000${text}` : ''
      if (prompt.dataset.text === wanted) return
      prompt.dataset.text = wanted
      prompt.classList.toggle('on', !!text)
      if (text) promptIn.replaceChildren(h('kbd', '', keyName('interact')), h('span', '', text))
    },
    toast(text: string, className = '') {
      const kind: LogKind = className === 'bad' ? 'warn' : text.startsWith('Nova missão') || text.includes('entregar') ? 'quest' : text.startsWith('+') || text.startsWith('Forjado') || text.startsWith('Comprado') ? 'loot' : className === 'good' ? 'quest' : 'sys'
      const tag = kind === 'warn' ? '[Aviso]' : kind === 'quest' ? '[Missão]' : kind === 'loot' ? '[Espólio]' : '[Sistema]'
      pushLog(kind, tag, text)
      const element = h('div', className, text)
      toasts.append(element)
      while (toasts.childElementCount > 5) toasts.firstElementChild!.remove()
      setTimeout(() => element.remove(), 4200)
    },
    banner(title: string, subtitle = '') {
      pushLog(title.startsWith('Missão') || title.startsWith('Nível') ? 'quest' : 'sys', title.startsWith('Missão') ? '[Missão]' : '[Sistema]', subtitle ? `${title} — ${subtitle}` : title)
      bannerBox.replaceChildren(h('strong', '', title), ...(subtitle ? [h('span', '', subtitle)] : []))
      bannerBox.classList.remove('on'); void bannerBox.offsetWidth; bannerBox.classList.add('on')
      clearTimeout(bannerTimer)
      bannerTimer = setTimeout(() => bannerBox.classList.remove('on'), 3600)
    },
    fade: (on: boolean) => fade.classList.toggle('on', on),
    close() { screen.className = 'screen'; screen.replaceChildren() },

    loading(text: string, share: number, retry?: () => void) {
      screen.className = 'screen loading'
      const fill = h('i')
      fill.style.transform = `scaleX(${Math.max(0, Math.min(1, share))})`
      screen.replaceChildren(h('div', 'loading-card', h('div', 'loading-crest', h('div', 'loading-crest-in', artCanvas('crest', 38))), h('h1', '', 'Ecos do Despertar'), retry ? h('p', 'error', text) : h('p', 'loading-sub', text), retry ? button([saoDot('ok'), document.createTextNode('Tentar de novo')], retry, 'primary') : h('div', 'progress', fill)))
    },

    title(saved: GameState | undefined, warning: string | undefined, on: { show: (choice: Choice) => void; start: (name: string, choice: Choice) => void; resume: () => void }) {
      screen.className = 'screen title'
      const choice: Choice = saved ? { gender: saved.gender, body: saved.body, class: saved.class, essence: saved.essence, look: { ...saved.look } } : { gender: 'm', body: 'viajante', class: 'espadachim', essence: 'flame', look: defaultLook('viajante') }
      let race = raceOf(choice.body)
      let name = ''
      const rebody = () => {
        const [body] = outfits(race, choice.gender)
        if (raceOf(choice.body) === race && outfits(race, choice.gender).includes(choice.body)) return
        choice.body = body; choice.look = defaultLook(body)
      }
      const pick = <K extends string | number>(title: string, items: [id: K, label: string | Node[], paint?: string][], current: K, choose: (id: K) => void, about?: (id: K) => string, className = 'choices') => {
        const text = about && h('p', 'about', about(current))
        text?.setAttribute('aria-live', 'polite')
        const picked = h('span')
        const group = h('div', className)
        group.setAttribute('role', 'group'); group.setAttribute('aria-label', title)
        const mark = (id: K) => items.forEach(([other, label, paint], i) => {
          group.children[i].setAttribute('aria-pressed', String(other === id))
          if (paint && other === id) picked.textContent = String(label)
        })
        for (const [id, label, paint] of items) {
          const b = button(paint ? '' : label, () => { choose(id); mark(id); if (text) text.textContent = about!(id); on.show(choice) })
          if (paint) { b.style.setProperty('--tone', paint); b.title = String(label); b.setAttribute('aria-label', String(label)) }
          group.append(b)
        }
        mark(current)
        return h('div', 'pick', h('span', 'caption', title, picked), group, text)
      }
      const named = <K extends string>(table: Record<K, { name: string }>) => (Object.keys(table) as K[]).map((id): [K, string] => [id, table[id].name])

      const steps: { tab: string; chapter?: string; title: string; next: string; fields: () => (Node | false | undefined)[] }[] = [
        {
          tab: 'Nome', chapter: 'Capítulo I', title: 'Ecos do Despertar', next: 'Próximo: raça e classe',
          fields: () => {
            const input = h('input'); input.maxLength = 18; input.placeholder = defaultName(choice.class, choice.gender); input.id = 'name'; input.value = name; input.oninput = () => (name = input.value)
            const label = h('label', '', 'Nome do aventureiro'); label.htmlFor = 'name'
            return [h('div', 'pick', label, input), pick<Gender>('Gênero', [['m', 'Masculino'], ['f', 'Feminino']], choice.gender, (id) => { choice.gender = id; rebody() })]
          },
        },
        {
          tab: 'Classe', title: 'Raça e classe', next: 'Próximo: aparência',
          fields: () => [
            pick<RaceId>('Raça', named(RACES), race, (id) => { race = id; rebody() }, (id) => RACES[id].text + (id === 'goblin' ? ' O corpo ainda é igual nos dois gêneros.' : '')),
            pick<ClassId>('Classe', named(CLASSES), choice.class, (id) => { choice.class = id; if (id === 'samurai' && choice.body === 'viajante') choice.body = 'samurai' }, (id) => `${CLASSES[id].text} ${CLASSES[id].skill}: ${CLASSES[id].effect}`, 'choices three'),
            pick<EssenceId>('Skill de Essência', (Object.keys(ESSENCES) as EssenceId[]).map((id) => [id, [artCanvas(ESSENCES[id].art, 34), h('span', '', ESSENCES[id].skill)]]), choice.essence, (id) => (choice.essence = id), (id) => `Essência: ${ESSENCES[id].name}. ${ESSENCES[id].text}`, 'choices three arts'),
            h('p', 'hint', 'Paladino sem nome vira Cassian ou Lívia. Curandeiro e Necromante ainda não estão prontos.'),
          ],
        },
        {
          tab: 'Aparência', title: 'Aparência', next: 'Começar jornada',
          fields: () => {
            const { look } = choice; const wear = outfits(race, choice.gender); const styles = stylesFor(choice.body)
            const [size, value] = [h('input'), h('span')]
            Object.assign(size, { type: 'range', id: 'size', min: String(SIZE.min), max: String(SIZE.max), step: '0.01', value: String(look.size) })
            const measure = () => (value.textContent = size.ariaValueText = `${Math.round(look.size * 100)}%`)
            size.oninput = () => { look.size = Number(size.value); measure(); on.show(choice) }
            measure()
            const label = h('label', 'caption', 'Altura', value); label.htmlFor = 'size'
            return [
              wear.length > 1 && pick('Traje', wear.map((id) => [id, OUTFITS[id]]), choice.body, (id) => (choice.body = id)),
              h('div', 'pick', label, size),
              pick('Cor da pele', SKINS[race].map((t, i) => [i, t.name, t.color]), look.skin, (i) => (look.skin = i), undefined, 'swatches'),
              pick('Cor dos olhos', EYES.map((t, i) => (i || race === 'human' ? [i, t.name, t.color] : [i, 'Verde-mata', '#477c43'])), look.eyes, (i) => (look.eyes = i), undefined, 'swatches'),
              styles.length > 1 && pick('Cabelo', styles.map((id) => [id, STYLES[id]]), look.style, (id) => (look.style = id)),
              pick('Cor do cabelo', HAIRS.map((t, i) => [i, t.name, t.color]), look.hair, (i) => (look.hair = i), undefined, 'swatches'),
              h('p', 'hint', 'Arraste o personagem para girar.'),
            ]
          },
        },
      ]

      const go = (at: number) => {
        const { chapter, title, next, fields } = steps[at]
        const last = at === steps.length - 1
        const heading = h('h1', '', title); heading.tabIndex = -1
        const forward = h('button', 'primary', saoDot('ok'), next)
        const tabs = h('nav', 'step-tabs', ...steps.map(({ tab }, i) => {
          const b = button(`${i + 1}. ${tab}`, () => go(i))
          if (i === at) b.setAttribute('aria-current', 'step')
          return b
        }))
        tabs.setAttribute('aria-label', 'Passos da criação')
        let sure = false
        const form = h('form', 'create', ...fields(), h('div', 'steps', at > 0 && button('Voltar', () => go(at - 1)), forward))
        form.onsubmit = (event) => {
          event.preventDefault()
          if (!last) return go(at + 1)
          if (saved && !sure) { sure = true; forward.replaceChildren(saoDot('no'), 'Apagar progresso salvo e começar'); forward.classList.replace('primary', 'danger'); return }
          on.start(name, choice)
        }
        const panel = h('div', 'panel', h('div', 'title-head', chapter && h('p', 'chapter', diamond('solid'), chapter), heading), tabs, at === 0 && warning ? h('p', 'error', warning) : false, at === 0 && saved ? button([document.createTextNode(`Continuar · ${saved.name} (Nv.${saved.level})`), saoDot('ok')], on.resume, 'confirm resume-btn') : false, form, at === 0 && h('p', 'hint', 'Protótipo solo. O progresso fica salvo neste navegador.'))
        const first = !screen.childElementCount
        screen.replaceChildren(panel)
        if (!first) heading.focus()
        on.show(choice)
      }
      screen.replaceChildren(); go(0)
    },

    dialogue(name: string, role: string, lines: string[], done: () => void) {
      let i = 0
      const text = h('p')
      const step = h('span', 'talk-step')
      const next = button('', () => advance(), 'primary')
      const advance = () => {
        if (i >= lines.length) { ui.close(); return done() }
        text.textContent = lines[i++]
        step.textContent = `${i} / ${lines.length}`
        const isLast = i >= lines.length
        next.replaceChildren(saoDot('ok'), isLast ? 'Encerrar' : 'Continuar', h('kbd', '', shortKey('interact')))
      }
      screen.className = 'screen talk'
      screen.replaceChildren(h('div', 'talk-plate', h('div', 'panel', h('header', '', h('div', 'talk-who', h('strong', '', name), role ? h('span', 'role', role) : false), step), h('div', 'talk-body', text, h('div', 'talk-foot', next)))))
      advance(); next.focus()
    },

    trade(state: GameState, shop: Recipe['shop'], make: (id: RecipeId) => void, close: () => void, last?: RecipeId) {
      const page = h('section', 'page')
      const railBtn = h('button', 'rail-btn active', navIcon(shop ? 'coin' : 'forge')); railBtn.type = 'button'
      const rail = h('div', 'sao-rail', railBtn)
      const back = button([document.createTextNode('Voltar ao jogo'), saoDot('no')], close, 'back')
      const currentTabBtn = h('button', '', shop ? 'Banca de Varek' : 'Forja de Boris'); currentTabBtn.type = 'button'; currentTabBtn.setAttribute('aria-current', 'true')
      screen.className = 'screen menu forge'
      screen.replaceChildren(rail, h('nav', '', currentTabBtn, h('div', 'nav-sep'), back), page)
      const entries = (Object.entries(RECIPES) as [RecipeId, Recipe][]).filter(([, r]) => r.shop === shop && offered(state, r))
      if (!selectedRecipe || !entries.some(([id]) => id === selectedRecipe)) {
        selectedRecipe = (last && entries.some(([id]) => id === last) ? last : entries.find(([id]) => canCraft(state, id))?.[0]) ?? entries[0]?.[0]
      }
      const listBox = h('div', 'recipe-list')
      const detailBox = h('div', 'recipe-detail')
      const renderDetail = () => {
        if (!selectedRecipe) { detailBox.replaceChildren(h('p', 'hint', 'Nenhuma receita disponível no momento.')); return }
        const id = selectedRecipe; const r: Recipe = RECIPES[id]; const owned = had(state, r); const able = canCraft(state, id)
        const mats = (Object.entries(r.needs) as [ItemId, number][]).map(([item, n]) => {
          const have = count(state, item)
          return h('div', `mat-chip${have >= n ? ' has' : ''}`, h('span', 'mat-thumb', artCanvas(item, 28)), h('div', '', h('span', '', ITEMS[item].name), h('b', '', `${have} / ${n}`)))
        })
        if (r.price && !owned) mats.push(h('div', `mat-chip${state.gold >= r.price ? ' has' : ''}`, h('span', 'mat-thumb', artCanvas('coin', 26)), h('div', '', h('span', '', 'Moedas'), h('b', '', `${state.gold} / ${r.price}`))))
        if (r.gold) mats.push(h('div', 'mat-chip has', h('span', 'mat-thumb', artCanvas('coin', 26)), h('div', '', h('span', '', 'Pagamento'), h('b', '', `+${r.gold} moedas`))))
        const go = button(owned ? 'Item já obtido' : r.price ? `Comprar · ${r.price} moedas` : r.gold ? `Vender · +${r.gold} moedas` : 'Forjar equipamento', () => { make(id); ui.trade(state, shop, make, close, id) }, 'primary')
        go.dataset.id = id; go.disabled = !able
        detailBox.replaceChildren(h('div', 'recipe-top', h('div', 'recipe-icon-box', artCanvas(r.gives ?? 'coin', 54)), h('div', '', h('h3', '', r.name), h('p', '', r.text))), h('h3', 'sec', r.gold ? 'Troca' : 'Materiais exigidos'), h('div', 'mat-grid', ...mats), go)
      }
      const renderList = () => {
        listBox.replaceChildren(...entries.map(([id, r]) => {
          const owned = had(state, r); const able = canCraft(state, id)
          const statusTxt = owned ? 'Já obtido' : r.price ? `${r.price} moedas` : r.gold ? `+${r.gold} moedas` : able ? 'Pronto para forjar' : 'Faltam materiais'
          const b = button([h('span', 'recipe-thumb', artCanvas(r.gives ?? 'coin', 30)), h('div', 'recipe-btn-info', h('strong', '', r.name), h('small', owned ? 'owned' : able ? 'ready' : '', statusTxt))], () => { selectedRecipe = id; renderList(); renderDetail() }, 'recipe-btn')
          b.setAttribute('aria-selected', String(id === selectedRecipe)); return b
        }))
      }
      renderList(); renderDetail()
      page.append(h('div', 'page-head', h('div', '', h('h2', '', shop ? 'Banca de Varek' : 'Forja de Boris'), h('p', 'sub', shop ? 'Mercado das Sombras' : 'Ferraria de Valebruma')), h('span', 'gold-pill', artCanvas('coin', 20), `${state.gold} moedas`)), h('div', 'page-body', h('div', 'trade-split', listBox, detailBox), h('p', 'hint', shop ? 'Preços provisórios em moedas do vale.' : 'Ferro e Pedraluz vêm da mina; lenha, da serraria a oeste; couro, fibra e lascas caem na floresta.')))
      const actionBtn = detailBox.querySelector<HTMLButtonElement>('button:not(:disabled)')
      ;(actionBtn || back).focus({ preventScroll: !!last })
    },

    fallen(revive: () => void, atRuins: boolean) {
      screen.className = 'screen fallen'
      const go = button([saoDot('ok'), document.createTextNode(atRuins ? 'Voltar à porta da arena' : 'Acordar em Valebruma')], revive, 'confirm')
      screen.replaceChildren(h('div', 'sao-modal', h('div', 'sao-modal-head', h('h2', '', 'Você caiu')), h('div', 'sao-modal-body', h('p', '', atRuins ? 'O guardião voltou ao seu lugar e a luta recomeça do início. Nada foi perdido.' : 'Alguém da vila vai te encontrar. Nada foi perdido.')), h('div', 'sao-modal-foot', go)))
      go.focus()
    },

    ending(lines: string[], done: () => void) {
      screen.className = 'screen ending'
      let timer: ReturnType<typeof setTimeout> | undefined
      const show = (i: number) => {
        clearTimeout(timer)
        if (i < lines.length) {
          const next = button([saoDot('ok'), document.createTextNode('Continuar')], () => show(i + 1), 'primary')
          screen.replaceChildren(h('p', 'caption', lines[i]), next); next.focus(); timer = setTimeout(show, 8000, i + 1); return
        }
        const go = button([saoDot('ok'), document.createTextNode('Continuar explorando')], done, 'primary')
        screen.classList.add('card')
        screen.replaceChildren(h('div', 'ending-card', h('p', 'chapter', diamond('solid'), 'Capítulo I Concluído'), h('h2', '', 'Fim do Capítulo I'), h('p', '', 'O selo vazio foi encontrado. O caminho dos outros quatro fica para o Capítulo II, que ainda não existe.'), go))
        go.focus()
      }
      show(0)
    },

    menu(state: GameState, player: Player, targets: Point[], on: { close: () => void; settings: () => void; title: () => void; camp: () => void; forged: () => void; travel: (id: PlaceId) => void }, tab = menuTab) {
      menuTab = tab
      const page = h('section', 'page')
      const rail = h('div', 'sao-rail', ...TABS.map(([id, text, ico]) => {
        const b = button([navIcon(ico)], () => ui.menu(state, player, targets, on, id), 'rail-btn')
        b.title = text; b.setAttribute('aria-label', text); b.setAttribute('aria-current', String(id === tab)); return b
      }))
      const nav = h('nav', '', ...TABS.map(([id, text]) => {
        const b = button(text, () => ui.menu(state, player, targets, on, id)); b.setAttribute('aria-current', String(id === tab)); return b
      }), h('div', 'nav-sep'), button([document.createTextNode('Voltar ao jogo'), saoDot('ok')], on.close, 'back'), button([document.createTextNode('Salvar e sair'), saoDot('no')], on.title, 'back'))
      screen.className = `screen menu ${tab}`
      screen.replaceChildren(rail, nav, page)
      PAGES[tab](page, state, player, targets, on.settings, on.camp, on.forged, on.travel)
      nav.querySelector<HTMLButtonElement>('[aria-current=true]')!.focus()
    },
  }

  const statCell = (label: string, cls: string, now: number, max: number) => {
    const fill = h('i'); fill.style.width = `${Math.max(0, Math.min(100, (now / max) * 100))}%`
    return h('div', 'stat-cell', h('div', 'stat-head', h('span', '', label), h('b', '', `${Math.ceil(now)} / ${max}`)), h('div', `mini-bar ${cls}`, fill))
  }

  const PAGES: Record<MenuTab, (page: HTMLElement, state: GameState, player: Player, targets: Point[], changed: () => void, camp: () => void, forged?: () => void, travel?: (id: PlaceId) => void) => void> = {
    personagem(page, state, player) {
      const redraw = (focus: string) => {
        page.replaceChildren()
        PAGES.personagem(page, state, player, [], () => {}, () => {})
        page.querySelector<HTMLButtonElement>(focus)?.focus()
      }
      const charm = (id: string, { name, gain, cost, item }: Charm, on: boolean, able: boolean, set: (on: boolean) => void) => {
        const b = button(on ? 'Retirar' : 'Equipar', () => { set(!on); redraw(`[data-id=${id}]`) }, on ? '' : 'primary')
        b.dataset.id = id; b.disabled = !able
        return h('article', on ? 'now charm' : 'charm', h('span', 'item-medallion', artCanvas(item, 42)), h('div', '', h('h3', '', name), h('p', 'gain', h('b', '', '+ Ganho: '), gain), h('p', 'cost', h('b', '', '- Custo: '), cost)), b)
      }
      const runeCard = (id: RuneId) => {
        const r = RUNES[id]
        const in1 = state.rune === id
        const in2 = state.rune2 === id
        const active = in1 || in2
        const gradeLabel = r.grade === 'pulsante' ? 'Pulsante' : 'Pedraluz'
        const b1 = button(in1 ? 'Tirar S1' : 'Slot 1', () => { state.rune = in1 ? null : id; redraw(`[data-id=rune_${id}_1]`) }, in1 ? '' : 'primary')
        b1.dataset.id = `rune_${id}_1`
        b1.disabled = !in1 && !canEquipRune(state, id, 1)
        const b2 = button(in2 ? 'Tirar S2' : 'Slot 2', () => { state.rune2 = in2 ? null : id; redraw(`[data-id=rune_${id}_2]`) }, in2 ? '' : 'primary')
        b2.dataset.id = `rune_${id}_2`
        b2.disabled = !in2 && !canEquipRune(state, id, 2)
        const hasSocket = count(state, 'rune_socket') > 0
        return h(
          'article', active ? 'now charm' : 'charm',
          h('span', 'item-medallion', artCanvas(r.item, 42)),
          h('div', '',
            h('h3', '', `${r.name} · ${gradeLabel}`),
            h('p', 'gain', h('b', '', '+ Ganho: '), r.gain),
            h('p', 'cost', h('b', '', '- Custo: '), r.cost),
            !hasSocket ? h('p', 'hint', 'Requer Encaixe de Runa (forjado com Boris por 2 ferros e 2 Pedraluz).') : false,
          ),
          h('div', 'steps', b1, b2),
        )
      }
      const runes = (Object.keys(RUNES) as RuneId[]).filter((id) => count(state, RUNES[id].item)).map(runeCard)
      const rings = (Object.keys(RINGS) as RingId[]).filter((id) => canRing(state, id)).map((id) => charm(id, RINGS[id], state.ring === id, true, (on) => (state.ring = on ? id : null)))
      const owned = (Object.keys(WEAPONS) as WeaponId[]).filter((id) => owns(state, id))
      const weaponCards = h('div', 'weapon-grid', ...owned.map((id) => {
        const w = WEAPONS[id]; const { arm } = CLASSES[state.class]
        const art: ArtId = arm === 'bow' ? 'bow_travel' : arm === 'staff' || (arm === 'blade' && id === 'arcane') ? 'staff_arcane' : arm === 'blade' && id === 'guardian' ? 'greatsword_guardian' : id === 'pedraluz' ? 'sword_pedraluz' : 'sword_travel'
        const b = button([h('span', 'weapon-thumb', artCanvas(art, 36)), h('div', '', h('strong', '', weaponName(id, state.class)), h('small', '', `Dano x${w.power.toFixed(2)} | ${w.essence} ESS`))], () => { state.weapon = id; redraw('.weapon-grid [aria-pressed=true]') }, 'weapon-card')
        b.setAttribute('aria-pressed', String(state.weapon === id)); return b
      }))
      const equippedRunesText = activeRunes(state).map((r) => RUNES[r].name).join(' + ') || 'Sem runa'
      const emptyArmor: [string, ArtId][] = [['Elmo', 'slot_helm'], ['Peitoral', 'slot_chest'], ['Botas', 'slot_boots'], ['Escudo', 'slot_shield'], ['Amuleto', 'slot_amulet']]
      page.append(
        h('div', 'page-head', h('div', '', h('h2', '', state.name), h('p', 'sub', `${RACES[raceOf(state.body)].name} ${CLASSES[state.class].name} · Nível ${state.level}`)), h('span', 'gold-pill', artCanvas('coin', 20), `${state.gold} moedas`)),
        h('div', 'page-body',
          h('div', 'stat-grid', statCell('Vida', 'hp', state.hp, maxHp(state)), statCell('Vigor', 'stamina', player.stamina, 100), statCell('Essência', 'essence', player.essence, 100), statCell('Experiência', 'xp', state.xp, xpToNext(state.level))),
          h('h3', 'sec', 'Arma equipada'), weaponCards,
          h('h3', 'sec', `Runas (máx. 1 Pulsante) · ${equippedRunesText} · ${state.ring ? RINGS[state.ring].name : 'Sem anel'}`),
          ...(runes.length || rings.length ? [...runes, ...rings] : [h('p', 'hint', 'Nenhuma runa ou anel na mochila ainda. Explore as ruínas, forje com Boris ou visite o Mercado das Sombras.')]),
          h('h3', 'sec', 'Armaduras (Capítulo II)'),
          h('div', 'armor-strip', ...emptyArmor.map(([label, art]) => h('div', 'armor-slot', artCanvas(art, 28), h('span', '', label)))),
        ),
      )
    },

    missoes(page, state) {
      const cards: HTMLElement[] = []
      for (const id of ALL_QUESTS) {
        const { status } = state.quests[id]
        if (status === 'Locked' || status === 'Available') continue
        const done = status === 'Completed'; const q = QUESTS[id] as Quest; const isOpt = !inChapter(q); const kind = q.classes ? 'Classe' : 'Opcional'
        cards.push(h('article', done ? 'done' : 'now', h('div', 'quest-card-head', h('h3', '', `${isOpt ? `${kind} · ` : ''}${q.title}`), h('span', `badge ${done ? 'done' : isOpt ? 'opt' : 'now'}`, done ? 'Concluída' : isOpt ? kind : 'Em curso')), h('p', '', done ? q.done : q.summary), ...(done ? [] : tracked(state, id).map((l) => h('div', `step-row${l.done ? ' done' : ''}`, diamond(l.done ? 'ok' : ''), h('span', '', l.route ? `${l.route}: ${l.text}` : l.text)))), h('div', 'quest-rewards', h('span', '', artCanvas('coin', 16), `+${q.reward.gold} moedas`), h('span', '', `+${q.reward.xp} EXP`))))
      }
      page.append(h('div', 'page-head', h('div', '', h('h2', '', 'Missões'), h('p', 'sub', 'Diário do Capítulo I'))), h('div', 'page-body', ...cards, !current(state) ? h('p', 'hint', 'Você concluiu o Capítulo I. O Capítulo II ainda não existe.') : false))
    },

    mapa(page, state, player, targets, _changed, _camp, _forged, travel) {
      const canvas = h('canvas', 'map-canvas')
      canvas.width = canvas.height = 900
      const deep = inMine(player.position.x)
      const { map, toMap } = sheet(deep, state)
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', `Mapa ${deep ? 'da mina' : 'do vale'}; arraste para mover, use os botões para aproximar`)
      const named = (Object.keys(PLACES) as PlaceId[]).filter((id) => state.discovered.includes(id) && inMine(PLACES[id].x) === deep)
      let zoom = deep ? 1 : 1.6
      const [px, py] = toMap(player.position)
      const center = { x: px, y: py }
      const clampCenter = () => {
        const halfW = map.width / zoom / 2; const halfH = map.height / zoom / 2
        center.x = Math.max(halfW, Math.min(map.width - halfW, center.x))
        center.y = Math.max(halfH, Math.min(map.height - halfH, center.y))
      }
      const put = (p: Point): [number, number] => {
        const [x, y] = toMap(p)
        return [450 + (x - center.x) * 900 * zoom / map.width, 450 + (y - center.y) * 900 * zoom / map.height]
      }
      const font = `700 16px ${MAP_FONT}`
      const paint = () => {
        clampCenter()
        const c = canvas.getContext('2d')!
        const [sw, sh] = [map.width / zoom, map.height / zoom]
        c.clearRect(0, 0, 900, 900)
        c.drawImage(map, center.x - sw / 2, center.y - sh / 2, sw, sh, 0, 0, 900, 900)
        c.fillStyle = 'rgba(16, 32, 39, 0.12)'; c.fillRect(0, 0, 900, 900)
        c.strokeStyle = 'rgba(255, 249, 218, 0.24)'; c.lineWidth = 1
        for (let i = 1; i < 6; i++) {
          c.beginPath(); c.moveTo(i * 150, 0); c.lineTo(i * 150, 900); c.moveTo(0, i * 150); c.lineTo(900, i * 150); c.stroke()
        }
        c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'
        const visible = named.map((id) => ({ id, point: put(PLACES[id]) })).filter(({ point: [x, y] }) => x > 20 && x < 880 && y > 20 && y < 880)
        const protectedPins = [player.position, ...targets].map((p) => { const [x, y] = put(p); return { x: x - 16, y: y - 16, w: 32, h: 32 } })
        const boxes = placeLabels(visible.map(({ id, point: [x, y] }) => ({ x, y, w: c.measureText(PLACES[id].name).width + 18, h: 24 })), 900, 900, protectedPins)
        visible.forEach(({ id, point: [x, y] }, i) => {
          dot(c, x, y, '#ffe6a3', 7)
          const box = boxes[i]
          c.fillStyle = 'rgba(16, 30, 42, 0.9)'; c.strokeStyle = '#e8c983'; c.lineWidth = 1.4
          c.beginPath(); c.roundRect(box.x, box.y, box.w, box.h, 5); c.fill(); c.stroke()
          c.fillStyle = '#fff5dc'; c.fillText(PLACES[id].name, box.x + box.w / 2, box.y + 12)
        })
        for (const t of targets) {
          const [x, y] = put(t)
          if (x >= 0 && x <= 900 && y >= 0 && y <= 900) dot(c, x, y, '#ffd25a', 10)
        }
        c.save(); c.translate(...put(player.position)); arrow(c, player.yaw, 16, true); c.restore()
        c.strokeStyle = 'rgba(255, 241, 197, 0.7)'; c.lineWidth = 8; c.strokeRect(4, 4, 892, 892)
      }
      const setZoom = (next: number) => { zoom = Math.max(1, Math.min(3.5, next)); paint() }
      let drag: { x: number; y: number } | undefined
      canvas.onpointerdown = (event) => { drag = { x: event.clientX, y: event.clientY }; canvas.setPointerCapture(event.pointerId) }
      canvas.onpointermove = (event) => {
        if (!drag) return
        center.x -= (event.clientX - drag.x) * map.width / (zoom * canvas.clientWidth)
        center.y -= (event.clientY - drag.y) * map.height / (zoom * canvas.clientHeight)
        drag = { x: event.clientX, y: event.clientY }; paint()
      }
      canvas.onpointerup = canvas.onpointercancel = () => { drag = undefined }
      canvas.addEventListener('wheel', (event) => { event.preventDefault(); setZoom(zoom * (event.deltaY < 0 ? 1.2 : 1 / 1.2)) }, { passive: false })
      paint()
      void document.fonts.load(font).then(paint)
      const places = h('div', 'map-places', ...named.map((id) => {
        const place = PLACES[id]
        return h('div', 'map-place', button(place.name, () => { const [x, y] = toMap(place); center.x = x; center.y = y; setZoom(Math.max(zoom, 2)) }), h('span', '', `${Math.round(Math.hypot(place.x - player.position.x, place.z - player.position.z))} m`), !deep && button('Viajar', () => travel?.(id), 'map-travel'))
      }))
      const controls = h('div', 'map-controls', button('−', () => setZoom(zoom / 1.35)), button('+', () => setZoom(zoom * 1.35)), button('Você', () => { center.x = px; center.y = py; setZoom(Math.max(zoom, 1.8)) }), button(deep ? 'Mina inteira' : 'Vale inteiro', () => { center.x = map.width / 2; center.y = map.height / 2; setZoom(1) }))
      page.append(h('div', 'page-head', h('div', '', h('h2', '', deep ? 'Mina de Pedraluz' : 'Vale de Eldren'), h('p', 'sub', 'Mapa do terreno · norte para cima'))), h('div', 'page-body map-body', h('div', 'map-toolbar', h('strong', '', 'Exploração'), controls), h('div', 'map-layout', h('div', 'map-frame', canvas), h('aside', 'map-side', h('h3', '', 'Lugares descobertos'), h('p', 'sub', 'Selecione um lugar para localizá-lo'), places)), h('div', 'map-legend', h('span', '', '◆ Você'), h('span', '', '● Objetivo'), h('span', '', '● Local descoberto')), h('p', 'hint', 'Arraste o mapa ou use a roda do mouse para explorar. Os lugares aparecem quando você os descobre.')))
    },

    inventario(page, state, _player, _targets, _changed, camp) {
      const allItems = (Object.entries(state.items) as [ItemId, number][]).filter(([, n]) => n > 0)
      const matchFilter = (id: ItemId, f: InvFilter): boolean => {
        if (f === 'todos') return true
        const k = ITEMS[id].kind
        if (f === 'equip') return k === 'Arma' || k === 'Runa' || k === 'Anel' || k === 'Peça' || k === 'Ferramenta' || k === 'Kit'
        if (f === 'recurso') return k === 'Recurso'
        if (f === 'material') return k === 'Material' || k === 'Material raro' || k === 'Troféu'
        return k === 'História' || k === 'Encomenda'
      }
      const filterDefs: [InvFilter, string][] = [['todos', `Todos (${allItems.length})`], ['equip', 'Equipáveis'], ['recurso', 'Recursos'], ['material', 'Materiais'], ['historia', 'História']]
      const filterBar = h('div', 'filter-bar'); const gridBox = h('div', 'inv-grid'); const inspectBox = h('aside', 'inv-inspect')
      const isEquipped = (id: ItemId) =>
        (id === 'sword_pedraluz' && state.weapon === 'pedraluz') ||
        (id === 'staff_arcane' && state.weapon === 'arcane') ||
        (id === 'greatsword_guardian' && state.weapon === 'guardian') ||
        activeRunes(state).some((r) => RUNES[r].item === id) ||
        (id === 'ring_breath' && state.ring === 'breath')

      const renderInventory = () => {
        const filtered = allItems.filter(([id]) => matchFilter(id, invFilter))
        if (!selectedItem || !filtered.some(([id]) => id === selectedItem)) selectedItem = filtered[0]?.[0]
        filterBar.replaceChildren(...filterDefs.map(([f, label]) => {
          const b = button(label, () => { invFilter = f; renderInventory() }, 'filter-pill'); b.setAttribute('aria-pressed', String(invFilter === f)); return b
        }))
        const totalSlots = Math.max(15, Math.ceil(filtered.length / 5) * 5)
        const cells: HTMLElement[] = []
        for (let i = 0; i < totalSlots; i++) {
          const entry = filtered[i]
          if (!entry) { cells.push(h('div', 'inv-slot empty-slot')); continue }
          const [id, qty] = entry; const tier = itemTier(ITEMS[id].kind)
          const slotBtn = button([...(isEquipped(id) ? [h('span', 'slot-eq')] : []), artCanvas(id, 48), h('span', 'slot-qty', `×${qty}`)], () => { selectedItem = id; renderInventory() }, `inv-slot tier-${tier}`)
          slotBtn.title = `${ITEMS[id].name} (×${qty})`; slotBtn.setAttribute('aria-selected', String(id === selectedItem)); cells.push(slotBtn)
        }
        gridBox.replaceChildren(...cells)
        if (!selectedItem) {
          inspectBox.replaceChildren(h('div', 'inspect-stage', artCanvas('expedition_kit', 56)), h('h3', '', allItems.length ? 'Nenhum item neste filtro' : 'Mochila vazia'), h('p', '', allItems.length ? 'Troque a categoria acima para ver os demais itens.' : 'Ervas crescem nas hortas a oeste da praça; minérios vêm da mina.'))
          return
        }
        const item = ITEMS[selectedItem]; const qty = state.items[selectedItem] ?? 0; const tier = itemTier(item.kind)
        const action = selectedItem === 'camp_kit' && !state.camp ? button('Escolher onde montar', camp, 'primary') : isEquipped(selectedItem) ? h('p', 'hint', 'Atualmente equipado no personagem.') : false
        inspectBox.replaceChildren(h('div', 'inspect-stage', artCanvas(selectedItem, 78)), h('div', 'inspect-meta', h('span', `tier-tag tier-${tier}`, item.kind), h('span', 'inspect-qty', `Qtd: ${qty}`)), h('h3', '', item.name), h('p', '', item.text), ...(action ? [action] : []))
      }
      renderInventory()
      page.append(h('div', 'page-head', h('div', '', h('h2', '', 'Inventário'), h('p', 'sub', `${allItems.length} ${allItems.length === 1 ? 'tipo de item' : 'tipos de itens'} na mochila`)), h('span', 'gold-pill', artCanvas('coin', 20), `${state.gold} moedas`)), h('div', 'page-body', filterBar, h('div', 'inv-split', gridBox, inspectBox)))
    },

    habilidades(page, state, _player, _targets, _changed, _camp, forged) {
      const blades = () => {
        if (state.blade) return [h('h3', 'sec', `Lâmina · ${BLADES[state.blade].name} (${BLADES[state.blade].title})`), h('p', 'hint', BLADES[state.blade].text)]
        if (state.quests.P2.status !== 'Completed') return [h('h3', 'sec', 'Lâmina'), h('p', 'hint', 'Forjada ao fim do prólogo, no dōjō do Daiki.')]
        const group = h('div', 'choices three')
        for (const id of Object.keys(BLADES) as BladeId[]) {
          const b = button(`${BLADES[id].name} · ${BLADES[id].title}`, () => { state.blade = id; forged?.() })
          b.dataset.blade = id; group.append(b)
        }
        return [h('h3', 'sec', 'Escolha a sua lâmina'), group, ...Object.values(BLADES).map((b) => h('p', 'hint', `${b.name}: ${b.text}`)), h('p', 'hint', 'A escolha não pode ser desfeita.')]
      }
      const skill = (name: string, tag: string, key: string, art: ArtId, text: string, extra?: string) =>
        h('article', 'skill-card', h('span', 'item-medallion', artCanvas(art, 42)), h('div', '', h('div', 'skill-head', h('h3', '', name), h('div', 'skill-meta', h('span', 'skill-tag', tag), h('kbd', '', key))), h('p', '', text), extra ? h('p', 'hint', extra) : false))
      const { light, heavy } = ARMS[CLASSES[state.class].arm]
      const { skill: clsSkill, ult: clsUlt } = CLASS_SKILLS[state.class]
      const vows = () => {
        if (state.vow) return [h('h3', 'sec', `Voto · ${VOWS[state.vow].name}`), h('p', 'hint', VOWS[state.vow].text)]
        if (state.quests.P1.status !== 'Completed') return [h('h3', 'sec', 'Voto'), h('p', 'hint', 'Feito ao fim do prólogo, na capela do Padre Tomás.')]
        const group = h('div', 'choices three')
        for (const id of Object.keys(VOWS) as VowId[]) {
          const b = button(VOWS[id].name, () => { state.vow = id; page.replaceChildren(); PAGES.habilidades(page, state, _player, [], () => {}, () => {}); page.querySelector<HTMLButtonElement>(`[data-vow=${id}]`)?.focus() })
          b.dataset.vow = id; group.append(b)
        }
        return [h('h3', 'sec', 'Faça o seu voto'), group, ...Object.values(VOWS).map((v) => h('p', 'hint', `${v.name}: ${v.text}`)), h('p', 'hint', 'O voto não pode ser desfeito.')]
      }
      page.append(
        h('div', 'page-head', h('div', '', h('h2', '', 'Habilidades'), h('p', 'sub', `${CLASSES[state.class].name} · Essência: ${ESSENCES[state.essence].name}`))),
        h('div', 'page-body',
          skill(light[0], light[1], keyName('attack'), 'skill_attack', light[2]),
          skill(heavy[0], heavy[1], keyName('heavy'), 'skill_heavy', heavy[2]),
          skill('Defesa & Aparar', 'Mitigação', keyName('block'), 'skill_block', 'Reduz dano frontal. Erguida no instante do impacto, apara e atordoa.'),
          skill('Esquiva', '22 VIG · I-Frame', keyName('dodge'), 'skill_dodge', 'Rolamento ágil invulnerável a golpes e projéteis.'),
          skill(ESSENCES[state.essence].skill, `${WEAPONS[state.weapon].essence} ESS`, keyName('essence'), ESSENCES[state.essence].art, ESSENCES[state.essence].text),
          skill(clsSkill.name, `${clsSkill.cost} ${clsSkill.costType === 'stamina' ? 'VIG' : 'ESS'} · ${clsSkill.cooldown}s`, keyName('skill'), clsSkill.art, clsSkill.text, clsSkill.essenceBonus[state.essence]),
          skill(clsUlt.name, `${clsUlt.cost} ESS · ${clsUlt.cooldown}s`, keyName('ult'), clsUlt.art, clsUlt.text, clsUlt.essenceBonus[state.essence]),
          h('p', 'hint', `Sinergia da Essência (${ESSENCES[state.essence].name}): ${ESSENCE_MOD_LABEL[state.essence]}`),
          h('h3', 'sec', `${CLASSES[state.class].skill} · sempre ativa`),
          h('p', 'hint', CLASSES[state.class].effect),
          ...(state.class === 'paladino' ? vows() : []),
          ...(state.class === 'samurai' ? blades() : []),
          h('h3', 'sec', `Origem · ${CLASSES[state.class].name}`),
          h('p', 'hint', CLASSES[state.class].origin),
        ),
      )
    },

    ajustes(page, _state, _player, _targets, changed) {
      const range = (text: string, key: 'sensitivity' | 'sfx' | 'ambience' | 'text', min: number, max: number) => {
        const input = h('input'); Object.assign(input, { type: 'range', min: String(min), max: String(max), step: '0.05', value: String(settings[key]) })
        const value = h('b', '', `${Math.round(settings[key] * 100)}%`)
        input.oninput = () => { settings[key] = Number(input.value); value.textContent = `${Math.round(settings[key] * 100)}%`; changed() }
        return h('label', 'row', h('span', '', text), input, value)
      }
      const calm = h('input'); calm.type = 'checkbox'; calm.checked = settings.calm; calm.onchange = () => { settings.calm = calm.checked; changed() }
      const quality = h('select', '', ...([[0.75, 'Leve'], [1, 'Média'], [1.5, 'Alta'], [2, 'Máxima']] as const).map(([v, t]) => {
        const o = h('option', '', t); o.value = String(v); o.selected = settings.quality === v; return o
      }))
      quality.onchange = () => { settings.quality = Number(quality.value); changed() }
      const keys = h('div', 'keys')
      const draw = () => keys.replaceChildren(...(Object.keys(ACTIONS) as Action[]).map((action) => {
        const b = button(keyName(action), () => {
          b.textContent = 'Aperte uma tecla…'
          const listen = (event: KeyboardEvent | MouseEvent) => {
            event.preventDefault(); event.stopPropagation()
            removeEventListener('keydown', listen, true); removeEventListener('mousedown', listen, true)
            const code = event instanceof KeyboardEvent ? event.code : `Mouse${event.button}`
            if (code !== 'Escape') {
              const other = (Object.keys(settings.keys) as Action[]).find((a) => settings.keys[a] === code)
              if (other) settings.keys[other] = settings.keys[action]
              settings.keys[action] = code; changed()
            }
            draw()
          }
          addEventListener('keydown', listen, true)
          setTimeout(() => addEventListener('mousedown', listen, true))
        })
        return h('div', 'row', h('span', '', ACTIONS[action][0]), b)
      }))
      draw()
      page.append(h('div', 'page-head', h('div', '', h('h2', '', 'Configurações'), h('p', 'sub', 'Áudio, vídeo e controles'))), h('div', 'page-body', range('Sensibilidade da câmera', 'sensitivity', 0.2, 3), range('Efeitos sonoros', 'sfx', 0, 1), range('Som ambiente', 'ambience', 0, 1), range('Tamanho da interface', 'text', 0.85, 1.4), h('label', 'row', h('span', '', 'Nitidez da imagem'), quality), h('label', 'row', h('span', '', 'Reduzir tremor e clarões'), calm), h('h3', 'sec', 'Mapeamento de teclas'), keys, button('Restaurar controles padrão', () => { resetKeys(); changed(); draw() })))
    },
  }

  ui.applySettings()
  return ui
}
export type Ui = ReturnType<typeof createUi>
