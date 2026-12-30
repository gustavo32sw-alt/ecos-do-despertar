import * as THREE from 'three'
import { blocked } from '../world/colliders.ts'
import { ceiling, clamp, height } from '../world/layout.ts'
import { uFocus } from '../world/nature.ts'
import type { Input } from './input.ts'
import { settings } from './settings.ts'

export class OrbitCamera {
  yaw = Math.PI
  private pitch = 0.24
  private wanted = 5.2
  private distance = 5.2
  private target = new THREE.Vector3()
  private shake = 0
  /** Contra algo muito maior que o jogador, a câmera recua e sobe para caber no quadro. */
  wide = false
  readonly camera: THREE.PerspectiveCamera
  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera
  }

  snap(to: THREE.Vector3): void {
    this.target.set(to.x, to.y + 1.45, to.z)
  }
  kick(amount: number): void {
    if (!settings.calm) this.shake = Math.max(this.shake, amount)
  }

  update(follow: THREE.Vector3, look: Input['look'], dt: number): void {
    const turn = 0.0024 * settings.sensitivity
    this.yaw -= look.x * turn
    this.pitch = clamp(this.pitch + look.y * turn, -0.32, 1.15)
    this.wanted = clamp(this.wanted + look.zoom * 0.6, 2.4, 9)
    const ease = 1 - Math.exp(-14 * dt)
    this.target.x += (follow.x - this.target.x) * ease
    this.target.z += (follow.z - this.target.z) * ease
    this.target.y += (follow.y + (this.wide ? 2.3 : 1.45) - this.target.y) * (this.wide ? ease * 0.3 : ease)

    const back = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))
    const wanted = this.wide ? Math.max(this.wanted, 7.8) : this.wanted
    let free = wanted
    for (let d = 0.4; d <= wanted; d += 0.2) {
      const [x, y, z] = [this.target.x + back.x * d, this.target.y + back.y * d, this.target.z + back.z * d]
      const ground = height(x, z)
      if (y < ground + 0.3 || y > ceiling(x, z) - 0.3 || blocked(x, y, z, ground)) {
        free = Math.max(0.6, d - 0.3)
        break
      }
    }
    // Aproxima na hora para não atravessar parede; afasta devagar para não dar solavanco.
    this.distance = free < this.distance ? free : this.distance + (free - this.distance) * (1 - Math.exp(-5 * dt))
    this.camera.position.copy(this.target).addScaledVector(back, this.distance)
    this.shake = Math.max(0, this.shake - dt * 1.6)
    if (this.shake) this.camera.position.add(new THREE.Vector3().randomDirection().multiplyScalar(this.shake * 0.12))
    this.camera.lookAt(this.target)
    uFocus.value = this.distance
  }
}
