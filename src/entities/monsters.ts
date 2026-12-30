import * as THREE from 'three'
import { Hero, tint } from './hero.ts'
import { defaultLook, type Choice } from '../data/creation.ts'
import { locomotion, strideLength, type Pose } from './poses.ts'
import { CREATURES, type Creature, type CreatureId } from '../data/creatures.ts'
import type { CrimsonEnemyDef } from '../data/crimson-woods.ts'
import { createRootSnare, spawnLeafVolley, tickLeafVolley, tickRootSnares, type LeafProjectile, type RootSnareZone } from '../combat/crimson-attacks.ts'
import type { ItemId } from '../data/items.ts'
import type { Effects } from '../combat/effects.ts'
import { Actor, skin, texture, type ModelName, type TextureName } from '../engine/assets.ts'
import { sound } from '../engine/audio.ts'
import { Sculpt, glow, toon, tube, v } from '../engine/sculpt.ts'
import { resolve } from '../world/colliders.ts'
import { forestBody } from './forest-bodies.ts'
import { GLADE, clamp, height, inGlade, inHaven, inMine, inPond, type Point } from '../world/layout.ts'
import type { Player, Strike, Target } from './player.ts'

export type Mode = 'idle' | 'evade' | 'chase' | 'windup' | 'strike' | 'recover' | 'stagger' | 'return' | 'dead'
export type Frame = { mode: Mode; clock: number; speed: number; dt: number; attack?: CrimsonEnemyDef['attacks'][number] | null }
export type Body = { group: THREE.Group; animate: (frame: Frame) => void; revive?: () => void }

/** Kimono gasto do mestre; o mesmo tom no morador e no duelo. */
export const SENSEI_TINT = 0xa9a29a
/** O mestre é o corpo de Samurai, grisalho e um pouco maior que o aluno. */
export const SENSEI_LOOK: Choice = { gender: 'm', body: 'samurai', class: 'samurai', essence: 'flame', look: { ...defaultLook('samurai'), hair: 5, size: 1.05 } }
/** O golpe acontece aos 0,7 s nos clipes de ataque dos mobs importados. */
const CLIP_HIT = 0.7
/** Raposa de Pedra: segundos até poder saltar de lado outra vez. */
const EVADE_WAIT = 3.4
/** Meio ângulo que a casca do Besouro cobre. */
const SHELL = 1.05
const POOL = { r: 2.5, life: 6 }

let crimsonLeaves: THREE.Material | undefined
/** Folhas recortadas e seiva acesa; a madeira segue com a pele comum. */
const crimsonPart = (sap: THREE.Material) => (part: string): THREE.Material => {
  if (part === 'brilho') return sap
  if (part !== 'folhas') return skin('carmesim.png')
  if (!crimsonLeaves) {
    crimsonLeaves = toon({ map: texture('carmesim.png'), alphaTest: 0.45, side: THREE.DoubleSide })
    crimsonLeaves.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
    }
  }
  return crimsonLeaves
}
const [amber, lava] = [glow(0xffa02a, 2), glow(0xff3a1c, 1.9)]

function animated(kind: CreatureId, model: ModelName, texture: TextureName): Body {
  const { scale, walk, run, windup } = CREATURES[kind]
  const actor = texture === 'carmesim.png' ? new Actor(model, texture, crimsonPart(kind === 'crimson_elder' ? lava : amber)) : new Actor(model, texture)
  actor.group.scale.setScalar(scale)
  let last = 0
  return {
    group: actor.group,
    animate({ mode, clock, speed, dt, attack: move }) {
      if (mode === 'dead') actor.play('Dead', 0.08)
      else if (mode === 'stagger') actor.play('Hit', 0.05)
      else if (mode === 'windup' || mode === 'strike' || mode === 'recover') {
        const attack = actor.play(move === 'sap_pulse' ? 'Attack2' : 'Attack', 0.1)
        attack.timeScale = 0
        if (mode === 'windup') last = Math.min(1, clock / windup) * CLIP_HIT
        else last = Math.min(attack.getClip().duration, last + dt)
        attack.time = last
      } else if (speed < 0.25) {
        const idle = actor.play('Idle', 0.25)
        idle.timeScale = kind === 'hollow' && mode === 'idle' ? 0 : 1
      } else if (speed < (walk + run) / 2) actor.play('Walk').timeScale = speed / (walk * scale)
      else actor.play('Run').timeScale = speed / (run * scale)
      actor.update(dt)
      if (mode === 'dead') actor.group.scale.setScalar(scale * clamp((3.2 - clock) / 0.7, 0.001, 1))
    },
    revive: () => actor.group.scale.setScalar(scale),
  }
}

