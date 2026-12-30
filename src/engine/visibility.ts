import * as THREE from 'three'
import { inMine, mineEdge, type Point } from '../world/layout.ts'

/** Um frustum por quadro, compartilhado pelos blocos instanciados. */
export class ViewCuller {
  private readonly frustum = new THREE.Frustum()
  private readonly projectionView = new THREE.Matrix4()
  private readonly sphere = new THREE.Sphere()
  private readonly position = new THREE.Vector3()

  update(camera: THREE.PerspectiveCamera): void {
    camera.updateMatrixWorld()
    this.position.copy(camera.position)
    this.projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.projectionView)
  }

  sees(x: number, y: number, z: number, radius: number, distance = Infinity): boolean {
    const reach = distance + radius
    if (this.position.distanceToSquared(this.sphere.center.set(x, y, z)) > reach * reach) return false
    this.sphere.radius = radius
    return this.frustum.intersectsSphere(this.sphere)
  }
}

/** Rocha contínua entre a câmera e um objeto dentro da mina. Margem evita falsos cortes nas bordas. */
export function mineOccludes(from: Point, to: Point): boolean {
  if (!inMine(from.x) || !inMine(to.x)) return false
  const length = Math.hypot(to.x - from.x, to.z - from.z)
  if (length < 7) return false
  let solid = 0
  for (let d = 2; d < length - 2; d += 1.5) {
    const t = d / length
    solid = mineEdge(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t) > 1.8 ? solid + 1 : 0
    if (solid >= 2) return true
  }
  return false
}
