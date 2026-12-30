import * as THREE from 'three'
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

/** Camada 0: cenário. Camada 1: personagens, com o que carregam, e tudo que é transparente e pode passar na frente deles. */
export const ACTORS = 1

let roots: THREE.Object3D[] = []
let [age, known] = [0, -1]
/** Procura personagens novos na cena só de vez em quando; nos já conhecidos, marca também a arma recém-trocada. */
export function markCrispActors(scene: THREE.Object3D): void {
  if (known !== scene.children.length || ++age > 30) {
    ;[age, known, roots] = [0, scene.children.length, []]
    scene.traverse((node) => node.userData.crispActor && roots.push(node))
  }
  for (const root of roots) if (root.visible) root.traverse((node) => node.layers.set(ACTORS))
}

/**
 * Cenário em 240 linhas e personagens em resolução cheia, cada um desenhado uma vez só.
 * A oclusão entre os dois sai das duas profundidades.
 */
export class SceneryPixelsPass extends Pass {
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private scenery = new THREE.WebGLRenderTarget(1, 240, {
    type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  })
  private actors = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  private material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { full: { value: null }, world: { value: null }, sceneDepth: { value: null }, actorDepth: { value: null }, texel: { value: new THREE.Vector2() }, range: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D full, world, sceneDepth, actorDepth; uniform vec2 texel, range;
      float metres(float depth){ return range.x * range.y / (range.y - depth * (range.y - range.x)); }
      float ground(vec2 offset){ return texture2D(sceneDepth, vUv + offset * texel).r; }
      void main(){
        float actor = texture2D(actorDepth, vUv).r;
        // Um ponto grosso do cenário cobre um pedaço de chão inclinado: vale o vizinho mais fundo, para os pés não sumirem.
        float back = max(ground(vec2(0.)), max(max(ground(vec2(0., 1.)), ground(vec2(0., -1.))), max(ground(vec2(1., 0.)), ground(vec2(-1., 0.)))));
        bool seen = actor < 0.999999 && metres(actor) <= metres(back) + 0.05;
        gl_FragColor = seen ? texture2D(full, vUv) : texture2D(world, vUv);
      }`,
  })
  private quad = new FullScreenQuad(this.material)

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    super()
    this.scene = scene
    this.camera = camera
    this.actors.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
    this.scenery.depthTexture = new THREE.DepthTexture(1, 240, THREE.UnsignedIntType)
  }

  setSize(width: number, height: number): void {
    this.actors.setSize(width, height)
    this.scenery.setSize(Math.max(1, Math.round(240 * width / height)), 240)
    this.material.uniforms.texel.value.set(1 / this.scenery.width, 1 / 240)
  }

  render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget): void {
    const { scene, camera } = this
    const layers = camera.layers.mask
    const shadowUpdate = renderer.shadowMap.autoUpdate
    const autoClear = renderer.autoClear
    try {
      renderer.autoClear = true
      // Aqui nascem as sombras do quadro, as dos personagens inclusive (a câmera do sol vê as duas camadas).
      camera.layers.set(0)
      renderer.setRenderTarget(this.scenery)
      renderer.render(scene, camera)
      renderer.shadowMap.autoUpdate = false
      camera.layers.set(ACTORS)
      renderer.setRenderTarget(this.actors)
      renderer.render(scene, camera)
    } finally {
      camera.layers.mask = layers
      renderer.shadowMap.autoUpdate = shadowUpdate
      renderer.autoClear = autoClear
    }
    const { uniforms } = this.material
    uniforms.full.value = this.actors.texture
    uniforms.world.value = this.scenery.texture
    uniforms.sceneDepth.value = this.scenery.depthTexture
    uniforms.actorDepth.value = this.actors.depthTexture
    uniforms.range.value.set(camera.near, camera.far)
    renderer.setRenderTarget(this.renderToScreen ? null : write)
    this.quad.render(renderer)
  }

  dispose(): void {
    this.scenery.dispose(); this.actors.dispose(); this.material.dispose(); this.quad.dispose()
  }
}