function dummy(): Body {
  const s = new Sculpt()
  s.add(tube([v(0, -0.3, 0), v(0, 1, 0)], [0.09, 0.08], 7), 0x7b4f32)
  s.add(tube([v(0, 0.75, 0), v(0, 0.95, 0), v(0, 1.25, 0), v(0, 1.45, 0)], [[0.17, 0.14], [0.23, 0.19], [0.27, 0.2], [0.12, 0.11]], 9), 0xe2bd5c)
  s.add(tube([v(-0.62, 1.3, 0), v(0.62, 1.3, 0)], [0.07, 0.07], 7), 0xc99a4a).add(new THREE.IcosahedronGeometry(0.2, 1), 0xeccb74, { at: [0, 1.66, 0] })
  for (const y of [0.92, 1.2]) s.add(new THREE.TorusGeometry(0.235, 0.028, 5, 12), 0x8a5331, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], scale: [1.08, 0.86, 1] })
  s.add(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 14), 0xfff4e0, { at: [0, 1.15, 0.2], rot: [Math.PI / 2, 0, 0] }).add(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), 0xc9503f, { at: [0, 1.15, 0.2], rot: [Math.PI / 2, 0, 0] })
  const tilt = new THREE.Group().add(s.mesh())
  const group = new THREE.Group().add(tilt)
  return {
    group,
    animate({ mode, clock }) {
      tilt.rotation.y = mode === 'windup' ? -1.3 * Math.min(1, clock * 1.6) : mode === 'strike' ? 1.6 : 0
      tilt.rotation.x = mode === 'dead' ? -1.4 * Math.min(1, clock * 4) : mode === 'stagger' ? -Math.sin(clock * 22) * 0.28 * Math.max(0, 1 - clock * 2.6) : 0
    },
  }
}

/** Corpo provisório do Espectro de Cinza: um manto sem pés, com duas brasas no lugar dos olhos. */
function specter(): Body {
  const s = new Sculpt()
  s.add(tube([v(0, 0.25, -0.12), v(0, 0.75, 0), v(0, 1.3, 0.03), v(0, 1.55, 0.02)], [[0.05, 0.05], [0.34, 0.26], [0.27, 0.2], [0.1, 0.09]], 10), 0x6d6a72)
  s.add(new THREE.IcosahedronGeometry(0.23, 1), 0x57545e, { at: [0, 1.72, 0.02], scale: [1, 1.1, 1] })
  for (const side of [-1, 1]) s.add(tube([v(side * 0.24, 1.35, 0), v(side * 0.46, 1.1, 0.18), v(side * 0.42, 0.92, 0.42)], [0.09, 0.06, 0.02], 7), 0x85818b)
  const eyes = new THREE.Group()
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), glow(0xff7a3a, 2.2))
    eye.position.set(side * 0.08, 1.75, 0.22)
    eyes.add(eye)
  }
  const cloak = new THREE.Group().add(s.mesh(), eyes)
  const group = new THREE.Group().add(cloak)
  let time = Math.random() * 6
  return {
    group,
    animate({ mode, clock, dt }) {
      time += dt
      cloak.position.y = 0.12 + Math.sin(time * 2.4) * 0.07
      cloak.rotation.x = mode === 'windup' ? -0.35 * Math.min(1, clock * 2) : mode === 'strike' ? 0.5 : mode === 'stagger' ? -0.4 : 0
      cloak.scale.setScalar(mode === 'dead' ? Math.max(0.001, 1 - clock * 1.4) : 1)
    },
    revive: () => cloak.scale.setScalar(1),
  }
}

