import * as THREE from 'three'
import { CAMP_RADIUS, campFits, count, type Camp, type GameState } from '../game/state.ts'
import { Sculpt, glow, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle, free } from './colliders.ts'
import { GLADE, GLADE_DOOR, height, inMine, random, type Point } from './layout.ts'
import { glyph } from './mine.ts'
import type { Spot } from './props.ts'
import { reserve } from './village.ts'

const [CREAM, GREEN, WOOD, ROPE, LEATHER, IRON] = [0xf0e2c0, 0x3f7a55, 0x7b4f32, 0xd8c49a, 0x8a5a36, 0x4b5160]
const STONE = [0x9a9ba3, 0x8a8b95, 0xa6a7ad]
/** Abertura entre as pedras, para cada lado da entrada. */
const GAP = 0.36

/** Kit de Acampamento do Viajante, com a boca da tenda para +Z. Cabe em CAMP_RADIUS. */
function kit(): THREE.Group {
  const s = new Sculpt()
  const [half, tall, back, front] = [1.25, 1.85, -2.05, 0.1]
  const slope = Math.atan2(half, tall)
  const side = Math.hypot(half, tall) + 0.12
  const middle = (back + front) / 2
  for (const k of [-1, 1]) {
    const panel = (w: number, d: number, z: number, along: number, color: number, out = 0) =>
      s.box(0.05 + out, w, d, color, { at: [k * (half / 2 + Math.sin(slope) * along + out / 2), tall / 2 - Math.cos(slope) * along, z], rot: [0, 0, k * slope] })
    panel(side, front - back, middle, 0, CREAM)
    panel(0.2, front - back + 0.02, middle, side / 2 - 0.1, GREEN, 0.03)
    for (const z of [back + 0.06, front - 0.06]) panel(side, 0.14, z, 0, GREEN, 0.03)
    s.add(tube([v(k * (half + 0.06), -0.1, front + 0.08), v(-k * 0.12, tall + 0.22, front + 0.08)], [0.04, 0.035], 6), WOOD)
    s.add(tube([v(k * (half + 0.06), -0.1, back - 0.06), v(-k * 0.12, tall + 0.22, back - 0.06)], [0.04, 0.035], 6), WOOD)
    for (const z of [back + 0.15, front - 0.1]) {
      s.add(tube([v(k * 0.75, 0.75, z), v(k * 1.75, 0.03, z)], [0.013, 0.013], 4), ROPE)
      s.add(new THREE.CylinderGeometry(0.03, 0.015, 0.3, 5), WOOD, { at: [k * 1.76, 0.08, z], rot: [0, 0, k * -0.35] })
    }
  }
  s.add(tube([v(0, tall + 0.03, back - 0.22), v(0, tall + 0.03, front + 0.24)], [0.045, 0.045], 6), WOOD)
  const wall = new THREE.Shape([new THREE.Vector2(-half + 0.05, 0), new THREE.Vector2(half - 0.05, 0), new THREE.Vector2(0, tall - 0.06)])
  s.add(new THREE.ExtrudeGeometry(wall, { depth: 0.04, bevelEnabled: false }), 0xdcc99f, { at: [0, 0, back + 0.02] })
  // Leito: saco de dormir com a ponta dobrada e travesseiro.
  s.add(tube([v(0, 0.13, back + 0.2), v(0, 0.16, middle), v(0, 0.13, front + 0.25)], [[0.42, 0.12], [0.46, 0.16], [0.4, 0.11]], 10), 0xb5543f)
  s.box(0.9, 0.12, 0.3, 0xe6b86a, { at: [0, 0.27, -1.2], rot: [0.08, 0, 0] }).box(0.62, 0.14, 0.34, CREAM, { at: [0, 0.27, back + 0.4], rot: [0.15, 0, 0] })
  // Fogueira com tripé e panela.
  const [fx, fz] = [0.35, 1.65]
  for (let i = 0; i < 8; i++) s.add(new THREE.IcosahedronGeometry(0.13, 0), STONE[i % 3], { at: [fx + Math.cos(i * 0.785) * 0.4, 0.05, fz + Math.sin(i * 0.785) * 0.4], rot: [i, i, 0] })
  for (let i = 0; i < 3; i++) s.add(tube([v(-0.3, 0.05, 0), v(0.3, 0.15, 0)], [0.05, 0.04], 6), 0x4a3226, { at: [fx, 0, fz], rot: [0, i * 1.05, 0] })
  for (let i = 0; i < 3; i++) s.add(tube([v(fx + Math.cos(i * 2.1 + 0.5) * 0.55, 0, fz + Math.sin(i * 2.1 + 0.5) * 0.55), v(fx - Math.cos(i * 2.1 + 0.5) * 0.05, 1.15, fz - Math.sin(i * 2.1 + 0.5) * 0.05)], [0.03, 0.025], 5), WOOD)
  s.add(tube([v(fx, 1.05, fz), v(fx, 0.72, fz)], [0.01, 0.01], 4), IRON)
  s.add(new THREE.SphereGeometry(0.2, 12, 8), IRON, { at: [fx, 0.55, fz], scale: [1, 0.8, 1] }).add(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), 0xc98a4a, { at: [fx, 0.68, fz] }).add(new THREE.TorusGeometry(0.185, 0.02, 5, 14), IRON, { at: [fx, 0.68, fz], rot: [Math.PI / 2, 0, 0] })
  // Mochila de lona e couro, com a manta enrolada em cima, e a caixa pequena.
  s.box(0.46, 0.56, 0.3, 0xb9a06a, { at: [-1.25, 0.28, 0.95], rot: [-0.12, 0.5, 0] }).box(0.5, 0.2, 0.34, LEATHER, { at: [-1.25, 0.52, 0.95], rot: [-0.12, 0.5, 0] }).box(0.1, 0.12, 0.05, 0xdcae4c, { at: [-1.17, 0.42, 1.11], rot: [0, 0.5, 0] })
  s.add(tube([v(-1.52, 0.7, 1.08), v(-1, 0.7, 0.78)], [0.09, 0.09], 8), GREEN)
  s.box(0.5, 0.32, 0.36, 0xa9774a, { at: [1.35, 0.17, 0.9], rot: [0, -0.4, 0] }).box(0.54, 0.06, 0.4, WOOD, { at: [1.35, 0.35, 0.9], rot: [0, -0.4, 0] })
  return s.mesh()
}

