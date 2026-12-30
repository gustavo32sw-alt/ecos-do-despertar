import * as THREE from 'three'
import { HAIRS, OWN_HAIR, SKINS, type BodyId, type Choice } from '../data/creation.ts'
import { dyed, instantiate, skin, type CharacterName, type ModelName } from '../engine/assets.ts'
import { Sculpt, toon, tube, v } from '../engine/sculpt.ts'
import { weaponModel } from './item-models.ts'
import { PoseBlend, type BoneName, type Pose } from './poses.ts'

const DOWN = v(0, -1, 0)
/** A lâmina da Vanguarda é maior que a das outras classes. */
export const BIG_BLADE = 1.22
/** Osso do modelo ← osso das poses, com o osso seguinte, que dá a direção em repouso. */
const LIMBS: [string, BoneName, string][] = [
  ['RightUpperArm', 'armR', 'RightLowerArm'], ['RightLowerArm', 'foreR', 'RightHand'],
  ['LeftUpperArm', 'armL', 'LeftLowerArm'], ['LeftLowerArm', 'foreL', 'LeftHand'],
  ['RightUpperLeg', 'thighR', 'RightLowerLeg'], ['RightLowerLeg', 'shinR', 'RightFoot'],
  ['LeftUpperLeg', 'thighL', 'LeftLowerLeg'], ['LeftLowerLeg', 'shinL', 'LeftFoot'],
]

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)) as Rgb
const tones = (hair: number) => [HAIRS[hair].color, HAIRS[hair].light, HAIRS[hair].dark]
/** Verdes da pele do goblin na paleta dele; cada um guarda a sua sombra ao mudar de tom. */
const GOBLIN_SKIN = ['#96b95b', '#8cb254', '#779c46', '#88ac50']