/** Daiki no duelo: o corpo de Samurai com a bokken, movido pelas mesmas poses do jogador. */
function sensei(): Body {
  const hero = new Hero('samurai', 'sword', SENSEI_LOOK)
  hero.hold('katana', 'travel', true, true)
  tint(hero.group, SENSEI_TINT)
  const raised: Pose = { chest: [-0.1, -0.5, 0], armR: [-2.6, 0, -0.2], foreR: [-0.9, 0, 0], hand: [0.3, 0, 0], armL: [-1.4, 0, 0], foreL: [-1, 0, 0] }
  const cut: Pose = { chest: [0.45, 0.4, 0], armR: [-1, 0, 0.2], foreR: [-0.1, 0, 0], hand: [1.2, 0, 0], armL: [-0.6, 0, 0.3], foreL: [-0.4, 0, 0], y: -0.12 }
  const knee: Pose = { chest: [0.45, 0, 0], head: [0.4, 0, 0], armR: [-0.4, 0, -0.3], armL: [-0.3, 0, 0.3], thighL: [-1.5, 0, 0.1], shinL: [1.7, 0, 0], thighR: [0.1, 0, -0.1], shinR: [1.6, 0, 0], y: -0.42 }
  let phase = 0
  let time = 0
  return {
    group: hero.group,
    animate({ mode, speed, dt }) {
      time += dt
      phase += (dt * speed * Math.PI * 2) / strideLength(speed || 1)
      const pose = mode === 'dead' ? knee : mode === 'windup' ? raised : mode === 'strike' || mode === 'recover' ? cut : locomotion(phase, speed, time, true)
      hero.apply(pose, dt, mode === 'strike' ? 34 : 12)
    },
  }
}

type Shot = { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; damage: number; from: Point }
export type Hooks = {
  effects: Effects
  damaged: (at: THREE.Vector3, amount: number, strong: boolean) => void
  note: (at: THREE.Vector3, text: string) => void
  pool: (at: Point) => void
  defended?: (monster: Monster) => void
  evaded?: (monster: Monster) => void
  finished?: (monster: Monster) => void
  killed: (monster: Monster, drops: ItemId[], gold: number) => void
  leaves: (origin: THREE.Vector3, yaw: number, damage: number) => void
  rootSnare: (origin: Point, yaw: number, damage: number) => void
}

export class Monster implements Target {
  readonly kind: CreatureId
  readonly stats: Creature
  readonly body: Body
  readonly position: THREE.Vector3
  readonly radius: number
  hp: number
  mode: Mode = 'idle'
  private readonly home: Point
  private yaw: number
  private clock = Math.random() * 2
  private idleWait = 2.5 + Math.random() * 4
  private speed = 0
  private wander: Point
  private burn = 0
  private burnTick = 0
  private burnDps = 4
  private rooted = 0
  private marked = 0
  private staggerTime = 0.55
  private revealed = false
  private hitPlayer = false
  private hidden = false
  gate?: () => boolean
  private evadeWait = 0
  private pending = 0
  private skipped = 0
  private side = 1
  private provoked = false
  private cancel: () => void = () => {}
  private crimsonAttack: CrimsonEnemyDef['attacks'][number] | null = null
  private attackCount = 0
  private readonly hooks: Hooks

  constructor(kind: CreatureId, home: Point, hooks: Hooks, yaw = Math.random() * 6) {
    this.kind = kind
    this.stats = CREATURES[kind]
    this.home = home
    this.hooks = hooks
    this.yaw = yaw
    this.wander = home
    this.radius = CREATURES[kind].radius
    this.hp = CREATURES[kind].hp
    this.body = ['dummy', 'sentinel', 'striker', 'mark'].includes(kind) ? dummy() : kind === 'specter' ? specter() : kind === 'sensei' ? sensei() : this.stats.model ? animated(kind, this.stats.model, this.stats.texture!) : forestBody(kind)
    this.position = new THREE.Vector3(home.x, height(home.x, home.z), home.z)
  }

  get alive(): boolean {
    return this.mode !== 'dead' && !this.hidden
  }
  private get target(): boolean {
    return this.kind === 'dummy' || this.kind === 'mark'
  }
  get onstage(): boolean {
    return !this.hidden
  }
  get engaged(): boolean {
    return this.alive && !['idle', 'return'].includes(this.mode) && !this.target
  }
  private enter(mode: Mode): void {
    if (this.mode === 'windup' && mode !== 'strike') this.cancel()
    this.mode = mode
    this.clock = 0
  }

  private get pace(): number {
    return this.rooted > 0 ? 0.35 : 1
  }

