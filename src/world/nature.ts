import * as THREE from 'three'
import { parts, texture, type ModelName, type TextureName } from '../engine/assets.ts'
import { toon, uTime } from '../engine/sculpt.ts'
import { SHADOW_REACH } from '../engine/settings.ts'
import type { ViewCuller } from '../engine/visibility.ts'
import { addCircle } from './colliders.ts'
import { BOUNDS, CLEARINGS, edgeDistance, height, inVillage, noise, pathDistance, PLACES, POND, random } from './layout.ts'

/** Distância câmera→jogador: folhagem mais próxima que isso, no centro da tela, abre um buraco. */
export const uFocus = { value: 6 }

const HOLE = `
  float viewDepth = vViewPosition.z;
  if (viewDepth < uFocus - .6) {
    float hole = 1. - smoothstep(.2, .42, length(vViewPosition.xy) / max(viewDepth, .1));
    float grain = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584))));
    if (hole > grain || viewDepth < 1.2) discard;
  }`

/** Folhagem dos modelos: mantém a normal esférica nos dois lados da folha, balança e abre o buraco da câmera. */
function foliage(map: TextureName, sway: number): THREE.MeshToonMaterial {
  const material = toon({ map: texture(map), alphaTest: 0.45, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uFocus, uTime, uSway: { value: sway } })
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform float uFocus;\nvoid main() {${HOLE}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform float uTime;\nuniform float uSway;\nvoid main() {')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wind = uTime * 1.4 + instanceMatrix[3].x * .3 + instanceMatrix[3].z * .2;
        transformed.xz += (sin(wind + position.y * .7) + .4 * sin(wind * 2.3 + position.x * 2.)) * uSway * position.y;`)
  }
  return material
}

type Layer = { geometry: THREE.BufferGeometry; material: THREE.Material; tinted?: boolean; shadow?: boolean; lod?: 'near' | 'far' }
type Instance = { x: number; z: number; scale: number; turn: number; tint: THREE.Color; sink?: number; stretch?: number }

function scatter(layers: Layer[], instances: Instance[], cell = 60): THREE.Group {
  const group = new THREE.Group()
  const chunks = new Map<string, Instance[]>()
  for (const item of instances) {
    const key = `${Math.floor(item.x / cell)},${Math.floor(item.z / cell)}`
    chunks.set(key, [...(chunks.get(key) ?? []), item])
  }
  const dummy = new THREE.Object3D()
  for (const [key, items] of chunks) {
    const chunk = new THREE.Group()
    const bounds = new THREE.Box3()
    const [cx, cz] = key.split(',').map(Number)
    chunk.userData.center = { x: (cx + 0.5) * cell, z: (cz + 0.5) * cell }
    for (const { geometry, material, tinted, shadow, lod } of layers) {
      const mesh = new THREE.InstancedMesh(geometry, material, items.length)
      items.forEach((item, i) => {
        dummy.position.set(item.x, height(item.x, item.z) - (item.sink ?? 0.1), item.z)
        dummy.rotation.y = item.turn
        dummy.scale.set(item.scale, item.scale * (item.stretch ?? 1), item.scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        if (tinted) mesh.setColorAt(i, item.tint)
      })
      mesh.castShadow = !!shadow
      mesh.receiveShadow = true
      mesh.userData.lod = lod
      mesh.computeBoundingSphere()
      const sphere = mesh.boundingSphere!
      const r = sphere.radius
      bounds.expandByPoint(new THREE.Vector3(sphere.center.x - r, sphere.center.y - r, sphere.center.z - r))
      bounds.expandByPoint(new THREE.Vector3(sphere.center.x + r, sphere.center.y + r, sphere.center.z + r))
      chunk.add(mesh)
    }
    chunk.userData.sphere = bounds.getBoundingSphere(new THREE.Sphere())
    group.add(chunk)
  }
  return group
}

/** O lago veio depois: descarta o que cairia nele só no fim do sorteio, para nenhuma outra árvore mudar de lugar. */
const flooded = (x: number, z: number, margin: number) => Math.hypot(x - POND.x, z - POND.z) < POND.r + margin
const isClear = (x: number, z: number, margin: number) => CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + margin)

const landmark = (place: { x: number; z: number }, dx: number, dz: number, scale: number): Instance => ({ x: place.x + dx, z: place.z + dz, scale, turn: dx, tint: new THREE.Color(0xffffff), sink: 0.2 })
const LANDMARKS = {
  red: [landmark(PLACES.crystal, 9, -9, 0.95), landmark(PLACES.clearing, -17, -12, 0.7)],
  dead: [landmark(PLACES.ruins_trail, 7, -6, 0.9), landmark(PLACES.mine_trail, -7, -6, 0.75)],
}

export function buildNature(occupied: (x: number, z: number, margin: number) => boolean) {
  const rnd = random(99)
  const broad: Instance[] = []
  const pines: Instance[] = []
  const blossoms: Instance[] = []
  const step = 6.2
  for (let gx = BOUNDS.minX + 6; gx < BOUNDS.maxX - 6; gx += step)
    for (let gz = BOUNDS.minZ + 6; gz < BOUNDS.maxZ - 6; gz += step) {
      const [x, z] = [gx + (rnd() - 0.5) * 4.6, gz + (rnd() - 0.5) * 4.6]
      const [edge, town] = [edgeDistance(x, z), inVillage(x, z)]
      const roll = rnd()
      if (edge > 52 || pathDistance(x, z) < 2.3 || isClear(x, z, 0.5) || occupied(x, z, 3.2)) continue
      if (edge < -2 ? roll > (town ? 0.13 : 0.66) : roll > 0.8) continue
      const pine = !town && noise(x / 38 + 9, z / 38) > (edge > 6 ? 0.4 : 0.56)
      const item: Instance = {
        x, z,
        scale: (town ? 0.72 : 0.95) * (0.8 + rnd() * 0.5),
        stretch: 0.9 + rnd() * 0.25,
        turn: rnd() * 6.28,
        tint: new THREE.Color().setHSL(0.17 + rnd() * 0.12, 0.35, 0.72 + rnd() * 0.16),
      }
      if (flooded(x, z, 3.5)) continue
      if (pine) pines.push(item)
      else if (town && rnd() < 0.34) blossoms.push({ ...item, tint: new THREE.Color(0xffffff) })
      else broad.push(item)
      if (edge < 2) addCircle(x, z, 0.42 * item.scale)
    }

  const wood = (name: TextureName) => toon({ map: texture(name) })
  const bark = wood('bark_normaltree.webp')
  const tree = (model: ModelName, leaves: THREE.Material, trunk: THREE.Material, items: Instance[]) =>
    scatter(parts(model).map(({ material, geometry }): Layer => {
      const leafy = material.includes('Leaves')
      return { geometry, material: leafy ? leaves : trunk, tinted: leafy, shadow: true, lod: material.startsWith('longe:') ? 'far' : 'near' }
    }), items, 64)
  const [green, cherry, needle] = [foliage('leaves_normaltree_c.webp', 0.006), foliage('leaves_cerejeira.webp', 0.006), foliage('leaf_pine_c.webp', 0.004)]
  const half = (items: Instance[], k: number) => items.filter((_, i) => i % 2 === k)
  const trees = [
    tree('commontree_3', green, bark, half(broad, 0)),
    tree('commontree_5', green, bark, half(broad, 1)),
    tree('commontree_5', cherry, bark, blossoms),
    tree('pine_5', needle, bark, half(pines, 0)),
    tree('pine_4', needle, bark, half(pines, 1)),
    // Marcos únicos: a árvore vermelha guarda o cristal; a seca, o caminho das ruínas.
    tree('twistedtree_1', foliage('leaves_twistedtree_c.webp', 0.004), wood('bark_twistedtree.webp'), LANDMARKS.red),
    tree('deadtree_1', green, wood('bark_deadtree.webp'), LANDMARKS.dead),
  ]

  const rockItems: Instance[] = []
  const flowerItems: Instance[] = []
  const mushroomItems: Instance[] = []
  const bushItems: Instance[] = []
  const fernItems: Instance[] = []
  for (let i = 0; i < 9000; i++) {
    const [x, z] = [BOUNDS.minX + rnd() * 360, BOUNDS.minZ + rnd() * 460]
    const edge = edgeDistance(x, z)
    const path = pathDistance(x, z)
    if (edge > 30 || path < 0.5 || occupied(x, z, 1)) continue
    const roll = rnd()
    const base = { x, z, turn: rnd() * 6.28, tint: new THREE.Color(0xffffff) }
    if (roll < 0.05 && path > 1.6 && !isClear(x, z, -4)) {
      const scale = 0.18 + rnd() * rnd() * 0.75
      if (flooded(x, z, 0.5)) continue
      rockItems.push({ ...base, scale, sink: scale * 0.1 })
      if (scale > 0.35 && edge < 2) addCircle(x, z, scale * 1.4)
    } else if (roll < 0.42 && edge < 4 && noise(x / 9 + 40, z / 9) > 0.55) {
      if (!flooded(x, z, 1)) flowerItems.push({ ...base, scale: 0.2 + rnd() * 0.14, sink: 0 })
    } else if (roll < 0.48 && !inVillage(x, z) && edge < 3) {
      if (!flooded(x, z, 1)) mushroomItems.push({ ...base, scale: 0.7 + rnd() * 1.1, sink: 0 })
    } else if (roll < 0.56 && path > 1.4 && !isClear(x, z, 0) && edge < 14) {
      bushItems.push({ ...base, scale: 0.7 + rnd() * 0.55, sink: 0.05, tint: new THREE.Color().setHSL(0.17 + rnd() * 0.12, 0.35, 0.78) })
    } else if (roll < 0.7 && !inVillage(x, z) && edge < 8 && !isClear(x, z, -2)) {
      fernItems.push({ ...base, scale: 0.11 + rnd() * 0.1, sink: 0 })
    }
  }
  const dry = (items: Instance[]) => items.filter(({ x, z }) => !flooded(x, z, 1))
  const materials: Record<string, THREE.Material> = {
    Rocks: wood('rocks_diffuse.webp'), Mushrooms: wood('mushrooms.webp'),
    Leaves: foliage('leaves.webp', 0.02), Flowers: foliage('flowers.webp', 0.02), Leaves_NormalTree: green, Leaves_TwistedTree: green,
  }
  const plant = (model: ModelName, items: Instance[], shadow = false) =>
    scatter(parts(model).map(({ material, geometry }) => ({ geometry, material: materials[material], tinted: material.includes('Tree'), shadow })), items, 40)
  const third = (items: Instance[], k: number) => items.filter((_, i) => i % 3 === k)
  const small = [
    plant('rock_medium_1', third(rockItems, 0), true), plant('rock_medium_2', third(rockItems, 1), true), plant('rock_medium_3', third(rockItems, 2), true),
    plant('flower_3_group', half(flowerItems, 0)), plant('flower_4_group', half(flowerItems, 1)),
    plant('mushroom_common', mushroomItems, true), plant('fern_1', dry(fernItems)),
    plant('bush_common', dry(half(bushItems, 0)), true), plant('bush_common_flowers', dry(half(bushItems, 1)), true),
  ]
  return { trees, small }
}

/** Perto, a árvore inteira; longe, a versão leve. Plantas pequenas somem com a distância. */
export function updateNature(nature: ReturnType<typeof buildNature>, from: { x: number; z: number }, view: ViewCuller): void {
  const far = (chunk: THREE.Object3D) => Math.hypot(chunk.userData.center.x - from.x, chunk.userData.center.z - from.z)
  for (const group of nature.trees)
    for (const chunk of group.children) {
      const sphere = chunk.userData.sphere as THREE.Sphere
      const seen = far(chunk) < 430 && view.sees(sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius)
      // Às costas da câmera a árvore some da imagem, mas a sombra dela ainda pode cair à frente: fica só a versão leve, só na sombra.
      const casts = !seen && Math.hypot(sphere.center.x - from.x, sphere.center.z - from.z) < sphere.radius + SHADOW_REACH
      chunk.visible = seen || casts
      if (!chunk.visible) continue
      if (casts) {
        for (const mesh of chunk.children) mesh.visible = mesh.userData.lod === 'far' && mesh.castShadow
        continue
      }
      const distance = far(chunk)
      const previous = chunk.userData.activeLod as 'near' | 'far' | undefined
      const lod = previous === 'near' && distance < 66 ? 'near' : previous === 'far' && distance > 58 ? 'far' : distance < 62 ? 'near' : 'far'
      chunk.userData.activeLod = lod
      for (const mesh of chunk.children) mesh.visible = mesh.userData.lod === lod
    }
  for (const group of nature.small) for (const chunk of group.children) {
    const sphere = chunk.userData.sphere as THREE.Sphere
    chunk.visible = far(chunk) < 80 && view.sees(sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius)
  }
}
