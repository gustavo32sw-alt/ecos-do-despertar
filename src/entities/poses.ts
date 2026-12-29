import * as THREE from 'three'
import { smoothstep } from '../world/layout.ts'
import { v } from '../engine/sculpt.ts'

const NAMES = ['hips', 'chest', 'head', 'armR', 'foreR', 'hand', 'armL', 'foreL', 'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL', 'cape', 'tail'] as const
export type BoneName = (typeof NAMES)[number]
/** Ângulos de Euler por osso, contados a partir do membro esticado para baixo. */
export type Pose = Partial<Record<BoneName, [number, number, number]>> & { y?: number }

/** Persegue a pose alvo aos poucos; `speed` maior deixa o golpe mais seco. */
export class PoseBlend {
  readonly angles = Object.fromEntries(NAMES.map((name) => [name, v(0, 0, 0)])) as Record<BoneName, THREE.Vector3>
  lift = 0
  /** Giro extra do quadril (rolamento da esquiva), fora da suavização. */
  spin = 0
  step(pose: Pose, dt: number, speed: number): this {
    const k = 1 - Math.exp(-speed * dt)
    for (const name of NAMES) this.angles[name].lerp(v(...(pose[name] ?? [0, 0, 0])), k)
    this.lift += ((pose.y ?? 0) - this.lift) * k
    return this
  }
}

/** Distância percorrida por ciclo de passada: ligar a fase a ela evita o pé deslizar. */
export function strideLength(speed: number): number {
  const amount = Math.min(speed / 8, 1)
  return 4 * 0.84 * Math.sin(0.38 + amount * 0.5) * (1 + amount * 0.45)
}

export function locomotion(phase: number, speed: number, time: number, armed: boolean): Pose {
  const breathe = Math.sin(time * 1.9)
  if (speed < 0.15)
    return {
      hips: [0, armed ? -0.18 : 0, 0], chest: [0.03 + breathe * 0.018, armed ? 0.1 : 0, 0], head: [-breathe * 0.012, armed ? 0.08 : 0, 0],
      armR: [armed ? 0.12 : 0.03, 0, -0.16 - breathe * 0.012], foreR: [-0.3, 0, 0], hand: [armed ? 0.5 : 0, 0, 0],
      armL: [0.02, 0, 0.16 + breathe * 0.012], foreL: [-0.26, 0, 0],
      thighR: [0.06, 0, -0.07], shinR: [0.06, 0, 0], thighL: [-0.12, 0, 0.07], shinL: [0.14, 0, 0], footL: [-0.02, 0, 0],
      cape: [0.04 + breathe * 0.02, 0, 0], tail: [breathe * 0.03, 0, 0], y: -0.012 + breathe * 0.004,
    }
  const run = Math.min(speed / 8, 1)
  const swing = 0.38 + run * 0.5
  const [sin, cos] = [Math.sin(phase), Math.cos(phase)]
  const legs = (s: number, c: number) => ({ thigh: -s * swing - run * 0.18, shin: 0.12 + run * 0.18 + Math.max(0, c) * (0.55 + run * 1.05), foot: Math.max(0, -s) * 0.35 * run })
  const [r, l] = [legs(sin, cos), legs(-sin, -cos)]
  const flap = Math.sin(phase * 2) * 0.08
  return {
    hips: [run * 0.1, sin * 0.12, cos * 0.03], chest: [0.05 + run * 0.16, -sin * (0.16 + run * 0.12), 0], head: [-run * 0.2, sin * 0.12, 0],
    armR: [sin * (0.35 + run * 0.6) + 0.1, 0, -0.14 - run * 0.1], foreR: [-0.3 - run * 1.05, 0, 0], hand: [armed ? 0.85 : 0, 0, 0],
    armL: [-sin * (0.35 + run * 0.6) + 0.1, 0, 0.14 + run * 0.1], foreL: [-0.3 - run * 1.05, 0, 0],
    thighR: [r.thigh, 0, 0], shinR: [r.shin, 0, 0], footR: [r.foot, 0, 0], thighL: [l.thigh, 0, 0], shinL: [l.shin, 0, 0], footL: [l.foot, 0, 0],
    cape: [0.22 + run * 0.75 + flap, 0, sin * 0.06], tail: [0.15 + run * 0.6 + flap, 0, 0],
    y: -0.035 + Math.abs(sin) * run * 0.075,
  }
}

/** Interpola uma sequência de poses `[tempo, pose]`. */
export function sample(keys: [number, Pose][], time: number): Pose {
  let i = 0
  while (i < keys.length - 2 && time > keys[i + 1][0]) i++
  const [[t0, a], [t1, b]] = [keys[i], keys[i + 1]]
  const t = smoothstep(t0, t1, time)
  const pose: Pose = { y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * t }
  for (const name of NAMES) {
    const [p, q] = [a[name] ?? [0, 0, 0], b[name] ?? [0, 0, 0]]
    pose[name] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]
  }
  return pose
}
