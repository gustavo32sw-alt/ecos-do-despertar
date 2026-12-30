import * as THREE from 'three'
import { createNoise2D } from 'simplex-noise'
import { toon, uTime } from '../engine/sculpt.ts'
import { height, random, type Point } from './layout.ts'

export const WATER_CENTER = { x: -55, z: 70 }
export const WATER_RADIUS = 7

/** Espelho raso de água em cores planas; um shader leve dá movimento sem reflexão extra. */
export function buildWater(center: Point = WATER_CENTER, reach = WATER_RADIUS) {
  const group = new THREE.Group()
  group.position.set(center.x, 0, center.z)
  const noise = createNoise2D(random(904))
  const segments = 64
  const rings = 5
  const shore: number[] = []
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    shore.push(reach + noise(Math.cos(angle) * 2, Math.sin(angle) * 2) * 0.65)
  }
  shore[segments] = shore[0]

  const surface = (scale: number, lift: number) => {
    const vertices: number[] = []
    const indices: number[] = []
    for (let ring = 0; ring <= rings; ring++) for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2
      const radius = shore[i] * scale * ring / rings
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      vertices.push(x, height(center.x + x, center.z + z) + lift, z)
      if (!ring || !i) continue
      const a = (ring - 1) * (segments + 1) + i - 1
      const b = ring * (segments + 1) + i - 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  }

  const rim = new THREE.Mesh(surface(1.1, 0.12), toon({ color: 0x385c59, side: THREE.DoubleSide }))
  const material = new THREE.MeshBasicMaterial({ color: 0x367c86, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 vWater; void main() { vWater = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec2 vWater; uniform float uTime; void main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wave = sin(vWater.x * 1.8 + uTime * .55 + sin(vWater.y * 1.3) * .8);
        float ripple = sin(length(vWater - vec2(1.8, -1.2)) * 2.8 - uTime * .9);
        diffuseColor.rgb *= .88 + wave * .055 + ripple * .035;
        diffuseColor.a *= 1.0 - smoothstep(.78, 1.03, length(vWater) / ${reach.toFixed(1)}) * .3;`)
  }
  const water = new THREE.Mesh(surface(1, 0.15), material)
  water.renderOrder = 1
  group.add(rim, water)
  return {
    group,
    contains(x: number, z: number, margin = 0) {
      return Math.hypot(x - center.x, z - center.z) < reach + margin
    },
  }
}
