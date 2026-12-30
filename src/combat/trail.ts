import * as THREE from 'three'

const SAMPLES = 8
const LIFE = 0.18
const SEGMENTS = 32

/** Fita que segue a lâmina: guarda as últimas posições do forte e da ponta e as liga com uma curva. */
export class SwordTrail {
  readonly mesh: THREE.Mesh
  private history: { base: THREE.Vector3; tip: THREE.Vector3; age: number }[] = []
  private uniforms = { color: { value: new THREE.Color() }, fade: { value: 0 } }

  constructor() {
    const uv: number[] = []
    const index: number[] = []
    for (let i = 0; i <= SEGMENTS; i++) {
      uv.push(i / SEGMENTS, 0, i / SEGMENTS, 1)
      if (i < SEGMENTS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geometry.setIndex(index)
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.uniforms,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // uv.x: 0 na lâmina, 1 no fim da cauda; uv.y: 0 no forte, 1 na ponta.
      fragmentShader: `uniform vec3 color; uniform float fade; varying vec2 vUv;
        void main() {
          float tail = 1.0 - vUv.x;
          float core = smoothstep(0.6, 0.95, vUv.y) * tail;
          gl_FragColor = vec4(mix(color, vec3(1.0), core), tail * tail * (0.2 + 0.8 * smoothstep(0.0, 0.6, vUv.y)) * fade);
          #include <colorspace_fragment>
        }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  /** `blade` só chega enquanto a arma corta; sem ele, a fita se apaga sozinha. */
  update(dt: number, blade?: { base: THREE.Vector3; tip: THREE.Vector3 }, color?: number): void {
    for (const sample of this.history) sample.age += dt
    if (blade) this.history.unshift({ ...blade, age: 0 })
    this.history = this.history.filter((sample) => sample.age < LIFE).slice(0, SAMPLES)
    this.mesh.visible = this.history.length > 1
    if (!this.mesh.visible) return
    if (color !== undefined) this.uniforms.color.value.setHex(color)
    this.uniforms.fade.value = 1 - this.history[0].age / LIFE
    const base = new THREE.CatmullRomCurve3(this.history.map((s) => s.base))
    const tip = new THREE.CatmullRomCurve3(this.history.map((s) => s.tip))
    const position = this.mesh.geometry.attributes.position
    const point = new THREE.Vector3()
    for (let i = 0; i <= SEGMENTS; i++) {
      base.getPoint(i / SEGMENTS, point)
      position.setXYZ(i * 2, point.x, point.y, point.z)
      tip.getPoint(i / SEGMENTS, point)
      position.setXYZ(i * 2 + 1, point.x, point.y, point.z)
    }
    position.needsUpdate = true
  }
}
