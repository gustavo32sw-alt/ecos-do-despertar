import * as THREE from 'three'
import { Sculpt, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { PLACES, at, height } from './layout.ts'
import { reserve } from './village.ts'

/** Dōjō de Daiki Kuroda: o pátio de terra é onde acontecem as três lições. */
export const DOJO = { daiki: at(66, 45), striker: at(60, 41), marks: [at(72, 42), at(73.5, 38.5)], duel: at(66, 37) }

export function buildDojo(): THREE.Group {
  const home = PLACES.dojo
  const wood = 0x6b4527, dark = 0x3b2a22, paper = 0xf1e8d2, roofing = 0x46505c, stone = 0x8f8b84
  const s = new Sculpt()
  s.box(11, 1.2, 7.4, stone, { at: [0, -0.35, 0] }).box(10.4, 0.25, 7, wood, { at: [0, 0.35, 0] })
  s.box(9.4, 2.8, 5.6, paper, { at: [0, 1.85, -0.4] })
  for (const x of [-4.7, -2.35, 0, 2.35, 4.7]) s.box(0.22, 3, 0.22, dark, { at: [x, 1.9, 2.45] })
  for (const x of [-3.5, -1.2, 1.2, 3.5]) for (const y of [1.3, 2.1]) s.box(1.8, 0.07, 0.08, wood, { at: [x, y, 2.43] })
  s.box(2, 2.4, 0.1, dark, { at: [0, 1.65, 2.44] })
  // Telhado baixo em duas águas, com beiral largo.
  for (const side of [-1, 1]) s.box(12, 0.22, 5, roofing, { at: [0, 4.1, side * 2.15 - 0.2], rot: [side * 0.34, 0, 0] })
  s.box(12.2, 0.35, 0.5, dark, { at: [0, 4.95, -0.2] })
  const house = s.mesh()
  house.position.set(home.x, height(home.x, home.z), home.z)
  addBox(home.x, home.z, 11, 7.4, 0, 5, 3.4)
  reserve(home, 7)
  reserve(at(66, 40), 10)

  const group = new THREE.Group().add(house)
  // Bigorna de Daiki, com um brasão de cerejeira gasto na base.
  const spot = at(61.5, 47)
  const anvil = new Sculpt().box(0.9, 0.55, 0.7, dark, { at: [0, 0.25, 0] }).box(0.55, 0.3, 0.45, 0x4b5160, { at: [0, 0.65, 0] }).box(1.2, 0.26, 0.55, 0x5a6172, { at: [0, 0.93, 0] })
  for (let i = 0; i < 5; i++) anvil.add(new THREE.SphereGeometry(0.055, 8, 6), 0xb98a93, { at: [Math.sin(i * 1.257) * 0.08, 0.27 + Math.cos(i * 1.257) * 0.08, 0.36], scale: [1, 1, 0.3] })
  const forge = anvil.mesh()
  forge.position.set(spot.x, height(spot.x, spot.z), spot.z)
  addCircle(spot.x, spot.z, 0.6)
  group.add(forge)

  // Postes nos cantos do pátio.
  for (const [e, n] of [[57.5, 45], [57.5, 35], [75.5, 35], [75.5, 45]]) {
    const p = at(e, n)
    const post = new Sculpt().add(tube([v(0, -0.2, 0), v(0, 1.5, 0)], [0.12, 0.1], 7), dark).add(new THREE.SphereGeometry(0.15, 8, 6), 0xb08a45, { at: [0, 1.62, 0] }).mesh()
    post.position.set(p.x, height(p.x, p.z), p.z)
    addCircle(p.x, p.z, 0.2)
    group.add(post)
  }
  return group
}
