import { arrow, weaponTint } from './item-models.ts'
import * as THREE from 'three'
import { sound } from '../engine/audio.ts'
import type { OrbitCamera } from '../engine/camera.ts'
import type { Input } from '../engine/input.ts'
import { glow } from '../engine/sculpt.ts'
import type { Effects } from '../combat/effects.ts'
import { CLASSES, ESSENCES, type Arm, type Class } from '../data/creation.ts'
import { WEAPONS } from '../data/recipes.ts'
import { maxHp, type GameState, vowEffect, training, bladeOf } from '../game/state.ts'
import { blocked, resolve } from '../world/colliders.ts'
import { edgeDistance, height, smoothstep, type Point } from '../world/layout.ts'
import { pickaxe } from '../world/mine.ts'
import { BIG_BLADE, Hero } from './hero.ts'
import { locomotion, sample, strideLength, type Pose } from './poses.ts'

export type Target = { position: THREE.Vector3; radius: number; alive: boolean; engaged: boolean }
export type Strike = { /** Último golpe da sequência leve. */ finisher?: boolean; damage: number; reach: number; arc: number; heavy: boolean; flame: boolean
  /** Runa da Raiz: prende o alvo. */
  root: boolean
  /** Impacto longe do corpo: `reach` passa a contar deste ponto. */
  at?: Point }
type Shot = { mesh: THREE.Object3D; from: number; to: number; way: number; done: number; yaw: number; strike: Strike; hit: Set<Target>; pierce: boolean; blast: number; color: number }

