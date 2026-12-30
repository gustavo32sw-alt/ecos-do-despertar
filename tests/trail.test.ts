import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { SwordTrail } from '../src/combat/trail.ts'

test('a fita aparece durante o corte e se apaga depois', () => {
  const trail = new SwordTrail()
  for (let i = 0; i < 4; i++) trail.update(1 / 60, { base: new THREE.Vector3(i, 0, 0), tip: new THREE.Vector3(i, 1, 0) }, 0xffffff)
  assert.ok(trail.mesh.visible)
  assert.ok(trail.mesh.geometry.attributes.position.array.every(Number.isFinite))
  trail.update(0.2)
  assert.ok(!trail.mesh.visible)
})
