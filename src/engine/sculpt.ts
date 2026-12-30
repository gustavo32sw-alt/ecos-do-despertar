import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const uTime = { value: 0 }

/** Rampa de luz em degraus: é ela que dá o sombreado "cel" de anime. */
const ramp = new THREE.DataTexture(new Uint8Array([70, 70, 70, 80, 185, 255, 255, 255]), 8, 1, THREE.RedFormat)
ramp.needsUpdate = true

type ToonOptions = THREE.MeshToonMaterialParameters & { rim?: number }

export function toon({ rim = 0, ...params }: ToonOptions = {}): THREE.MeshToonMaterial {
  const material = new THREE.MeshToonMaterial({ gradientMap: ramp, ...params })
  if (rim) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRim = { value: rim }
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uRim;\nvoid main() {')
        .replace(
          '#include <opaque_fragment>',
          `float rimEdge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          outgoingLight += smoothstep(0.6, 0.72, rimEdge) * uRim * (diffuseColor.rgb + 0.12);
          #include <opaque_fragment>`,
        )
    }
  }
  return material
}

/** Contorno por casca invertida; usa normais suavizadas para não rachar nas quinas. */
export function outlineMaterial(width: number, color = 0x2a1d33): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWidth = { value: width }
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 aSmooth;\nuniform float uWidth;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aSmooth * uWidth;')
  }
  return material
}

export const solid = toon({ vertexColors: true })
export const solidRim = toon({ vertexColors: true, rim: 0.32 })
export const glow = (color: THREE.ColorRepresentation, intensity = 2) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) })
const outlineThin = outlineMaterial(0.011)
const outlineWorld = outlineMaterial(0.028)

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Tubo por anéis elípticos ao longo de um caminho: serve a membros, cabelo, galhadas e raízes. */
export function tube(
  points: THREE.Vector3[],
  radii: (number | [number, number])[],
  segments = 10,
  hint = v(1, 0, 0),
): THREE.BufferGeometry {
  const positions: number[] = []
  const index: number[] = []
  const rows = points.length
  points.forEach((p, i) => {
    const tangent = points[Math.min(i + 1, rows - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize()
    const a = hint.clone().addScaledVector(tangent, -hint.dot(tangent)).normalize()
    const b = tangent.clone().cross(a)
    const radius = radii[i]
    const [ra, rb] = typeof radius === 'number' ? [radius, radius] : radius
    for (let j = 0; j < segments; j++) {
      const angle = (j / segments) * Math.PI * 2
      const q = p.clone().addScaledVector(a, Math.cos(angle) * ra).addScaledVector(b, Math.sin(angle) * rb)
      positions.push(q.x, q.y, q.z)
    }
  })
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments
      const [p, q, r, s] = [i * segments + j, i * segments + k, (i + 1) * segments + j, (i + 1) * segments + k]
      index.push(p, q, r, q, s, r)
    }
  }
  const first = positions.length / 3
  const last = (rows - 1) * segments
  positions.push(...points[0].toArray(), ...points[rows - 1].toArray())
  for (let j = 0; j < segments; j++) {
    const k = (j + 1) % segments
    index.push(first, k, j, first + 1, last + j, last + k)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export type Weights = (x: number, y: number, z: number) => [number, number, number]
type Placement = { at?: [number, number, number]; rot?: [number, number, number]; scale?: number | [number, number, number] }

export function place({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Placement): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale),
  )
}

/** Junta peças coloridas em uma malha única (estática ou com esqueleto) mais o seu contorno. */
export class Sculpt {
  private parts: THREE.BufferGeometry[] = []
  private print?: THREE.BufferGeometry
  flat: boolean
  constructor(flat = true) {
    this.flat = flat
  }

  add(source: THREE.BufferGeometry, color: THREE.ColorRepresentation, where: Placement | THREE.Matrix4 = {}, bone: number | Weights = 0): this {
    const geometry = source.index ? source.toNonIndexed() : source.clone()
    geometry.applyMatrix4(where instanceof THREE.Matrix4 ? where : place(where))
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name)
    if (this.flat) geometry.computeVertexNormals()
    const position = geometry.attributes.position
    const count = position.count
    const { r, g, b } = new THREE.Color(color)
    const colors = new Float32Array(count * 3)
    const skinIndex = new Uint16Array(count * 4)
    const skinWeight = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      colors.set([r, g, b], i * 3)
      const [from, to, t] = typeof bone === 'number' ? [bone, 0, 0] : bone(position.getX(i), position.getY(i), position.getZ(i))
      skinIndex.set([from, to, 0, 0], i * 4)
      skinWeight.set([1 - t, t, 0, 0], i * 4)
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4))
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4))
    geometry.setAttribute('aSmooth', smoothNormals(geometry))
    this.parts.push(geometry)
    return this
  }

  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, where: Placement = {}, bone: number | Weights = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, where, bone)
  }

  geometry(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts)
    this.parts.forEach((part) => part.dispose())
    this.parts = []
    return merged
  }

  mesh(outline = true): THREE.Group {
    const geometry = this.geometry()
    geometry.deleteAttribute('skinIndex')
    geometry.deleteAttribute('skinWeight')
    const group = new THREE.Group()
    const body = new THREE.Mesh(geometry, solid)
    body.castShadow = body.receiveShadow = true
    group.add(body)
    if (outline) group.add(new THREE.Mesh(geometry, outlineWorld))
    return group
  }

  /** Pode ser chamado de novo com outros ossos: as cópias dividem a geometria. */
  skinned(root: THREE.Bone, bones: THREE.Bone[]): THREE.Group {
    const geometry = (this.print ??= this.geometry())
    const group = new THREE.Group()
    group.add(root)
    group.updateMatrixWorld(true)
    const skeleton = new THREE.Skeleton(bones)
    for (const material of [solidRim, outlineThin]) {
      const mesh = new THREE.SkinnedMesh(geometry, material)
      mesh.castShadow = material === solidRim
      mesh.frustumCulled = false
      mesh.bind(skeleton)
      group.add(mesh)
    }
    return group
  }
}

export function smoothNormals(geometry: THREE.BufferGeometry): THREE.BufferAttribute {
  const { position, normal } = geometry.attributes
  const sums = new Map<string, THREE.Vector3>()
  const keys: string[] = []
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 1000)},${Math.round(position.getY(i) * 1000)},${Math.round(position.getZ(i) * 1000)}`
    keys.push(key)
    const sum = sums.get(key) ?? v(0, 0, 0)
    sum.x += normal.getX(i)
    sum.y += normal.getY(i)
    sum.z += normal.getZ(i)
    sums.set(key, sum)
  }
  sums.forEach((sum) => sum.normalize())
  return new THREE.BufferAttribute(new Float32Array(keys.flatMap((key) => sums.get(key)!.toArray())), 3)
}