const STANCE: Pose = { hips: [0.08, -0.2, 0], thighR: [0.16, 0, -0.1], shinR: [0.35, 0, 0], thighL: [-0.42, 0, 0.1], shinL: [0.45, 0, 0], y: -0.07 }
const LEFT_BACK: Pose = { armL: [0.5, 0, 0.55], foreL: [-0.8, 0, 0] }
type Move = { time: number; hit: number; damage: number; arc: number; tilt: number; reverse: boolean; keys: [number, Pose][] }
const COMBO: Move[] = [
  { time: 0.42, hit: 0.15, damage: 10, arc: 1.25, tilt: -0.25, reverse: false, keys: [
    [0, { ...STANCE, ...LEFT_BACK, chest: [0.05, -0.75, 0], armR: [0, -0.5, -1.45], foreR: [-0.5, 0, 0], hand: [0.7, 0, 0] }],
    [0.09, { ...STANCE, ...LEFT_BACK, chest: [0.05, -0.8, 0], armR: [0, -0.5, -1.5], foreR: [-0.4, 0, 0], hand: [0.8, 0, 0] }],
    [0.23, { ...STANCE, ...LEFT_BACK, chest: [0.2, 0.75, 0], armR: [0, 1.7, -1.3], foreR: [-0.1, 0, 0], hand: [1.45, 0, 0], cape: [0.5, 0, 0.3] }],
    [0.42, { ...STANCE, ...LEFT_BACK, chest: [0.15, 0.6, 0], armR: [0, 1.6, -1.1], foreR: [-0.35, 0, 0], hand: [1.2, 0, 0] }],
  ] },
  { time: 0.42, hit: 0.14, damage: 11, arc: 1.25, tilt: 0.3, reverse: true, keys: [
    [0, { ...STANCE, chest: [0.12, 0.7, 0], armR: [0, 1.8, -1.35], foreR: [-0.9, 0, 0], hand: [1, 0, 0], armL: [0.3, 0, 0.4] }],
    [0.22, { ...STANCE, chest: [0.1, -0.65, 0], armR: [0, -0.1, -1.55], foreR: [-0.05, 0, 0], hand: [1.45, 0, 0], armL: [-0.7, 0, 0.5], foreL: [-0.5, 0, 0], cape: [0.5, 0, -0.3] }],
    [0.42, { ...STANCE, chest: [0.08, -0.5, 0], armR: [0, -0.2, -1.3], foreR: [-0.3, 0, 0], hand: [1.1, 0, 0], armL: [-0.4, 0, 0.4], foreL: [-0.5, 0, 0] }],
  ] },
  { time: 0.6, hit: 0.24, damage: 17, arc: 0.95, tilt: 1.45, reverse: true, keys: [
    [0, { ...STANCE, chest: [-0.2, -0.2, 0], armR: [-2.7, 0, -0.25], foreR: [-0.8, 0, 0], hand: [0.5, 0, 0], armL: [-1.2, 0, 0.3], foreL: [-1, 0, 0] }],
    [0.15, { ...STANCE, chest: [-0.3, -0.2, 0], armR: [-2.9, 0, -0.2], foreR: [-0.9, 0, 0], hand: [0.4, 0, 0], armL: [-1.4, 0, 0.3], foreL: [-1, 0, 0], y: 0.02 }],
    [0.3, { ...STANCE, chest: [0.55, 0.1, 0], armR: [-0.75, 0, -0.05], foreR: [-0.05, 0, 0], hand: [1.35, 0, 0], armL: [0.7, 0, 0.4], foreL: [-0.4, 0, 0], thighL: [-0.85, 0, 0.1], shinL: [0.8, 0, 0], thighR: [0.5, 0, -0.1], shinR: [0.5, 0, 0], y: -0.2, cape: [0.9, 0, 0] }],
    [0.6, { ...STANCE, chest: [0.35, 0.1, 0], armR: [-0.6, 0, -0.05], foreR: [-0.2, 0, 0], hand: [1.2, 0, 0], y: -0.12 }],
  ] },
]
const HEAVY = { time: 0.95, hit: 0.48, keys: [
  [0, { ...STANCE, chest: [0, -0.5, 0], armR: [-0.6, 0, -0.9], foreR: [-0.9, 0, 0], hand: [0.6, 0, 0], armL: [-0.7, 0, 0.1], foreL: [-1.1, 0, 0] }],
  [0.36, { ...STANCE, chest: [-0.35, -0.35, 0], head: [0.2, 0.2, 0], armR: [-2.95, 0, -0.1], foreR: [-1.1, 0, 0], hand: [0.2, 0, 0], armL: [-2.6, 0, -0.1], foreL: [-1, 0, 0], y: 0.05 }],
  [0.52, { ...STANCE, chest: [0.75, 0.15, 0], armR: [-0.7, 0, 0.15], foreR: [0, 0, 0], hand: [1.3, 0, 0], armL: [-0.6, 0, -0.2], foreL: [-0.4, 0, 0], thighL: [-1.15, 0, 0.1], shinL: [1.1, 0, 0], thighR: [0.7, 0, -0.1], shinR: [0.6, 0, 0], y: -0.32, cape: [1.2, 0, 0] }],
  [0.95, { ...STANCE, chest: [0.4, 0, 0], armR: [-0.5, 0, 0], foreR: [-0.2, 0, 0], hand: [1.1, 0, 0], y: -0.15 }],
] as [number, Pose][] }
const DRAWN: Pose = { ...STANCE, chest: [0, -0.7, 0], head: [0, 0.6, 0], armL: [-1.5, 0, 0.7], foreL: [0, 0, 0], armR: [-1.5, 0, -1.15], foreR: [0, 0, 2.35] }
const NOCK: Pose = { ...DRAWN, armR: [-1.35, 0, 0.35], foreR: [0, 0, 0.5] }
const LOOSED: Pose = { ...DRAWN, armR: [-1.4, 0, -1.5], foreR: [0, 0, 1.3] }
const SHOT: Move = { time: 0.64, hit: 0.36, damage: 12, arc: 0, tilt: 0, reverse: false, keys: [[0, NOCK], [0.1, NOCK], [0.32, DRAWN], [0.36, DRAWN], [0.44, LOOSED], [0.64, LOOSED]] }
const PIERCE = { time: 1.05, hit: 0.7, keys: [[0, NOCK], [0.12, NOCK], [0.5, DRAWN], [0.7, DRAWN], [0.78, LOOSED], [1.05, LOOSED]] as [number, Pose][] }
const GATHERED: Pose = { ...STANCE, chest: [-0.08, -0.45, 0], armR: [-0.35, 0, -0.5], foreR: [-1.3, 0, 0], hand: [0.4, 0, 0], armL: [-1.1, 0, 0.1], foreL: [-0.7, 0, 0] }
const THRUST: Pose = { ...STANCE, chest: [0.15, 0.4, 0], armR: [-1.3, 0, 0.25], foreR: [-0.1, 0, 0], hand: [1.4, 0, 0], armL: [0.4, 0, 0.5], foreL: [-0.6, 0, 0] }
const BOLT: Move = { time: 0.66, hit: 0.3, damage: 12, arc: 0, tilt: 0, reverse: false, keys: [[0, GATHERED], [0.18, GATHERED], [0.3, THRUST], [0.66, THRUST]] }
/** Golpes de cada tipo de arma. Quem tem `shot` atira em vez de cortar. */
const KITS: Record<Arm, { combo: Move[]; heavy: { time: number; hit: number; keys: [number, Pose][] }; shot?: { range: number; speed: number; blast: number } }> = {
  blade: { combo: COMBO, heavy: HEAVY },
  katana: { combo: COMBO, heavy: HEAVY },
  bow: { combo: [SHOT, SHOT, SHOT], heavy: PIERCE, shot: { range: 15, speed: 30, blast: 0 } },
  staff: { combo: [BOLT, BOLT, BOLT], heavy: HEAVY, shot: { range: 13, speed: 18, blast: 2.6 } },
}
const ANSWER_TIME = 3
const GUARD: Pose = { ...STANCE, chest: [0.12, 0.25, 0], head: [0, -0.2, 0], armR: [-1.15, 0.35, 0.1], foreR: [-1.05, 0, 0], hand: [-0.2, 0, 1.15], armL: [-1.05, -0.3, 0], foreL: [-1.25, 0, 0], y: -0.12 }
const GATHER: Pose = { hips: [0.35, 0, 0], chest: [0.5, 0, 0], armR: [-1.1, 0.3, 0], foreR: [-0.3, 0, 0], armL: [-1.2, -0.3, 0], foreL: [-0.3, 0, 0], thighL: [-1.5, 0, 0.1], shinL: [1.7, 0, 0], thighR: [0.1, 0, -0.1], shinR: [1.6, 0, 0], footR: [0.4, 0, 0], y: -0.4 }
const MINING = { time: 1.15, hits: [0.42, 0.92], keys: [0, 0.5].flatMap((t): [number, Pose][] => [
  [t + 0.22, { ...STANCE, chest: [-0.2, -0.3, 0], armR: [-2.6, 0, -0.1], foreR: [-1, 0, 0], hand: [0.3, 0, 0], armL: [-2.2, 0, -0.1], foreL: [-1.1, 0, 0] }],
  [t + 0.42, { ...STANCE, chest: [0.5, 0.1, 0], armR: [-1, 0, 0.1], foreR: [-0.1, 0, 0], hand: [1.1, 0, 0], armL: [-0.9, 0, -0.2], foreL: [-0.4, 0, 0], y: -0.16 }],
]) }
/** Com escudo: o antebraço sobe e gira para pôr o escudo na frente do peito. */
const SHIELD_GUARD: Pose = { ...GUARD, armL: [-0.6, -0.25, 0], foreL: [-2.15, 1.5, 0] }
const CAST: Pose = { ...STANCE, chest: [-0.12, 0.35, 0], armR: [-0.4, 0, -0.5], foreR: [-1.2, 0, 0], hand: [-0.6, 0, 0], armL: [-1.7, 0, 0.1], foreL: [-0.7, 0, 0], head: [-0.05, -0.2, 0] }
const FLINCH: Pose = { ...STANCE, chest: [-0.35, 0.3, 0], head: [0.3, 0, 0], armR: [0.3, 0, -0.7], foreR: [-0.7, 0, 0], armL: [0.2, 0, 0.7], foreL: [-0.8, 0, 0] }
const FALLEN: Pose = { hips: [-1.45, 0, 0], head: [0.2, 0.5, 0], armR: [0, 0, -1.1], armL: [0, 0, 1.2], thighR: [-0.1, 0, -0.2], thighL: [-0.4, 0, 0.15], shinL: [0.7, 0, 0], y: -0.74 }
const TUCK: Pose = { chest: [0.9, 0, 0], head: [0.6, 0, 0], armR: [-1.1, 0, 0], foreR: [-1.6, 0, 0], armL: [-1.1, 0, 0], foreL: [-1.6, 0, 0], thighR: [-1.9, 0, 0], thighL: [-1.9, 0, 0], shinR: [2.1, 0, 0], shinL: [2.1, 0, 0], y: -0.42 }

