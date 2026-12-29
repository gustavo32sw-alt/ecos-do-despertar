import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { HORIZON, SUN } from '../world/ground.ts'

const SHADOW_REACH = 38

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(HORIZON, 70, 430)
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1200)

  scene.add(new THREE.HemisphereLight(0xd6ecff, 0x8f86b8, 1.55))
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.35)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 160 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  scene.add(sun, sun.target)

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  // Limiar acima de 1: só cristais, chamas e lanternas brilham; reboco claro não estoura.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 1.05)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  let quality = 1.5
  function resize(): void {
    const ratio = Math.min(devicePixelRatio, quality)
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth, innerHeight, false)
    composer.setPixelRatio(ratio)
    composer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  resize()

  return {
    renderer, scene, camera,
    setQuality(value: number) {
      quality = value
      resize()
    },
    /** A sombra acompanha o foco em passos de textura, para as bordas não tremerem. */
    render(focus: THREE.Vector3) {
      const snap = (SHADOW_REACH * 2) / 2048
      sun.target.position.set(Math.round(focus.x / snap) * snap, focus.y, Math.round(focus.z / snap) * snap)
      sun.position.copy(SUN).multiplyScalar(70).add(sun.target.position)
      composer.render()
    },
  }
}
