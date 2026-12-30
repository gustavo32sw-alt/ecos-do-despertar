import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { addBox } from '../src/world/colliders.ts'
import { PieceCuller, ViewCuller, landOccludes, mineOccludes } from '../src/engine/visibility.ts'
import { ROOMS, height } from '../src/world/layout.ts'
import { dungeonCells } from '../src/world/dungeon.ts'
import { buildSky } from '../src/world/ground.ts'
import { buildWater } from '../src/world/water.ts'

test('a câmera vê a frente e descarta objetos nas costas', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100)
  camera.position.set(0, 2, 0)
  camera.lookAt(0, 2, -10)
  const view = new ViewCuller()
  view.update(camera)
  assert.equal(view.sees(0, 2, -12, 1), true)
  assert.equal(view.sees(0, 2, 12, 1), false)
  assert.equal(view.sees(0, 2, -120, 1, 60), false)
  camera.lookAt(0, 2, 10)
  view.update(camera)
  assert.equal(view.sees(0, 2, 12, 1), true)
})

test('a rocha esconde a câmara lateral, mas a galeria aberta permanece visível', () => {
  assert.equal(mineOccludes(ROOMS.gallery, ROOMS.front), false)
  assert.equal(mineOccludes(ROOMS.branch, ROOMS.chamber), true)
})

test('o mapa rot-js mantém a mesma planta para a mesma semente', () => {
  const first = dungeonCells(27, 27, 318254)
  assert.deepEqual(first, dungeonCells(27, 27, 318254))
  assert.notDeepEqual(first, dungeonCells(27, 27, 318255))
  assert.ok(first.some(Boolean))
})

test('as nuvens usam uma chamada instanciada e a água tem geometria válida', () => {
  const sky = buildSky()
  const clouds = sky.children.filter((object): object is THREE.InstancedMesh => object instanceof THREE.InstancedMesh)
  assert.equal(clouds.length, 1)
  assert.equal(clouds[0].count, 135)
  const water = buildWater()
  assert.equal(water.group.children.length, 2)
  for (const object of water.group.children) {
    assert.ok(object instanceof THREE.Mesh)
    const positions = object.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < positions.count; i++) assert.ok(Number.isFinite(positions.getY(i)))
  }
})

test('casa fechada esconde quem está atrás; barraca vazada e campo aberto não', () => {
  // Campo aberto e plano, longe das construções do jogo: só estas duas caixas existem neste teste.
  const spot = { x: 0, z: 45 }
  const eye = new THREE.Vector3(spot.x, height(spot.x, spot.z + 10) + 2, spot.z + 10)
  const behind = [spot.x, height(spot.x, spot.z - 5) + 1, spot.z - 5] as const
  assert.equal(landOccludes(eye, ...behind, 1), false)
  const openStall = addBox(spot.x, spot.z, 9, 5, 0, 4)
  assert.equal(landOccludes(eye, ...behind, 1), false)
  openStall()
  const house = addBox(spot.x, spot.z, 9, 5, 0, 7, 5)
  assert.equal(landOccludes(eye, ...behind, 1), true)
  // Só a ponta de fora já basta para continuar desenhado.
  assert.equal(landOccludes(eye, spot.x + 6, behind[1], behind[2], 2), false)
  house()
  assert.equal(landOccludes(eye, ...behind, 1), false)
})

test('peça minúscula ao longe sai do desenho e volta de perto, sem mexer em visible', () => {
  const group = new THREE.Group()
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial())
  mesh.position.set(0, height(0, 45) + 1, 45)
  group.add(mesh)
  const camera = new THREE.PerspectiveCamera(52, 1.7, 0.1, 1200)
  const culler = new PieceCuller([group])
  camera.position.set(0, mesh.position.y, 145)
  culler.update(camera, 240)
  assert.equal(mesh.layers.mask, 0)
  camera.position.z = 50
  for (let i = 0; i < 8; i++) culler.update(camera, 240)
  assert.equal(mesh.layers.mask, 1)
  assert.equal(mesh.visible, true)
})
