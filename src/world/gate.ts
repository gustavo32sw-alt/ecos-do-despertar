/** O Portão da floresta: dois pilares de pedra, arco de madeira, paliçada, hera e capim. A frente é o +z local. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ghibliMaterial, stoneTextures, woodTextures } from '../engine/ghibli.ts'
import { glow, toon } from '../engine/sculpt.ts'

export const GATE = { half: 5.2, width: 3.2, height: 9, plinth: 4, wall: 28, wallAt: 19.5 }
type Ground = (x: number, z: number) => number

const box = (w: number, h: number, d: number, radius = 0.12) => new RoundedBoxGeometry(w, h, d, 2, radius)

/** Junta as malhas de mesmo material: o portão inteiro sai em poucas chamadas de desenho. */
function bake(source: THREE.Group): THREE.Group {
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>()
  source.updateMatrixWorld(true)
  source.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone()
    const list = parts.get(object.material) ?? []
    parts.set(object.material, [...list, geometry.applyMatrix4(object.matrixWorld)])
  })
  const group = new THREE.Group()
  for (const [material, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material)
    mesh.castShadow = mesh.receiveShadow = !(material instanceof THREE.MeshBasicMaterial)
    group.add(mesh)
  }
  return group
}

type Scatter = (i: number, dummy: THREE.Object3D, color: THREE.Color) => void
function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, place: Scatter): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  for (let i = 0; i < count; i++) {
    place(i, dummy, color)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, color)
  }
  return mesh
}

const wave = (i: number, k: number) => Math.sin(i * k) * 0.5 + 0.5
const pickTone = (tones: number[], t: number) => tones[Math.min(tones.length - 1, Math.floor(t * tones.length))]

