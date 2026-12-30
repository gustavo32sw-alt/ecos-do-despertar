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
