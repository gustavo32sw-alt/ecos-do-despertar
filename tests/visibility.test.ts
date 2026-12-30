import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { ViewCuller, mineOccludes } from '../src/engine/visibility.ts'
import { ROOMS } from '../src/world/layout.ts'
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
