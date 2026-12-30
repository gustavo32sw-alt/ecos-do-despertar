import * as THREE from 'three'
import { CREATURES, type CreatureId } from '../data/creatures.ts'
import { Sculpt, tube, v } from '../engine/sculpt.ts'
import { clamp, random } from '../world/layout.ts'
import type { Body, Frame } from './monsters.ts'

/**
 * Corpos provisórios das seis criaturas da floresta, em código, até a prancha aprovada
 * ("Seis criaturas da floresta") virar modelo. Frente para +Z; a origem fica no chão.
 */
type Vec = [number, number, number]
type Rig = { s: Sculpt; ball: (color: THREE.ColorRepresentation, at: Vec, size: Vec, bone?: number, rot?: Vec) => void
  limb: (color: THREE.ColorRepresentation, points: Vec[], radii: number[], bone?: number) => void
  spike: (color: THREE.ColorRepresentation, at: Vec, tip: Vec, r: number, bone?: number) => void
  eyes: (x: number, y: number, z: number, r: number, bone: number, color?: number) => void }
/** Posições de descanso dos ossos: 0 corpo, 1 cabeça, 2 a 5 patas (frente e trás), 6 cauda ou enfeite. */
type Plan = { joints: Vec[]; stride: number; swing: number; hop?: boolean; squash?: boolean; build: (rig: Rig) => void }
const BODY = 0, HEAD = 1, FL = 2, FR = 3, BL = 4, BR = 5, TAIL = 6
const bright = (color: number, k: number) => new THREE.Color(color).multiplyScalar(k)

function rig(): Rig {
  const s = new Sculpt(false)
  const sphere = new THREE.SphereGeometry(1, 14, 10)
  const ball: Rig['ball'] = (color, at, size, bone = BODY, rot = [0, 0, 0]) => void s.add(sphere, color, { at, rot, scale: size }, bone)
  const limb: Rig['limb'] = (color, points, radii, bone = BODY) => void s.add(tube(points.map((p) => v(...p)), radii, 8), color, {}, bone)
  return {
    s, ball, limb,
    spike: (color, at, tip, r, bone = BODY) => limb(color, [at, tip], [r, 0.006], bone),
    eyes(x, y, z, r, bone, color = 0x1c1722) {
      for (const side of [-1, 1]) {
        ball(color, [side * x, y, z], [r * 0.8, r, r * 0.6], bone)
        ball(0xffffff, [side * x + r * 0.2, y + r * 0.4, z + r * 0.5], [r * 0.3, r * 0.3, r * 0.2], bone)
      }
    },
  }
}

