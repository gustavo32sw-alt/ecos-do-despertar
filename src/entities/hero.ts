import * as THREE from 'three'
import { instantiate, skin, type CharacterName } from '../engine/assets.ts'
import { Sculpt, tube, v } from '../engine/sculpt.ts'
import { PoseBlend, type BoneName, type Pose } from './poses.ts'

const DOWN = v(0, -1, 0)
/** Osso do modelo ← osso das poses, com o osso seguinte, que dá a direção em repouso. */
const LIMBS: [string, BoneName, string][] = [
  ['RightUpperArm', 'armR', 'RightLowerArm'], ['RightLowerArm', 'foreR', 'RightHand'],
  ['LeftUpperArm', 'armL', 'LeftLowerArm'], ['LeftLowerArm', 'foreL', 'LeftHand'],
  ['RightUpperLeg', 'thighR', 'RightLowerLeg'], ['RightLowerLeg', 'shinR', 'RightFoot'],
  ['LeftUpperLeg', 'thighL', 'LeftLowerLeg'], ['LeftLowerLeg', 'shinL', 'LeftFoot'],
]

/**
 * Personagem feito sobre o corpo base (arte/personagens/*.bbmodel), movido por poses.
 * A malha foi presa com braços e pernas abertos; `align` leva cada osso dessa pose para a vertical,
 * que é de onde as poses contam os ângulos.
 */
export class Hero {
  readonly group = new THREE.Group()
  /** Ponto da empunhadura: a arma e a chama da Centelha ficam presas aqui. */
  readonly grip = new THREE.Group()
  readonly blend = new PoseBlend()
  private bones = new Map<string, THREE.Object3D>()
  private align = new Map<string, THREE.Quaternion>()
  private hipHeight: number

  constructor(model: CharacterName, prop?: 'sword' | 'hammer' | 'staff' | 'bow') {
    const body = instantiate(model, (name) => skin(name !== 'pele' ? `paleta_${model}.png` : model === 'goblin' ? 'personagem_goblin.webp' : 'personagem_base.webp'))
    this.group.add(body)
    body.updateMatrixWorld(true)
    body.traverse((node) => this.bones.set(node.name, node))
    const at = (name: string) => this.bones.get(name)!.getWorldPosition(v(0, 0, 0))
    for (const [bone, , next] of LIMBS) this.align.set(bone, new THREE.Quaternion().setFromUnitVectors(at(next).sub(at(bone)).normalize(), DOWN))
    for (const side of ['Right', 'Left']) this.align.set(`${side}Hand`, this.align.get(`${side}LowerArm`)!)
    this.hipHeight = this.bones.get('Hips')!.position.y

    this.bones.get('RightHand')!.add(this.grip)
    if (prop === 'sword') {
      const sword = instantiate('espada_espadachim', () => skin('paleta_espadachim.png'))
      sword.rotation.x = Math.PI / 2
      this.grip.add(sword)
    } else if (prop === 'hammer') {
      this.grip.add(new Sculpt(false).add(tube([v(0, 0, -0.12), v(0, 0, 0.34)], [0.016, 0.018], 6), 0x6d452e).box(0.1, 0.2, 0.1, 0x5a6172, { at: [0, 0, 0.36] }).mesh())
    } else if (prop === 'staff') {
      const staff = new Sculpt(false).add(tube([v(0, -0.75, 0), v(0, 0, 0), v(0.02, 0.6, 0), v(-0.02, 0.85, 0)], [0.02, 0.022, 0.024, 0.018], 7), 0x6d452e)
      this.grip.add(staff.add(new THREE.OctahedronGeometry(0.085), 0x62d0ff, { at: [-0.02, 1, 0], scale: [0.75, 1.3, 0.75] }).mesh())
    } else if (prop === 'bow') {
      const bow = new Sculpt(false).add(tube([v(-0.28, 0.32, 0.05), v(-0.14, 0.12, -0.02), v(0, -0.12, 0.02), v(0.14, -0.35, -0.02), v(0.28, -0.54, 0.05)], [0.008, 0.017, 0.02, 0.017, 0.008], 6), 0x8a5331)
      const back = bow.mesh()
      back.position.set(0, 0.06, -0.24)
      this.bones.get('Chest')!.add(back)
    }
  }

  apply(pose: Pose, dt: number, speed = 16): void {
    const { angles, lift } = this.blend.step(pose, dt, speed)
    const turn = (name: BoneName, share = 1) => new THREE.Quaternion().setFromEuler(new THREE.Euler(angles[name].x * share, angles[name].y * share, angles[name].z * share))
    const hips = this.bones.get('Hips')!
    hips.position.y = this.hipHeight + lift
    hips.quaternion.setFromEuler(new THREE.Euler(angles.hips.x + this.blend.spin, angles.hips.y, angles.hips.z))
    this.bones.get('Spine')!.quaternion.copy(turn('chest', 0.5))
    this.bones.get('Chest')!.quaternion.copy(turn('chest', 0.5))
    this.bones.get('Neck')!.quaternion.copy(turn('head', 0.4))
    this.bones.get('Head')!.quaternion.copy(turn('head', 0.6))
    // Local = inversa do alinhamento do pai × rotação da pose × alinhamento do próprio osso.
    const set = (bone: string, rotation: THREE.Quaternion, parent?: string) => {
      const q = rotation.multiply(this.align.get(bone)!)
      if (parent) q.premultiply(this.align.get(parent)!.clone().invert())
      this.bones.get(bone)!.quaternion.copy(q)
    }
    for (const side of ['R', 'L'] as const) {
      const long = side === 'R' ? 'Right' : 'Left'
      set(`${long}UpperArm`, turn(`arm${side}`))
      set(`${long}LowerArm`, turn(`fore${side}`), `${long}UpperArm`)
      set(`${long}UpperLeg`, turn(`thigh${side}`))
      set(`${long}LowerLeg`, turn(`shin${side}`), `${long}UpperLeg`)
      const foot = turn(`foot${side}`).premultiply(this.align.get(`${long}LowerLeg`)!.clone().invert())
      this.bones.get(`${long}Foot`)!.quaternion.copy(foot)
    }
    // O pulso acompanha só um terço do giro da arma; o resto acontece na empunhadura.
    const wrist = turn('hand', 0.33)
    this.grip.quaternion.copy(this.align.get('RightHand')!).invert().multiply(wrist.clone().invert()).multiply(turn('hand'))
    this.grip.position.copy(v(0, -0.085, 0.022).applyQuaternion(this.align.get('RightHand')!.clone().invert()))
    set('RightHand', wrist, 'RightLowerArm')
  }
}
