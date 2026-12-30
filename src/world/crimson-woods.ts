import * as THREE from 'three'
import { createBrickMaps, createFloorTileMaps } from '../engine/procedural-textures.ts'
import { CRIMSON_WOODS_REGION, cliffEdge } from '../data/crimson-woods.ts'
import { addOutline, getToonRamp } from '../engine/toon.ts'
import { addCircle } from './colliders.ts'
import { createContactShadow } from './props-hd.ts'
import { random } from './layout.ts'
import { SEA_LEVEL } from './terrain.ts'

/** Torre do Mago Carmesim no fim da estrada de outono. */
export function buildCrimsonTower(): THREE.Group {
  const g = new THREE.Group()
  const ramp = getToonRamp()
  const stone = createBrickMaps(3, 5, '#6e646c')
  const floor = createFloorTileMaps(2, 2)

  const wallMat = new THREE.MeshStandardMaterial({
    map: stone.map,
    bumpMap: stone.bumpMap,
    bumpScale: 0.05,
    roughnessMap: stone.roughnessMap,
    roughness: 1,
    flatShading: true,
  })
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 2.6, 10), wallMat)
  base.position.y = 1.3
  base.castShadow = base.receiveShadow = true
  g.add(base)
  const paving = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.14, 24), new THREE.MeshStandardMaterial({ map: floor.map, bumpMap: floor.bumpMap, roughnessMap: floor.roughnessMap, roughness: 1 }))
  paving.position.y = 0.02
  paving.receiveShadow = true
  g.add(paving, createContactShadow(11, 11))

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.1, 14, 10), wallMat)
  shaft.position.y = 9.5
  shaft.castShadow = shaft.receiveShadow = true
  addOutline(shaft, 1.025, 0x16121c)
  g.add(shaft)

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.4, 8.5, 10),
    new THREE.MeshToonMaterial({ color: 0x6b2848, gradientMap: ramp }),
  )
  roof.position.y = 20.5
  roof.castShadow = true
  addOutline(roof, 1.03, 0x1a0c18)
  g.add(roof)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 4.5, 8), wallMat)
    turret.position.set(Math.sin(a) * 3.1, 16.8, Math.cos(a) * 3.1)
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4.2, 8), roof.material)
    spire.position.set(turret.position.x, 21.1, turret.position.z)
    turret.castShadow = spire.castShadow = true
    g.add(turret, spire)
  }

  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb85c).multiplyScalar(1.9) })
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.4, 0.2), winMat)
    win.position.set(Math.sin(a) * 3.65, 12.2 + (i % 2) * 1.4, Math.cos(a) * 3.65)
    win.rotation.y = a
    g.add(win)
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.4), new THREE.MeshToonMaterial({ color: 0x3a2320, gradientMap: ramp }))
  door.position.set(0, 1.15, 5)
  const lintel = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 6, 12, Math.PI), new THREE.MeshToonMaterial({ color: 0x8a7a74, gradientMap: ramp }))
  lintel.position.set(0, 2.1, 5.1)
  g.add(door, lintel)
  return g
}

/** Rocha irregular por seções empilhadas; cada seção é [centro x, y, z, raio x, raio z]. */
function crag(sections: [number, number, number, number, number][], sides: number, seed: number): THREE.BufferGeometry {
  const rnd = random(seed)
  const position: number[] = []
  const index: number[] = []
  sections.forEach(([x, y, z, rx, rz], row) => {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2
      const grow = row ? 0.82 + rnd() * 0.36 : 1
      position.push(x + Math.cos(a) * rx * grow, y - (row ? rnd() * 1.6 : 0), z + Math.sin(a) * rz * grow)
      if (!row) continue
      const [p, q] = [(row - 1) * sides + j, (row - 1) * sides + ((j + 1) % sides)]
      index.push(p, q, p + sides, q, q + sides, p + sides)
    }
  })
  const top = position.push(sections[0][0], sections[0][1], sections[0][2]) / 3 - 1
  for (let j = 0; j < sides; j++) index.push(top, (j + 1) % sides, j)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  const flat = geometry.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