const PLANS: Partial<Record<CreatureId, Plan>> = {
  boar: {
    joints: [[0, 0.72, 0], [0, 0.78, 0.55], [-0.27, 0.5, 0.4], [0.27, 0.5, 0.4], [-0.26, 0.5, -0.42], [0.26, 0.5, -0.42], [0, 0.85, -0.72]],
    stride: 3.2, swing: 0.6,
    build({ ball, limb, spike, eyes }) {
      const [hide, dark, moss, light] = [0x75543f, 0x4e372d, 0x5f9c3c, 0x8cc552]
      ball(hide, [0, 0.76, 0.18], [0.46, 0.48, 0.52])
      ball(hide, [0, 0.7, -0.32], [0.4, 0.4, 0.5])
      ball(dark, [0, 0.52, -0.02], [0.33, 0.26, 0.62])
      // Lombo tomado pelo musgo, com cerdas e dois cogumelos.
      ball(moss, [0, 1.05, 0.12], [0.37, 0.24, 0.5])
      ball(light, [0.12, 1.16, 0.2], [0.2, 0.14, 0.24])
      ball(moss, [-0.05, 0.97, -0.42], [0.29, 0.17, 0.34])
      for (let i = 0; i < 8; i++) spike(i % 2 ? light : 0x3f6e30, [Math.sin(i * 2.4) * 0.12, 1.12 - Math.max(0, i - 4) * 0.035, 0.5 - i * 0.15], [Math.sin(i * 2.4) * 0.16, 1.42 - Math.max(0, i - 4) * 0.06, 0.36 - i * 0.16], 0.05)
      for (const [x, y, z, r] of [[-0.24, 1.18, 0.02, 0.1], [-0.31, 1.05, -0.16, 0.07]] as const) {
        limb(0xf0e2c4, [[x, y - 0.08, z], [x - 0.02, y + 0.06, z]], [0.03, 0.025])
        ball(0xd9694a, [x - 0.02, y + 0.08, z], [r, r * 0.6, r])
      }
      ball(hide, [0, 0.78, 0.74], [0.3, 0.31, 0.32], HEAD)
      limb(0x8d6750, [[0, 0.73, 0.9], [0, 0.68, 1.14]], [0.2, 0.15], HEAD)
      ball(0xc58a78, [0, 0.68, 1.15], [0.155, 0.135, 0.05], HEAD)
      for (const x of [-1, 1]) {
        ball(0x5a3432, [x * 0.055, 0.69, 1.195], [0.025, 0.035, 0.015], HEAD)
        limb(0xf3e6c8, [[x * 0.15, 0.6, 1.0], [x * 0.27, 0.63, 1.12], [x * 0.29, 0.83, 1.17]], [0.055, 0.045, 0.008], HEAD)
        limb(dark, [[x * 0.19, 1.0, 0.7], [x * 0.33, 1.2, 0.66]], [0.09, 0.012], HEAD)
        ball(moss, [x * 0.13, 0.98, 0.86], [0.11, 0.05, 0.07], HEAD)
      }
      eyes(0.19, 0.86, 0.96, 0.05, HEAD)
      for (const [bone, x, z] of [[FL, -1, 0.4], [FR, 1, 0.4], [BL, -1, -0.42], [BR, 1, -0.42]] as const) {
        limb(hide, [[x * 0.26, 0.62, z], [x * 0.27, 0.3, z + 0.02], [x * 0.27, 0.1, z]], [0.17, 0.1, 0.085], bone)
        limb(0x2e2325, [[x * 0.27, 0.13, z], [x * 0.27, 0, z + 0.02]], [0.09, 0.105], bone)
      }
      limb(dark, [[0, 0.85, -0.76], [0.05, 0.95, -0.92], [0, 0.82, -1.0]], [0.04, 0.03, 0.05], TAIL)
    },
  },
  sap: {
    joints: [[0, 0, 0], [0, 0.75, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 1.05, 0]],
    stride: 3, swing: 0, hop: true, squash: true,
    build({ s, ball, limb, eyes }) {
      const profile = [[0.001, 0], [0.42, 0.01], [0.56, 0.12], [0.58, 0.3], [0.5, 0.52], [0.36, 0.72], [0.2, 0.9], [0.08, 1.04], [0.001, 1.12]].map(([x, y]) => new THREE.Vector2(x, y))
      s.add(new THREE.LatheGeometry(profile, 22), 0xe39a26)
      ball(0xffc85a, [0, 0.36, 0.17], [0.42, 0.33, 0.42])
      // Núcleo claro, aparecendo por dentro da barriga.
      ball(bright(0xfff0b0, 1.35), [0, 0.27, 0.45], [0.17, 0.15, 0.15])
      ball(0xfff4cf, [-0.27, 0.68, 0.2], [0.06, 0.11, 0.05], BODY, [0, 0, -0.5])
      for (let i = 0; i < 7; i++) ball(i % 2 ? 0xd1851d : 0xf0ae3c, [Math.cos(i * 0.9) * 0.54, 0.06, Math.sin(i * 0.9) * 0.54], [0.15, 0.08, 0.13])
      eyes(0.18, 0.58, 0.41, 0.075, BODY, 0x4a2410)
      limb(0x7a3d12, [[-0.06, 0.45, 0.545], [0, 0.425, 0.565], [0.06, 0.45, 0.545]], [0.012, 0.018, 0.012])
      limb(0x6b4a2a, [[0, 1.02, 0], [0.02, 1.2, 0], [0.09, 1.3, 0]], [0.045, 0.03, 0.02], TAIL)
      ball(0x6fb241, [0.24, 1.33, 0.02], [0.18, 0.035, 0.09], TAIL, [0, 0.2, 0.35])
      ball(0x93cf57, [-0.1, 1.3, 0.02], [0.14, 0.03, 0.075], TAIL, [0, -0.2, -0.5])
    },
  },
  beetle: {
    joints: [[0, 0.5, 0], [0, 0.5, 0.55], [-0.4, 0.42, 0.35], [0.4, 0.42, 0.35], [-0.4, 0.42, -0.35], [0.4, 0.42, -0.35], [0, 0.95, -0.15]],
    stride: 5, swing: 0.45,
    build({ s, ball, limb, spike, eyes }) {
      const [shell, edge, belly] = [0x3c5f78, 0x274052, 0x2b2430]
      ball(belly, [0, 0.42, -0.05], [0.48, 0.24, 0.62])
      for (const x of [-1, 1]) ball(shell, [x * 0.17, 0.58, -0.16], [0.44, 0.42, 0.62], BODY, [0, 0, x * -0.12])
      limb(edge, [[0, 0.99, 0.3], [0, 1.02, -0.1], [0, 0.82, -0.62]], [0.02, 0.03, 0.02])
      ball(0x4c7690, [0, 0.62, 0.38], [0.46, 0.33, 0.26])
      // O cogumelo cresce do dorso; as pintas são os esporos.
      limb(0xf1e3c6, [[0, 0.88, -0.15], [0, 1.2, -0.17]], [0.19, 0.15], TAIL)
      s.add(new THREE.SphereGeometry(1, 20, 8, 0, 6.2832, 0, 1.62), 0xc9553d, { at: [0, 1.14, -0.17], scale: [0.6, 0.4, 0.58] }, TAIL)
      ball(0xe9cfa4, [0, 1.13, -0.17], [0.56, 0.05, 0.54], TAIL)
      for (const [a, k] of [[0.4, 0.55], [1.6, 0.7], [2.8, 0.5], [3.9, 0.72], [5.2, 0.6]] as const) ball(bright(0x9ff5df, 1.25), [Math.cos(a) * 0.6 * k, 1.14 + 0.4 * Math.sqrt(1 - k * k), -0.17 + Math.sin(a) * 0.58 * k], [0.09, 0.05, 0.09], TAIL)
      // Testa larga: é o escudo com que ele encara o jogador.
      ball(edge, [0, 0.52, 0.72], [0.42, 0.33, 0.14], HEAD, [-0.2, 0, 0])
      ball(0x5b8aa5, [0, 0.55, 0.77], [0.33, 0.24, 0.13], HEAD, [-0.2, 0, 0])
      limb(0xd8c08a, [[0, 0.66, 0.84], [0, 0.86, 1.08], [0, 1.1, 1.06]], [0.09, 0.06, 0.012], HEAD)
      for (const x of [-1, 1]) {
        limb(edge, [[x * 0.13, 0.3, 0.78], [x * 0.22, 0.26, 0.96], [x * 0.08, 0.26, 1.04]], [0.05, 0.045, 0.01], HEAD)
        spike(edge, [x * 0.2, 0.78, 0.7], [x * 0.42, 1.05, 0.88], 0.022, HEAD)
      }
      eyes(0.27, 0.48, 0.84, 0.055, HEAD, 0xffc454)
      for (const [bone, x, z] of [[FL, -1, 0.35], [FR, 1, 0.35], [BL, -1, -0.35], [BR, 1, -0.35], [BL, -1, 0], [FR, 1, 0]] as const)
        limb(belly, [[x * 0.38, 0.42, z], [x * 0.72, 0.5, z * 1.25], [x * 0.84, 0, z * 1.5]], [0.08, 0.06, 0.03], bone)
    },
  },
  hare: {
    joints: [[0, 0.4, 0], [0, 0.62, 0.28], [-0.12, 0.3, 0.22], [0.12, 0.3, 0.22], [-0.17, 0.34, -0.18], [0.17, 0.34, -0.18], [0, 0.45, -0.42]],
    stride: 2.4, swing: 0.95, hop: true,
    build({ ball, limb, spike, eyes }) {
      const [fur, pale, vine, thorn] = [0xb08d68, 0xefe0c4, 0x4f7f3b, 0xd8d49a]
      ball(fur, [0, 0.44, -0.1], [0.25, 0.26, 0.35])
      ball(fur, [0, 0.48, 0.14], [0.2, 0.22, 0.22])
      ball(pale, [0, 0.4, 0.2], [0.15, 0.17, 0.18])
      // Vinha enrolada no dorso, eriçada de espinhos.
      limb(vine, [[-0.2, 0.52, 0.16], [0.05, 0.71, 0.1], [0.21, 0.58, -0.04], [0, 0.73, -0.14], [-0.21, 0.55, -0.24], [0.04, 0.68, -0.36]], [0.025, 0.038, 0.034, 0.038, 0.032, 0.015])
      for (let i = 0; i < 11; i++) {
        const [a, z] = [Math.sin(i * 2.1) * 0.75, 0.12 - i * 0.05]
        spike(i % 3 ? thorn : 0x86b04e, [Math.sin(a) * 0.2, 0.45 + Math.cos(a) * 0.21, z], [Math.sin(a) * 0.4, 0.45 + Math.cos(a) * 0.47, z - 0.13], 0.035)
      }
      ball(fur, [0, 0.72, 0.34], [0.17, 0.165, 0.19], HEAD)
      ball(pale, [0, 0.67, 0.47], [0.1, 0.08, 0.08], HEAD)
      ball(0xc77a76, [0, 0.71, 0.55], [0.028, 0.02, 0.018], HEAD)
      for (const x of [-1, 1]) {
        limb(fur, [[x * 0.07, 0.83, 0.28], [x * 0.13, 1.08, 0.2], [x * 0.17, 1.3, 0.08]], [0.045, 0.07, 0.015], HEAD)
        limb(0xe0a694, [[x * 0.075, 0.87, 0.315], [x * 0.132, 1.08, 0.25], [x * 0.16, 1.22, 0.16]], [0.02, 0.038, 0.01], HEAD)
      }
      eyes(0.125, 0.76, 0.45, 0.04, HEAD)
      for (const [bone, x] of [[FL, -1], [FR, 1]] as const) limb(fur, [[x * 0.12, 0.36, 0.22], [x * 0.12, 0.15, 0.25], [x * 0.12, 0.02, 0.3]], [0.07, 0.045, 0.05], bone)
      for (const [bone, x] of [[BL, -1], [BR, 1]] as const) {
        ball(fur, [x * 0.19, 0.33, -0.2], [0.11, 0.19, 0.2], bone)
        limb(pale, [[x * 0.19, 0.06, -0.3], [x * 0.19, 0.045, 0.02]], [0.055, 0.05], bone)
      }
      ball(pale, [0, 0.47, -0.47], [0.1, 0.1, 0.09], TAIL)
    },
  },
  mudling: {
    joints: [[0, 0.5, 0], [0, 0.95, 0.12], [-0.52, 0.82, 0.05], [0.52, 0.82, 0.05], [-0.24, 0.32, 0], [0.24, 0.32, 0], [0, 1.3, 0]],
    stride: 3.4, swing: 0.5,
    build({ ball, limb, eyes }) {
      const [mud, wet, dry, stone] = [0x80603f, 0x5b4431, 0xa88659, 0x8f9aa0]
      ball(mud, [0, 0.72, 0], [0.55, 0.5, 0.45])
      ball(wet, [0, 0.42, 0], [0.5, 0.27, 0.43])
      ball(dry, [0, 0.66, 0.2], [0.38, 0.34, 0.29])
      const rnd = random(7)
      for (let i = 0; i < 11; i++) {
        const [a, y] = [0.9 + i * 0.5, 0.5 + rnd() * 0.5]
        const r = 0.07 + rnd() * 0.07
        ball(i % 3 ? stone : 0x6d7f86, [Math.sin(a) * 0.52, y, Math.cos(a) * 0.42], [r, r * 0.75, r])
      }
      // O coração brilha fraco por uma fenda no peito.
      ball(wet, [0.13, 0.76, 0.45], [0.12, 0.13, 0.05])
      ball(bright(0xff8d5c, 1.2), [0.13, 0.76, 0.48], [0.065, 0.075, 0.04])
      ball(mud, [0, 1.13, 0.1], [0.4, 0.32, 0.35], HEAD)
      ball(dry, [0, 1.03, 0.27], [0.3, 0.15, 0.2], HEAD)
      limb(0x3e2c20, [[-0.17, 1.03, 0.45], [0, 0.985, 0.485], [0.17, 1.03, 0.45]], [0.018, 0.03, 0.018], HEAD)
      eyes(0.16, 1.2, 0.41, 0.07, HEAD, 0x7fe6ee)
      // Mato de beira d'água na cabeça.
      for (const [x, z, h] of [[-0.1, 0, 0.42], [0.05, 0.06, 0.55], [0.13, -0.08, 0.36], [-0.02, -0.1, 0.48]] as const) limb(0x5f9a48, [[x, 1.36, z], [x * 1.4, 1.36 + h * 0.6, z], [x * 2.4, 1.36 + h, z - 0.04]], [0.028, 0.022, 0.004], TAIL)
      limb(0x6b4528, [[0.068, 1.76, 0.06], [0.085, 1.94, 0.055]], [0.035, 0.033], TAIL)
      ball(0x79b654, [-0.2, 1.37, 0.12], [0.2, 0.03, 0.17], TAIL, [0.15, 0, 0.3])
      for (const [bone, x] of [[FL, -1], [FR, 1]] as const) {
        limb(mud, [[x * 0.46, 0.88, 0.02], [x * 0.7, 0.62, 0.1], [x * 0.7, 0.3, 0.24]], [0.17, 0.15, 0.17], bone)
        ball(wet, [x * 0.7, 0.24, 0.27], [0.21, 0.19, 0.21], bone)
        ball(stone, [x * 0.76, 0.27, 0.42], [0.09, 0.08, 0.07], bone)
      }
      for (const [bone, x] of [[BL, -1], [BR, 1]] as const) limb(wet, [[x * 0.24, 0.4, 0], [x * 0.27, 0.15, 0.02], [x * 0.28, 0, 0.05]], [0.19, 0.17, 0.21], bone)
    },
  },
  fox: {
    joints: [[0, 0.55, 0], [0, 0.72, 0.4], [-0.13, 0.48, 0.3], [0.13, 0.48, 0.3], [-0.14, 0.48, -0.32], [0.14, 0.48, -0.32], [0, 0.62, -0.48]],
    stride: 2.8, swing: 0.75,
    build({ ball, limb, spike, eyes }) {
      const [fur, deep, pale, stone, crystal] = [0xd8733a, 0xa94c2a, 0xf5e4cb, 0x6c7280, bright(0xb8a6f2, 1.15)]
      ball(fur, [0, 0.6, 0.2], [0.22, 0.25, 0.33])
      ball(fur, [0, 0.58, -0.22], [0.2, 0.22, 0.34])
      ball(pale, [0, 0.55, 0.36], [0.16, 0.2, 0.2])
      // Placas de pedra no lombo, com cristais entre elas.
      for (let i = 0; i < 5; i++) {
        const z = 0.3 - i * 0.18
        ball(stone, [0, 0.8 - Math.abs(i - 1.5) * 0.015, z], [0.14, 0.06, 0.1])
        spike(crystal, [0, 0.8, z], [0, 1.1 - Math.abs(i - 1.5) * 0.045, z - 0.12], 0.05)
        if (i < 4) for (const x of [-1, 1]) spike(crystal, [x * 0.08, 0.79, z - 0.08], [x * 0.19, 0.96, z - 0.17], 0.03)
      }
      ball(fur, [0, 0.86, 0.54], [0.19, 0.17, 0.2], HEAD)
      ball(pale, [0, 0.8, 0.62], [0.14, 0.09, 0.13], HEAD)
      limb(fur, [[0, 0.85, 0.66], [0, 0.81, 0.88]], [0.095, 0.04], HEAD)
      ball(0x241b22, [0, 0.82, 0.9], [0.035, 0.03, 0.03], HEAD)
      for (const x of [-1, 1]) {
        limb(deep, [[x * 0.11, 0.97, 0.5], [x * 0.17, 1.22, 0.46]], [0.085, 0.008], HEAD)
        spike(pale, [x * 0.115, 0.99, 0.545], [x * 0.16, 1.13, 0.51], 0.045, HEAD)
      }
      eyes(0.105, 0.89, 0.7, 0.036, HEAD, 0xffcf5a)
      for (const [bone, x, z] of [[FL, -1, 0.3], [FR, 1, 0.3], [BL, -1, -0.32], [BR, 1, -0.32]] as const) {
        limb(deep, [[x * 0.13, 0.56, z], [x * 0.14, 0.3, z - 0.03], [x * 0.14, 0.12, z]], [0.1, 0.055, 0.045], bone)
        limb(stone, [[x * 0.14, 0.16, z], [x * 0.14, 0.05, z + 0.01], [x * 0.14, 0, z + 0.05]], [0.05, 0.06, 0.065], bone)
      }
      limb(fur, [[0, 0.62, -0.48], [0, 0.7, -0.72], [0, 0.86, -0.95], [0, 1.0, -1.08]], [0.07, 0.15, 0.17, 0.1], TAIL)
      limb(stone, [[0, 0.95, -1.03], [0, 1.08, -1.14], [0, 1.24, -1.19]], [0.125, 0.09, 0.008], TAIL)
    },
  },
}