  /** Devolve falso quando o golpe passou no vazio. */
  hurt(damage: number, strike: Strike, from: Point): boolean {
    if (!this.alive) return false
    const { heavy, flame, root, rootSec, burnDps, burnSec, markSec, markedBonus, ignoreGuard, highHpMult, lowHpMult, stagger, finisher, firstHitCrit } = strike
    if (this.kind === 'sentinel' || this.kind === 'striker') return false
    if (this.kind === 'mark') {
      this.hooks.effects.burst(this.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xfff0c0, 9, { bright: 1.9 })
      this.enter('stagger')
      if (finisher) this.hooks.finished?.(this)
      return true
    }
    const at = this.position.clone().add(new THREE.Vector3(0, 1.1, 0))
    const ready = this.mode === 'idle' || this.mode === 'chase'
    if (this.stats.trait === 'evade' && ready && this.evadeWait <= 0) {
      this.evadeWait = EVADE_WAIT
      this.side = Math.random() < 0.5 ? -1 : 1
      this.yaw = Math.atan2(from.x - this.position.x, from.z - this.position.z)
      this.hooks.note(at, 'esquivou')
      this.enter('evade')
      sound.dodge()
      return false
    }
    const fire = flame || !!burnDps
    const weak = fire && this.stats.weak === 'fire'
    if (weak) {
      damage = Math.round(damage * 1.6)
      this.hooks.note(at.clone().setY(at.y + 0.5), 'fraco a fogo')
    }
    if (this.stats.trait === 'guard' && this.shielded(from) && !heavy && !ignoreGuard && !weak) {
      damage = Math.max(1, Math.round(damage * 0.2))
      this.hooks.note(at.clone().setY(at.y + 0.5), 'casca')
      sound.block()
    }
    let crit = false
    if (firstHitCrit && !firstHitCrit.has(this)) {
      firstHitCrit.add(this)
      damage = Math.round(damage * 1.8)
      crit = true
    }
    if (this.marked > 0) damage = Math.round(damage * (markedBonus ?? 1.25))
    if (highHpMult && this.hp / this.stats.hp >= highHpMult.threshold) damage = Math.round(damage * highHpMult.mult)
    if (lowHpMult && this.hp / this.stats.hp <= lowHpMult.threshold) damage = Math.round(damage * lowHpMult.mult)

    this.provoked = true
    this.hp -= damage
    this.hooks.damaged(at, damage, heavy || flame || !!burnDps || crit)
    this.hooks.effects.burst(at, flame || burnDps ? 0xff8a3a : crit ? 0xffe08a : 0xfff0c0, flame || crit ? 18 : 9, { bright: 1.9 })
    if (flame || (burnDps && burnSec)) {
      this.burn = Math.max(this.burn, burnSec ?? 3)
      this.burnDps = Math.max(this.burnDps, (burnDps ?? 4) * (weak ? 2 : 1))
      if (this.burnTick <= 0) this.burnTick = 1
    }
    if (markSec) this.marked = Math.max(this.marked, markSec)
    if (this.hp <= 0) {
      this.die()
      return true
    }
    if (root) this.applyRoot(rootSec ?? 3.5)
    if (this.kind !== 'dummy') {
      const away = Math.atan2(this.position.x - from.x, this.position.z - from.z)
      const push = heavy ? 0.9 : 0.25
      this.position.x += Math.sin(away) * push
      this.position.z += Math.cos(away) * push
    }
    if (heavy || stagger || (!['windup', 'strike'].includes(this.mode) && !(this.stats.trait === 'guard' && this.shielded(from) && !ignoreGuard))) this.stagger(0)
    return true
  }

  private shielded(from: Point): boolean {
    if (this.mode === 'recover' || this.mode === 'stagger') return false
    const off = Math.atan2(from.x - this.position.x, from.z - this.position.z) - this.yaw
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < SHELL
  }
  applyRoot(sec: number): void {
    if (!this.alive) return
    this.rooted = Math.max(this.rooted, sec)
    this.hooks.effects.roots(this.position, this.radius + 0.25, sec)
  }
  stagger(extra = 0): void {
    if (!this.alive) return
    this.staggerTime = 0.55 + extra
    this.enter('stagger')
  }
  private die(): void {
    this.enter('dead')
    this.burn = 0
    this.burnDps = 4
    this.marked = 0
    this.revealed = false
    this.staggerTime = 0.55
    this.hooks.effects.burst(this.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x9fe8d0, 22, { speed: 2.4, gravity: -1.2, life: 0.9, bright: 1.5 })
    const [minGold, maxGold] = this.stats.goldRange ?? [0, 0]
    this.hooks.killed(this, this.stats.drops.filter((d) => Math.random() < d.chance).map((d) => d.item), minGold + Math.floor(Math.random() * (maxGold - minGold + 1)))
  }

