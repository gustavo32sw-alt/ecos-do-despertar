import * as THREE from 'three'
import { wanted } from '../game/quests.ts'
import type { GameState } from '../game/state.ts'
import { Sculpt, glow, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { PLACES, at, height, type Point } from './layout.ts'
import type { Spot } from './props.ts'
import { reserve } from './village.ts'

/** Capela do Campanário: o adro na frente é o palco do prólogo do Paladino. */
export const YARD = { sentinel: at(-40, 44), braziers: [at(-29, 46), at(-27, 40), at(-39, 37)], specters: [at(-31, 36), at(-35, 34), at(-27, 44)], clapper: at(-28.5, 51), tomas: at(-34, 47) }

export function buildChapel(): { group: THREE.Group; spots: Spot[]; sync: (state: GameState) => void; animate: (time: number) => void } {
  const group = new THREE.Group()
  const spots: Spot[] = []
  const put = <T extends THREE.Object3D>(mesh: T, { x, z }: Point, turn = 0): T => {
    mesh.position.set(x, height(x, z), z)
    mesh.rotation.y = turn
    group.add(mesh)
    return mesh
  }
  const home = PLACES.chapel
  const wall = 0xd9d3c4, dark = 0x8f8b84, roofing = 0x5a6a86, wood = 0x553524
  const s = new Sculpt()
  s.box(7.4, 1.3, 8.4, dark, { at: [0, -0.4, 0] }).box(7, 4, 8, wall, { at: [0, 2.2, 0] })
  for (const side of [-1, 1]) {
    s.box(4.4, 0.25, 8.6, roofing, { at: [side * 1.85, 5.25, 0], rot: [0, 0, -side * 0.6] })
    for (const z of [-2, 1]) s.box(0.12, 1.9, 0.9, 0xffd98a, { at: [side * 3.52, 2.4, z] })
  }
  s.box(1.9, 2.8, 0.16, wood, { at: [0, 1.4, 4.06] }).box(2.3, 0.25, 0.3, dark, { at: [0, 2.95, 4.05] })
  s.add(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), 0xffd98a, { at: [0, 4.1, 4.03], rot: [Math.PI / 2, 0, 0] })
  // Torre do sino, ao lado, aberta no alto.
  s.box(2.6, 7.2, 2.6, wall, { at: [4.6, 3.6, 2.4] }).box(2.9, 0.3, 2.9, dark, { at: [4.6, 7.3, 2.4] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(0.35, 1.9, 0.35, wall, { at: [4.6 + x * 1.1, 8.4, 2.4 + z * 1.1] })
  s.add(new THREE.ConeGeometry(2.3, 2.4, 4), roofing, { at: [4.6, 10.55, 2.4], rot: [0, Math.PI / 4, 0] })
  s.add(new THREE.CylinderGeometry(0.28, 0.62, 0.85, 12), 0xb08a45, { at: [4.6, 8.35, 2.4] })
  s.box(0.12, 0.9, 0.12, 0xe3b64e, { at: [0, 6.6, 3.9] }).box(0.55, 0.12, 0.12, 0xe3b64e, { at: [0, 6.75, 3.9] })
  put(s.mesh(), home)
  addBox(home.x, home.z, 7.4, 8.4, 0, 5.5, 4)
  addBox(home.x + 4.6, home.z + 2.4, 2.6, 2.6, 0, 9, 7)
  reserve(home, 7)
  reserve(at(-34, 42), 11)

  const flames = YARD.braziers.map((place, i) => {
    const bowl = new Sculpt()
      .add(tube([v(0, -0.1, 0), v(0, 0.8, 0)], [0.16, 0.1], 7), 0x4b5160)
      .add(new THREE.CylinderGeometry(0.42, 0.24, 0.3, 10), 0x4b5160, { at: [0, 0.95, 0] })
    put(bowl.mesh(), place)
    addCircle(place.x, place.z, 0.45)
    const flame = put(new THREE.Group().add(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.75, 8).translate(0, 1.45, 0), glow(0xffd27a, 2.4))), place)
    spots.push({ id: `brazier_${i}`, kind: 'inspect', label: 'Acender o braseiro', mesh: new THREE.Object3D(), position: flame.position.clone(), gone: 0,
      only: (state) => wanted(state, 'light:brazier') && !state.quests.P1.progress[`lit_${i}`] })
    return flame
  })

  const clapper = new Sculpt()
    .add(tube([v(-0.28, 0.08, 0), v(0.2, 0.08, 0.05)], [0.035, 0.035], 7), 0xdfe8f5)
    .add(new THREE.SphereGeometry(0.12, 10, 8), 0xdfe8f5, { at: [0.28, 0.1, 0.06] })
  const lost = put(new THREE.Group().add(clapper.mesh()), YARD.clapper, 0.6)
  lost.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.06), glow(0xdbeaff, 1.8)).translateY(0.55))
  spots.push({ id: 'silver_clapper', kind: 'gather', label: 'Pegar o Badalo de Prata', mesh: lost, position: lost.position.clone(), item: 'silver_clapper', gone: 0, only: (state) => wanted(state, 'pick:silver_clapper') })

  return {
    group, spots,
    sync(state) {
      const done = state.quests.P1.status === 'Completed'
      flames.forEach((flame, i) => (flame.visible = done || !!state.quests.P1.progress[`lit_${i}`]))
    },
    animate(time) {
      flames.forEach((flame, i) => flame.scale.set(1, 1 + Math.sin(time * 9 + i * 2) * 0.05, 1))
    },
  }
}
