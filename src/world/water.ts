import * as THREE from 'three'
import { createNoise2D } from 'simplex-noise'
import { noiseTexture } from '../engine/noise-texture.ts'
import { toon, uTime } from '../engine/sculpt.ts'
import { height, random, type Point } from './layout.ts'

export const WATER_CENTER = { x: -55, z: 70 }
export const WATER_RADIUS = 7

/** Água de anime: faixas de cor chapada do raso ao fundo, malha de luz que escorre, espuma na margem e brilhos. Sem reflexão extra. */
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
    const bank: number[] = []
    const indices: number[] = []
    for (let ring = 0; ring <= rings; ring++) for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2
      const radius = shore[i] * scale * ring / rings
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      vertices.push(x, height(center.x + x, center.z + z) + lift, z)
      bank.push(ring / rings)
      if (!ring || !i) continue
      const a = (ring - 1) * (segments + 1) + i - 1
      const b = ring * (segments + 1) + i - 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    // 0 no meio, 1 na margem, acompanhando o recorte dela.
    geometry.setAttribute('aShore', new THREE.Float32BufferAttribute(bank, 1))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  }

  const rim = new THREE.Mesh(surface(1.1, 0.12), toon({ color: 0x385c59, side: THREE.DoubleSide }))
  const material = new THREE.MeshBasicMaterial({ color: 0x367c86, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime, uNoise: { value: noiseTexture() } })
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float aShore; varying float vShore; varying vec2 vWater; void main() { vWater = position.xz; vShore = aShore;')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying float vShore; varying vec2 vWater; uniform float uTime; uniform sampler2D uNoise; void main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 flow = vec2(uTime * .012, uTime * -.009);
        float sway = texture2D(uNoise, vWater * .05 - flow).r - .5;
        float depth = 1. - vShore + sway * .22;
        vec3 tone = mix(vec3(.10,.50,.56), vec3(.05,.33,.46), step(.3, depth));
        tone = mix(tone, vec3(.035,.24,.38), step(.62, depth));
        // Dois veios que se cruzam: a luz só acende onde coincidem.
        float light = min(texture2D(uNoise, vWater * .075 + flow).b, texture2D(uNoise, vWater.yx * .085 - flow * 1.3).b);
        tone += vec3(.10,.22,.22) * smoothstep(.86, .9, light);
        float glint = texture2D(uNoise, vWater * .21 + flow * 3.).g * texture2D(uNoise, vWater * .17 - flow * 2.).g;
        tone = mix(tone, vec3(.92, 1., 1.), step(.52, glint));
        float edge = texture2D(uNoise, vWater * .13 + flow * .8).g * .09;
        float lap = .955 + sin(uTime * .8 + vWater.x * .35) * .018;
        float foam = step(lap, vShore + edge - .045);
        float ring = step(lap - .13, vShore + edge - .045) * step(vShore + edge - .045, lap - .1);
        diffuseColor.rgb = mix(tone, vec3(.80,.95,.95), max(foam * .9, ring * .45));
        diffuseColor.a = mix(.86, .95, foam);`)
  }
  const water = new THREE.Mesh(surface(1, 0.15), material)
  water.renderOrder = 1
  // Também por cima de quem está dentro dela.
  water.layers.enable(1)
  group.add(rim, water)
  return {
    group,
    contains(x: number, z: number, margin = 0) {
      return Math.hypot(x - center.x, z - center.z) < reach + margin
    },
  }
}