/** Paleta do corpo com cabelo (e pele, no goblin) nas cores escolhidas. */
function paletteOf(body: BodyId, { skin: tone, hair }: Choice['look']): THREE.Material {
  const own = OWN_HAIR[body].hair
  const swaps: [Rgb, Rgb][] = tones(own).map((from, i) => [rgb(from), rgb(tones(hair)[i])])
  if (body === 'goblin') {
    const [from, to] = [rgb(SKINS.goblin[0].color), rgb(SKINS.goblin[tone].color)]
    for (const shade of GOBLIN_SKIN) swaps.push([rgb(shade), rgb(shade).map((x, k) => (x * to[k]) / from[k]) as Rgb])
  }
  return dyed(`paleta_${body}.png`, `${hair} ${body === 'goblin' && tone}`, (px) => {
    for (let i = 0; i < px.length; i += 4) {
      const swap = swaps.find(([from]) => from.every((x, k) => px[i + k] === x))
      if (swap) px.set(swap[1], i)
    }
  })
}
const strands = new Map<number, THREE.Material>()
/** Cores de um penteado avulso, na ordem de HAIR_TONES em tools/personagens: principal, clara, escura e laço. */
function strandsOf(hair: number): THREE.Material {
  if (!strands.has(hair)) {
    const map = new THREE.DataTexture(new Uint8Array([...tones(hair), '#bf4a3c'].flatMap((hex) => [...rgb(hex), 255])), 4, 1)
    map.colorSpace = THREE.SRGBColorSpace
    map.needsUpdate = true
    strands.set(hair, toon({ map, rim: 0.3 }))
  }
  return strands.get(hair)!
}
/** Pele humana em outro tom. Só os pixels quentes mudam: olhos e roupa de baixo são neutros na textura. */
function skinOf(tone: number): THREE.Material {
  if (!tone) return skin('personagem_base.webp')
  const [from, to] = [rgb(SKINS.human[0].color), rgb(SKINS.human[tone].color)]
  return dyed('personagem_base.webp', String(tone), (px) => {
    for (let i = 0; i < px.length; i += 4) {
      const warm = Math.min(1, Math.max(0, (px[i] - px[i + 2] - 8) / 20))
      if (warm) for (let k = 0; k < 3; k++) px[i + k] *= 1 + warm * (to[k] / from[k] - 1)
    }
  })
}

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

  /** `who` são as escolhas do jogador; sem elas, o modelo sai como foi feito. */
  constructor(model: CharacterName, prop?: 'sword' | 'hammer' | 'staff' | 'bow', who?: Choice) {
    this.group.userData.crispActor = true
    const ownHair = !who || who.look.style === OWN_HAIR[who.body].style
    const body = instantiate(model, (name) => {
      if (name === 'cabelo' && !ownHair) return undefined
      if (name !== 'pele') return who ? paletteOf(who.body, who.look) : skin(`paleta_${model}.png`)
      return model === 'goblin' ? skin('personagem_goblin.webp') : skinOf(who?.look.skin ?? 0)
    })
    this.group.add(body)
    body.updateMatrixWorld(true)
    body.traverse((node) => this.bones.set(node.name, node))
    const at = (name: string) => this.bones.get(name)!.getWorldPosition(v(0, 0, 0))
    for (const [bone, , next] of LIMBS) this.align.set(bone, new THREE.Quaternion().setFromUnitVectors(at(next).sub(at(bone)).normalize(), DOWN))
    for (const side of ['Right', 'Left']) this.align.set(`${side}Hand`, this.align.get(`${side}LowerArm`)!)
    this.hipHeight = this.bones.get('Hips')!.position.y

    this.bones.get('RightHand')!.add(this.grip)
    if (prop === 'sword') {
      if (model === 'samurai') {
        const katana = new Sculpt(false)
          .add(tube([v(0, 0, -0.19), v(0, 0, 0.06)], [0.023, 0.023], 8), 0x252728)
          .add(new THREE.CylinderGeometry(0.056, 0.056, 0.018, 10), 0x77766e, { at: [0, 0, 0.06], rot: [Math.PI / 2, 0, 0] })
          .add(tube([v(0, 0, 0.07), v(0.006, 0, 0.43), v(0.028, 0, 0.78), v(0.055, 0, 0.94)], [0.023, 0.018, 0.012, 0.002], 8), 0xc6ced0)
        this.grip.add(katana.mesh())
      } else {
        this.grip.add(weaponModel('travel'))
      }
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
    if (who) this.dress(who, ownHair, at('Head'))
  }

  /** O que as escolhas acrescentam ao corpo: penteado avulso, equipamento da classe e tamanho. */
  private dress(who: Choice, ownHair: boolean, headAt: THREE.Vector3): void {
    if (!ownHair) {
      const hair = instantiate(`cabelo_${who.look.style}` as ModelName, () => strandsOf(who.look.hair))
      hair.position.copy(headAt)
      this.group.add(hair)
      this.bones.get('Head')!.attach(hair)
    }
    if (who.class === 'guardiao') {
      // Redondo, preso por fora do antebraço: o eixo do cilindro é a frente do escudo.
      const shield = new Sculpt(false)
        .add(new THREE.CylinderGeometry(0.27, 0.27, 0.035, 20), 0x7d4c2e, { rot: [0, 0, Math.PI / 2] })
        .add(new THREE.TorusGeometry(0.27, 0.022, 6, 24), 0xb9c2cc, { rot: [0, Math.PI / 2, 0] })
        .add(new THREE.SphereGeometry(0.075, 12, 8), 0xdcae4c, { at: [0.025, 0, 0], scale: [0.6, 1, 1] })
        .mesh()
      const upright = this.align.get('LeftLowerArm')!.clone().invert()
      shield.quaternion.copy(upright)
      shield.position.set(0.075, -0.13, 0).applyQuaternion(upright)
      this.bones.get('LeftLowerArm')!.add(shield)
    }
    if (who.class === 'vanguarda') this.grip.children[0].scale.multiplyScalar(BIG_BLADE)
    this.group.scale.setScalar(who.look.size)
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
