import * as THREE from 'three'
import type { Effects } from './effects.ts'
import { addOutline, getToonRamp } from '../engine/toon.ts'
import { height, type Point } from '../world/layout.ts'
import type { Player } from '../entities/player.ts'

export type LeafProjectile = {
  mesh: THREE.Mesh
  velocity: THREE.Vector3
  life: number
  damage: number
  from: Point
}

export type RootSnareZone = {
  center: Point
  yaw: number
  length: number
  width: number
  delay: number
  rootSec: number
  damage: number
  cancel: () => void
}

/** Dispara um leque de folhas cortantes (aparavel ou esquivavel pelo jogador). */
export function spawnLeafVolley(
  scene: THREE.Object3D,
  origin: THREE.Vector3,
  targetYaw: number,
  options: { count?: number; spread?: number; speed?: number; damage?: number; life?: number } = {},
): LeafProjectile[] {
  const count = options.count ?? 5
  const spread = options.spread ?? 0.65
  const speed = options.speed ?? 13.5
  const damage = options.damage ?? 14
  const life = options.life ?? 1.8
  const from: Point = { x: origin.x, z: origin.z }

  const mat = new THREE.MeshToonMaterial({
    color: 0xd9482e,
    emissive: 0x3b120b,
    gradientMap: getToonRamp(),
    side: THREE.DoubleSide,
  })
  const geo = new THREE.PlaneGeometry(0.42, 0.24)
  const shots: LeafProjectile[] = []

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5
    const yaw = targetYaw + t * spread
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(origin.x + Math.sin(yaw) * 0.6, origin.y + 1.25, origin.z + Math.cos(yaw) * 0.6)
    mesh.rotation.y = yaw
    addOutline(mesh, 1.08, 0x1b0b0d)
    scene.add(mesh)

    shots.push({
      mesh,
      velocity: new THREE.Vector3(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed),
      life,
      damage,
      from,
    })
  }
  return shots
}

/** Cria uma linha de aviso (telegraph) para Raízes Rastejantes antes de brotar. */
export function createRootSnare(
  effects: Effects,
  origin: Point,
  targetYaw: number,
  options: { length?: number; width?: number; delay?: number; rootSec?: number; damage?: number } = {},
): RootSnareZone {
  const length = options.length ?? 7.5
  const width = options.width ?? 1.7
  const delay = options.delay ?? 1.05
  const rootSec = options.rootSec ?? 2.0
  const damage = options.damage ?? 16

  const cancel = effects.telegraph('line', origin, targetYaw, { length, width }, delay)
  return { center: { x: origin.x, z: origin.z }, yaw: targetYaw, length, width, delay, rootSec, damage, cancel }
}

/** Atualiza zonas de raízes pendentes e dispara o efeito visual ao estourar. */
export function tickRootSnares(
  dt: number,
  snares: RootSnareZone[],
  effects: Effects,
  player: Player,
  onRootPlayer?: (sec: number) => void,
): RootSnareZone[] {
  const next: RootSnareZone[] = []
  for (const s of snares) {
    s.delay -= dt
    if (s.delay > 0) {
      next.push(s)
      continue
    }

    const dirX = Math.sin(s.yaw)
    const dirZ = Math.cos(s.yaw)
    for (let away = 2; away < s.length; away += 2.5) {
      const spot = { x: s.center.x + dirX * away, z: s.center.z + dirZ * away }
      effects.roots(new THREE.Vector3(spot.x, height(spot.x, spot.z), spot.z), s.width * 0.65, s.rootSec, 0x6b2a20)
      effects.ring(spot, s.width * 0.85, 0xd9482e, 0.45)
    }

    const dx = player.position.x - s.center.x
    const dz = player.position.z - s.center.z
    const along = dx * dirX + dz * dirZ
    const perp = Math.abs(-dx * dirZ + dz * dirX)
    if (along >= -0.4 && along <= s.length + 0.4 && perp <= s.width * 0.55 + 0.35) {
      const res = player.receive(s.damage, s.center)
      if (res !== 'dodged') {
        player.mired = Math.max(player.mired, s.rootSec)
        onRootPlayer?.(s.rootSec)
      }
    }
  }
  return next
}

/** Atualiza os projéteis de folhas e limpa geometria/material ao encerrar. */
export function tickLeafVolley(
  dt: number,
  shots: LeafProjectile[],
  scene: THREE.Object3D,
  effects: Effects,
  player: Player,
): LeafProjectile[] {
  const alive: LeafProjectile[] = []
  const ended: LeafProjectile[] = []

  for (const shot of shots) {
    shot.life -= dt
    shot.mesh.position.addScaledVector(shot.velocity, dt)
    shot.mesh.rotation.z += dt * 9

    const { x, y, z } = shot.mesh.position
    const groundY = height(x, z)
    const hitPlayer =
      Math.hypot(x - player.position.x, z - player.position.z) < 0.72 &&
      y > player.position.y + 0.1 &&
      y < player.position.y + 2.0

    if (hitPlayer) {
      const res = player.receive(shot.damage, shot.from)
      effects.burst(shot.mesh.position, res === 'parried' ? 0xfff0a0 : 0xff8a3a, 10, { bright: 1.7 })
      scene.remove(shot.mesh)
      ended.push(shot)
      continue
    }

    if (shot.life > 0 && y >= groundY - 0.25) {
      alive.push(shot)
    } else {
      effects.burst(new THREE.Vector3(x, Math.max(y, groundY + 0.1), z), 0xd9482e, 5, { speed: 2.2, life: 0.45 })
      scene.remove(shot.mesh)
      ended.push(shot)
    }
  }

  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  for (const shot of ended) {
    if (!alive.some((other) => other.mesh.geometry === shot.mesh.geometry)) geometries.add(shot.mesh.geometry)
    if (!alive.some((other) => other.mesh.material === shot.mesh.material)) materials.add(shot.mesh.material as THREE.Material)
    for (const child of shot.mesh.children) if (child instanceof THREE.Mesh) materials.add(child.material as THREE.Material)
  }
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => material.dispose())
  return alive
}