/** Uma geometria por espécie, dividida entre todas as cópias. */
const prints = new Map<CreatureId, Sculpt>()

export function forestBody(kind: CreatureId): Body {
  const plan = PLANS[kind]
  if (!plan) throw new Error(`Criatura sem corpo: ${kind}`)
  const { windup, recover, trait } = CREATURES[kind] as { windup: number; recover: number; trait?: string }
  if (!prints.has(kind)) {
    const tools = rig()
    plan.build(tools)
    prints.set(kind, tools.s)
  }
  const root = new THREE.Bone()
  const bones = plan.joints.map(([x, y, z]) => {
    const bone = new THREE.Bone()
    bone.position.set(x, y, z)
    return bone
  })
  const [body, head, , , , , tail] = bones
  root.add(body)
  const base = plan.joints[BODY]
  // As patas penduram na raiz: o corpo balança sem tirar os pés do chão. Cabeça, cauda e braços seguem o corpo.
  const hung = new Set(kind === 'mudling' ? [HEAD, TAIL, FL, FR] : [HEAD, TAIL])
  bones.slice(1).forEach((bone, i) => {
    if (!hung.has(i + 1)) return void root.add(bone)
    bone.position.sub(v(...base))
    body.add(bone)
  })
  const inner = prints.get(kind)!.skinned(root, bones)
  const group = new THREE.Group().add(inner)
  let [phase, time] = [Math.random() * 6, Math.random() * 6]
  // Cada valor persegue o alvo, então trocar de estado nunca dá tranco.
  const now = { pitch: 0, lift: 0, push: 0, roll: 0, squash: 1, nod: 0, arms: 0, sink: 0 }

  return {
    group,
    animate({ mode, clock, speed, dt }: Frame) {
      time += dt
      const pace = mode === 'strike' ? 0 : clamp(speed / 2.5, 0, 1)
      phase += speed * plan.stride * dt
      const want = { pitch: 0, lift: 0, push: 0, roll: 0, squash: 1 + Math.sin(time * 2.2) * 0.018, nod: Math.sin(time * 1.4) * 0.05, arms: 0, sink: 0 }
      let rate = 12
      if (mode === 'windup') {
        const t = clamp(clock / windup, 0, 1)
        want.push = -0.16 * t
        want.pitch = kind === 'mudling' || kind === 'beetle' ? -0.32 * t : 0.14 * t
        want.squash = plan.squash ? 1 - 0.38 * t : 1 - 0.08 * t
        want.nod = kind === 'boar' ? 0.4 * t : -0.12 * t
        want.arms = -2.5 * t
        want.roll = Math.sin(clock * 38) * 0.025 * t
      } else if (mode === 'strike') {
        rate = 30
        want.push = plan.squash ? 0.2 : 0.42
        want.pitch = kind === 'mudling' || kind === 'beetle' ? 0.4 : -0.06
        want.squash = plan.squash ? 0.62 : 1.04
        want.nod = kind === 'boar' ? 0.25 : 0.2
        want.arms = -0.55
        want.lift = kind === 'hare' ? 0.42 * Math.sin(clamp(clock / 0.62, 0, 1) * Math.PI) : 0
      } else if (mode === 'recover') {
        rate = 6
        const tired = 1 - clamp(clock / recover, 0, 1)
        want.pitch = 0.1 * tired
        want.nod = 0.35 * tired + Math.sin(time * 9) * 0.05 * tired
        want.squash = 1 - 0.06 * tired + Math.sin(time * 9) * 0.03 * tired
      } else if (mode === 'stagger') {
        rate = 22
        want.pitch = -0.3 * (1 - clamp(clock / 0.55, 0, 1))
        want.roll = Math.sin(clock * 24) * 0.12 * (1 - clamp(clock / 0.55, 0, 1))
      } else if (mode === 'evade') {
        rate = 26
        want.lift = 0.45 * Math.sin(clamp(clock / 0.4, 0, 1) * Math.PI)
        want.roll = 0.25
      } else if (mode === 'dead') {
        rate = 9
        want.roll = plan.squash ? 0 : 1.45
        want.squash = plan.squash ? 0.16 : 1
        want.lift = plan.squash ? 0 : 0.12
      } else if (plan.hop) {
        const wave = Math.abs(Math.sin(phase * 0.5))
        want.lift = wave * pace * (plan.squash ? 0.26 : 0.2)
        want.squash *= plan.squash ? 1 + (wave - 0.45) * 0.32 * pace : 1
        want.pitch = plan.squash ? 0 : Math.cos(phase) * 0.16 * pace
        rate = 26
      } else {
        want.lift = Math.abs(Math.sin(phase)) * 0.035 * pace
        want.roll = Math.sin(phase) * 0.03 * pace
      }
      // Enterrado: só os olhos e o mato da cabeça ficam para fora da água.
      if (trait === 'mud' && mode === 'idle' && speed < 0.3) [want.sink, rate] = [0.98, 5]
      const k = 1 - Math.exp(-rate * dt)
      for (const key of Object.keys(now) as (keyof typeof now)[]) now[key] += (want[key] - now[key]) * k

      const wide = 1 / Math.sqrt(now.squash)
      body.position.set(base[0], base[1], base[2] + now.push)
      body.rotation.set(now.pitch, 0, 0)
      body.scale.set(wide, now.squash, wide)
      head.rotation.set(now.nod, 0, 0)
      root.position.y = now.lift - now.sink
      root.rotation.z = now.roll
      tail.rotation.set(Math.sin(time * 2.1) * 0.08 - pace * 0.15, Math.sin(time * 2.7) * (kind === 'fox' ? 0.32 : 0.1), 0)
      const step = plan.swing * pace
      for (const [bone, offset] of [[FL, 0], [FR, Math.PI], [BL, plan.hop ? 2.2 : Math.PI], [BR, plan.hop ? 2.2 : 0]] as const) {
        const both = plan.hop && (bone === FL || bone === FR) ? 0 : offset
        bones[bone].rotation.x = Math.sin(phase + both) * step + (hung.has(bone) ? now.arms : 0)
      }
      if (mode === 'dead') group.scale.setScalar(clamp((3.2 - clock) / 0.7, 0.001, 1))
    },
    revive() {
      group.scale.setScalar(1)
      Object.assign(now, { roll: 0, squash: 1, lift: 0, pitch: 0 })
    },
  }
}
