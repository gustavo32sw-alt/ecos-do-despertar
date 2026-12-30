import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { HORIZON, SUN } from '../world/ground.ts'
import { SHADOW_REACH } from './settings.ts'
import { ACTORS, markCrispActors, SceneryPixelsPass } from './scenery-pixels.ts'


export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const fog = (scene.fog = new THREE.Fog(HORIZON, 70, 430))
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1200)
  camera.layers.enable(1)

  const sky = new THREE.HemisphereLight(0xd6ecff, 0x8f86b8, 1.55)
  scene.add(sky)
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.35)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 160 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  // As luzes valem para as duas camadas, e a sombra recebe personagens e cenário numa passada só.
  for (const light of [sky, sun]) light.layers.enable(ACTORS)
  sun.shadow.camera.layers.enable(ACTORS)
  scene.add(sun, sun.target)
  // As matrizes são calculadas uma vez por quadro em render(), não a cada passada.
  scene.matrixWorldAutoUpdate = false

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 })
  const composer = new EffectComposer(renderer, target)
  // Só nas qualidades sem pixel: no modo padrão a passada seguinte já desenha tudo.
  const plain = new RenderPass(scene, camera)
  composer.addPass(plain)
  const sceneryPixels = new SceneryPixelsPass(scene, camera)
  composer.addPass(sceneryPixels)
  // Limiar acima de 1: só cristais, chamas e lanternas brilham; reboco claro não estoura.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 1.05)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  let quality = 240
  function resize(): void {
    const pixel = quality === 240
    const ratio = Math.min(devicePixelRatio, pixel ? 1.5 : quality)
    const h = innerHeight
    const w = innerWidth
    canvas.style.imageRendering = 'auto'
    sceneryPixels.enabled = pixel
    plain.enabled = !pixel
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
    get lines() { return quality === 240 ? 240 : innerHeight * renderer.getPixelRatio() },
    setQuality(value: number) {
      quality = value
      resize()
    },
    /** Luz do dia ou penumbra da mina. */
    setCave(cave: boolean) {
      fog.color.set(cave ? 0x1c1a2e : HORIZON)
      ;[fog.near, fog.far] = cave ? [12, 62] : [70, 430]
      sky.color.set(cave ? 0x8f93d8 : 0xd6ecff)
      sky.groundColor.set(cave ? 0x5a4a5e : 0x8f86b8)
      sky.intensity = cave ? 1.05 : 1.55
      sun.color.set(cave ? 0xaab4ff : 0xfff0d0)
      sun.intensity = cave ? 0.55 : 2.35
      renderer.setClearColor(cave ? 0x1c1a2e : 0x000000)
    },
    /** A sombra acompanha o foco em passos de textura, para as bordas não tremerem. */
    render(focus: THREE.Vector3) {
      const snap = (SHADOW_REACH * 2) / 2048
      sun.target.position.set(Math.round(focus.x / snap) * snap, focus.y, Math.round(focus.z / snap) * snap)
      sun.position.copy(SUN).multiplyScalar(70).add(sun.target.position)
      markCrispActors(scene)
      scene.updateMatrixWorld()
      composer.render()
    },
  }
}