  private move(to: Point, speed: number, dt: number, keepFacing = false): void {
    const angle = Math.atan2(to.x - this.position.x, to.z - this.position.z)
    if (!keepFacing) this.turn(angle, this.stats.trait === 'guard' ? 1.7 : 8, dt)
    this.speed += (speed * this.pace - this.speed) * (1 - Math.exp(-6 * dt))
    const heading = keepFacing ? angle : this.yaw
    this.position.x += Math.sin(heading) * this.speed * dt
    this.position.z += Math.cos(heading) * this.speed * dt
  }
  private turn(angle: number, rate: number, dt: number): void {
    this.yaw += Math.atan2(Math.sin(angle - this.yaw), Math.cos(angle - this.yaw)) * (1 - Math.exp(-rate * dt))
  }

  private offstage(present: (event: string) => boolean): boolean {
    const { prologue } = this.stats
    if (!prologue && !this.gate) return false
    const off = !(this.gate ? this.gate() : present(prologue!)) && !(this.mode === 'dead' && this.clock < 3.2)
    if (off && !this.hidden) {
      this.cancel()
      this.mode = 'idle'
    } else if (!off && this.hidden) this.respawn()
    this.hidden = off
    if (off) this.body.group.visible = false
    return off
  }

  update(dt: number, player: Player, shots: Shot[], scene: THREE.Object3D, present: (event: string) => boolean): void {
    if (this.offstage(present)) return
    const { stats } = this
    const { trait } = stats
    this.clock += dt
    this.evadeWait -= dt
    this.rooted -= dt
    this.marked = Math.max(0, this.marked - dt)
    const distance = Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z)
    this.body.group.visible = distance < 95 && inMine(this.position.x) === inMine(player.position.x) && !(this.mode === 'dead' && this.clock > 3.2)

    if (this.kind === 'hollow' && this.mode === 'idle' && player.revealHollowRadius > 0 && distance < player.revealHollowRadius) {
      if (!this.revealed) {
        this.revealed = true
        this.hooks.note(this.position.clone().setY(this.position.y + 1.8), 'exposto')
      }
      if (Math.random() < dt * 4) this.hooks.effects.burst(this.position.clone().setY(this.position.y + 0.8), 0x59c4ff, 1, { speed: 0.6, gravity: -1, size: 0.06, bright: 1.8 })
    }

    if (this.mode === 'dead') {
      const wait = this.kind === 'dummy' ? 4 : 50
      if (this.clock > wait && (this.kind === 'dummy' || distance > 26)) this.respawn()
    } else if (this.burn > 0) {
      this.burn -= dt
      this.burnTick -= dt
      if (this.burnTick <= 0) {
        this.burnTick = 1
        this.hp -= this.burnDps
        const at = this.position.clone().add(new THREE.Vector3(0, 1, 0))
        this.hooks.damaged(at, this.burnDps, false)
        this.hooks.effects.burst(at, 0xff8a3a, 6, { gravity: -2, bright: 2 })
        if (this.hp <= 0) this.die()
      }
    }

