import * as THREE from 'three'
import type { Effects } from '../combat/effects.ts'
import type { ItemId } from '../data/items.ts'
import { Actor } from '../engine/assets.ts'
import { sound } from '../engine/audio.ts'
import { glow } from '../engine/sculpt.ts'
import { RUINS, height, random, segmentDistance, type Point } from '../world/layout.ts'
import { shard } from '../world/mine.ts'
import { inArc } from './monsters.ts'
import type { Player, Strike, Target } from './player.ts'

type Mode = 'sleep' | 'wake' | 'chase' | 'windup' | 'recover' | 'stunned' | 'return' | 'rest'
type Attack = 'slam' | 'quake' | 'burst'
export type Phase = 1 | 2 | 3

const HOME = RUINS.arena
const RADIUS = 1.7
/** Os punhos tocam o chão aos 1,2 s do clipe de ataque. */
const CLIP_HIT = 1.2
/** Números de protótipo, para balancear. */
export const BOSS = { name: 'Tharok, o guardião esquecido', hp: 1100, crystal: 55, walk: 2.4, run: 4.6 }
const ATTACKS: Record<Attack, { windup: number; recover: number; damage: number }> = {
  slam: { windup: 1.15, recover: 1.5, damage: 26 },
  quake: { windup: 1.5, recover: 1.6, damage: 22 },
  burst: { windup: 3.4, recover: 2.4, damage: 60 },
}
const SLAM = { length: 7.5, width: 4 }
const QUAKE = 6.2
const HAVEN = 2.8
/** A runa não cai dele: fica no baú da câmara, ao alcance das duas rotas. */
const LOOT: { item: ItemId; chance: number }[] = [{ item: 'guardian_heartwood', chance: 1 }]

type Crystal = Target & { hp: number; mesh: THREE.Mesh; beam: THREE.Mesh }
export type BossHooks = {
  effects: Effects
  damaged: (at: THREE.Vector3, amount: number, strong: boolean) => void
  say: (title: string, text: string) => void
  shielded: (at: THREE.Vector3) => void
  /** Chamado uma única vez: daqui em diante o guardião descansa. */
  defeated: (drops: ItemId[]) => void
}

