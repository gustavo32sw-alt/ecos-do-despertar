import * as THREE from 'three'
import { CASTLE, POND, PLACES, height, inVillage, random, type Point } from './layout.ts'
import { WATER_CENTER } from './water.ts'

type Puff = { origin: THREE.Vector3; phase: number; speed: number }

export function buildAtmosphere(smokeSpots: THREE.Vector3[], forgeSpot: THREE.Vector3, blossomSpots: Point[]) {
  const group = new THREE.Group()
  const rnd = random(404)

  // 1. Pétalas de cerejeira na vila e perto do Dōjō.
  const petalCount = Math.max(40, blossomSpots.length * 10)
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.12)
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xffb8cc, side: THREE.DoubleSide })
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount)
  const petalData = Array.from({ length: petalCount }, (_, i) => {
    const src = blossomSpots.length ? blossomSpots[i % blossomSpots.length] : PLACES.dojo
    return { bx: src.x + (rnd() - 0.5) * 9, bz: src.z + (rnd() - 0.5) * 9, by: height(src.x, src.z) + 5 + rnd() * 4, t: rnd() * 10 }
  })
  petals.frustumCulled = false
  group.add(petals)

  // 2. Fumaça das chaminés.
  const smoke: Puff[] = []
  smokeSpots.forEach((origin) => {
    for (let i = 0; i < 6; i++) smoke.push({ origin, phase: i / 6 + rnd() * 0.1, speed: 0.12 + rnd() * 0.05 })
  })
  const smokeMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: 0xe6e8ee, transparent: true, opacity: 0.3, depthWrite: false }),
    Math.max(1, smoke.length),
  )
  smokeMesh.frustumCulled = false
  group.add(smokeMesh)

  // 3. Um único THREE.Points para faíscas, vaga-lumes, cristal, pólen e miasma da floresta podre.
  const dustCount = 340
  const dustPos = new Float32Array(dustCount * 3)
  const dustCol = new Float32Array(dustCount * 3)
  const dustBase: { x: number; y: number; z: number; seed: number; kind: 'mote' | 'firefly' | 'crystal' | 'spark' | 'miasma' }[] = []
  const cMote = new THREE.Color(0xf6f0c0)
  const cFly = new THREE.Color(0xb8ff7a)
  const cCrys = new THREE.Color(0x59c4ff)
  const cSpark = new THREE.Color(0xff9b40)
  const cMiasma = new THREE.Color(0x9a6d8e)
  const cAsh = new THREE.Color(0xc4a26b)

  for (let i = 0; i < dustCount; i++) {
    let kind: (typeof dustBase)[number]['kind'] = 'mote'
    let x = 0, z = 0, y = 0
    if (i < 16) {
      kind = 'spark'; x = forgeSpot.x + (rnd() - 0.5) * 0.9; z = forgeSpot.z + (rnd() - 0.5) * 0.4; y = forgeSpot.y
    } else if (i < 55) {
      kind = 'firefly'
      const src = i % 2 ? POND : WATER_CENTER
      const a = rnd() * 6.28, r = 1 + rnd() * 8
      x = src.x + Math.cos(a) * r; z = src.z + Math.sin(a) * r; y = height(x, z) + 0.5 + rnd() * 2.2
    } else if (i < 95) {
      kind = 'crystal'
      const a = rnd() * 6.28, r = 0.5 + rnd() * 14
      x = PLACES.crystal.x + Math.cos(a) * r; z = PLACES.crystal.z + Math.sin(a) * r; y = height(x, z) + 0.4 + rnd() * 4.5
    } else if (i < 185) {
      kind = 'miasma'
      const a = rnd() * 6.28, r = 4 + rnd() * 68
      x = CASTLE.x + Math.cos(a) * r; z = CASTLE.z + 38 + Math.sin(a) * r * 0.9
      y = height(x, z) + 0.5 + rnd() * 4.2
    } else {
      x = (rnd() - 0.5) * 260; z = -340 + rnd() * 410; y = height(x, z) + 0.8 + rnd() * 3.5
    }
    dustBase.push({ x, y, z, seed: rnd() * 20, kind })
    const col = kind === 'spark' ? cSpark : kind === 'firefly' ? cFly : kind === 'crystal' ? cCrys : kind === 'miasma' ? (i % 3 ? cMiasma : cAsh) : cMote
    dustCol[i * 3] = col.r; dustCol[i * 3 + 1] = col.g; dustCol[i * 3 + 2] = col.b
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3))
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.28, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false }))
  dust.frustumCulled = false
  group.add(dust)

  // 4. Bando de pássaros circulando alto acima do vale.
  const birdCount = 9
  const birdGeo = new THREE.BufferGeometry()
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -0.75, 0.15, -0.25, 0, 0, -0.15, 0, 0, 0.3, 0, 0, -0.15, 0.75, 0.15, -0.25], 3))
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x263242, side: THREE.DoubleSide }), birdCount)
  const birdData = Array.from({ length: birdCount }, (_, i) => ({
    cx: ((i % 3) - 1) * 65, cz: -70 - (i % 3) * 80, r: 35 + rnd() * 40, y: 28 + rnd() * 24, speed: 0.16 + rnd() * 0.12, phase: rnd() * 6.28,
  }))
  birds.frustumCulled = false
  group.add(birds)

  const dummy = new THREE.Object3D()
  return {
    group,
    update(time: number, focus: Point) {
      for (let i = 0; i < petalCount; i++) {
        const p = petalData[i]
        const cycle = (p.t + time * 0.16) % 1
        dummy.position.set(p.bx + Math.sin(time * 0.7 + p.t * 4) * 2.2 + cycle * 2.5, p.by - cycle * 6.5, p.bz + Math.cos(time * 0.6 + p.t) * 1.4)
        dummy.rotation.set(time * 1.4 + p.t, time * 1.1, p.t * 2)
        dummy.scale.setScalar(1 - cycle * 0.3)
        dummy.updateMatrix()
        petals.setMatrixAt(i, dummy.matrix)
      }
      petals.instanceMatrix.needsUpdate = true

      smoke.forEach((s, i) => {
        const t = (s.phase + time * s.speed) % 1
        dummy.position.set(s.origin.x + t * 2.4 + Math.sin(time + i) * 0.3, s.origin.y + t * 7.5, s.origin.z + t * 1.2)
        dummy.rotation.set(t * 2, time * 0.4 + i, 0)
        dummy.scale.setScalar((0.5 + t * 2.4) * (1 - Math.max(0, t - 0.7) * 3))
        dummy.updateMatrix()
        smokeMesh.setMatrixAt(i, dummy.matrix)
      })
      smokeMesh.instanceMatrix.needsUpdate = true

      const arr = dustGeo.attributes.position.array as Float32Array
      for (let i = 0; i < dustCount; i++) {
        const d = dustBase[i]
        if (d.kind === 'spark') {
          const t = (time * 0.85 + d.seed) % 1
          arr[i * 3] = d.x + Math.sin(time * 6 + d.seed) * 0.25
          arr[i * 3 + 1] = d.y + t * 3.4
          arr[i * 3 + 2] = d.z + Math.cos(time * 5 + d.seed) * 0.25
        } else if (d.kind === 'firefly' || d.kind === 'crystal') {
          arr[i * 3] = d.x + Math.sin(time * 0.9 + d.seed) * 0.9
          arr[i * 3 + 1] = d.y + Math.sin(time * 1.3 + d.seed * 2) * 0.45 + (d.kind === 'crystal' ? (time * 0.4 + d.seed) % 2.4 : 0)
          arr[i * 3 + 2] = d.z + Math.cos(time * 0.8 + d.seed) * 0.9
        } else if (d.kind === 'miasma') {
          arr[i * 3] = d.x + Math.sin(time * 0.45 + d.seed) * 2.4
          arr[i * 3 + 1] = d.y + ((time * 0.25 + d.seed) % 3.2)
          arr[i * 3 + 2] = d.z + Math.cos(time * 0.4 + d.seed) * 2.4
        } else {
          const wx = d.x + Math.sin(time * 0.35 + d.seed) * 2
          const wz = d.z + Math.cos(time * 0.28 + d.seed) * 2
          arr[i * 3] = Math.abs(wx - focus.x) < 42 ? wx : focus.x + ((wx % 32) - 16)
          arr[i * 3 + 1] = d.y + Math.sin(time * 0.6 + d.seed) * 0.4
          arr[i * 3 + 2] = Math.abs(wz - focus.z) < 42 ? wz : focus.z + ((wz % 32) - 16)
        }
      }
      dustGeo.attributes.position.needsUpdate = true

      birdData.forEach((b, i) => {
        const a = time * b.speed + b.phase
        dummy.position.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(time * 0.5 + b.phase) * 1.4, b.cz + Math.sin(a) * b.r)
        dummy.rotation.set(0, -a, Math.sin(time * 6 + b.phase) * 0.12)
        dummy.scale.set(1, 0.4 + Math.abs(Math.sin(time * 7 + b.phase)) * 1.2, 1)
        dummy.updateMatrix()
        birds.setMatrixAt(i, dummy.matrix)
      })
      birds.instanceMatrix.needsUpdate = true

      dust.visible = !inVillage(focus.x, focus.z) || Math.hypot(focus.x - forgeSpot.x, focus.z - forgeSpot.z) < 30
    },
  }
}
