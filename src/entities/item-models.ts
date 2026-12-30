import * as THREE from 'three'
import { instantiate, skin } from '../engine/assets.ts'
import { Sculpt, tube, v } from '../engine/sculpt.ts'
import type { ItemId } from '../data/items.ts'
import type { WeaponId } from '../data/recipes.ts'

export function weaponModel(id: WeaponId): THREE.Group {
  const model = id === 'arcane' ? 'cajado_arcanista' : id === 'guardian' ? 'montante_guardiao' : id === 'pedraluz' ? 'espada_pedraluz' : 'espada_aventureiro'
  const g = instantiate(model, () => skin(id === 'arcane' ? 'cajado_arcanista.webp' : 'paleta_equipamentos.png'))
  g.rotation.x = Math.PI / 2
  return g
}
/** Cor que a arma forjada dá ao arco, à katana e ao cajado. */
const TINT: Record<WeaponId, number> = { travel: 0x8fd0e8, pedraluz: 0xb48bff, arcane: 0x59c4ff, guardian: 0x7dffb0 }
export const weaponTint = (id: WeaponId): number => TINT[id]

/** Lâmina ao longo de +Z, como as outras armas de mão. */
export function katana(id: WeaponId): THREE.Group {
  const s = new Sculpt(false)
    .add(tube([v(0, 0, -0.19), v(0, 0, 0.06)], [0.023, 0.023], 8), 0x252728)
    .add(new THREE.CylinderGeometry(0.056, 0.056, 0.018, 10), id === 'travel' ? 0x77766e : TINT[id], { at: [0, 0, 0.06], rot: [Math.PI / 2, 0, 0] })
    .add(tube([v(0, 0, 0.07), v(0.006, 0, 0.43), v(0.028, 0, 0.78), v(0.055, 0, 0.94)], [0.023, 0.018, 0.012, 0.002], 8), 0xc6ced0)
  return new THREE.Group().add(s.mesh())
}
/** Espada de treino: a forma da katana, em madeira. */
export function bokken(): THREE.Group {
  const s = new Sculpt(false)
    .add(tube([v(0, 0, -0.19), v(0, 0, 0.06)], [0.024, 0.024], 8), 0x5a3a24)
    .add(tube([v(0, 0, 0.06), v(0.006, 0, 0.43), v(0.028, 0, 0.78), v(0.055, 0, 0.94)], [0.024, 0.021, 0.018, 0.012], 8), 0xb98a54)
  return new THREE.Group().add(s.mesh())
}
/** Cajado ao longo de +Z. O Arcanista já tem modelo próprio. */
export function staff(id: WeaponId): THREE.Group {
  if (id === 'arcane') return weaponModel(id)
  const s = new Sculpt(false).add(tube([v(0, 0, -0.55), v(0, 0, 0), v(0.02, 0, 0.45), v(-0.01, 0, 0.72)], [0.018, 0.022, 0.024, 0.02], 7), 0x6d452e)
  for (const side of [-1, 1]) s.add(tube([v(0, 0, 0.68), v(side * 0.1, 0, 0.78), v(side * 0.06, 0, 0.94)], [0.018, 0.016, 0.005], 6), 0x8a5a36)
  s.add(new THREE.OctahedronGeometry(0.075), TINT[id], { at: [0, 0, 0.86], scale: [0.75, 0.75, 1.35] })
  return new THREE.Group().add(s.mesh())
}
/** Arco da mão esquerda: com o braço caído, as pontas ficam em ±Z e o alvo em -Y. `pull` de 0 a 1 estica a corda. */
export function bow(id: WeaponId): { group: THREE.Group; pull: (amount: number) => void } {
  const TIP = { y: 0.17, z: 0.6 }
  const s = new Sculpt(false).add(tube([v(0, TIP.y, -TIP.z), v(0, 0.02, -0.4), v(0, -0.05, -0.16), v(0, 0, 0), v(0, -0.05, 0.16), v(0, 0.02, 0.4), v(0, TIP.y, TIP.z)], [0.008, 0.017, 0.022, 0.02, 0.022, 0.017, 0.008], 7), 0x8a5331)
    .add(tube([v(0, 0, -0.07), v(0, 0, 0.07)], [0.028, 0.028], 7), 0x3b2a22)
  for (const side of [-1, 1]) s.add(new THREE.OctahedronGeometry(0.032), id === 'travel' ? 0xdcae4c : TINT[id], { at: [0, 0.03, side * 0.4] })
  const cord = new THREE.MeshBasicMaterial({ color: 0xf2ead2 })
  const strings = [-1, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 1), cord))
  const shaft = arrow(id)
  const group = new THREE.Group().add(s.mesh(), ...strings, shaft)
  const pull = (amount: number) => {
    const nock = v(0, TIP.y + amount * 0.36, 0)
    strings.forEach((mesh, i) => {
      const tip = v(0, TIP.y, (i ? 1 : -1) * TIP.z)
      mesh.position.lerpVectors(nock, tip, 0.5)
      mesh.scale.z = nock.distanceTo(tip)
      mesh.quaternion.setFromUnitVectors(v(0, 0, 1), tip.sub(nock).normalize())
    })
    shaft.visible = amount > 0
    shaft.position.copy(nock)
    shaft.rotation.x = Math.PI / 2
  }
  pull(0)
  return { group, pull }
}
/** Flecha ao longo de +Z, com o encaixe na origem. */
export function arrow(id: WeaponId): THREE.Object3D {
  const s = new Sculpt(false)
    .add(tube([v(0, 0, 0), v(0, 0, 0.7)], [0.01, 0.01], 5), 0xcaa06a)
    .add(new THREE.ConeGeometry(0.026, 0.1, 4), id === 'travel' ? 0xc6ced0 : TINT[id], { at: [0, 0, 0.74], rot: [Math.PI / 2, 0, 0] })
  for (const turn of [0, Math.PI / 2]) s.box(0.075, 0.006, 0.12, 0xf0e6d0, { at: [0, 0, 0.09], rot: [0, 0, turn] })
  return s.mesh()
}
/** Modelos pequenos e legíveis durante a coleta automática. */
export function lootModel(item: ItemId): THREE.Object3D {
  const s = new Sculpt(false)
  const branch = (points: THREE.Vector3[], color = 0x795336, r = .045) => s.add(tube(points, points.map(() => r), 6), color)
  if (item === 'moss_bristle' || item === 'fur_tuft' || item === 'russet_fur') {
    const [base, tip] = item === 'moss_bristle' ? [0x4e372d, 0x79b04a] : item === 'fur_tuft' ? [0xb08d68, 0xefe0c4] : [0xa94c2a, 0xe58a4c]
    for (let i = 0; i < 7; i++) s.add(tube([v((i - 3) * .02, -.16, 0), v((i - 3) * .045, .05, Math.sin(i * 2) * .04), v((i - 3) * .075, .2 - Math.abs(i - 3) * .02, Math.sin(i * 2) * .06)], [.025, .035, .004], 6), i % 2 ? tip : base)
  } else if (item === 'split_tusk' || item === 'crystal_spine') {
    s.add(tube([v(-.1, -.2, 0), v(.02, 0, 0), v(.02, .24, 0)], [.07, .055, .005], 6), item === 'split_tusk' ? 0xf3e6c8 : 0xb8a6f2)
    s.add(tube([v(-.08, -.16, .02), v(-.1, .02, .03), v(-.06, .12, .03)], [.045, .03, .004], 6), item === 'split_tusk' ? 0xcdb88e : 0x8f7fd6)
  } else if (item === 'thorn_vine') {
    s.add(new THREE.TorusGeometry(.14, .028, 6, 14), 0x4f7f3b)
    for (let i = 0; i < 6; i++) s.add(new THREE.ConeGeometry(.022, .09, 5), 0xd8d49a, { at: [Math.cos(i * 1.047) * .19, Math.sin(i * 1.047) * .19, 0], rot: [0, 0, i * 1.047 - Math.PI / 2] })
  } else if (item === 'chitin_plate') {
    s.add(new THREE.SphereGeometry(.2, 12, 6, 0, 6.2832, 0, 1.3), 0x3c5f78, { scale: [1, .6, 1.25] })
  } else if (item === 'sap_gel' || item === 'clear_core' || item === 'glow_spore' || item === 'smooth_pebble' || item === 'clay_heart') {
    const tone = { sap_gel: 0xe39a26, clear_core: 0xfff0b0, glow_spore: 0x9ff5df, smooth_pebble: 0x8f9aa0, clay_heart: 0xc0623f }[item]
    s.add(new THREE.SphereGeometry(.15, 12, 9), tone, { scale: item === 'smooth_pebble' ? [1.25, .6, 1] : item === 'sap_gel' ? [1.15, .75, 1.1] : 1 })
    if (item === 'sap_gel' || item === 'clay_heart') s.add(new THREE.SphereGeometry(.08, 10, 7), item === 'sap_gel' ? 0xffc85a : 0x80603f, { at: [.09, .09, .03] })
  } else if (item.includes('pelt')) {
    s.box(.45,.045,.32,item === 'white_pelt' ? 0xe1e4dd : 0x85705a)
    for(const x of [-.17,.17])for(const z of [-.16,.16])s.box(.09,.04,.17,0x75614c,{at:[x,0,z]})
  } else if (item === 'spore_flask' || item === 'sap_drop') {
    s.add(new THREE.IcosahedronGeometry(.14,1),item === 'sap_drop' ? 0xdca542 : 0x91c7ba)
    s.box(.08,.09,.08,0x765637,{at:[0,.16,0]})
  } else if (item === 'thorn_antler' || item === 'sling_part' || item === 'wood' || item === 'guardian_heartwood') {
    branch([v(0,-.18,0),v(0,.1,0),v(.14,.25,0)])
    branch([v(0,.05,0),v(-.14,.22,0)])
    if(item === 'thorn_antler')branch([v(.1,.18,0),v(.2,.2,.07)],0xbcb18a,.025)
  } else if (item === 'bark_plate') {
    for(let i=0;i<4;i++)s.box(.08,.3,.045, i%2 ? 0x6b4d32 : 0x917044,{at:[(i-1.5)*.075,0,Math.sin(i)*.02]})
  } else if (item === 'vine_fiber' || item === 'herb') {
    branch([v(-.13,-.1,0),v(0,.13,0),v(.12,.18,0)],0x547c45,.024)
    for(const x of [-1,1])s.add(new THREE.OctahedronGeometry(.12),0x83aa51,{at:[x*.08,.05,0],scale:[.6,1,.3]})
  } else if (item === 'staff_arcane' || item === 'greatsword_guardian') {
    const g=weaponModel(item==='staff_arcane'?'arcane':'guardian');g.scale.setScalar(.45)
    // Efeitos descartam suas malhas; nunca descartar a geometria compartilhada do catálogo.
    g.traverse(n=>{if(n instanceof THREE.Mesh){n.geometry=n.geometry.clone();n.material=(n.material as THREE.Material).clone()}})
    return g
  } else {
    s.add(new THREE.OctahedronGeometry(.16),item === 'moss_shard' ? 0x73aa87 : 0x9a87cb,{scale:[.75,1.35,.7]})
  }
  const object = s.mesh(false)
  object.traverse(n => { if (n instanceof THREE.Mesh) n.material = (n.material as THREE.Material).clone() })
  return object
}