    if (trait === 'mud' && this.alive && this.hp < stats.hp && inPond(this.position.x, this.position.z)) {
      this.hp = Math.min(stats.hp, this.hp + 5 * dt)
      if (Math.random() < dt * 6) this.hooks.effects.burst(this.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0x7fd8e6, 1, { speed: 1, gravity: -2, bright: 1.4 })
    }
    const angle = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z)
    const safe = player.mode === 'dead' || (!stats.prologue && inHaven(player.position.x, player.position.z))
    const fromHome = Math.hypot(this.position.x - this.home.x, this.position.z - this.home.z)
    if (this.target) {
      if (this.mode === 'stagger' && this.clock > 0.5) this.enter('idle')
    } else if (this.mode === 'idle') {
      if (!safe && distance < stats.sight) this.enter('chase')
      else if (this.kind !== 'hollow' && trait !== 'mud') {
        const reached = Math.hypot(this.wander.x - this.position.x, this.wander.z - this.position.z) < 0.8
        if (reached || this.clock > 11) {
          const a = Math.random() * 6.28
          this.wander = { x: this.home.x + Math.cos(a) * 12 * Math.random(), z: this.home.z + Math.sin(a) * 12 * Math.random() }
          this.idleWait = 2.5 + Math.random() * 4
          this.clock = 0
        }
        if (this.clock > this.idleWait) this.move(this.wander, 1.3, dt)
        else this.speed *= 0.9
      }
    } else if (this.mode === 'chase') {
      if (safe || fromHome > (stats.leash ?? 30) || distance > Math.max(stats.sight * 2.2, this.provoked ? 20 : 0)) this.enter('return')
      else if (trait === 'skittish' && !this.provoked && this.clock < 3.2) {
        if (distance < 11) this.move({ x: this.position.x * 2 - player.position.x, z: this.position.z * 2 - player.position.z }, stats.speed, dt)
        else this.speed *= 0.85
      } else if (stats.style === 'ranged' && distance < 5) {
        this.move({ x: this.position.x * 2 - player.position.x, z: this.position.z * 2 - player.position.z }, stats.speed, dt)
        if (this.clock > 1.4) this.begin(player, angle)
      } else if (distance > stats.reach) this.move(player.position, stats.speed, dt)
      else {
        this.speed *= 0.85
        this.turn(angle, trait === 'guard' ? 1.7 : 9, dt)
        const facing = trait !== 'guard' || Math.cos(angle - this.yaw) > 0.8
        if (this.clock > 0.45 && facing) this.begin(player, angle)
      }
    } else if (this.mode === 'evade') {
      const away = this.yaw + this.side * 1.9
      const leap = 11 * Math.max(0, 1 - this.clock / 0.36) * this.pace
      this.position.x += Math.sin(away) * leap * dt
      this.position.z += Math.cos(away) * leap * dt
      this.speed = 0
      if (this.clock > 0.4) this.enter('chase')
    } else if (this.mode === 'windup') {
      this.speed *= 0.8
      if (stats.style === 'ranged' && !stats.attacks) this.turn(angle, 10, dt)
      if (this.clock >= stats.windup) this.release(player, shots, scene)
    } else if (this.mode === 'strike') {
      if (stats.style === 'charge') {
        this.speed = 15 * this.pace
        this.position.x += Math.sin(this.yaw) * this.speed * dt
        this.position.z += Math.cos(this.yaw) * this.speed * dt
        if (!this.hitPlayer && distance < this.radius + 0.85) this.touch(player)
      }
      if (this.clock > (stats.style === 'charge' ? 0.62 : 0.3)) this.enter('recover')
    } else if (this.mode === 'recover') {
      this.speed *= 0.88
      if (this.clock > stats.recover) {
        this.provoked = false
        this.enter('chase')
      }
    } else if (this.mode === 'stagger') {
      this.speed *= 0.7
      if (this.clock > this.staggerTime) this.enter('chase')
    } else if (this.mode === 'return') {
      this.move(this.home, stats.speed, dt)
      if (!safe && distance < stats.sight * 0.7 && fromHome < 22) this.enter('chase')
      if (fromHome < 1.5) {
        this.hp = stats.hp
        this.provoked = false
        this.enter('idle')
      }
    }

    if (this.kind !== 'dummy') {
      resolve(this.position, this.radius * 0.8)
      const [gx, gz] = [this.position.x - GLADE.x, this.position.z - GLADE.z]
      const [away, limit] = [Math.hypot(gx, gz) || 1, GLADE.r + this.radius]
      if (away < limit) [this.position.x, this.position.z] = [GLADE.x + (gx / away) * limit, GLADE.z + (gz / away) * limit]
    }
    this.position.y = height(this.position.x, this.position.z)
    if (!this.body.group.visible) return
    this.body.group.position.copy(this.position)
    this.body.group.rotation.y = this.yaw
    this.pending += dt
    if (distance > 35 && ++this.skipped < 3) return
    this.body.animate({ mode: this.mode, clock: this.clock, speed: this.speed, dt: this.pending, attack: this.crimsonAttack })
    this.pending = this.skipped = 0
  }

  private begin(player: Player, angle: number): void {
    const { stats } = this
    this.enter('windup')
    this.hitPlayer = false
    sound.warn()
    if (stats.attacks) {
      // O pulso é para quem encosta; de longe vêm as raízes.
      const near = Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z) < stats.area
      const choices = stats.attacks.filter((attack) => (attack === 'sap_pulse') === near)
      const attacks = choices.length ? choices : stats.attacks
      this.crimsonAttack = attacks[this.attackCount++ % attacks.length]
      this.yaw = angle
      if (this.crimsonAttack === 'leaf_volley') this.cancel = this.hooks.effects.telegraph('line', this.flat(), angle, { length: 10, width: 5 }, stats.windup)
      else if (this.crimsonAttack === 'sap_pulse') this.cancel = this.hooks.effects.telegraph('circle', this.flat(), 0, { length: stats.area, width: 0 }, stats.windup)
      return
    }
    if (stats.style === 'charge') {
      this.yaw = angle
      this.cancel = this.hooks.effects.telegraph('line', { ...this.flat() }, angle, { length: 10, width: 1.9 }, stats.windup)
    } else if (stats.style === 'ranged') this.cancel = this.hooks.effects.telegraph('circle', { x: player.position.x, z: player.position.z }, 0, { length: 0.9, width: 0 }, stats.windup)
    else {
      if (stats.trait !== 'guard') this.yaw = angle
      this.cancel = this.hooks.effects.telegraph('circle', this.blow(), 0, { length: stats.area, width: 0 }, stats.windup)
    }
  }
  private blow(): Point {
    const { ahead } = this.stats
    return { x: this.position.x + Math.sin(this.yaw) * ahead, z: this.position.z + Math.cos(this.yaw) * ahead }
  }
  private flat = (): Point => ({ x: this.position.x, z: this.position.z })

  private release(player: Player, shots: Shot[], scene: THREE.Object3D): void {
    const { stats } = this
    this.enter('strike')
    if (this.crimsonAttack) {
      if (this.crimsonAttack === 'leaf_volley') this.hooks.leaves(this.position, this.yaw, stats.damage)
      else if (this.crimsonAttack === 'root_snare_line') this.hooks.rootSnare(this.flat(), this.yaw, stats.damage)
      else if (this.crimsonAttack === 'sap_pulse') {
        this.hooks.effects.ring(this.flat(), stats.area, 0xd9482e)
        this.hooks.pool(this.flat())
        if (Math.hypot(this.position.x - player.position.x, this.position.z - player.position.z) < stats.area) this.touch(player)
      }
      return
    }
    if (stats.style === 'melee') {
      const at = this.blow()
      this.hooks.effects.ring(at, stats.area, 0xffb45a)
      this.hooks.effects.burst(new THREE.Vector3(at.x, height(at.x, at.z) + 0.2, at.z), 0xa8845c, 14, { speed: 3 + stats.area, size: 0.09, bright: 0.9 })
      sound.heavy()
      if (stats.trait === 'sticky') this.hooks.pool(at)
      if (Math.hypot(at.x - player.position.x, at.z - player.position.z) < stats.area + 0.3) this.touch(player)
      if (stats.prologue && player.mode === 'dodge') this.hooks.evaded?.(this)
    } else if (stats.style === 'ranged') {
      const start = this.position.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.5, 1.05, Math.cos(this.yaw) * 0.5))
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), glow(0xffb066, 1.3))
      mesh.position.copy(start)
      scene.add(mesh)
      const velocity = player.position.clone().add(new THREE.Vector3(0, 1, 0)).sub(start).normalize().multiplyScalar(17)
      shots.push({ mesh, velocity, life: 1.4, damage: stats.damage, from: this.flat() })
      sound.swing()
    } else sound.dodge()
  }
  private touch(player: Player): void {
    this.hitPlayer = true
    if (!this.stats.prologue && inHaven(player.position.x, player.position.z)) return
    const result = player.receive(this.stats.damage, this.position)
    if (result === 'parried') this.stagger(player.parryStaggerBonus)
    if (result === 'parried' || result === 'blocked') this.hooks.defended?.(this)
  }
  private respawn(): void {
    this.provoked = false
    this.evadeWait = 0
    this.burn = 0
    this.burnDps = 4
    this.marked = 0
    this.revealed = false
    this.staggerTime = 0.55
    this.hp = CREATURES[this.kind].hp
    this.position.set(this.home.x, height(this.home.x, this.home.z), this.home.z)
    this.body.revive?.()
    this.enter('idle')
  }
}