export function buildCamp() {
  const group = new THREE.Group()
  const ground = height(GLADE.x, GLADE.z)
  reserve(GLADE, GLADE.r + 0.4)

  // Cinco pedras; a entrada fica no meio de um dos vãos.
  const [line, gold] = [glow(0x7fd8ff, 1.3), glow(0xffd98a, 1.4)]
  const rnd = random(41)
  const stones = new Sculpt()
  for (let i = 0; i < 5; i++) {
    const a = GLADE_DOOR + ((i + 0.5) / 5) * Math.PI * 2
    const [x, z] = [GLADE.x + Math.sin(a) * GLADE.r, GLADE.z + Math.cos(a) * GLADE.r]
    const tall = 2.1 + rnd() * 0.5
    const turn = a + Math.PI
    const m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, ground, z)
    const at = (y: number, lean: number) => m.clone().multiply(new THREE.Matrix4().makeRotationX(lean).setPosition(0, y, 0))
    stones.add(new THREE.CylinderGeometry(0.42, 0.62, tall, 5), STONE[i % 3], at(tall / 2 - 0.15, 0.05)).add(new THREE.ConeGeometry(0.42, 0.45, 5), STONE[(i + 1) % 3], at(tall + 0.06, 0.05)).add(new THREE.CylinderGeometry(0.8, 0.95, 0.24, 7), STONE[(i + 2) % 3], at(0.02, 0))
    const rune = glyph((['root', 'flame', 'star', 'flame', 'root'] as const)[i], gold)
    rune.scale.setScalar(0.62)
    rune.position.set(x - Math.sin(a) * 0.56, ground + tall * 0.62, z - Math.cos(a) * 0.56)
    rune.rotation.y = turn
    group.add(rune)
    addCircle(x, z, 0.62)
  }
  // Soleira: duas lajes baixas marcam por onde entrar.
  for (const k of [-1, 1]) stones.add(new THREE.BoxGeometry(1.1, 0.16, 0.8), STONE[1], new THREE.Matrix4().makeRotationY(GLADE_DOOR).setPosition(GLADE.x + Math.sin(GLADE_DOOR + k * 0.075) * GLADE.r, ground - 0.02, GLADE.z + Math.cos(GLADE_DOOR + k * 0.075) * GLADE.r))
  group.add(stones.mesh())

  // RingGeometry conta o ângulo a partir de +X; deitado, o sentido vira o de atan2(x, z) menos 90°.
  const [from, sweep] = [GLADE_DOOR - Math.PI / 2 + GAP, Math.PI * 2 - GAP * 2]
  const trace = new THREE.Mesh(new THREE.RingGeometry(GLADE.r - 0.07, GLADE.r + 0.07, 96, 1, from, sweep).rotateX(-Math.PI / 2), line)
  trace.position.set(GLADE.x, ground + 0.05, GLADE.z)
  const veil = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){ float wave = .5 + .5 * sin(vUv.x * 62.8 + sin(vUv.y * 5. + uTime) * 1.5 + uTime * .6);
        float ends = smoothstep(0., .02, vUv.x) * smoothstep(1., .98, vUv.x);
        gl_FragColor = vec4(vec3(.35, .72, 1.), pow(max(0., 1. - vUv.y), 1.8) * (.16 + .13 * wave) * ends); }`,
  })
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(GLADE.r, GLADE.r, 3, 72, 1, true, GLADE_DOOR + GAP, sweep), veil)
  wall.position.set(GLADE.x, ground + 1.55, GLADE.z)
  group.add(trace, wall)

  const spots: Spot[] = []
  const stoneSpot = { x: GLADE.x + Math.sin(GLADE_DOOR + Math.PI / 5) * GLADE.r, z: GLADE.z + Math.cos(GLADE_DOOR + Math.PI / 5) * GLADE.r }
  spots.push({ id: 'glade_stone', kind: 'inspect', label: 'Ler a pedra rúnica', mesh: new THREE.Object3D(), position: v(stoneSpot.x, ground, stoneSpot.z), gone: 0, text: '“Aqui nada que caça entra. Traga o seu abrigo e leve-o de volta.” Um Kit de Acampamento pode ser montado dentro do círculo. Boris sabe fazer um; dizem que há quem venda pronto.' })
  const pack: Spot = { id: 'camp_pack', kind: 'use', label: 'Desmontar o acampamento', mesh: new THREE.Object3D(), position: v(0, 0, 0), gone: 0, only: (s) => !!s.camp }
  spots.push(pack)

  // O acampamento só existe depois que o jogador o monta.
  const camp = kit()
  const flame = new THREE.Group()
  const fire = glow(0xff9a3a, 2)
  for (const [x, y, r, h] of [[0, 0.22, 0.13, 0.42], [0.1, 0.17, 0.08, 0.28], [-0.09, 0.16, 0.08, 0.26]]) flame.add(new THREE.Mesh(new THREE.ConeGeometry(r, h, 6).translate(x, y, 0), fire))
  flame.position.set(0.35, 0, 1.65)
  camp.add(flame)
  camp.visible = false
  const shade = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false })
  const ghost = new THREE.Group().add(new THREE.Mesh((camp.children[0] as THREE.Mesh).geometry, shade))
  const foot = new THREE.Mesh(new THREE.RingGeometry(CAMP_RADIUS - 0.07, CAMP_RADIUS, 48).rotateX(-Math.PI / 2).translate(0, 0.06, 0), shade)
  ghost.add(foot)
  ghost.visible = false
  group.add(camp, ghost)

  let solid: (() => void)[] = []
  const stand = (object: THREE.Object3D, { x, z, yaw }: Camp) => {
    object.position.set(x, height(x, z), z)
    object.rotation.y = yaw
  }
  const local = ({ x, z, yaw }: Camp, dx: number, dz: number): Point => ({ x: x + dx * Math.cos(yaw) + dz * Math.sin(yaw), z: z - dx * Math.sin(yaw) + dz * Math.cos(yaw) })

  return {
    group, spots,
    /** Deixa o cenário igual ao estado: acampamento de pé ou clareira vazia. */
    settle({ camp: now }: GameState): void {
      solid.forEach((clear) => clear())
      solid = []
      camp.visible = !!now
      if (!now) return
      stand(camp, now)
      const [tent, hearth, bag] = [local(now, 0, -1), local(now, 0.35, 1.65), local(now, -1.25, 0.95)]
      solid = [addBox(tent.x, tent.z, 2.5, 2.1, now.yaw, 1.9), addBox(hearth.x, hearth.z, 0.8, 0.8, now.yaw, 0.5)]
      pack.position.set(bag.x, height(bag.x, bag.z), bag.z)
    },
    /** Onde o kit cairia se fosse montado agora, e por que não pode (se não puder). */
    aim(player: { position: Point; yaw: number }, others: Point[]): { camp: Camp; refusal?: string } {
      const reach = CAMP_RADIUS + 0.9
      const next = { x: player.position.x + Math.sin(player.yaw) * reach, z: player.position.z + Math.cos(player.yaw) * reach, yaw: player.yaw + Math.PI }
      if (Math.hypot(next.x - GLADE.x, next.z - GLADE.z) > GLADE.r + 6) return { camp: next, refusal: 'Só dentro de uma clareira de cinco pedras' }
      if (!campFits(next)) return { camp: next, refusal: 'Precisa caber inteiro dentro do círculo' }
      if (!free(next.x, next.z, CAMP_RADIUS) || others.some((o) => Math.hypot(o.x - next.x, o.z - next.z) < CAMP_RADIUS)) return { camp: next, refusal: 'Tem algo no caminho' }
      return { camp: next }
    },
    preview(aim?: { camp: Camp; refusal?: string }): void {
      ghost.visible = !!aim
      if (!aim) return
      stand(ghost, aim.camp)
      shade.color.set(aim.refusal ? 0xff6a55 : 0x7dffa0)
    },
    /** Dá para começar a montar? Só o lugar é decidido depois, com a prévia. */
    ready: (state: GameState, at: Point) => !state.camp && count(state, 'camp_kit') > 0 && !inMine(at.x),
    animate(time: number) {
      veil.uniforms.uTime.value = time
      line.color.setRGB(0.5, 0.85, 1).multiplyScalar(1.15 + 0.2 * Math.sin(time * 1.4))
      flame.children.forEach((c, i) => c.scale.set(1, 0.85 + 0.3 * Math.sin(time * (9 + i * 3) + i), 1))
    },
  }
}
