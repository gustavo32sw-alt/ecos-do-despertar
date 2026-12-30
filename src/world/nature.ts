import * as THREE from 'three'
import { parts, texture, type ModelName, type TextureName } from '../engine/assets.ts'
import { glow, toon, uTime } from '../engine/sculpt.ts'
import { SHADOW_REACH } from '../engine/settings.ts'
import type { ViewCuller } from '../engine/visibility.ts'
import { addCircle } from './colliders.ts'
import { CRIMSON_WOODS_REGION, cliffEdge, groveLand, shelfEdge } from '../data/crimson-woods.ts'
import { overSea, BOUNDS, CLEARINGS, DEPTH, WIDTH, blightFactor, contentEdge, height, inVillage, noise, pathDistance, PLACES, POND, random, LANDMARKS as SITES, underBridge } from './layout.ts'
import { BIOMES, SEA_LEVEL, biomeOf, elevation, riverDistance } from './terrain.ts'

export const uFocus = { value: 6 }

const HOLE = `
float viewDepth = vViewPosition.z;
if (viewDepth < uFocus - .6) {
  float hole = 1. - smoothstep(.2, .42, length(vViewPosition.xy) / max(viewDepth, .1));
  float grain = fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584))));
  if (hole > grain || viewDepth < 1.2) discard;
}`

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

function scatter(layers: Layer[], instances: Instance[], cell = 60, near = 62): THREE.Group {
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
    chunk.userData.near = near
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

/** Longe do conteúdo, leito de rio e mar ficam sem planta; os locais têm chão aberto. */
const flooded = (x: number, z: number, margin: number) =>
  Math.hypot(x - POND.x, z - POND.z) < POND.r + margin || underBridge(x, z) || overSea(x, z) > 0 ||
  (contentEdge(x, z) > 8 && (riverDistance(x, z) < 7 || elevation(x, z) < SEA_LEVEL + 1 || SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r)))
const isClear = (x: number, z: number, margin: number) => CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + margin)

const landmark = (place: { x: number; z: number }, dx: number, dz: number, scale: number): Instance => ({ x: place.x + dx, z: place.z + dz, scale, turn: dx, tint: new THREE.Color(0xffffff), sink: 0.2 })
const LANDMARKS = {
  red: [landmark(PLACES.crystal, 9, -9, 0.95), landmark(PLACES.clearing, -17, -12, 0.7)],
  dead: [landmark(PLACES.ruins_trail, 7, -6, 0.9), landmark(PLACES.mine_trail, -7, -6, 0.75)],
}

/** As três árvores do Bosque Carmesim, bem mais juntas que na mata comum. Feitas no Blockbench: ver tools/carmesim. */
function crimsonTrees(occupied: (x: number, z: number, margin: number) => boolean) {
  const rnd = random(4816)
  const { center, half, elder } = CRIMSON_WOODS_REGION
  const kinds: Instance[][] = [[], [], []]
  const step = 6.6
  for (let gx = center.x - half.x - 16; gx < center.x + half.x; gx += step)
    for (let gz = center.z - half.z; gz < center.z + half.z; gz += step) {
      const [x, z] = [gx + (rnd() - 0.5) * 4.6, gz + (rnd() - 0.5) * 4.6]
      const [roll, kind] = [rnd(), rnd()]
      if (groveLand(x, z) > -1 || cliffEdge(x, z) > -5 || shelfEdge(x, z) < 8 || roll > 0.8 || pathDistance(x, z) < 3.2 || occupied(x, z, 3.2)) continue
      // Clareiras do Ancião e dos Brotos: nelas só entra árvore fina.
      if (Math.hypot(x - elder.x, z - elder.z) < 19) continue
      const open = noise(x / 26 + 5, z / 26) > 0.64
      if (open && roll > 0.25) continue
      const which = open || kind < 0.5 ? 0 : kind < 0.8 ? 1 : 2
      const scale = [0.95, 0.88, 0.95][which] * (0.85 + rnd() * 0.45)
      kinds[which].push({ x, z, scale, stretch: 0.92 + rnd() * 0.2, turn: rnd() * 6.28, tint: new THREE.Color().setHSL(rnd() * 0.09, 0.3, 0.8 + rnd() * 0.12), sink: 0.15 })
      addCircle(x, z, [0.4, 1.05, 0.65][which] * scale)
    }
  return kinds
}