export class Tharok implements Target {
  readonly group: THREE.Group
  readonly position = new THREE.Vector3(HOME.x, height(HOME.x, HOME.z), HOME.z)
  readonly radius = RADIUS
  hp = BOSS.hp
  phase: Phase = 1
  mode: Mode = 'sleep'
  crystals: Crystal[] = []
  private readonly actor = new Actor('tharok', 'tharok.webp')
  private readonly hooks: BossHooks
  private readonly glowing = glow(0x7dffb0, 1.4)
  private readonly thread = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7dffb0).multiplyScalar(1.4), transparent: true, opacity: 0.55, depthWrite: false })
  private yaw = Math.atan2(RUINS.hall.x - HOME.x, RUINS.hall.z - HOME.z)
  private clock = 0
  private speed = 0
  private attack: Attack = 'slam'
  private count = 0
  private clip = 0
  private rooted = 0
  private havens: Point[] = []
  private cancels: (() => void)[] = []
  private skin!: THREE.Material
  private shells: THREE.Object3D[] = []

  constructor(hooks: BossHooks) {
    this.hooks = hooks
    this.glowing.vertexColors = true
    this.group = new THREE.Group().add(this.actor.group)
    this.group.userData.crispActor = true
    this.actor.play('Idle')
    this.actor.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      if ((node.material as THREE.Material).side === THREE.BackSide) this.shells.push(node)
      else this.skin = node.material as THREE.Material
    })
    // Sempre no passe transparente: assim ele esmaece sem recompilar o material no meio da luta.
    this.skin.transparent = true
  }

  get alive(): boolean {
    return !['sleep', 'wake', 'return', 'rest'].includes(this.mode)
  }
  /** Em luta: enquanto for verdade, a posição do jogador não é salva. */
  get engaged(): boolean {
    return this.alive || this.mode === 'wake'
  }
  get shielded(): boolean {
    return this.crystals.length > 0
  }
  get targets(): Target[] {
    return this.engaged ? [this, ...this.crystals] : []
  }

  /** A história já resolveu o guardião: vencido fica tombado, contido fica dormindo. */
  settle(defeated: boolean): void {
    this.calmDown()
    this.mode = defeated ? 'rest' : 'sleep'
    if (!defeated) return this.goHome()
    this.actor.play('Dead', 0)
    this.actor.update(10)
  }
  private goHome(): void {
    this.position.set(HOME.x, height(HOME.x, HOME.z), HOME.z)
    this.yaw = Math.atan2(RUINS.hall.x - HOME.x, RUINS.hall.z - HOME.z)
  }
  private calmDown(): void {
    this.quiet()
    for (const c of this.crystals) this.remove(c)
    this.crystals = []
    ;[this.hp, this.phase, this.count, this.speed] = [BOSS.hp, 1, 0, 0]
  }
  private quiet(): void {
    this.cancels.forEach((cancel) => cancel())
    this.cancels = []
  }
  private enter(mode: Mode): void {
    if (this.mode === 'windup') this.quiet()
    this.mode = mode
    this.clock = 0
  }

  strike(player: Player, strike: Strike): number {
    if (!this.alive) return 0
    let hits = 0
    for (const c of [...this.crystals]) {
      if (!inArc(player, strike, c)) continue
      hits++
      c.hp -= strike.damage
      this.hooks.damaged(c.position.clone().setY(c.position.y + 1.2), strike.damage, strike.heavy || strike.flame)
      this.hooks.effects.burst(c.position.clone().setY(c.position.y + 1), 0x7dffb0, 12, { bright: 1.7 })
      if (c.hp <= 0) this.shatter(c)
    }
    if (inArc(player, strike, this)) {
      const at = this.position.clone().add(new THREE.Vector3(player.position.x - this.position.x, 0, player.position.z - this.position.z).setLength(RADIUS * 0.8)).setY(this.position.y + 1.7)
      if (this.shielded) {
        this.hooks.shielded(at)
        this.hooks.effects.burst(at, 0x7dffb0, 6, { bright: 1.5 })
      } else {
        hits++
        if (strike.root) {
          this.rooted = 2
          this.hooks.effects.roots(this.position, RADIUS * 1.1, 2)
        }
        this.hp -= strike.damage
        this.hooks.damaged(at, strike.damage, strike.heavy || strike.flame)
        this.hooks.effects.burst(at, strike.flame ? 0xff8a3a : 0xc9a06a, strike.flame ? 18 : 10, { bright: 1.4 })
        this.turnPhase()
      }
    }
    return hits
  }

  private turnPhase(): void {
    if (this.hp <= 0) {
      this.quiet()
      this.hp = 0
      this.enter('rest')
      this.hooks.effects.burst(this.position.clone().setY(this.position.y + 3), 0x7dffb0, 60, { speed: 5, gravity: -0.8, life: 1.6, size: 0.1, bright: 1.6 })
      this.hooks.defeated(LOOT.filter((d) => Math.random() < d.chance).map((d) => d.item))
    } else if (this.phase === 1 && this.hp <= BOSS.hp * 0.66) {
      this.phase = 2
      this.hp = Math.round(BOSS.hp * 0.66)
      this.raise()
      this.hooks.say('A pedra desperta', 'Quebre os três cristais que protegem Tharok')
    } else if (this.phase === 2 && this.hp <= BOSS.hp * 0.36) {
      this.phase = 3
      this.count = 0
      this.hooks.say('Essência em fúria', 'Quando o chão acender, corra para a luz verde')
    }
  }

  private raise(): void {
    const turn = Math.random() * 6.28
    for (let i = 0; i < 3; i++) {
      const a = turn + (i * Math.PI * 2) / 3
      const [x, z] = [HOME.x + Math.cos(a) * 10.5, HOME.z + Math.sin(a) * 10.5]
      const mesh = shard(2.4, 0.42, this.glowing)
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2), this.thread)
      const position = new THREE.Vector3(x, height(x, z), z)
      mesh.position.copy(position)
      this.crystals.push({ position, radius: 0.55, alive: true, engaged: true, hp: BOSS.crystal, mesh, beam })
      this.group.parent!.add(mesh, beam)
      this.hooks.effects.ring(position, 2, 0x7dffb0)
    }
    sound.flame()
  }
  private remove(c: Crystal): void {
    c.alive = c.engaged = false
    c.mesh.removeFromParent()
    c.beam.removeFromParent()
    c.mesh.geometry.dispose()
    c.beam.geometry.dispose()
  }
  private shatter(c: Crystal): void {
    this.crystals = this.crystals.filter((other) => other !== c)
    this.remove(c)
    this.hooks.effects.burst(c.position.clone().setY(c.position.y + 1.2), 0x7dffb0, 30, { speed: 5, size: 0.1, bright: 1.8 })
    sound.mine()
    if (this.shielded) return
    this.enter('stunned')
    this.hooks.say('Proteção quebrada', 'Ele está aberto. Ataque!')
  }

  private begin(player: Player, angle: number, distance: number): void {
    this.count++
    const off = Math.abs(Math.atan2(Math.sin(angle - this.yaw), Math.cos(angle - this.yaw)))
    this.attack = this.phase === 3 && this.count % 3 === 1 ? 'burst' : off > 1.1 || this.count % 3 === 0 || distance < 1 ? 'quake' : 'slam'
    this.enter('windup')
    sound.warn()
    const { effects } = this.hooks
    const { windup } = ATTACKS[this.attack]
    const here = { x: this.position.x, z: this.position.z }
    if (this.attack === 'slam') {
      this.yaw = angle
      this.cancels = [effects.telegraph('line', here, angle, SLAM, windup)]
    } else if (this.attack === 'quake') this.cancels = [effects.telegraph('circle', here, 0, { length: QUAKE, width: 0 }, windup)]
    else {
      // Uma zona segura ao alcance do jogador e outra do lado oposto.
      const rnd = random((Math.random() * 1e6) | 0)
      const from = Math.atan2(player.position.z - HOME.z, player.position.x - HOME.x) + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.3)
      this.havens = [from, from + Math.PI].map((a) => ({ x: HOME.x + Math.cos(a) * 11, z: HOME.z + Math.sin(a) * 11 }))
      this.cancels = [effects.telegraph('circle', HOME, 0, { length: HOME.r, width: 0 }, windup), ...this.havens.map((p) => effects.haven(p, HAVEN, windup))]
      sound.flame()
    }
  }

  private release(player: Player): void {
    const { damage } = ATTACKS[this.attack]
    const { effects } = this.hooks
    const [dx, dz] = [player.position.x - this.position.x, player.position.z - this.position.z]
    let hit = false
    if (this.attack === 'slam') {
      const [ahead, side] = [dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw), dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)]
      hit = ahead > -0.5 && ahead < SLAM.length + 0.2 && Math.abs(side) < SLAM.width / 2 + 0.2
      const front = { x: this.position.x + Math.sin(this.yaw) * 4, z: this.position.z + Math.cos(this.yaw) * 4 }
      effects.ring(front, 3.4, 0xffb45a)
      effects.burst(new THREE.Vector3(front.x, this.position.y + 0.3, front.z), 0xa8845c, 34, { speed: 6, size: 0.14, bright: 0.9 })
    } else if (this.attack === 'quake') {
      hit = Math.hypot(dx, dz) < QUAKE + 0.2
      effects.ring(this.position, QUAKE, 0xffb45a)
      effects.burst(this.position.clone().setY(this.position.y + 0.3), 0xa8845c, 44, { speed: 8, size: 0.14, bright: 0.9 })
    } else {
      hit = Math.hypot(player.position.x - HOME.x, player.position.z - HOME.z) < HOME.r + 0.2 && !this.havens.some((p) => Math.hypot(player.position.x - p.x, player.position.z - p.z) < HAVEN)
      effects.ring(HOME, HOME.r, 0xff7a4a, 0.7)
      effects.burst(new THREE.Vector3(HOME.x, this.position.y + 0.5, HOME.z), 0xff8a4a, 70, { speed: 14, size: 0.16, life: 0.9, bright: 1.7 })
    }
    sound.heavy()
    const result = hit ? player.receive(damage, this.position) : undefined
    this.enter(result === 'parried' && this.attack === 'slam' ? 'stunned' : 'recover')
  }

  /** Entre a câmera e o jogador ele taparia tudo: fica translúcido. */
  see(eye: THREE.Vector3, player: Point, dt: number): void {
    const hides = segmentDistance(this.position.x, this.position.z, eye, player) < RADIUS + 0.2
    this.skin.opacity += ((hides ? 0.22 : 1) - this.skin.opacity) * (1 - Math.exp(-10 * dt))
    if (!hides && this.skin.opacity > 0.98) this.skin.opacity = 1
    for (const shell of this.shells) shell.visible = this.skin.opacity === 1
  }

  update(dt: number, player: Player, awake: boolean): void {
    this.clock += dt
    this.rooted -= dt
    const [dx, dz] = [player.position.x - this.position.x, player.position.z - this.position.z]
    const distance = Math.hypot(dx, dz)
    const angle = Math.atan2(dx, dz)
    const inside = Math.hypot(player.position.x - HOME.x, player.position.z - HOME.z)
    this.group.visible = distance < 130
    const turn = (to: number, rate: number) => (this.yaw += Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)) * (1 - Math.exp(-rate * dt)))
    const walk = (to: number, speed: number) => {
      turn(to, 3)
      this.speed += (speed * (this.rooted > 0 ? 0.6 : 1) - this.speed) * (1 - Math.exp(-4 * dt))
      this.position.x += Math.sin(this.yaw) * this.speed * dt
      this.position.z += Math.cos(this.yaw) * this.speed * dt
    }

    // Cair ou sair da arena recomeça a luta do início.
    if (this.engaged && (player.mode === 'dead' ? this.mode !== 'windup' : inside > HOME.r + 2)) {
      this.calmDown()
      this.enter('return')
    }
    if (this.mode === 'sleep') {
      if (awake && player.mode !== 'dead' && inside < 12.5) {
        this.enter('wake')
        sound.heavy()
        this.hooks.say('Tharok', 'O guardião esquecido')
      }
    } else if (this.mode === 'wake') {
      turn(angle, 2)
      if (this.clock > 1.8) this.enter('chase')
    } else if (this.mode === 'chase') {
      if (distance > RADIUS + 2.6) walk(angle, distance > 9 || this.phase === 3 ? BOSS.run : BOSS.walk)
      else {
        this.speed *= 0.85
        turn(angle, 4)
        if (this.clock > (this.phase === 3 ? 0.35 : 0.7)) this.begin(player, angle, distance - RADIUS)
      }
      // Quem foge o tempo todo também recebe a explosão da fase 3.
      if (this.mode === 'chase' && this.clock > 5) this.begin(player, angle, distance - RADIUS)
    } else if (this.mode === 'windup') {
      this.speed = 0
      if (this.clock >= ATTACKS[this.attack].windup) this.release(player)
    } else if (this.mode === 'recover') {
      if (this.clock > ATTACKS[this.attack].recover * (this.phase === 3 ? 0.75 : 1)) this.enter('chase')
    } else if (this.mode === 'stunned') {
      if (this.clock > 3.6) this.enter('chase')
    } else if (this.mode === 'return') {
      const home = Math.atan2(HOME.x - this.position.x, HOME.z - this.position.z)
      if (Math.hypot(HOME.x - this.position.x, HOME.z - this.position.z) > 0.6) walk(home, BOSS.walk)
      else {
        this.goHome()
        this.enter('sleep')
      }
    }

    const out = Math.hypot(this.position.x - HOME.x, this.position.z - HOME.z)
    if (out > HOME.r - 3.5) {
      this.position.x = HOME.x + ((this.position.x - HOME.x) / out) * (HOME.r - 3.5)
      this.position.z = HOME.z + ((this.position.z - HOME.z) / out) * (HOME.r - 3.5)
    }
    this.position.y = height(this.position.x, this.position.z)
    // Corpo sólido: ele é grande demais para ser atravessado.
    for (const { position, radius } of [this, ...this.crystals]) {
      const [px, pz] = [player.position.x - position.x, player.position.z - position.z]
      const gap = Math.hypot(px, pz)
      if (gap < radius + 0.35 && gap > 1e-4) {
        player.position.x = position.x + (px / gap) * (radius + 0.35)
        player.position.z = position.z + (pz / gap) * (radius + 0.35)
      }
    }
    if (this.group.visible) this.animate(dt)
  }

  private animate(dt: number): void {
    const { actor, mode, clock } = this
    this.actor.group.position.copy(this.position)
    this.actor.group.rotation.y = this.yaw
    if (mode === 'rest') actor.play('Dead', 0.1)
    else if (mode === 'windup' || mode === 'recover') {
      const action = actor.play('Attack', 0.15)
      action.timeScale = 0
      this.clip = mode === 'windup' ? Math.min(1, clock / ATTACKS[this.attack].windup) * CLIP_HIT : Math.min(action.getClip().duration, this.clip + dt)
      action.time = this.clip
    } else if (mode === 'stunned') {
      // Curvado no fim do golpe, arfando: a janela para atacar precisa ser óbvia.
      const action = actor.play('Attack', 0.2)
      action.timeScale = 0
      action.time = 1.4 + Math.sin(clock * 5) * 0.05
    } else if (mode === 'wake') actor.play('Hit', 0.3).timeScale = 0.4
    else if (this.speed > 0.4 && (mode === 'chase' || mode === 'return')) {
      const running = this.speed > (BOSS.walk + BOSS.run) / 2
      actor.play(running ? 'Run' : 'Walk').timeScale = this.speed / (running ? BOSS.run : BOSS.walk)
    } else actor.play('Idle', 0.3).timeScale = mode === 'sleep' ? 0.35 : 1
    actor.update(dt)
    const chest = this.position.clone().setY(this.position.y + 3.6)
    for (const { mesh, beam } of this.crystals) {
      mesh.rotation.y += dt * 0.8
      beam.position.copy(mesh.position).setY(mesh.position.y + 1.8)
      beam.lookAt(chest)
      beam.scale.z = beam.position.distanceTo(chest)
    }
  }
}
