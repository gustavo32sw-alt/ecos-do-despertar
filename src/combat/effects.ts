import { lootModel } from '../entities/item-models.ts'
import type { ItemId } from '../data/items.ts'
import * as THREE from 'three'
import { ACTORS } from '../engine/scenery-pixels.ts'
import { glow, tube } from '../engine/sculpt.ts'
import { height, type Point } from '../world/layout.ts'

type Timed = { object: THREE.Object3D; life: number; age: number; tick: (t: number, dt: number) => void }
const PARTICLES = 260

/** Efeitos só representam o que a simulação decidiu; nenhum dano nasce aqui. */
export class Effects {
  readonly group = new THREE.Group()
  private timed: Timed[] = []
  private motes: THREE.InstancedMesh
  private state = Array.from({ length: PARTICLES }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0, gravity: 0 }))
  private next = 0
  private dummy = new THREE.Object3D()

  constructor() {
    this.motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), PARTICLES)
    this.motes.frustumCulled = false
    for (let i = 0; i < PARTICLES; i++) this.motes.setColorAt(i, new THREE.Color(1, 1, 1))
    this.group.add(this.motes)
  }

  burst(at: THREE.Vector3, color: number, amount: number, { speed = 3, size = 0.06, life = 0.5, gravity = 6, bright = 1.4, up = 0.4 } = {}): void {
    for (let i = 0; i < amount; i++) {
      const slot = this.next
      this.next = (slot + 1) % PARTICLES
      const s = this.state[slot]
      s.p.copy(at)
      s.v.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.8))
      s.v.y += speed * up
      s.max = s.life = life * (0.6 + Math.random() * 0.7)
      s.size = size * (0.6 + Math.random() * 0.8)
      s.gravity = gravity
      this.motes.setColorAt(slot, new THREE.Color(color).multiplyScalar(bright))
    }
    this.motes.instanceColor!.needsUpdate = true
  }

  loot(item: ItemId, at: THREE.Vector3, target: () => THREE.Vector3): void {
    const object = lootModel(item)
    this.add(object, 1.2, (t) => {
      object.position.copy(at).lerp(target(), Math.max(0, (t - .45) / .55))
      object.position.y += Math.sin(t * Math.PI) * .65
      object.rotation.y = t * 5
      object.scale.setScalar(Math.max(.04, 1 - Math.max(0, t - .7) / .3))
    })
  }

  private add(object: THREE.Object3D, life: number, tick: Timed['tick']): void {
    // Rastro ou aviso transparente precisa passar também por cima dos personagens.
    object.traverse((node) => node instanceof THREE.Mesh && (node.material as THREE.Material).transparent && node.layers.enable(ACTORS))
    this.group.add(object)
    this.timed.push({ object, life, age: 0, tick })
    tick(0, 0)
  }

  /** Rastro do golpe: um arco que varre e se desfaz. */
  slash(at: THREE.Vector3, yaw: number, { tilt = 0, reach = 1.7, reverse = false, color = 0xbfe6ff, life = 0.24 } = {}): void {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, color: { value: new THREE.Color(color) }, flip: { value: reverse ? 1 : 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float t; uniform vec3 color; uniform float flip;
        void main(){ float a = (atan(vP.y, vP.x) + 1.35) / 2.7; a = mix(a, 1. - a, flip);
          float r = length(vP); float head = t * 1.9; float trail = smoothstep(head - .85, head, a) * step(a, head);
          float edge = smoothstep(.5, .98, r) * smoothstep(1.001, .985, r);
          float alpha = trail * edge * (1. - smoothstep(.55, 1., t));
          gl_FragColor = vec4(mix(color, vec3(1.), smoothstep(.86, .97, r)) * 1.5, alpha); }`,
    })
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.45, 1, 40, 4, -1.35, 2.7), material)
    mesh.scale.setScalar(reach)
    // O anel nasce em XY apontando para +X; deitado e girado, passa a apontar para a frente do golpe.
    const lay = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -Math.PI / 2))
    const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt)
    mesh.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(roll).multiply(lay)
    mesh.position.copy(at)
    this.add(mesh, life, (t) => (material.uniforms.t.value = t))
  }

  ring(at: Point, radius: number, color: number, life = 0.45): void {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, depthWrite: false, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), material)
    mesh.position.set(at.x, height(at.x, at.z) + 0.15, at.z)
    this.add(mesh, life, (t) => {
      mesh.scale.setScalar(0.2 + radius * (1 - (1 - t) ** 3))
      material.opacity = 1 - t
    })
  }

  /** Aviso no chão: enche até o instante do golpe. Devolve a função que o cancela. */
  telegraph(shape: 'circle' | 'line', at: Point, yaw: number, size: { length: number; width: number }, life: number, safe = false): () => void {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: safe ? -8 : -4,
      uniforms: { t: { value: 0 }, safe: { value: safe ? 1 : 0 }, line: { value: shape === 'line' ? 1 : 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vUv; uniform float t; uniform float line; uniform float safe;
        void main(){ vec2 q = vUv * 2. - 1.; float d = mix(length(q), abs(q.x), line); if (line < .5 && d > 1.) discard;
          float fill = mix(step(d, t), step(vUv.y, t), line);
          float border = line > .5 ? max(smoothstep(.86, .9, d), smoothstep(.97, .98, vUv.y)) : smoothstep(.93, .95, d);
          vec4 danger = vec4(mix(vec3(1., .42, .16), vec3(1., .8, .4), border), .16 + fill * .3 + border * .6);
          gl_FragColor = mix(danger, vec4(mix(vec3(.3, .95, .5), vec3(.8, 1., .8), border), .82), safe); }`,
    })
    const flat = shape === 'circle' ? new THREE.PlaneGeometry(size.length * 2, size.length * 2, 10, 10) : new THREE.PlaneGeometry(size.width, size.length, 2, 12).translate(0, size.length / 2, 0)
    flat.rotateX(-Math.PI / 2)
    if (shape === 'line') flat.rotateY(Math.PI)
    flat.rotateY(yaw)
    const p = flat.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i) + at.x, p.getZ(i) + at.z) + 0.1)
    const mesh = new THREE.Mesh(flat, material)
    mesh.position.set(at.x, 0, at.z)
    if (safe) mesh.renderOrder = 1
    this.add(mesh, life, (t) => (material.uniforms.t.value = t))
    const entry = this.timed.at(-1)!
    return () => (entry.age = entry.life)
  }

  /** Poça de seiva: assenta no terreno e some no fim. */
  puddle(at: Point, radius: number, life: number): void {
    const flat = new THREE.CircleGeometry(radius, 28).rotateX(-Math.PI / 2)
    const p = flat.attributes.position
    for (let i = 0; i < p.count; i++) {
      const wave = i ? 0.9 + Math.sin(i * 1.35) * 0.1 : 1
      const [x, z] = [p.getX(i) * wave, p.getZ(i) * wave]
      p.setXYZ(i, x, height(x + at.x, z + at.z) + 0.07, z)
    }
    const material = new THREE.MeshBasicMaterial({ color: 0xe2a02e, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
    const mesh = new THREE.Mesh(flat, material)
    mesh.position.set(at.x, 0, at.z)
    this.add(mesh, life, (t) => (material.opacity = 0.72 * Math.min(1, t * 20, (1 - t) * 5)))
  }

  /** Zona segura: círculo verde com uma coluna de luz, para ser achada de longe. */
  haven(at: Point, radius: number, life: number): () => void {
    const cancel = this.telegraph('circle', at, 0, { length: radius, width: 0 }, life, true)
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7dffa0).multiplyScalar(1.2), transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 7, 28, 1, true).translate(0, 3.5, 0), material)
    beam.position.set(at.x, height(at.x, at.z), at.z)
    this.add(beam, life, (t) => (beam.scale.y = Math.min(1, 0.1 + t * 6)))
    const entry = this.timed.at(-1)!
    return () => {
      cancel()
      entry.age = entry.life
    }
  }

  /** Raízes que sobem em volta de um alvo preso e o acompanham; `at` é a posição viva dele. */
  roots(at: THREE.Vector3, radius: number, life: number): void {
    const group = new THREE.Group()
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fae6a) })
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047
      const path = [[1.25, -0.15], [1.1, 0.35], [0.8, 0.7], [0.62, 0.62]].map(([r, y], k) => new THREE.Vector3(Math.cos(a + k * 0.28) * r * radius, y, Math.sin(a + k * 0.28) * r * radius))
      group.add(new THREE.Mesh(tube(path, [0.09, 0.07, 0.045, 0.015], 5), material))
    }
    this.add(group, life, (t) => {
      group.position.copy(at)
      group.scale.y = Math.max(0.01, Math.min(1, t * 14, (1 - t) * 9))
    })
  }

  /** Drops recolhidos: a recompensa já foi somada; isto é só a luz voando até o jogador. */
  collect(from: THREE.Vector3, to: () => THREE.Vector3, color: number): void {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), glow(color, 1.8))
    const start = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.3, (Math.random() - 0.5) * 1.4))
    this.add(mesh, 0.85 + Math.random() * 0.3, (t) => {
      const chase = Math.max(0, (t - 0.45) / 0.55) ** 2
      mesh.position.lerpVectors(start, to(), chase)
      mesh.position.y += Math.sin(Math.min(1, t * 2.2) * Math.PI) * 0.7
      mesh.rotation.y = t * 9
    })
  }

  update(dt: number): void {
    this.timed = this.timed.filter((item) => {
      item.age += dt
      if (item.age < item.life) {
        item.tick(item.age / item.life, dt)
        return true
      }
      this.group.remove(item.object)
      item.object.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
      return false
    })
    this.state.forEach((s, i) => {
      s.life -= dt
      s.v.y -= s.gravity * dt
      s.p.addScaledVector(s.v, dt)
      this.dummy.position.copy(s.p)
      this.dummy.scale.setScalar(s.life > 0 ? s.size * (s.life / s.max) : 0)
      this.dummy.updateMatrix()
      this.motes.setMatrixAt(i, this.dummy.matrix)
    })
    this.motes.instanceMatrix.needsUpdate = true
  }
}