export function buildNature(taken: (x: number, z: number, margin: number) => boolean) {
  // O bosque carmesim tem árvores próprias.
  const occupied = (x: number, z: number, margin: number) => taken(x, z, margin) || groveLand(x, z) < 4 || shelfEdge(x, z) < 6
  const rnd = random(99)
  const broad: Instance[] = []
  const pines: Instance[] = []
  const blossoms: Instance[] = []
  const deadForest: Instance[] = []
  const step = 6.2
  for (let gx = BOUNDS.minX + 6; gx < BOUNDS.maxX - 6; gx += step)
    for (let gz = BOUNDS.minZ + 6; gz < BOUNDS.maxZ - 6; gz += step) {
      const [x, z] = [gx + (rnd() - 0.5) * 4.6, gz + (rnd() - 0.5) * 4.6]
      const [edge, town] = [contentEdge(x, z), inVillage(x, z)]
      const roll = rnd()
      if (pathDistance(x, z) < 2.3 || isClear(x, z, 0.5) || occupied(x, z, 3.2)) continue
      // Longe do que é montado à mão, quem manda na densidade é o bioma.
      const biome = edge > 30 ? biomeOf(x, z) : undefined
      if (biome ? roll > BIOMES[biome].trees : edge < -2 ? roll > (town ? 0.13 : 0.66) : roll > 0.7) continue
      const blight = blightFactor(x, z)
      const pine = !town && (biome ? biome === 'snow' || (biome === 'forest' && rnd() < 0.6) : noise(x / 38 + 9, z / 38) > (edge > 6 ? 0.4 : 0.56))
      const item: Instance = {
        x, z,
        scale: (town ? 0.72 : 0.95) * (0.8 + rnd() * 0.5),
        stretch: 0.9 + rnd() * 0.25,
        turn: rnd() * 6.28,
        tint: new THREE.Color().setHSL(0.17 + rnd() * 0.12, 0.35, 0.72 + rnd() * 0.16),
      }
      if (flooded(x, z, 3.5)) continue
      if (biome === 'snow') item.tint.setRGB(1.7, 1.8, 2)
      if (biome === 'savanna') item.tint.setRGB(2.1, 1.05, 0.35)
      if (biome === 'swamp') item.tint.setRGB(0.75, 0.7, 0.4)
      if (biome === 'rocky') deadForest.push({ ...item, tint: new THREE.Color(0x6a625a) })
      else if (blight > 0.35) deadForest.push({ ...item, scale: 0.85 + rnd() * 0.5, tint: new THREE.Color(0x4a433d) })
      else if (pine) pines.push(item)
      else if (town && rnd() < 0.34) blossoms.push({ ...item, tint: new THREE.Color(0xffffff) })
      else broad.push(item)
      addCircle(x, z, 0.42 * item.scale)
    }

  const wood = (name: TextureName) => toon({ map: texture(name) })
  const bark = wood('bark_normaltree.webp')
  const deadBark = toon({ map: texture('bark_deadtree.webp'), color: 0x625a5d })
  const tree = (model: ModelName, leaves: THREE.Material, trunk: THREE.Material, items: Instance[], cell = 64, near = 62) =>
    scatter(parts(model).map(({ material, geometry }): Layer => {
      const leafy = material.includes('Leaves')
      return { geometry, material: leafy ? leaves : material.includes('brilho') ? amber : trunk, tinted: leafy, shadow: true, lod: material.startsWith('longe:') ? 'far' : 'near' }
    }), items, cell, near)
  const [green, cherry, needle] = [foliage('leaves_normaltree_c.webp', 0.006), foliage('leaves_cerejeira.webp', 0.006), foliage('leaf_pine_c.webp', 0.004)]
  const amber = glow(0xffb03a, 1.7)
  const [crimson, crimsonBark] = [foliage('carmesim.png', 0.005), wood('carmesim.png')]
  const half = (items: Instance[], k: number) => items.filter((_, i) => i % 2 === k)
  const trees = [
    tree('commontree_3', green, bark, half(broad, 0)),
    tree('commontree_5', green, bark, half(broad, 1)),
    tree('commontree_5', cherry, bark, blossoms),
    tree('pine_5', needle, bark, half(pines, 0)),
    tree('pine_4', needle, bark, half(pines, 1)),
    tree('twistedtree_1', foliage('leaves_twistedtree_c.webp', 0.004), wood('bark_twistedtree.webp'), LANDMARKS.red),
    tree('deadtree_1', green, deadBark, [...LANDMARKS.dead, ...deadForest]),
    // Mata fechada: blocos menores e detalhe só de perto, senão são centenas de árvores completas por quadro.
    ...crimsonTrees(taken).map((items, i) => tree(`arvore_carmesim_${(i + 1) as 1 | 2 | 3}`, crimson, crimsonBark, items, 32, 42)),
  ]

  const rockItems: Instance[] = []
  const flowerItems: Instance[] = []
  const mushroomItems: Instance[] = []
  const bushItems: Instance[] = []
  const fernItems: Instance[] = []
  for (let i = 0; i < 26000; i++) {
    const [x, z] = [BOUNDS.minX + rnd() * WIDTH, BOUNDS.minZ + rnd() * DEPTH]
    const edge = contentEdge(x, z)
    const path = pathDistance(x, z)
    if (edge > 30 || path < 0.5 || (groveLand(x, z) < 4 ? taken(x, z, 1) || cliffEdge(x, z) > -3 : occupied(x, z, 1))) continue
    const roll = rnd()
    const blight = blightFactor(x, z)
    const base = { x, z, turn: rnd() * 6.28, tint: new THREE.Color(0xffffff) }
    if (roll < 0.05 && path > 1.6 && !isClear(x, z, -4)) {
      const scale = 0.18 + rnd() * rnd() * 0.75
      if (flooded(x, z, 0.5)) continue
      rockItems.push({ ...base, scale, sink: scale * 0.1 })
      if (scale > 0.35) addCircle(x, z, scale * 1.4)
    } else if (roll < 0.42 && edge < 4 && blight <= 0.25 && noise(x / 9 + 40, z / 9) > 0.55) {
      if (!flooded(x, z, 1)) flowerItems.push({ ...base, scale: 0.2 + rnd() * 0.14, sink: 0 })
    } else if (roll < 0.48 && !inVillage(x, z) && edge < 3) {
      if (!flooded(x, z, 1)) mushroomItems.push({ ...base, scale: 0.7 + rnd() * 1.1, sink: 0 })
    } else if (roll < 0.56 && path > 1.4 && !isClear(x, z, 0) && edge < 14 && blight <= 0.45) {
      if (groveLand(x, z) < 6) continue
      bushItems.push({ ...base, scale: 0.7 + rnd() * 0.55, sink: 0.05, tint: new THREE.Color().setHSL(0.17 + rnd() * 0.12, 0.35, 0.78) })
    } else if (roll < 0.7 && !inVillage(x, z) && edge < 8 && !isClear(x, z, -2) && blight <= 0.45) {
      if (groveLand(x, z) < 6) continue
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
  return { trees, small, blossomSpots: blossoms.map(({ x, z }) => ({ x, z })) }
}

export function updateNature(nature: ReturnType<typeof buildNature>, from: { x: number; z: number }, view: ViewCuller): void {
  const far = (chunk: THREE.Object3D) => Math.hypot(chunk.userData.center.x - from.x, chunk.userData.center.z - from.z)
  for (const group of nature.trees)
    for (const chunk of group.children) {
      const sphere = chunk.userData.sphere as THREE.Sphere
      const seen = far(chunk) < 430 && view.sees(sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius)
      const casts = !seen && Math.hypot(sphere.center.x - from.x, sphere.center.z - from.z) < sphere.radius + SHADOW_REACH
      chunk.visible = seen || casts
      if (!chunk.visible) continue
      if (casts) {
        for (const mesh of chunk.children) mesh.visible = mesh.userData.lod === 'far' && mesh.castShadow
        continue
      }
      const distance = far(chunk)
      const previous = chunk.userData.activeLod as 'near' | 'far' | undefined
      const lod = distance < chunk.userData.near + (previous === 'near' ? 4 : previous === 'far' ? -4 : 0) ? 'near' : 'far'
      chunk.userData.activeLod = lod
      for (const mesh of chunk.children) mesh.visible = mesh.userData.lod === lod
    }
  for (const group of nature.small) for (const chunk of group.children) {
    const sphere = chunk.userData.sphere as THREE.Sphere
    chunk.visible = far(chunk) < 80 && view.sees(sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius)
  }
}
