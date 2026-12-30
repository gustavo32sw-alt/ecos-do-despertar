import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { HORIZON, SUN } from '../world/ground.ts'
import { SHADOW_REACH } from './settings.ts'
import { CRIMSON_WOODS_REGION } from '../data/crimson-woods.ts'

export type BiomeKey = 'village' | 'forest' | 'crystal' | 'crimson' | 'cliff' | 'darkwood' | 'market' | 'ruins' | 'blight' | 'castle' | 'cave'
export type Atmosphere = { fog: number; near: number; far: number; sky: number; ground: number; skyInt: number; sun: number; sunInt: number }

export const BIOME_LIGHT: Record<BiomeKey, Atmosphere> = {
  village: { fog: 0xcfe9f2, near: 62, far: 380, sky: 0x9cc8f0, ground: 0x5a7a48, skyInt: 1.55, sun: 0xffe2b8, sunInt: 2.35 },
  forest:  { fog: 0x8cb5b2, near: 40, far: 240, sky: 0xaed4dc, ground: 0x4f6858, skyInt: 1.25, sun: 0xdcebd2, sunInt: 1.75 },
  crystal: { fog: 0x7fb4d8, near: 36, far: 210, sky: 0x9fd0ff, ground: 0x3b4d74, skyInt: 1.3,  sun: 0xc6e2ff, sunInt: 1.45 },
  crimson: CRIMSON_WOODS_REGION.atmosphere,
  cliff: CRIMSON_WOODS_REGION.cliffAir,
  darkwood:{ fog: 0x26293d, near: 20, far: 120, sky: 0x4b5578, ground: 0x241f36, skyInt: 0.85, sun: 0x8ea0c8, sunInt: 0.65 },
  market:  { fog: 0x4a5568, near: 28, far: 135, sky: 0x8a9fc4, ground: 0x4a3e52, skyInt: 1.35, sun: 0xb0a0ff, sunInt: 0.75 },
  ruins:   { fog: 0x9aa4b0, near: 42, far: 215, sky: 0xbfc8d8, ground: 0x545464, skyInt: 1.15, sun: 0xe6e0d4, sunInt: 1.6  },
  blight:  { fog: 0x3c3a42, near: 26, far: 155, sky: 0x625f73, ground: 0x2b2429, skyInt: 0.85, sun: 0x9ea0b8, sunInt: 0.72 },
  castle:  { fog: 0x4a586e, near: 34, far: 200, sky: 0x9fb4d8, ground: 0x4a4a5e, skyInt: 1.45, sun: 0xc8d4ff, sunInt: 0.95 },
  cave:    { fog: 0x1c1a2e, near: 12, far: 62,  sky: 0x8f93d8, ground: 0x5a4a5e, skyInt: 1.05, sun: 0xaab4ff, sunInt: 0.55 },
}

const tmpFog = new THREE.Color()
const tmpSky = new THREE.Color()
const tmpGnd = new THREE.Color()
const tmpSun = new THREE.Color()

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const fog = (scene.fog = new THREE.Fog(HORIZON, 70, 430))
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1200)

  const sky = new THREE.HemisphereLight(0x9cc8f0, 0x5a7a48, 1.55)
  scene.add(sky)
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.35)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 160 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  scene.add(sun, sun.target)
  // Contraluz fria, do lado oposto ao sol, para as silhuetas não sumirem no escuro.
  const rim = new THREE.DirectionalLight(0x8fb8ff, 0.45)
  rim.position.set(-SUN.x, SUN.y * 0.5, -SUN.z)
  scene.add(rim)
  // As matrizes são calculadas uma vez por quadro em render(), não a cada passada.
  scene.matrixWorldAutoUpdate = false

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  // Limiar acima de 1: só cristais, chamas e lanternas brilham; reboco claro não estoura.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 1.05)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  let quality = 1.5
  function resize(): void {
    const ratio = Math.min(devicePixelRatio, quality)
    const h = innerHeight
    const w = innerWidth
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(ratio)
    composer.setSize(w, h)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  resize()

  return {
    renderer, scene, camera,
    /** Linhas de imagem do cenário: diz ao culling o que já ficou pequeno demais para ver. */
    get lines() { return innerHeight * renderer.getPixelRatio() },
    setQuality(value: number) {
      quality = value
      resize()
    },
    /** Luz do dia ou penumbra da mina. */
    setCave(cave: boolean) {
      fog.color.set(cave ? 0x1c1a2e : HORIZON)
      ;[fog.near, fog.far] = cave ? [12, 62] : [70, 430]
      sky.color.set(cave ? 0x8f93d8 : 0x9cc8f0)
      sky.groundColor.set(cave ? 0x5a4a5e : 0x5a7a48)
      sky.intensity = cave ? 1.05 : 1.55
      sun.color.set(cave ? 0xaab4ff : 0xffe2b8)
      sun.intensity = cave ? 0.55 : 2.35
      rim.intensity = cave ? 0 : 0.45
      renderer.setClearColor(cave ? 0x1c1a2e : 0x000000)
    },
    /** Transição suave de neblina e iluminação por bioma. */
    blendBiome(key: BiomeKey, dt: number) {
      const t = BIOME_LIGHT[key]
      const k = 1 - Math.exp(-1.4 * dt)
      fog.color.lerp(tmpFog.setHex(t.fog), k)
      fog.near += (t.near - fog.near) * k
      fog.far += (t.far - fog.far) * k
      sky.color.lerp(tmpSky.setHex(t.sky), k)
      sky.groundColor.lerp(tmpGnd.setHex(t.ground), k)
      sky.intensity += (t.skyInt - sky.intensity) * k
      sun.color.lerp(tmpSun.setHex(t.sun), k)
      sun.intensity += (t.sunInt - sun.intensity) * k
    },
    /** Clarão breve dos raios sobre o Castelo do Rei Caído. */
    flashLightning(amount: number) {
      sky.intensity = Math.min(2.6, sky.intensity + amount * 1.15)
      sun.intensity = Math.min(3.1, sun.intensity + amount * 1.35)
    },
    /** A sombra acompanha o foco em passos de textura, para as bordas não tremerem. */
    render(focus: THREE.Vector3) {
      const snap = (SHADOW_REACH * 2) / 2048
      sun.target.position.set(Math.round(focus.x / snap) * snap, focus.y, Math.round(focus.z / snap) * snap)
      sun.position.copy(SUN).multiplyScalar(70).add(sun.target.position)
      scene.updateMatrixWorld()
      composer.render()
    },
  }
}