const COST = { dodge: 22, breath: 9, heavy: 26 }
/** Custo da Runa da Raiz: o golpe pesado inteiro anda mais devagar. */
const ROOT_PACE = 0.75
export const ESSENCE_COOLDOWN = 6
const PULSE = 0.18
const WARD = { time: 6, damage: 0.6 }
const DODGE_TIME = 0.52

type Mode = 'free' | 'attack' | 'heavy' | 'dodge' | 'hurt' | 'cast' | 'gather' | 'dead'

export class Player {
  readonly body: Hero
  readonly position: THREE.Vector3
  yaw = Math.PI
  mode: Mode = 'free'
  stamina = 100
  essence = 100
  essenceWait = 0
  primed = 0
  /** Segundos restantes da Pele de Pedra. */
  ward = 0
  /** Segundos em que a próxima esquiva sai mais barata (Anel do Segundo Fôlego). */
  breath = 0
  /** Segundos com os pés presos na seiva. A esquiva sai dela sem perder passo. */
  mired = 0
  /** Segundos em que o próximo golpe do Samurai sai mais forte. */
  answer = 0
  guarding = false
  walking = false
  speed = 0
  /** Segundos desde o último golpe dado ou levado; decide a cura natural. */
  calm = 99
  onStrike: (strike: Strike) => void = () => {}
  onDeath: () => void = () => {}
  onGathered: () => void = () => {}
  private velocity = new THREE.Vector3()
  private clock = 0
  private phase = 0
  private combo = 0
  private struck = false
  private buffered = false
  private guardFor = 0
  private tired = 0
  private dodgeDirection = new THREE.Vector3()
  private flame: THREE.Mesh
  private vein: THREE.Mesh
  private runeMark: THREE.Mesh
  private pick = pickaxe()
  private equipped = ''
  private shots: Shot[] = []
  private mining = false
  private chips = 0
  /** Alvo que a mira escolheu para o próximo tiro. */
  private mark?: Target
  private readonly state: GameState
  private readonly effects: Effects
  private readonly camera: OrbitCamera