/** A laje onde a torre se pendura: uma cunha de rocha que nasce da falésia e avança sobre o mar, com o pescoço da estrada em cima. */
function hangingShelf(): THREE.Group {
  const { shelf, level, road } = CRIMSON_WOODS_REGION
  const group = new THREE.Group()
  const rock = new THREE.MeshToonMaterial({ color: 0x7d6a66, gradientMap: getToonRamp() })
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  const land = road[road.length - 1]
  const toLand = (t: number): [number, number] => [shelf.x + (land.x + 14 - shelf.x) * t, shelf.z + (land.z - shelf.z) * t]
  // Cada seção desce e recua para a parede: vista do lado, a torre fica no ar.
  const wedge = [[0, 0, 1.03], [0, 1.6, 1.08], [0.12, 6, 0.94], [0.34, 12, 0.72], [0.6, 20, 0.5], [0.9, 30, 0.3]].map(([t, down, size]): [number, number, number, number, number] => {
    const [x, z] = toLand(t)
    return [x, level - 0.04 - down, z, shelf.r * size, shelf.r * size]
  })
  add(crag(wedge, 15, 71), rock)
  add(new THREE.CircleGeometry(shelf.r - 0.5, 30).rotateX(-Math.PI / 2).translate(shelf.x, level + 0.01, shelf.z), new THREE.MeshToonMaterial({ color: 0x8c4e34, gradientMap: getToonRamp() }))
  // Pescoço
  const [ax, az] = [land.x - shelf.x, land.z - shelf.z]
  const length = Math.hypot(ax, az)
  const neck = crag([[0, 0, 0, 6, length / 2 + 10], [0, -1.4, 0, 6.2, length / 2 + 10], [0, -6, 1, 4, length / 2 + 8], [0, -13, 4, 1.6, length / 2 + 3]], 14, 72)
  add(neck.rotateY(Math.atan2(ax, az)).translate((land.x + shelf.x) / 2, level - 0.02, (land.z + shelf.z) / 2), rock)
  // A estrada continua por cima, até a porta.
  add(new THREE.PlaneGeometry(3.6, length + 17).translate(0, -4, 0).rotateX(-Math.PI / 2).rotateY(Math.atan2(ax, az)).translate((land.x + shelf.x) / 2, level + 0.03, (land.z + shelf.z) / 2), new THREE.MeshToonMaterial({ color: 0xc79d67, gradientMap: getToonRamp() }))
  return group
}

/** Lascas de rocha encostadas na falésia, para a parede não ser lisa. */
function cliffFace(): THREE.InstancedMesh {
  const rnd = random(4817)
  const { center, half, level } = CRIMSON_WOODS_REGION
  const at: THREE.Matrix4[] = []
  for (let z = center.z - half.z - 14; z < center.z + half.z + 12; z += 5.5) {
    let x = -470
    while (cliffEdge(x, z) < 2) x -= 0.5
    for (const y of [level * 0.62, level * 0.2, SEA_LEVEL - 2]) {
      const [size, tall] = [3.4 + rnd() * 3, 8 + rnd() * 6]
      at.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x - (level - y) * 0.06 + rnd() * 1.5, Math.min(y + (rnd() - 0.5) * 7, level - 2 - tall), z + (rnd() - 0.5) * 3),
        new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3)),
        new THREE.Vector3(size, tall, size),
      ))
    }
  }
  const mesh = new THREE.InstancedMesh(crag([[0, 0.9, 0, 0.45, 0.45], [0, 0.4, 0, 0.85, 0.85], [0, -0.4, 0, 1, 1], [0, -1, 0, 0.7, 0.7]], 7, 73), new THREE.MeshToonMaterial({ color: 0x7d6a66, gradientMap: getToonRamp() }), at.length)
  at.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
  mesh.receiveShadow = true
  return mesh
}

/** Torre, laje e falésia. As árvores do bosque são plantadas em `nature.ts`. */
export function buildCrimsonWoods(): THREE.Group {
  const { towerAt, level, road } = CRIMSON_WOODS_REGION
  const tower = buildCrimsonTower()
  tower.position.set(towerAt.x, level, towerAt.z)
  tower.rotation.y = Math.atan2(road[road.length - 1].x - towerAt.x, road[road.length - 1].z - towerAt.z)
  addCircle(towerAt.x, towerAt.z, 5.2)
  return new THREE.Group().add(hangingShelf(), cliffFace(), tower)
}
