import * as THREE from 'three'
import { dressed } from '../engine/cloth.ts'
import { CLASSES, EYES, HAIRS, OWN_HAIR, SKINS, type Arm, type BodyId, type Choice, type Class } from '../data/creation.ts'
import { dyed, instantiate, skin, texture, type CharacterName, type ModelName } from '../engine/assets.ts'
import { Sculpt, toon, tube, v } from '../engine/sculpt.ts'
import type { WeaponId } from '../data/recipes.ts'
import { bokken, bow, katana, staff, weaponModel } from './item-models.ts'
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
const GOBLIN_IRIS = '#477c43'
const GOBLIN_SKIN = ['#96b95b', '#8cb254', '#779c46', '#88ac50']

/** Paleta do corpo com cabelo (e pele, no goblin) nas cores escolhidas. */
function paletteOf(body: BodyId, { skin: tone, hair, eyes }: Choice['look']): THREE.Material {
  const own = OWN_HAIR[body].hair
  const swaps: [Rgb, Rgb][] = tones(own).map((from, i) => [rgb(from), rgb(tones(hair)[i])])
  if (body === 'goblin') {
    if (eyes) swaps.push([rgb(GOBLIN_IRIS), rgb(EYES[eyes].color)])
    const [from, to] = [rgb(SKINS.goblin[0].color), rgb(SKINS.goblin[tone].color)]
    for (const shade of GOBLIN_SKIN) swaps.push([rgb(shade), rgb(shade).map((x, k) => (x * to[k]) / from[k]) as Rgb])
  }
  return dyed(`paleta_${body}.png`, `${hair} ${body === 'goblin' && `${tone} ${eyes}`}`, (px) => {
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
/** Onde fica cada íris nas texturas de pele: centro e raio em pixels. */
const IRISES = [[1490.5, 707, 16.5, 18], [147.5, 1251.5, 14.7, 15.8]]
/** Pele em outro tom e olhos em outra cor. No goblin, os olhos são modelados e vêm da paleta. */
function skinOf(race: 'human' | 'goblin', { skin: tone, eyes }: Pick<Choice['look'], 'skin' | 'eyes'>): THREE.Material {
  const name = race === 'goblin' ? 'personagem_goblin.webp' : 'personagem_base.webp'
  if (!tone && (!eyes || race === 'goblin')) return skin(name)
  const [from, to, iris] = [rgb(SKINS[race][0].color), rgb(SKINS[race][tone].color), rgb(EYES[eyes].color)]
  return dyed(name, `${tone} ${race === 'human' && eyes}`, (px) => {
    // Só os pixels de pele mudam: olhos e roupa de baixo são neutros na textura.
    if (tone) for (let i = 0; i < px.length; i += 4) {
      const flesh = Math.min(1, Math.max(0, (px[i + (race === 'goblin' ? 1 : 0)] - px[i + 2] - 8) / 20))
      if (flesh) for (let k = 0; k < 3; k++) px[i + k] *= 1 + flesh * (to[k] / from[k] - 1)
    }
    const width = Math.sqrt(px.length / 4)
    if (eyes && race === 'human') for (const [cx, cy, rx, ry] of IRISES)
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue
        const i = (y * width + x) * 4
        const light = (px[i] + px[i + 1] + px[i + 2]) / 3
        // Brilho e branco do olho ficam; a pupila continua escura.
        if (light < 215) for (let k = 0; k < 3; k++) px[i + k] = iris[k] * (light / 165) ** 0.75
      }
  })
}

/** Escurece ou esquenta um corpo emprestado, sem mexer no contorno. */
export function tint(group: THREE.Object3D, color: number): void {
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || (node.material as THREE.Material).side === THREE.BackSide) return
    const material = (node.material as THREE.MeshToonMaterial).clone()
    material.color.multiply(new THREE.Color(color))
    node.material = material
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
  /** O que está na mão direita; vazio para o arco, que fica na esquerda. */
  weapon: THREE.Object3D = new THREE.Group()
  private bow?: ReturnType<typeof bow>
  private bones = new Map<string, THREE.Object3D>()
  private align = new Map<string, THREE.Quaternion>()
  private hipHeight: number

  /** `who` são as escolhas do jogador; sem elas, o modelo sai como foi feito. */
  constructor(model: CharacterName, prop?: 'sword' | 'hammer' | 'staff' | 'bow', who?: Choice) {
    const ownHair = !who || who.look.style === OWN_HAIR[who.body].style
    const material = (name: string): THREE.Material | undefined => {
      if (name === 'cabelo' && !ownHair) return undefined
      if (name !== 'pele') return who ? paletteOf(who.body, who.look) : skin(`paleta_${model}.png`)
      return skinOf(model === 'goblin' ? 'goblin' : 'human', who?.look ?? { skin: 0, eyes: 0 })
    }
    const body = instantiate(model, (name) => {
      const plain = material(name)
      if (!plain || model !== 'goblin') return plain
      // O goblin pintou a pele no mesmo material da roupa: a trama se separa pela cor.
      return dressed(plain, name === 'roupas' ? { palette: texture('paleta_goblin.png'), bare: [...GOBLIN_SKIN, GOBLIN_IRIS] } : undefined)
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
      this.hold(who ? CLASSES[who.class].arm : 'blade', 'travel', model === 'samurai')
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
    if ((CLASSES[who.class] as Class).shield) {
      const holy = who.class === 'paladino'
      // Redondo, preso por fora do antebraço: o eixo do cilindro é a frente do escudo.
      const shield = new Sculpt(false)
        .add(new THREE.CylinderGeometry(0.27, 0.27, 0.035, 20), holy ? 0xe9e6de : 0x7d4c2e, { rot: [0, 0, Math.PI / 2] })
        .add(new THREE.TorusGeometry(0.27, 0.022, 6, 24), holy ? 0xe3b64e : 0xb9c2cc, { rot: [0, Math.PI / 2, 0] })
        .add(new THREE.SphereGeometry(0.075, 12, 8), 0xdcae4c, { at: [0.025, 0, 0], scale: [0.6, 1, 1] })
        .mesh()
      const upright = this.align.get('LeftLowerArm')!.clone().invert()
      shield.quaternion.copy(upright)
      shield.position.set(0.075, -0.13, 0).applyQuaternion(upright)
      this.bones.get('LeftLowerArm')!.add(shield)
    }
    if (who.class === 'vanguarda') this.weapon.scale.multiplyScalar(BIG_BLADE)
    this.group.scale.setScalar(who.look.size)
  }

  /** Põe na mão a arma da classe, com a força da que está equipada. */
  hold(arm: Arm, id: WeaponId, samurai = false, wood = false): void {
    this.weapon.removeFromParent()
    this.bow?.group.removeFromParent()
    this.bow = undefined
    this.weapon = wood ? bokken() : arm === 'bow' ? new THREE.Group() : arm === 'staff' ? staff(id) : arm === 'katana' || (samurai && id === 'travel') ? katana(id) : weaponModel(id)
    this.grip.add(this.weapon)
    if (arm !== 'bow') return
    this.bow = bow(id)
    const upright = this.align.get('LeftHand')!.clone().invert()
    this.bow.group.quaternion.copy(upright)
    this.bow.group.position.set(0, -0.08, 0).applyQuaternion(upright)
    this.bones.get('LeftHand')!.add(this.bow.group)
  }
  /** Corda do arco, de solta (0) a esticada (1). */
  draw(amount: number): void {
    this.bow?.pull(amount)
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
