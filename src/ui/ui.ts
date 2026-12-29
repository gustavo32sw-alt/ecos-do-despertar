import * as THREE from 'three'
import { CREATURES } from '../data/creatures.ts'
import { ITEMS, type ItemId } from '../data/items.ts'
import { QUESTS, QUEST_ORDER } from '../data/quests.ts'
import { ACTIONS, keyName, resetKeys, settings, type Action } from '../engine/settings.ts'
import { ESSENCE_COOLDOWN, type Player } from '../entities/player.ts'
import type { Monster } from '../entities/monsters.ts'
import { current, tracked } from '../game/quests.ts'
import { BODIES, maxHp, xpToNext, type BodyId, type GameState } from '../game/state.ts'
import { MAP_SCALE } from '../world/ground.ts'
import { BOUNDS, PLACES, areaAt, type Point } from '../world/layout.ts'

type Child = Node | string | false | undefined
/** Cria elemento; texto entra sempre como texto, nunca como HTML. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  if (className) element.className = className
  element.append(...children.filter((c): c is Node | string => c !== false && c !== undefined))
  return element
}
function button(text: string, onClick: () => void, className = ''): HTMLButtonElement {
  const b = h('button', className, text)
  b.type = 'button'
  b.onclick = onClick
  return b
}

const BODY_NAMES: Record<BodyId, [string, string]> = {
  viajante: ['Viajante', 'Chegou pela estrada sul, com uma espada e um cachecol que já viu dias melhores.'],
  viajante_f: ['Viajante', 'Conhece mais estradas do que cidades. Ficou para ver por que o norte está quieto.'],
  goblin: ['Goblin', 'Saiu da floresta quando ela começou a sussurrar. Valebruma olha torto, mas abre a porta.'],
}
export type MenuTab = 'personagem' | 'missoes' | 'mapa' | 'inventario' | 'habilidades' | 'ajustes'
const TABS: [MenuTab, string][] = [['personagem', 'Personagem'], ['missoes', 'Missões'], ['mapa', 'Mapa'], ['inventario', 'Inventário'], ['habilidades', 'Habilidades'], ['ajustes', 'Configurações']]

export function createUi(root: HTMLElement, map: HTMLCanvasElement) {
  const world = h('div', 'world')
  const hud = h('div', 'hud')
  const screen = h('div', 'screen')
  const toasts = h('div', 'toasts')
  toasts.setAttribute('role', 'status')
  const bannerBox = h('div', 'banner')
  const fade = h('div', 'fade')
  root.append(world, hud, screen, toasts, bannerBox, fade)

  // ---------- HUD ----------
  const meter = (className: string, label: string) => {
    const fill = h('i')
    const value = h('span')
    const box = h('div', `meter ${className}`, fill, value)
    box.setAttribute('aria-label', label)
    return { box, set(now: number, max: number, text = false) { fill.style.transform = `scaleX(${Math.max(0, now / max)})`; value.textContent = text ? `${Math.ceil(now)} / ${max}` : '' } }
  }
  const [hp, stamina, essence, xp] = [meter('hp', 'Vida'), meter('stamina', 'Vigor'), meter('essence', 'Essência'), meter('xp', 'Experiência')]
  const [who, level] = [h('strong'), h('b')]
  const slot = (action: Action, name: string) => {
    const key = h('kbd')
    const cover = h('i')
    const box = h('div', `slot ${action}`, h('span', 'glyph'), cover, key, h('small', '', name))
    return { box, action, key, cover }
  }
  const slots = [slot('attack', 'Leve'), slot('heavy', 'Pesado'), slot('block', 'Defesa'), slot('dodge', 'Esquiva'), slot('essence', 'Centelha')]
  const mini = h('canvas', 'mini')
  mini.width = mini.height = 200
  const area = h('div', 'area')
  const quest = h('div', 'quest')
  const prompt = h('div', 'prompt')
  hud.append(
    h('div', 'vitals', h('div', 'who', level, who), hp.box, stamina.box, essence.box, xp.box),
    h('div', 'corner', mini, area, quest),
    h('div', 'slots', ...slots.map((s) => s.box)), prompt,
  )
  const showKeys = () => slots.forEach((s) => (s.key.textContent = keyName(s.action)))
  showKeys()

  const toMap = (p: Point): [number, number] => [(p.x - BOUNDS.minX) * MAP_SCALE, (p.z - BOUNDS.minZ) * MAP_SCALE]
  const arrow = (c: CanvasRenderingContext2D, yaw: number, size: number) => {
    c.save()
    c.rotate(Math.PI - yaw)
    c.beginPath()
    c.moveTo(0, -size)
    c.lineTo(size * 0.7, size * 0.8)
    c.lineTo(0, size * 0.4)
    c.lineTo(-size * 0.7, size * 0.8)
    c.closePath()
    c.fillStyle = '#fff6dc'
    c.strokeStyle = '#1b1d2b'
    c.lineWidth = 2
    c.fill()
    c.stroke()
    c.restore()
  }
  const dot = (c: CanvasRenderingContext2D, x: number, y: number, color: string, r = 5) => {
    c.beginPath()
    c.arc(x, y, r, 0, 7)
    c.fillStyle = color
    c.fill()
    c.lineWidth = 1.5
    c.strokeStyle = '#1b1d2b'
    c.stroke()
  }

  let questText = ''
  function drawQuest(state: GameState): void {
    const id = current(state)
    const lines = id ? tracked(state, id) : []
    const text = JSON.stringify([id, lines])
    if (text === questText) return
    questText = text
    if (!id) return quest.replaceChildren(h('h3', '', 'Capítulo I em pausa'), h('p', '', 'A mina e as ruínas ainda não abriram. Explore à vontade.'))
    quest.replaceChildren(h('h3', '', QUESTS[id].title), ...lines.map((l) => h('p', l.done ? 'done' : '', l.route ? h('em', '', `${l.route}: `) : false, l.text)), ...(lines.length > 1 && lines[0].route ? [h('p', 'hint', 'Escolha um: todos valem o mesmo.')] : []))
  }

  // ---------- coisas presas ao mundo ----------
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
  const labels = new Map<string, HTMLElement>()
  const marker = h('div', 'marker')
  const markerFar = h('span')
  marker.append(h('i'), markerFar)
  const markers = [marker, marker.cloneNode(true) as HTMLElement, marker.cloneNode(true) as HTMLElement]
  world.append(...markers)

  let bannerTimer: ReturnType<typeof setTimeout> | undefined
  let menuTab: MenuTab = 'personagem'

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

    frame(dt: number, state: GameState, player: Player, monsters: Monster[], targets: Point[], camera: THREE.PerspectiveCamera, people: { id: string; name: string; position: THREE.Vector3; busy: boolean }[]) {
      hp.set(state.hp, maxHp(state.level), true)
      stamina.set(player.stamina, 100)
      essence.set(player.essence, 100)
      xp.set(state.xp, xpToNext(state.level))
      who.textContent = state.name
      level.textContent = String(state.level)
      hp.box.classList.toggle('low', state.hp < maxHp(state.level) * 0.3)
      for (const s of slots) {
        const wait = s.action === 'essence' ? player.essenceWait / ESSENCE_COOLDOWN : 0
        s.cover.style.transform = `scaleY(${wait})`
        s.box.classList.toggle('off', (s.action === 'essence' && player.essence < 35) || (s.action === 'heavy' && player.stamina < 26) || (s.action === 'dodge' && player.stamina < 22))
        s.box.classList.toggle('lit', (s.action === 'essence' && player.primed > 0) || (s.action === 'block' && player.guarding))
      }
      const place = areaAt(player.position.x, player.position.z)
      area.textContent = place === 'Valebruma' ? 'Valebruma · zona segura' : place
      area.classList.toggle('safe', place === 'Valebruma')
      drawQuest(state)

      const c = mini.getContext('2d')!
      const [x, y] = toMap(player.position)
      const span = 300
      c.save()
      c.clearRect(0, 0, 200, 200)
      c.beginPath()
      c.arc(100, 100, 98, 0, 7)
      c.clip()
      c.fillStyle = '#6f9a4c'
      c.fillRect(0, 0, 200, 200)
      c.drawImage(map, x - span / 2, y - span / 2, span, span, 0, 0, 200, 200)
      const local = (p: Point): [number, number] => { const [px, py] = toMap(p); return [((px - x) / span) * 200 + 100, ((py - y) / span) * 200 + 100] }
      for (const p of people) dot(c, ...local(p.position), '#8fd6ff', 4)
      for (const m of monsters) if (m.engaged) dot(c, ...local(m.position), '#e05a48', 4)
      for (const t of targets) {
        let [tx, ty] = local(t)
        const far = Math.hypot(tx - 100, ty - 100)
        if (far > 88) [tx, ty] = [100 + ((tx - 100) / far) * 88, 100 + ((ty - 100) / far) * 88]
        dot(c, tx, ty, '#ffcf5c', 6)
      }
      c.translate(100, 100)
      arrow(c, player.yaw, 9)
      c.restore()

      floats = floats.filter((f) => {
        f.life -= dt
        f.at.y += dt * 1.1
        if (f.life <= 0) f.element.remove()
        else {
          pin(f.element, f.at, camera)
          f.element.style.opacity = String(Math.min(1, f.life * 3))
        }
        return f.life > 0
      })
      for (const m of monsters) {
        const show = m.alive && m.body.group.visible && (m.engaged || m.hp < CREATURES[m.kind].hp) && m.position.distanceTo(player.position) < 28
        let bar = bars.get(m)
        if (!show) {
          bar?.box.remove()
          bars.delete(m)
          continue
        }
        if (!bar) {
          const fill = h('i')
          bar = { fill, box: h('div', `enemy ${m.kind}`, h('span', '', CREATURES[m.kind].name), h('div', '', fill)) }
          bars.set(m, bar)
          world.append(bar.box)
        }
        bar.fill.style.transform = `scaleX(${Math.max(0, m.hp / CREATURES[m.kind].hp)})`
        pin(bar.box, new THREE.Vector3(m.position.x, m.position.y + (m.kind === 'alpha' ? 2.5 : m.kind === 'dummy' ? 2.1 : 1.95), m.position.z), camera)
      }
      for (const p of people) {
        if (!labels.has(p.id)) world.append(labels.set(p.id, h('div', 'name')).get(p.id)!)
        const label = labels.get(p.id)!
        label.textContent = p.name
        label.classList.toggle('busy', p.busy)
        const distance = p.position.distanceTo(player.position)
        if (distance < 16) pin(label, new THREE.Vector3(p.position.x, p.position.y + 2.15, p.position.z), camera)
        else label.hidden = true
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
    hurt() {
      root.classList.remove('hurt')
      void root.offsetWidth
      root.classList.add('hurt')
    },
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
      if (text) prompt.replaceChildren(h('kbd', '', keyName('interact')), text)
    },
    toast(text: string, className = '') {
      const element = h('div', className, text)
      toasts.append(element)
      while (toasts.childElementCount > 5) toasts.firstElementChild!.remove()
      setTimeout(() => element.remove(), 4200)
    },
    banner(title: string, subtitle = '') {
      bannerBox.replaceChildren(h('strong', '', title), h('span', '', subtitle))
      bannerBox.classList.remove('on')
      void bannerBox.offsetWidth
      bannerBox.classList.add('on')
      clearTimeout(bannerTimer)
      bannerTimer = setTimeout(() => bannerBox.classList.remove('on'), 3600)
    },
    fade: (on: boolean) => fade.classList.toggle('on', on),
    close() {
      screen.className = 'screen'
      screen.replaceChildren()
    },

    loading(text: string, share: number, retry?: () => void) {
      screen.className = 'screen loading'
      const fill = h('i')
      fill.style.transform = `scaleX(${share})`
      screen.replaceChildren(h('h1', '', 'Ecos do Despertar'), retry ? h('p', 'error', text) : h('p', '', text), retry ? button('Tentar de novo', retry, 'primary') : h('div', 'progress', fill))
    },

    title(saved: GameState | undefined, warning: string | undefined, on: { pick: (body: BodyId) => void; start: (name: string, body: BodyId) => void; resume: () => void }) {
      screen.className = 'screen title'
      let body: BodyId = saved?.body ?? 'viajante'
      const about = h('p', 'about')
      const choices = h('div', 'choices')
      const pick = (id: BodyId) => {
        body = id
        about.textContent = BODY_NAMES[id][1]
        for (const b of choices.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === id))
        on.pick(id)
      }
      for (const id of BODIES) {
        const b = button(id === 'viajante_f' ? 'Feminino' : id === 'viajante' ? 'Masculino' : 'Goblin', () => pick(id))
        b.dataset.id = id
        choices.append(b)
      }
      const name = h('input')
      name.maxLength = 18
      name.placeholder = 'Viajante'
      name.id = 'name'
      const label = h('label', '', 'Nome')
      label.htmlFor = 'name'
      const form = h('form', 'create', label, name, h('span', 'caption', 'Aparência'), choices, about, h('p', 'kit', 'Classe Espadachim · Essência da Chama'))
      let sure = false
      const go = h('button', 'primary', 'Começar jornada')
      form.append(go)
      form.onsubmit = (event) => {
        event.preventDefault()
        // Um jogo novo substitui o salvo: pede um segundo clique.
        if (saved && !sure) {
          sure = true
          go.textContent = 'Apagar o progresso salvo e começar'
          go.classList.add('danger')
          return
        }
        on.start(name.value, body)
      }
      screen.replaceChildren(h('div', 'panel', h('p', 'chapter', 'Capítulo I'), h('h1', '', 'Ecos do Despertar'),
        warning ? h('p', 'error', warning) : false,
        saved ? button(`Continuar como ${saved.name}, nível ${saved.level}`, on.resume, 'primary') : false,
        form, h('p', 'hint', 'Protótipo de um jogador. O progresso fica salvo neste navegador.')))
      pick(body)
    },

    dialogue(name: string, role: string, lines: string[], done: () => void) {
      let i = 0
      const text = h('p')
      const next = button('', () => advance())
      const advance = () => {
        if (i >= lines.length) {
          ui.close()
          return done()
        }
        text.textContent = lines[i++]
        next.textContent = i < lines.length ? 'Continuar' : 'Encerrar'
      }
      screen.className = 'screen talk'
      screen.replaceChildren(h('div', 'panel', h('header', '', h('strong', '', name), h('span', '', role)), text, next))
      advance()
      next.focus()
    },

    fallen(revive: () => void) {
      screen.className = 'screen fallen'
      const go = button('Acordar em Valebruma', revive, 'primary')
      screen.replaceChildren(h('h2', '', 'Você caiu'), h('p', '', 'Alguém da vila vai te encontrar. Nada foi perdido.'), go)
      go.focus()
    },

    menu(state: GameState, player: Player, targets: Point[], on: { close: () => void; settings: () => void; title: () => void }, tab = menuTab) {
      menuTab = tab
      const page = h('section', 'page')
      const nav = h('nav', '', ...TABS.map(([id, text]) => {
        const b = button(text, () => ui.menu(state, player, targets, on, id))
        b.setAttribute('aria-current', String(id === tab))
        return b
      }), button('Voltar ao jogo', on.close, 'back'), button('Salvar e sair', on.title, 'back'))
      screen.className = `screen menu ${tab}`
      screen.replaceChildren(nav, page)
      PAGES[tab](page, state, player, targets, on.settings)
      nav.querySelector<HTMLButtonElement>('[aria-current=true]')!.focus()
    },
  }

  const row = (name: string, value: string) => h('div', 'row', h('span', '', name), h('b', '', value))
  const PAGES: Record<MenuTab, (page: HTMLElement, state: GameState, player: Player, targets: Point[], changed: () => void) => void> = {
    personagem(page, state, player) {
      page.append(h('h2', '', state.name), h('p', 'sub', `Espadachim · nível ${state.level}`),
        row('Vida', `${Math.ceil(state.hp)} / ${maxHp(state.level)}`), row('Vigor', `${Math.round(player.stamina)} / 100`), row('Essência', `${Math.round(player.essence)} / 100`), row('Experiência', `${state.xp} / ${xpToNext(state.level)}`), row('Moedas', String(state.gold)),
        h('h3', '', 'Equipamento'), row('Arma', 'Espada de viagem'), ...['Elmo', 'Peitoral', 'Botas', 'Escudo', 'Amuleto'].map((s) => row(s, 'vazio')),
        h('p', 'hint', 'Trocar de equipamento chega com a forja de Borin, na próxima etapa.'))
    },
    missoes(page, state) {
      page.append(h('h2', '', 'Missões'))
      for (const id of QUEST_ORDER) {
        const { status } = state.quests[id]
        if (status === 'Locked') continue
        const done = status === 'Completed'
        page.append(h('article', done ? 'done' : 'now', h('h3', '', QUESTS[id].title), h('p', '', done ? QUESTS[id].done : QUESTS[id].summary), ...(done ? [] : tracked(state, id).map((l) => h('p', l.done ? 'done step' : 'step', l.route ? `${l.route}: ${l.text}` : l.text)))))
      }
      if (!current(state)) page.append(h('p', 'hint', 'As próximas missões (mina de Pedraluz e ruínas de Tharok) ainda estão em construção.'))
    },
    mapa(page, state, player, targets) {
      const canvas = h('canvas')
      canvas.width = 900
      canvas.height = 1150
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', 'Mapa do vale com sua posição e o objetivo atual')
      const c = canvas.getContext('2d')!
      const k = 900 / map.width
      c.drawImage(map, 0, 0, 900, 1150)
      const put = (p: Point): [number, number] => { const [x, y] = toMap(p); return [x * k, y * k] }
      c.font = '600 21px "Alegreya Sans"'
      c.textAlign = 'center'
      for (const [id, place] of Object.entries(PLACES)) {
        if (!state.discovered.includes(id)) continue
        const [x, y] = put(place)
        c.lineWidth = 5
        c.strokeStyle = '#1b1d2bcc'
        c.strokeText(place.name, x, y - 12)
        c.fillStyle = '#fff6dc'
        c.fillText(place.name, x, y - 12)
        dot(c, x, y, '#fff6dc', 4)
      }
      for (const t of targets) dot(c, ...put(t), '#ffcf5c', 9)
      c.translate(...put(player.position))
      arrow(c, player.yaw, 14)
      page.append(h('h2', '', 'Vale de Eldren'), canvas, h('p', 'hint', 'Norte para cima. Os nomes aparecem conforme você visita cada lugar.'))
    },
    inventario(page, state) {
      const items = Object.entries(state.items) as [ItemId, number][]
      page.append(h('h2', '', 'Inventário'), h('p', 'sub', `${state.gold} moedas`), items.length
        ? h('div', 'items', ...items.map(([id, n]) => h('article', '', h('span', 'icon', ITEMS[id].icon), h('div', '', h('h3', '', `${ITEMS[id].name} × ${n}`), h('p', '', ITEMS[id].text), h('small', '', ITEMS[id].kind)))))
        : h('p', '', 'A mochila está vazia. Ervas crescem nas hortas, a oeste da praça.'), h('p', 'hint', 'Ícones provisórios.'))
    },
    habilidades(page) {
      const skill = (name: string, key: string, text: string) => h('article', '', h('h3', '', name), h('kbd', '', key), h('p', '', text))
      page.append(h('h2', '', 'Habilidades'),
        skill('Sequência leve', keyName('attack'), 'Três golpes. O terceiro é o mais forte. Esquivar cancela a sequência.'),
        skill('Golpe pesado', keyName('heavy'), 'Lento e caro em vigor, mas interrompe o ataque do inimigo.'),
        skill('Defesa', keyName('block'), 'Reduz o dano pela frente. Levantada na hora certa, apara e atordoa.'),
        skill('Esquiva', keyName('dodge'), 'Atravessa golpes e projéteis durante o rolamento.'),
        skill('Centelha', keyName('essence'), 'Essência da Chama. Acende a lâmina: o próximo golpe causa mais dano e queima.'),
        h('p', 'hint', 'Árvores de classe, Essência e profissão vêm depois do Capítulo I.'))
    },
    ajustes(page, _state, _player, _targets, changed) {
      const range = (text: string, key: 'sensitivity' | 'sfx' | 'ambience' | 'text', min: number, max: number) => {
        const input = h('input')
        Object.assign(input, { type: 'range', min: String(min), max: String(max), step: '0.05', value: String(settings[key]) })
        const value = h('b', '', `${Math.round(settings[key] * 100)}%`)
        input.oninput = () => {
          settings[key] = Number(input.value)
          value.textContent = `${Math.round(settings[key] * 100)}%`
          changed()
        }
        return h('label', 'row', h('span', '', text), input, value)
      }
      const calm = h('input')
      calm.type = 'checkbox'
      calm.checked = settings.calm
      calm.onchange = () => { settings.calm = calm.checked; changed() }
      const quality = h('select', '', ...([[0.75, 'Leve'], [1, 'Média'], [1.5, 'Alta'], [2, 'Máxima']] as const).map(([v, t]) => { const o = h('option', '', t); o.value = String(v); o.selected = settings.quality === v; return o }))
      quality.onchange = () => { settings.quality = Number(quality.value); changed() }
      page.append(h('h2', '', 'Configurações'), range('Sensibilidade da câmera', 'sensitivity', 0.2, 3), range('Efeitos sonoros', 'sfx', 0, 1), range('Som ambiente', 'ambience', 0, 1), range('Tamanho do texto', 'text', 0.85, 1.4),
        h('label', 'row', h('span', '', 'Nitidez da imagem'), quality), h('label', 'row', h('span', '', 'Reduzir tremor e clarões'), calm), h('h3', '', 'Controles'))
      const keys = h('div', 'keys')
      const draw = () => keys.replaceChildren(...(Object.keys(ACTIONS) as Action[]).map((action) => {
        const b = button(keyName(action), () => {
          b.textContent = 'Aperte uma tecla…'
          const listen = (event: KeyboardEvent | MouseEvent) => {
            event.preventDefault()
            event.stopPropagation()
            removeEventListener('keydown', listen, true)
            removeEventListener('mousedown', listen, true)
            const code = event instanceof KeyboardEvent ? event.code : `Mouse${event.button}`
            if (code !== 'Escape') {
              // Tecla já usada: as duas ações trocam, para nenhuma ficar sem comando.
              const other = (Object.keys(settings.keys) as Action[]).find((a) => settings.keys[a] === code)
              if (other) settings.keys[other] = settings.keys[action]
              settings.keys[action] = code
              changed()
            }
            draw()
          }
          addEventListener('keydown', listen, true)
          setTimeout(() => addEventListener('mousedown', listen, true))
        })
        return h('div', 'row', h('span', '', ACTIONS[action][0]), b)
      }))
      draw()
      page.append(keys, button('Restaurar controles', () => { resetKeys(); changed(); draw() }))
    },
  }
  ui.applySettings()
  return ui
}
export type Ui = ReturnType<typeof createUi>