/** O alvo está ao alcance e dentro do arco do golpe? */
export function inArc(player: Player, strike: Strike, target: Pick<Target, 'position' | 'radius'>): boolean {
  if (strike.at) return Math.hypot(target.position.x - strike.at.x, target.position.z - strike.at.z) <= strike.reach + target.radius
  const [dx, dz] = [target.position.x - player.position.x, target.position.z - player.position.z]
  const distance = Math.hypot(dx, dz)
  const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - player.yaw), Math.cos(Math.atan2(dx, dz) - player.yaw)))
  return distance <= strike.reach + target.radius && (off <= strike.arc || distance <= target.radius + 0.4)
}

export class Bestiary {
  readonly group = new THREE.Group()
  readonly monsters: Monster[] = []
  private shots: Shot[] = []
  private leafShots: LeafProjectile[] = []
  private rootSnares: RootSnareZone[] = []
  private pools: (Point & { life: number })[] = []
  private readonly hooks: Hooks
  constructor(hooks: Omit<Hooks, 'pool' | 'leaves' | 'rootSnare'>) {
    this.hooks = {
      ...hooks,
      pool: ({ x, z }) => {
        this.pools.push({ x, z, life: POOL.life })
        hooks.effects.puddle({ x, z }, POOL.r, POOL.life)
      },
      leaves: (origin, yaw, damage) => this.fireLeaves(origin, yaw, damage),
      rootSnare: (origin, yaw, damage) => this.castRootSnare(origin, yaw, damage),
    }
  }

