import * as THREE from 'three'
import { walled } from '../world/colliders.ts'
import { height, inMine, mineEdge, type Point } from '../world/layout.ts'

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

const CELL = 3
const relief = new Map<number, number>()
/** O ponto mais baixo do relevo em volta, guardado por célula na primeira consulta: `height` é cara demais para uma linha de visão. */
function floorAt(x: number, z: number): number {
  const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)]
  const key = cx * 4096 + cz
  let low = relief.get(key)
  if (low === undefined) {
    low = Infinity
    for (const dx of [0, 0.5, 1]) for (const dz of [0, 0.5, 1]) low = Math.min(low, height((cx + dx) * CELL, (cz + dz) * CELL))
    relief.set(key, low)
  }
  return low
}
/** Morro ou casa cobre este trecho de linha? */
function covered(from: THREE.Vector3, x: number, y: number, z: number): boolean {
  const length = Math.hypot(x - from.x, z - from.z)
  for (let d = 1.5; d < length - 1; d += 1.5) {
    const t = d / length
    const [px, py, pz] = [from.x + (x - from.x) * t, from.y + (y - from.y) * t, from.z + (z - from.z) * t]
    if (py < floorAt(px, pz) - 0.3 || walled(px, py, pz)) return true
  }
  return false
}
/**
 * Occlusion culling na superfície: escondido só quando o topo e os dois lados do objeto estão cobertos.
 * Erra sempre para o lado de desenhar.
 */
export function landOccludes(from: THREE.Vector3, x: number, y: number, z: number, radius: number): boolean {
  if (inMine(from.x) || inMine(x)) return false
  const away = Math.hypot(x - from.x, z - from.z)
  if (away < 8) return false
  const [sx, sz] = [(-(z - from.z) / away) * radius, ((x - from.x) / away) * radius]
  return covered(from, x, y + radius, z) && covered(from, x + sx, y, z + sz) && covered(from, x - sx, y, z - sz)
}

/** Quem se move é revisto a cada seis quadros, em rodízio; entre uma vez e outra vale a última resposta. */
export function actorHidden(group: THREE.Object3D, from: THREE.Vector3, at: THREE.Vector3): boolean {
  const data = group.userData
  data.look = (data.look ?? group.id % 6) + 1
  if (data.look >= 6 || data.covered === undefined) {
    data.look = 0
    data.covered = landOccludes(from, at.x, at.y + 1, at.z, 1.6)
  }
  return data.covered as boolean
}

/** O contorno é a casca virada do avesso. */
const isShell = (mesh: THREE.Mesh) => (mesh.material as THREE.Material).side === THREE.BackSide
type Piece = { mesh: THREE.Mesh; sphere: THREE.Sphere; shell: boolean; hidden: boolean }
/** Menor que isto na tela, em linhas de imagem, ninguém vê. */
const TINY = 2
/** Contorno mais fino que meia linha só cintila. */
const OUTLINE = 0.028

/**
 * Corta peças soltas do cenário (casas, cercas, ruínas, bancas). Usa as camadas e não `visible`,
 * que já pertence à história: porta aberta, barreira, acampamento montado.
 */
export class PieceCuller {
  private pieces: Piece[] = []
  private turn = 0
  constructor(groups: THREE.Object3D[]) {
    for (const group of groups) {
      group.updateMatrixWorld(true)
      group.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return
        if (node instanceof THREE.InstancedMesh) node.computeBoundingSphere()
        else node.geometry.computeBoundingSphere()
        this.pieces.push({ mesh: node, sphere: new THREE.Sphere(), shell: isShell(node), hidden: false })
      })
    }
  }

  update(camera: THREE.PerspectiveCamera, lines: number): void {
    const scale = lines / (2 * Math.tan((camera.fov * Math.PI) / 360))
    this.turn = (this.turn + 1) % 8
    this.pieces.forEach((piece, i) => {
      const { mesh, sphere, shell } = piece
      sphere.copy(mesh instanceof THREE.InstancedMesh ? mesh.boundingSphere! : mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld)
      const gap = Math.max(0.1, sphere.center.distanceTo(camera.position) - sphere.radius)
      let hidden = (sphere.radius * 2 * scale) / gap < TINY || (shell && (OUTLINE * scale) / gap < 0.35)
      // Linha de visão é cara: cada peça pequena é revista a cada oito quadros.
      if (!hidden && sphere.radius < 6) {
        if (i % 8 === this.turn) piece.hidden = landOccludes(camera.position, sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius * 1.15 + 0.3)
        hidden = piece.hidden
      }
      mesh.layers.mask = hidden ? 0 : (mesh.material as THREE.Material).transparent ? 3 : 1
    })
  }
}

/** LOD de personagem: longe, sai o contorno, que dobra o custo e já não aparece. */
export function actorDetail(group: THREE.Object3D, distance: number): void {
  const near = distance < 30
  if (group.userData.near === near) return
  group.userData.near = near
  group.traverse((node) => node instanceof THREE.Mesh && isShell(node) && (node.visible = near))
}