  constructor(state: GameState, effects: Effects, camera: OrbitCamera) {
    this.state = state
    this.body = new Hero(state.body, 'sword', state)
    this.effects = effects
    this.camera = camera
    this.position = new THREE.Vector3(state.position.x, 0, state.position.z)
    resolve(this.position, 0.35)
    this.position.y = height(this.position.x, this.position.z)
    this.flame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.86), glow(0xff7a2a, 2.2))
    this.flame.position.set(0, 0, 0.58)
    this.flame.visible = false
    this.body.grip.add(this.flame, this.pick)
    // Veio da Espada de Pedraluz, por cima da mesma lâmina.
    this.vein = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.74), glow(0xb48bff, 1.25))
    this.vein.position.set(0, 0, 0.56)
    this.runeMark = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), glow(0x7dffb0, 1.6))
    this.runeMark.position.set(0, 0, 0.14)
    this.runeMark.scale.set(1.5, 1.2, 1)
    this.body.grip.add(this.vein, this.runeMark)
  }

  /** Uma Essência ativa em volta do jogador: lâmina acesa ou pele de pedra. */
  get charged(): boolean {
    return this.primed > 0 || this.ward > 0 || this.answer > 0
  }
  private get role(): Class {
    return CLASSES[this.state.class]
  }
  private get kit() {
    return KITS[this.role.arm]
  }
  get dodgeCost(): number {
    return this.breath > 0 ? COST.breath : COST.dodge
  }

  get forward(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw))
  }
  private enter(mode: Mode): void {
    this.mode = mode
    this.clock = 0
    this.struck = false
    this.body.blend.spin = 0
  }
  private spend(amount: number): boolean {
    if (this.stamina < amount) return false
    this.stamina -= amount
    this.tired = 0.7
    return true
  }
  /** `mining` troca a espada pela picareta e bate duas vezes na pedra. */
  gather(mining = false): void {
    if (this.mode !== 'free') return
    this.mining = mining
    this.chips = 0
    this.enter('gather')
  }
  face(point: Point): void {
    this.yaw = Math.atan2(point.x - this.position.x, point.z - this.position.z)
  }

  /** Vira para o inimigo mais próximo à mão; sem ninguém, para onde o jogador aponta. */
  private aim(wish: THREE.Vector3, targets: Target[]): void {
    this.mark = undefined
    const { shot } = this.kit
    if (shot) {
      // Quem atira mira com a câmera: vale mais estar perto do centro dela do que perto do jogador.
      let score = Infinity
      for (const target of targets) {
        const [dx, dz] = [target.position.x - this.position.x, target.position.z - this.position.z]
        const distance = Math.hypot(dx, dz) - target.radius
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - this.camera.yaw), Math.cos(Math.atan2(dx, dz) - this.camera.yaw)))
        if (!target.alive || distance > shot.range || (off > 0.6 && distance > 3)) continue
        if (distance + off * 14 < score) [score, this.mark] = [distance + off * 14, target]
      }
      if (this.mark) this.face(this.mark.position)
      else this.yaw = this.camera.yaw
      return
    }
    let best = 3.8
    let chosen: Target | undefined
    for (const target of targets) {
      const distance = target.position.distanceTo(this.position) - target.radius
      if (target.alive && distance < best) [best, chosen] = [distance, target]
    }
    if (chosen) this.face(chosen.position)
    else if (wish.lengthSq()) this.yaw = Math.atan2(wish.x, wish.z)
  }

  update(dt: number, time: number, input: Input, targets: Target[]): void {
    const { state } = this
    const { role, kit } = this
    this.clock += dt * (this.mode === 'heavy' && state.rune === 'root' ? ROOT_PACE : 1) * (this.mode === 'attack' || this.mode === 'heavy' ? role.pace * bladeOf(state).pace : 1)
    this.calm += dt
    this.breath = Math.max(0, this.breath - dt)
    this.tired -= dt
    this.essenceWait = Math.max(0, this.essenceWait - dt * (role.focus ?? 1))
    this.answer = Math.max(0, this.answer - dt)
    this.primed = Math.max(0, this.primed - dt)
    this.ward = Math.max(0, this.ward - dt)
    this.mired = Math.max(0, this.mired - dt)
    if (this.tired <= 0) this.stamina = Math.min(100, this.stamina + 26 * dt)
    this.essence = Math.min(100, this.essence + 4 * dt * (role.focus ?? 1))
    if (this.calm > 6 && this.mode !== 'dead') state.hp = Math.min(maxHp(state), state.hp + maxHp(state) * 0.05 * dt)

    const [f, s] = [Number(input.held('forward')) - Number(input.held('back')), Number(input.held('left')) - Number(input.held('right'))]
    const wish = new THREE.Vector3(Math.sin(this.camera.yaw) * f + Math.cos(this.camera.yaw) * s, 0, Math.cos(this.camera.yaw) * f - Math.sin(this.camera.yaw) * s)
    if (wish.lengthSq()) wish.normalize()
    if (input.pressed('walk')) this.walking = !this.walking

    if (input.pressed('attack')) this.buffered = true
    const canCancel = this.mode === 'free' || (this.mode === 'attack' && this.struck)
    if (canCancel && input.pressed('dodge') && this.spend(this.dodgeCost)) {
      this.breath = 0
      this.enter('dodge')
      this.dodgeDirection.copy(wish.lengthSq() ? wish : this.forward)
      this.yaw = Math.atan2(this.dodgeDirection.x, this.dodgeDirection.z)
      this.effects.burst(this.position.clone().setY(this.position.y + 0.1), 0xd9c39a, 8, { speed: 2, size: 0.09, gravity: 2, bright: 0.9 })
      sound.dodge()
    } else if (this.mode === 'free') {
      if (input.pressed('heavy') && this.spend(COST.heavy)) {
        this.aim(wish, targets)
        this.enter('heavy')
      } else if (input.pressed('essence') && this.essenceWait === 0 && this.essence >= WEAPONS[state.weapon].essence) {
        this.essence -= WEAPONS[state.weapon].essence
        this.essenceWait = ESSENCE_COOLDOWN
        this.enter('cast')
        if (state.essence === 'flame') sound.flame()
        else sound.pick()
      } else if (this.buffered) this.swing(0, wish, targets)
    }
    this.guarding = this.mode === 'free' && input.held('block') && this.stamina > 0
    this.guardFor = this.guarding ? this.guardFor + dt : 0

    let targetSpeed = 0
    let turn = 13
    let pose: Pose | undefined
    let snappy = 16
    if (this.mode === 'free') {
      if (wish.lengthSq()) {
        const sprint = input.held('sprint') && this.stamina > 1 && !this.guarding
        targetSpeed = (this.guarding ? 1.9 : this.walking ? 1.9 : sprint ? 7.6 : 4.9) * role.move * (this.mired > 0 ? 0.45 : 1)
      }
      if (this.guarding) pose = role.shield ? SHIELD_GUARD : GUARD
    } else if (this.mode === 'attack' || this.mode === 'heavy') {
      const heavy = this.mode === 'heavy'
      const move = heavy ? kit.heavy : kit.combo[this.combo]
      pose = sample(move.keys, this.clock)
      snappy = 34
      if (kit.shot && !this.struck) {
        // Acompanha o alvo até soltar.
        if (this.mark?.alive) this.face(this.mark.position)
      } else if (!this.struck && this.clock > move.hit - 0.05) targetSpeed = heavy ? 3.4 : 2.6
      if (!this.struck && this.clock >= move.hit) {
        this.struck = true
        this.strike(heavy)
      }
      if (this.clock >= move.time) {
        const next = this.combo + 1
        if (!heavy && this.buffered && next < kit.combo.length) this.swing(next, wish, targets)
        else this.enter('free')
      }
    } else if (this.mode === 'dodge') {
      const t = this.clock / DODGE_TIME
      this.velocity.copy(this.dodgeDirection).multiplyScalar(9.6 * (1 - smoothstep(0.45, 1, t)) + 1)
      pose = t < 0.78 ? TUCK : undefined
      snappy = 24
      this.body.blend.spin = smoothstep(0, 0.86, t) * Math.PI * 2
      if (t >= 1) this.enter('free')
    } else if (this.mode === 'cast') {
      pose = CAST
      const at = this.body.grip.getWorldPosition(new THREE.Vector3())
      const { color } = ESSENCES[state.essence]
      if (Math.random() < dt * 60) this.effects.burst(at, color, 1, { speed: 1, gravity: -3, size: 0.07, bright: 2 })
      if (this.clock > 0.45) {
        if (state.essence === 'flame') this.primed = 8
        else if (state.essence === 'stone') this.ward = WARD.time
        else state.hp = Math.min(maxHp(state), state.hp + maxHp(state) * PULSE)
        this.effects.ring(this.position, 1.5, color)
        this.effects.burst(state.essence === 'flame' ? at : this.position.clone().setY(this.position.y + 1), color, 16, { speed: 2.4, gravity: -2, bright: 2.2 })
        this.enter('free')
      }
    } else if (this.mode === 'gather' && this.mining) {
      pose = sample(MINING.keys, this.clock)
      snappy = 26
      if (this.clock >= MINING.hits[this.chips]) {
        this.chips++
        sound.mine()
        this.camera.kick(0.25)
        this.effects.burst(this.position.clone().addScaledVector(this.forward, 1.1).setY(this.position.y + 0.8), 0xffd9a0, 10, { speed: 2.6, size: 0.06, bright: 1.8 })
        if (this.chips === MINING.hits.length) this.onGathered()
      }
      if (this.clock > MINING.time) this.enter('free')
    } else if (this.mode === 'gather') {
      pose = GATHER
      if (this.clock > 0.6 && !this.struck) {
        this.struck = true
        this.onGathered()
      }
      if (this.clock > 0.75) this.enter('free')
    } else if (this.mode === 'hurt') {
      pose = FLINCH
      snappy = 26
      if (this.clock > 0.34) this.enter('free')
    } else {
      pose = FALLEN
      snappy = 7
    }
    this.buffered = this.buffered && this.mode === 'attack'

    if (this.mode !== 'dodge') {
      const direction = this.mode === 'free' ? wish : this.forward
      const goal = direction.clone().multiplyScalar(targetSpeed)
      const rate = this.mode === 'hurt' ? 5 : goal.lengthSq() ? 12 : 15
      this.velocity.lerp(goal, 1 - Math.exp(-rate * dt))
      if (this.mode === 'free' && wish.lengthSq()) {
        const wanted = this.guarding ? this.camera.yaw : Math.atan2(wish.x, wish.z)
        const delta = Math.atan2(Math.sin(wanted - this.yaw), Math.cos(wanted - this.yaw))
        this.yaw += delta * (1 - Math.exp(-turn * dt))
      }
    }
    const before = this.position.clone()
    this.position.addScaledVector(this.velocity, dt)
    resolve(this.position, 0.35)
    this.position.y = height(this.position.x, this.position.z)
    // A passada usa a distância real: empurrando uma parede, as pernas param.
    const moved = Math.hypot(this.position.x - before.x, this.position.z - before.z)
    this.speed += (moved / Math.max(dt, 1e-4) - this.speed) * (1 - Math.exp(-18 * dt))
    if (this.mode === 'free' && this.speed > 6 && input.held('sprint')) {
      this.stamina = Math.max(0, this.stamina - 9 * dt)
      this.tired = 0.4
    }
    const step = (moved / strideLength(this.speed)) * Math.PI * 2
    if (this.mode === 'free' && Math.floor((this.phase + step) / Math.PI) > Math.floor(this.phase / Math.PI) && this.speed > 1) sound.step()
    this.phase += step

    const base = locomotion(this.phase, this.speed, time, true)
    const legs = this.guarding && this.speed > 0.3 ? { thighL: base.thighL, thighR: base.thighR, shinL: base.shinL, shinR: base.shinR, y: base.y } : {}
    this.body.apply(pose ? { ...pose, ...legs } : base, dt, snappy)
    this.body.group.position.copy(this.position)
    this.body.group.rotation.y = this.yaw
    this.body.draw((this.mode === 'attack' || this.mode === 'heavy') && !this.struck ? smoothstep(0.1, (this.mode === 'heavy' ? kit.heavy : kit.combo[0]).hit - 0.05, this.clock) : 0)
    this.fly(dt, targets)
    this.flame.visible = this.primed > 0 && !kit.shot
    this.pick.visible = this.mining && this.mode === 'gather'
    const wood = training(state)
    const held = `${state.weapon} ${wood} ${state.blade}`
    if (this.equipped !== held) {
      this.body.hold(role.arm, state.weapon, state.body === 'samurai', wood)
      if (state.class === 'vanguarda') this.body.weapon.scale.multiplyScalar(BIG_BLADE)
      if (role.arm === 'katana') this.body.weapon.scale.z = bladeOf(state).length
      this.equipped = held
    }
    this.body.weapon.visible = !this.pick.visible
    this.vein.visible = state.weapon === 'pedraluz' && !kit.shot && !this.pick.visible
    this.runeMark.visible = !!state.rune && role.arm !== 'bow' && !this.pick.visible
    if (this.ward > 0 && Math.random() < dt * 14) this.effects.burst(this.position.clone().setY(this.position.y + 0.3 + Math.random()), ESSENCES.stone.color, 1, { speed: 0.9, size: 0.07, bright: 1.3 })
    if (this.primed > 0) {
      this.flame.scale.set(1 + Math.random() * 0.8, 0.8 + Math.random() * 0.5, 1)
      if (Math.random() < dt * 26) this.effects.burst(this.flame.getWorldPosition(new THREE.Vector3()), 0xff8a3a, 1, { speed: 0.7, gravity: -2.5, size: 0.05, bright: 2 })
    }
  }

  private swing(index: number, wish: THREE.Vector3, targets: Target[]): void {
    this.buffered = false
    this.combo = index
    this.aim(wish, targets)
    this.enter('attack')
  }

  private strike(heavy: boolean): void {
    const { role, kit } = this
    const move = kit.combo[this.combo]
    const answer = this.answer > 0 ? role.answer ?? 1 : 1
    this.answer = 0
    const flame = this.primed > 0
    this.primed = 0
    this.calm = 0
    const at = this.position.clone().add(new THREE.Vector3(0, 1.05, 0))
    const color = flame ? 0xff8a3a : answer > 1 ? 0xffd76a : 0xbfe6ff
    if (kit.shot) {
      this.camera.kick(heavy ? 0.4 : 0.12)
      if (heavy) sound.heavy()
      else sound.swing()
    } else if (heavy) {
      this.effects.slash(at, this.yaw, { tilt: 1.5, reach: 2.3, reverse: true, color, life: 0.3 })
      const front = this.position.clone().addScaledVector(this.forward, 1.7)
      this.effects.ring(front, 1.5, flame ? 0xff8a3a : 0xffe2a8, 0.4)
      this.camera.kick(0.7)
      sound.heavy()
    } else {
      this.effects.slash(at, this.yaw, { tilt: move.tilt, reverse: move.reverse, color, reach: 1.85 })
      sound.swing()
    }
    const power = (1 + (this.state.level - 1) * 0.08) * WEAPONS[this.state.weapon].power * vowEffect(this.state).power * bladeOf(this.state).power
    const damage = answer * ((heavy ? 32 * role.heavy : move.damage * role.light) + (flame ? 18 : 0)) * power * (0.92 + Math.random() * 0.16)
    const strike: Strike = { damage: Math.round(damage), reach: (heavy ? 2.6 : 2.15) + bladeOf(this.state).reach, arc: heavy ? 1 : move.arc, heavy, flame, root: heavy && this.state.rune === 'root', finisher: !heavy && this.combo === this.kit.combo.length - 1 }
    if (kit.shot) this.shoot(strike, kit.shot)
    else this.onStrike(strike)
  }

  private shoot(strike: Strike, { range, blast }: { range: number; blast: number }): void {
    const { weapon } = this.state
    const color = strike.flame ? 0xff8a3a : weaponTint(weapon)
    const mesh = this.role.arm === 'bow' ? arrow(weapon) : new THREE.Mesh(new THREE.IcosahedronGeometry(strike.heavy ? 0.2 : 0.13, 1), glow(color, 1.8))
    const way = this.mark ? Math.hypot(this.mark.position.x - this.position.x, this.mark.position.z - this.position.z) : range
    mesh.rotation.y = this.yaw
    mesh.position.copy(this.position).addScaledVector(this.forward, 0.5).setY(this.position.y + 1.2)
    this.effects.group.add(mesh)
    this.shots.push({ mesh, from: 1.2, to: this.mark ? 0.7 : 1.1, way, done: 0.5, yaw: this.yaw, strike, hit: new Set(), pierce: this.role.arm === 'bow' && strike.heavy, blast: strike.heavy ? blast : 0, color })
  }

  /** Leva cada tiro adiante. O dano sai por `onStrike`, como o de qualquer golpe. */
  private fly(dt: number, targets: Target[]): void {
    const { shot } = this.kit
    if (!shot) return
    this.shots = this.shots.filter((s) => {
      const p = s.mesh.position
      const [sin, cos] = [Math.sin(s.yaw), Math.cos(s.yaw)]
      let left = Math.min(shot.speed * dt, shot.range + 1 - s.done)
      let ended = false
      // Passos curtos: num quadro lento, a flecha não pula por cima de ninguém.
      while (left > 0 && !ended) {
        const step = Math.min(0.35, left)
        left -= step
        s.done += step
        p.x += sin * step
        p.z += cos * step
        const ground = height(p.x, p.z)
        p.y = ground + s.from + (s.to - s.from) * Math.min(1, s.done / s.way)
        for (const target of targets) {
          if (!target.alive || s.hit.has(target) || Math.hypot(target.position.x - p.x, target.position.z - p.z) > target.radius + 0.25) continue
          s.hit.add(target)
          if (s.blast) {
            ended = true
            break
          }
          this.onStrike({ ...s.strike, at: { x: target.position.x, z: target.position.z }, reach: -target.radius + 0.05 })
          if (!s.pierce) {
            ended = true
            break
          }
        }
        ended ||= blocked(p.x, p.y, p.z, ground, 0) || edgeDistance(p.x, p.z) > 0
      }
      if (this.role.arm === 'staff' || s.strike.flame) this.effects.burst(p, s.color, 1, { speed: 0.5, gravity: 0, size: 0.06, bright: 2 })
      if (!ended && s.done < shot.range + 1) return true
      if (s.blast) {
        this.effects.ring(p, s.blast, s.color, 0.4)
        this.effects.burst(p, s.color, 26, { speed: 4.5, bright: 2 })
        this.onStrike({ ...s.strike, at: { x: p.x, z: p.z }, reach: s.blast })
      } else this.effects.burst(p, s.color, 6, { bright: 1.6 })
      this.drop(s)
      return false
    })
  }
  private drop({ mesh }: Shot): void {
    mesh.removeFromParent()
    mesh.traverse((node) => node instanceof THREE.Mesh && node.geometry.dispose())
  }
  /** Leitura certa do ataque: o Samurai responde mais forte. */
  private read(): void {
    if (!this.role.answer) return
    this.answer = ANSWER_TIME
    this.effects.ring(this.position, 1.2, 0xffd76a)
  }

  /** Recebe um golpe. O resultado diz a quem atacou se houve esquiva ou aparo. */
  receive(damage: number, from: Point): 'dodged' | 'parried' | 'blocked' | 'hit' {
    if (this.mode === 'dead') return 'dodged'
    if (this.mode === 'dodge' && this.clock < DODGE_TIME * 0.72) {
      if (this.state.ring === 'breath' && !this.breath) {
        this.breath = 4
        this.effects.ring(this.position, 1.2, 0xffe08a)
      }
      this.read()
      return 'dodged'
    }
    this.calm = 0
    const toward = Math.atan2(from.x - this.position.x, from.z - this.position.z)
    const facing = Math.cos(toward - this.yaw) > 0.2
    const spark = this.position.clone().add(new THREE.Vector3(Math.sin(toward) * 0.5, 1.15, Math.cos(toward) * 0.5))
    if (this.guarding && facing) {
      const { role } = this
      const parried = this.guardFor < 0.22 * role.parry
      const vow = vowEffect(this.state)
      if (!parried) this.stamina = Math.max(0, this.stamina - damage * 1.6 * role.guard * vow.guard)
      else if (vow.heal) this.state.hp = Math.min(maxHp(this.state), this.state.hp + maxHp(this.state) * vow.heal)
      this.tired = 0.8
      this.effects.burst(spark, parried ? 0xfff0a0 : 0xbfe6ff, parried ? 18 : 9, { bright: 2 })
      this.camera.kick(0.3)
      sound.block()
      if (parried) this.read()
      if (this.stamina > 0) return parried ? 'parried' : 'blocked'
      this.enter('hurt')
      return 'blocked'
    }
    this.state.hp = Math.max(0, this.state.hp - damage * (this.ward > 0 ? WARD.damage : 1))
    this.velocity.set(-Math.sin(toward) * 4.5, 0, -Math.cos(toward) * 4.5)
    this.effects.burst(spark, 0xff6a5a, 10)
    this.camera.kick(0.8)
    sound.hurt()
    this.enter(this.state.hp > 0 ? 'hurt' : 'dead')
    if (this.state.hp <= 0) this.onDeath()
    return 'hit'
  }

  /** Passa por uma porta: outro lugar, mesmo estado. */
  travel(to: Point, yaw: number): void {
    this.shots.forEach((shot) => this.drop(shot))
    this.shots = []
    this.position.set(to.x, height(to.x, to.z), to.z)
    this.velocity.set(0, 0, 0)
    this.yaw = yaw
  }
  revive(at: Point): void {
    this.mired = 0
    this.position.set(at.x, height(at.x, at.z), at.z)
    this.velocity.set(0, 0, 0)
    this.state.hp = maxHp(this.state)
    this.stamina = this.essence = 100
    this.calm = 99
    this.enter('free')
  }
}