export function buildGate(ground: Ground): THREE.Group {
  const stone = ghibliMaterial(stoneTextures(7, [0.75, 1]), 0.05, 0x9fd0ff, 0.32)
  const cap = ghibliMaterial(stoneTextures(9, [1, 0.3]), 0.045, 0x9fd0ff, 0.28)
  // Cada face de uma tábua mostra uma só das oito tábuas da textura.
  const wood = ghibliMaterial(woodTextures(13, [0.125, 1]), 0.06, 0xffd8a0, 0.22)
  const roof = toon({ color: 0x3f7a58 })
  const darkWood = toon({ color: 0x3a2618 })
  const iron = toon({ color: 0x444a52 })
  const red = toon({ color: 0xb83a2e, side: THREE.DoubleSide })
  const gold = toon({ color: 0xf2c85a })
  const hole = new THREE.MeshBasicMaterial({ color: 0x20242c })
  const flame = glow(0xffd27a, 1.6)

  const solid = new THREE.Group()
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    solid.add(mesh)
    return mesh
  }

  const { half, width, height, plinth } = GATE
  const bodyH = height - 3.2
  for (const x of [-half, half]) {
    add(box(plinth, 1.4, plinth, 0.25), cap, x, 0.7, 0)
    add(box(width, bodyH, width, 0.28), stone, x, 1.4 + bodyH / 2, 0)
    add(box(width * 1.12, 0.55, width * 1.12, 0.15), cap, x, 1.4 + bodyH * 0.55, 0)
    for (const i of [-1, 0, 1]) add(box(0.7, 0.9, width * 1.15, 0.15), cap, x + i * width * 0.32, 1.15 + bodyH, 0)
    add(box(width * 1.35, 0.8, width * 1.35, 0.2), cap, x, height - 1, 0)
    for (const i of [-1, 0, 1]) for (const z of [-1, 1]) add(box(0.8, 0.9, 0.8), cap, x + i * width * 0.42, height - 0.35, z * width * 0.42)
    add(new THREE.ConeGeometry(width * 1.05, 3, 4, 1).rotateY(Math.PI / 4), roof, x, height + 1.6, 0)
    add(new THREE.SphereGeometry(0.34, 12, 10), gold, x, height + 3.3, 0)
    // Nicho, lanterna e escudo nas duas faces: dá para chegar dos dois lados.
    for (const face of [-1, 1]) {
      const z = (face * width) / 2
      add(new THREE.BoxGeometry(1.1, 1.6, 0.2), hole, x, 2.7, z + face * 0.02)
      add(new THREE.BoxGeometry(0.55, 0.75, 0.4), flame, x, 2.65, z + face * 0.28)
      add(new THREE.BoxGeometry(0.9, 0.14, 0.5), iron, x, 3.15, z + face * 0.22)
      const shield = add(new THREE.CircleGeometry(0.6, 5), red, x, 5.6, z + face * 0.14)
      shield.rotation.z = -Math.PI / 2
      shield.scale.set(1.15, 1, 1)
    }
  }

  // Viga com os veios deitados.
  const beam = box(half * 2 + 1.2, 0.9, 1.4)
  const uv = beam.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
  add(beam, wood, 0, height - 2.6, 0)
  add(box(half * 2 + 2.2, 0.45, 1.8, 0.08), darkWood, 0, height - 1.9, 0)
  for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.35, 0.95, 1.45), iron, x * (half - width / 2 - 0.3), height - 2.6, 0)

  // Fundo escuro e travessas, em trechos curtos para acompanhar o terreno.
  const plankH = 4.3
  const sections = 4
  const sectionLength = GATE.wall / sections
  for (const side of [-1, 1])
    for (let s = 0; s < sections; s++) {
      const x = side * GATE.wallAt + (s - (sections - 1) / 2) * sectionLength
      const y = ground(x, 0)
      add(new THREE.BoxGeometry(sectionLength, plankH * 0.8, 0.2), darkWood, x, y + plankH * 0.4, 0)
      for (const z of [-0.36, 0.36]) for (const at of [0.32, 0.72]) add(box(sectionLength, 0.38, 0.28, 0.06), darkWood, x, y + plankH * at, z)
    }

  const group = bake(solid)

  // Tábuas de ponta, cada uma com sua altura, largura, inclinação e cor.
  const plankW = 0.62
  const step = plankW + 0.06
  const count = Math.floor(GATE.wall / step)
  const plank = new THREE.BoxGeometry(plankW, plankH, 0.32, 2, 1, 1)
  const points = plank.getAttribute('position')
  for (let i = 0; i < points.count; i++)
    if (points.getY(i) > 0) points.setY(i, points.getY(i) + (Math.abs(points.getX(i)) < 0.01 ? 0.55 : -0.1))
  plank.computeVertexNormals()
  for (const side of [-1, 1]) {
    const planks = instanced(plank, wood, count, (i, dummy, color) => {
      const x = side * GATE.wallAt - GATE.wall / 2 + i * step + plankW / 2
      const tall = 0.86 + Math.sin(i * 12.9898) * 0.08 + Math.cos(i * 4.13) * 0.06
      const z = Math.sin(i * 3.1) * 0.05
      dummy.position.set(x, ground(x, z) + (plankH * tall) / 2, z)
      dummy.rotation.set(0, Math.sin(i * 7.7) * 0.04, 0)
      dummy.scale.set(0.92 + Math.sin(i * 5.3) * 0.08, tall, 1)
      const v = 0.88 + wave(i, 9.7) * 0.24
      color.setRGB(v, v * 0.96, v * 0.9)
    })
    planks.castShadow = planks.receiveShadow = true
    group.add(planks)
  }

  // Hera subindo pelas bordas dos pilares, na face da frente.
  const leaf = new THREE.PlaneGeometry(0.55, 0.42)
  const leafMat = toon({ side: THREE.DoubleSide })
  const greens = [0x2d5a34, 0x3f7a3e, 0x5a9a48, 0x7ab85a, 0x2a4d30]
  for (const [x, seed] of [[-half, 2], [half, 5]]) {
    const leaves = 170
    group.add(instanced(leaf, leafMat, leaves, (i, dummy, color) => {
      const t = i / leaves
      const edge = (i % 2 ? 1 : -1) * width * 0.42 + Math.sin(i * 3.1 + seed) * 0.5 + Math.sin(t * 14 + seed * 2.3) * 0.55
      const limit = width / 2 - 0.15
      const y = 1.4 + t * bodyH * (0.6 + Math.sin(i * 1.7) * 0.4)
      dummy.position.set(x + Math.max(-limit, Math.min(limit, edge)), y, width / 2 + 0.08 + Math.sin(i * 5.1 + seed) * 0.07)
      dummy.rotation.set(Math.sin(i * 2.3) * 0.5, Math.sin(i * 4.7) * 0.8, Math.sin(i * 6.1) * 0.7)
      dummy.scale.setScalar(0.6 + wave(i, 8.3) * 0.6)
      color.set(pickTone(greens, wave(i, 11.1)))
    }))
  }

  // Capim na base dos pilares e da paliçada, para quebrar a linha reta.
  const blade = new THREE.ConeGeometry(0.16, 1.1, 4).translate(0, 0.55, 0)
  const bladeMat = toon()
  const tones = [0x5a963c, 0x6da848, 0x84bd58, 0x4c8234, 0x9ccf64]
  const strips = [[-half, plinth, plinth / 2 + 0.15], [half, plinth, plinth / 2 + 0.15], [-GATE.wallAt, GATE.wall, 0.5], [GATE.wallAt, GATE.wall, 0.5]]
  strips.forEach(([center, length, offset], strip) => {
    group.add(instanced(blade, bladeMat, Math.floor(length * 2.2), (i, dummy, color) => {
      const x = center + wave(i + strip * 17, 12.3) * length - length / 2
      const z = offset + Math.sin(i * 4.7) * 0.25
      const s = 0.45 + wave(i, 7.1) * 0.7
      dummy.position.set(x, ground(x, z), z)
      dummy.rotation.set(0, Math.sin(i * 3.3) * Math.PI, Math.sin(i * 2.1) * 0.18)
      dummy.scale.set(s, s * (0.8 + Math.sin(i * 5.3) * 0.3), s)
      color.set(pickTone(tones, wave(i, 9.7)))
    }))
  })

  // Luz quente curta na frente de cada lanterna.
  for (const x of [-half, half]) {
    const lamp = new THREE.PointLight(0xffb45a, 5, 18, 2)
    lamp.position.set(x, 3.2, width / 2 + 1.2)
    group.add(lamp)
  }
  return group
}