  fireLeaves(origin: THREE.Vector3, yaw: number, damage: number): void {
    this.leafShots.push(...spawnLeafVolley(this.group, origin, yaw, { count: 5, damage }))
  }

  castRootSnare(origin: Point, yaw: number, damage: number): void {
    this.rootSnares.push(createRootSnare(this.hooks.effects, origin, yaw, { damage, rootSec: 2, length: 12 }))
  }

  spawn(kind: CreatureId, home: Point, yaw?: number, gate?: () => boolean): void {
    const monster = new Monster(kind, home, this.hooks, yaw)
    monster.gate = gate
    this.monsters.push(monster)
    this.group.add(monster.body.group)
  }

  /** Resolve um golpe do jogador contra tudo no arco. Devolve quantos acertou. */
  strike(player: Player, strike: Strike): number {
    let hits = 0
    const sheltered = !!strike.at && inHaven(player.position.x, player.position.z)
    for (const m of this.monsters) {
      if (sheltered && m.kind !== 'dummy') continue
      if (!m.alive || !inArc(player, strike, m)) continue
      if (m.hurt(strike.damage, strike, player.position)) hits++
    }
    if (hits > 0 && strike.aoeRadius) {
      const origin = strike.at ?? { x: player.position.x + Math.sin(player.yaw) * 1.7, z: player.position.z + Math.cos(player.yaw) * 1.7 }
      const splash: Strike = { ...strike, at: origin, reach: strike.aoeRadius, aoeRadius: undefined, damage: Math.round(strike.damage * 0.6) }
      for (const m of this.monsters) {
        if (sheltered && m.kind !== 'dummy') continue
        if (m.alive && inArc(player, splash, m)) m.hurt(splash.damage, splash, player.position)
      }
    }
    return hits
  }

  update(dt: number, player: Player, present: (event: string) => boolean = () => false): void {
    for (const monster of this.monsters) monster.update(dt, player, this.shots, this.group, present)
    this.leafShots = tickLeafVolley(dt, this.leafShots, this.group, this.hooks.effects, player)
    this.rootSnares = tickRootSnares(dt, this.rootSnares, this.hooks.effects, player)
    this.pools = this.pools.filter((pool) => {
      pool.life -= dt
      const { x, z } = player.position
      if (Math.hypot(x - pool.x, z - pool.z) < POOL.r && !inHaven(x, z)) player.mired = 0.2
      return pool.life > 0
    })
    this.shots = this.shots.filter((shot) => {
      shot.life -= dt
      shot.velocity.y -= 1.5 * dt
      shot.mesh.position.addScaledVector(shot.velocity, dt)
      const { x, y, z } = shot.mesh.position
      const stopped = inGlade(x, z)
      const close = !stopped && Math.hypot(x - player.position.x, z - player.position.z) < 0.5 && y > player.position.y && y < player.position.y + 1.9
      const landed = close && player.receive(shot.damage, shot.from) !== 'dodged'
      if (!landed && !stopped && shot.life > 0 && y > height(x, z)) return true
      this.hooks.effects.burst(shot.mesh.position, 0xffb066, 6)
      this.group.remove(shot.mesh)
      shot.mesh.geometry.dispose()
      ;(shot.mesh.material as THREE.Material).dispose()
      return false
    })
  }
}
