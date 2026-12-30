import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Sculpt, glow, tube, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { CASTLE, random, type Point } from './layout.ts'
import type { Spot } from './props.ts'
import { stoneMaterial } from './stone.ts'
import { reserve } from './village.ts'

const C = {
  stone: 0x353946,
  stoneDark: 0x232631,
  stoneLight: 0x4b5060,
  roof: 0x1b1e27,
  wood: 0x4a3123,
  iron: 0x2a2d36,
  moss: 0x4a5440,
  blood: 0x6b2226,
  cloth: 0x5c1f24,
  cloudA: 0x1d202b,
}

function makeBolt(points: THREE.Vector3[], mat: THREE.MeshBasicMaterial): THREE.Group {
  const g = new THREE.Group()
  const radii = points.map((_, i) => 0.42 * (1 - i / (points.length + 1)))
  g.add(new THREE.Mesh(tube(points, radii, 5), mat))
  for (let i = 1; i < points.length - 1; i += 2) {
    const start = points[i]
    const side = i % 4 === 1 ? 1 : -1
    const branch = [start, start.clone().add(v(side * 4.2, -5.5, 2.2)), start.clone().add(v(side * 7.8, -11, 3.6))]
    g.add(new THREE.Mesh(tube(branch, [0.18, 0.11, 0.05], 4), mat))
  }
  return g
}

export function buildCastle() {
  const group = new THREE.Group()
  const rnd = random(666)
  const cx = CASTLE.x
  const cz = CASTLE.z
  const y0 = CASTLE.level
  const pickStone = () => [C.stone, C.stoneDark, C.stoneLight][(rnd() * 3) | 0]

  group.position.set(cx, y0, cz)
  reserve(CASTLE, CASTLE.r + 5)

  // Alvenaria separada do resto para só ela receber o material de pedra.
  const s = new Sculpt()
  const d = new Sculpt()
  const lamps: THREE.Vector3[] = []

  const wallBox = (lx: number, lz: number, w: number, h: number, d: number, col = pickStone(), collide = true) => {
    s.add(new RoundedBoxGeometry(w, h, d, 1, 0.3), col, { at: [lx, h / 2 - 0.6, lz] })
    if (h >= 5 && h <= 11 && Math.max(w, d) >= 5) {
      const alongX = w > d
      const len = alongX ? w : d
      const count = Math.floor(len / 2.2)
      for (let i = 0; i < count; i++) {
        if (rnd() < 0.25) continue
        const off = -len / 2 + 1.1 + i * 2.2
        s.box(alongX ? 1.1 : w + 0.2, 1.0 + rnd() * 0.4, alongX ? d + 0.2 : 1.1, C.stoneLight, {
          at: [lx + (alongX ? off : 0), h - 0.1, lz + (alongX ? 0 : off)],
        })
      }
    }
    if (collide) addBox(cx + lx, cz + lz, w, d, 0, h)
  }

  const spireTower = (lx: number, lz: number, r: number, h: number, sides: number, spireH: number, withWindows = true) => {
    s.add(new THREE.CylinderGeometry(r, r * 1.08, h + 1.5, sides), C.stoneDark, { at: [lx, (h - 1.5) / 2, lz] })
    s.add(new THREE.CylinderGeometry(r * 1.15, r * 1.05, 1.2, sides), C.stoneLight, { at: [lx, h - 0.4, lz] })
    if (spireH > 0) {
      d.add(new THREE.ConeGeometry(r * 1.25, spireH, sides), C.roof, { at: [lx, h + spireH / 2 + 0.1, lz] })
      d.add(new THREE.CylinderGeometry(0.08, 0.22, 3.2, 5), C.iron, { at: [lx, h + spireH + 1.4, lz] })
    }
    if (withWindows) {
      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const wy = h * (0.45 + rnd() * 0.25)
        lamps.push(v(lx + Math.sin(ang) * (r + 0.08), wy, lz + Math.cos(ang) * (r + 0.08)))
      }
    }
    addCircle(cx + lx, cz + lz, r * 0.96)
  }

  // 1. Piso geral de lajes escuras + mosaico em cruz no salão central + passarela sul.
  s.box(36, 0.8, 48, C.stoneDark, { at: [0, -0.35, 1] })
  s.box(10, 0.12, 10, C.stoneLight, { at: [0, 0.06, 4] })
  s.box(2.2, 0.14, 10.4, C.stone, { at: [0, 0.07, 4], rot: [0, Math.PI / 4, 0] })
  s.box(2.2, 0.14, 10.4, C.stone, { at: [0, 0.07, 4], rot: [0, -Math.PI / 4, 0] })
  s.box(6.4, 1.4, 16, C.stone, { at: [0, -0.5, 22] })
  for (const side of [-1, 1]) s.box(0.8, 1.6, 15, C.stoneLight, { at: [side * 3.4, 0.7, 22] })

  // 2. Torres octogonais gêmeas na entrada sul e portão recuado.
  spireTower(-14.5, 17.5, 4.2, 15, 8, 11)
  spireTower(14.5, 17.5, 4.2, 15, 8, 11)
  wallBox(-9.2, 15.5, 7.2, 9.5, 1.6)
  wallBox(9.2, 15.5, 7.2, 9.5, 1.6)
  wallBox(-3.6, 13.5, 2.2, 11, 2.6)
  wallBox(3.6, 13.5, 2.2, 11, 2.6)
  s.box(9.6, 3.6, 2.6, C.stoneDark, { at: [0, 9.2, 13.5] })
  d.add(new THREE.ConeGeometry(4.8, 6.2, 4), C.roof, { at: [0, 14.1, 13.5], rot: [0, Math.PI / 4, 0], scale: [1.1, 1, 0.55] })
  for (let i = -2; i <= 2; i++) d.box(0.14, 3.6, 0.14, C.iron, { at: [i * 0.9, 6.2, 13.5] })
  lamps.push(v(-2.2, 4.6, 15.0), v(2.2, 4.6, 15.0), v(0, 10.6, 15.0))

  // 3. Muralhas externas + torres e agulhas verticais ao fundo.
  wallBox(-16.5, 0.5, 1.6, 8.8, 30)
  wallBox(16.5, -2.5, 1.6, 8.8, 28)
  spireTower(12.5, 8.5, 5.1, 18, 12, 13)
  spireTower(-14.5, -14.5, 5.0, 26, 8, 16)
  spireTower(14.5, -17.0, 3.8, 21, 8, 14)
  spireTower(-8.5, -22.5, 3.2, 23, 8, 13)
  spireTower(8.5, -22.5, 3.2, 23, 8, 13)
  spireTower(0, -25.5, 3.6, 28, 8, 18)

  // 4. Câmara ritual à esquerda com mesa manchada.
  wallBox(-10.5, -1.5, 10, 6.2, 1.0)
  wallBox(-5.6, 5.0, 1.0, 6.2, 5.6)
  d.box(5.2, 0.25, 2.2, C.wood, { at: [-11.2, 1.15, 5.0] })
  d.box(4.8, 0.08, 1.4, C.blood, { at: [-11.2, 1.3, 5.0] })
  for (const x of [-13.1, -9.3]) for (const z of [4.2, 5.8]) d.box(0.28, 1.1, 0.28, C.wood, { at: [x, 0.55, z] })
  addBox(cx - 11.2, cz + 5.0, 5.2, 2.2, 0, 1.4)

  // 5. Pátio em ruínas à direita com musgo e árvore morta retorcida.
  d.box(9.5, 0.14, 9.5, C.moss, { at: [11.0, 0.08, -2.5] })
  const deadTrunk = tube([v(11.0, 0, -2.5), v(10.6, 2.4, -2.2), v(11.3, 4.8, -2.8), v(10.2, 6.6, -2.1)], [0.55, 0.36, 0.22, 0.08], 6)
  d.add(deadTrunk, 0x262022)
  d.add(tube([v(10.8, 3.6, -2.5), v(12.8, 5.0, -1.4), v(13.6, 6.1, -1.1)], [0.18, 0.1, 0.04], 5), 0x262022)
  d.add(tube([v(10.7, 3.9, -2.4), v(9.0, 5.3, -3.5)], [0.16, 0.06], 5), 0x262022)
  addCircle(cx + 11.0, cz - 2.5, 0.7)

  // 6. Nave central com colunas.
  for (const z of [-2, -6, -10]) {
    for (const side of [-1, 1]) {
      s.add(new THREE.CylinderGeometry(0.45, 0.58, 7.6, 7), C.stoneLight, { at: [side * 4.2, 3.8, z] })
      addCircle(cx + side * 4.2, cz + z, 0.65)
    }
  }

  // 7. Capela / Salão do Trono ao norte com bancos derrubados e Altar do Pacto.
  wallBox(-11.0, -17.5, 1.4, 9.5, 14)
  wallBox(11.0, -17.5, 1.4, 9.5, 14)
  wallBox(0, -24.2, 22, 10.5, 1.6)
  d.add(new THREE.BoxGeometry(20, 0.9, 14), C.roof, { at: [0, 10.6, -18.5], rot: [0, 0, 0.28], scale: [0.58, 1, 1] })
  d.add(new THREE.BoxGeometry(20, 0.9, 14), C.roof, { at: [0, 10.6, -18.5], rot: [0, 0, -0.28], scale: [0.58, 1, 1] })
  lamps.push(v(-4.2, 6.2, -23.1), v(0, 7.6, -23.1), v(4.2, 6.2, -23.1))

  d.box(2.8, 0.08, 13.5, C.cloth, { at: [0, 0.05, -15.5] })
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      const knocked = rnd() < 0.45
      d.box(3.4, knocked ? 0.5 : 0.72, 0.65, C.wood, {
        at: [side * (4.8 + rnd() * 0.9), knocked ? 0.28 : 0.36, -12.5 - i * 2.5],
        rot: [knocked ? 1.15 : 0, (rnd() - 0.5) * 0.48, 0],
      })
    }
  }
  s.box(7.8, 0.65, 4.2, C.stoneLight, { at: [0, 0.32, -21.4] })
  s.box(3.0, 1.35, 1.5, C.stoneDark, { at: [0, 1.2, -21.6] })
  d.box(3.2, 0.14, 1.7, C.blood, { at: [0, 1.9, -21.6] })
  addBox(cx, cz - 21.6, 3.2, 1.8, 0, 2)

  // Estandartes no portão.
  for (const side of [-1, 1]) {
    d.box(2.4, 0.16, 0.16, C.iron, { at: [side * 9.2, 8.2, 16.5] })
    d.box(1.9, 4.8, 0.08, C.blood, { at: [side * 9.2, 5.7, 16.45] })
    d.box(1.35, 1.35, 0.08, C.blood, { at: [side * 9.2, 3.3, 16.45], rot: [0, 0, Math.PI / 4] })
  }

  const masonry = s.mesh()
  ;(masonry.children[0] as THREE.Mesh).material = stoneMaterial(y0)
  group.add(masonry, d.mesh())

  const amber = glow(0xffa938, 1.85)
  const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 2.1, 0.22), amber, lamps.length)
  const dummy = new THREE.Object3D()
  lamps.forEach((p, i) => {
    dummy.position.copy(p)
    dummy.rotation.set(0, Math.abs(p.x) > 10 ? Math.PI / 2 : 0, 0)
    dummy.updateMatrix()
    windows.setMatrixAt(i, dummy.matrix)
  })
  group.add(windows)

  const altarGlow = new THREE.PointLight(0xff7a2a, 16, 18, 1.5)
  altarGlow.position.set(0, 3.2, -20.6)
  group.add(altarGlow)

  // Tochas: duas no portão, uma no salão do trono.
  const flame = glow(0xffb060, 2.2)
  for (const [x, y, z] of [[-4.6, 4.2, 16.2], [4.6, 4.2, 16.2], [0, 5.2, -15]]) {
    const torch = new THREE.PointLight(0xffa050, 22, 28, 1.6)
    torch.position.set(x, y, z + 0.3)
    group.add(torch)
    if (z < 0) continue
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 6), flame)
    fire.position.set(x, y + 0.2, z)
    group.add(fire)
  }

  // 8. Nuvens escuras de tempestade sobre o castelo.
  const storm = new THREE.Group()
  storm.position.set(0, 44, -4)
  const puffs = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshBasicMaterial({ color: C.cloudA, transparent: true, opacity: 0.9, depthWrite: false }),
    36,
  )
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + rnd() * 0.4
    const rad = (i % 3) * 14 + rnd() * 14
    dummy.position.set(Math.cos(a) * rad * 1.3, (rnd() - 0.5) * 9, Math.sin(a) * rad)
    dummy.scale.set(14 + rnd() * 11, 5.5 + rnd() * 4.5, 11 + rnd() * 9)
    dummy.rotation.set(0, rnd() * 6.28, 0)
    dummy.updateMatrix()
    puffs.setMatrixAt(i, dummy.matrix)
  }
  puffs.frustumCulled = false
  storm.add(puffs)
  group.add(storm)

  // 9. Quatro raios ramificados sobre as torres.
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdce6ff).multiplyScalar(2.8), transparent: true, opacity: 0 })
  const bolts = [
    makeBolt([v(-20, 44, -8), v(-17, 34, -10), v(-15.5, 25, -13), v(-14.5, 15, -14.5)], boltMat),
    makeBolt([v(18, 45, -14), v(15, 34, -16), v(17, 23, -15), v(14.5, 13, -17)], boltMat),
    makeBolt([v(-4, 46, -24), v(2, 37, -23), v(-2.5, 29, -25), v(0, 21, -25.5)], boltMat),
    makeBolt([v(14, 44, 14), v(16, 33, 16), v(12, 23, 12), v(14.5, 14, 17)], boltMat),
  ]
  bolts.forEach((b) => { b.visible = false; group.add(b) })
  const flashLight = new THREE.PointLight(0xc9ddff, 0, 140, 1.1)
  flashLight.position.set(0, 38, -8)
  group.add(flashLight)

  const spots: Spot[] = [
    {
      id: 'castle_gate_sign', kind: 'inspect', label: 'Examinar o portão partido',
      mesh: new THREE.Object3D(), position: v(cx, y0, cz + 14.5), gone: 0,
      text: 'Correntes arrebentadas por dentro e marcas fundas de garras no ferro. O vento que sai daqui tem cheiro de enxofre e cinza fria.',
    },
    {
      id: 'castle_pact_altar', kind: 'inspect', label: 'Examinar o Altar do Pacto',
      mesh: new THREE.Object3D(), position: v(cx, y0, cz - 19.8), gone: 0,
      text: 'A pedra está rachada ao meio. Entre manchas secas de sangue, um selo quebrado ainda pulsa bem devagar — alguém repetiu o ritual há pouco tempo.',
    },
    {
      id: 'castle_ritual_table', kind: 'inspect', label: 'Ler os registros da mesa',
      mesh: new THREE.Object3D(), position: v(cx - 11.2, y0, cz + 6.4), gone: 0,
      text: 'Contas de tributos, sacrifícios riscados à pressa e um juramento incompleto: “Pelo trono que nunca acaba, o que vive atrás da muralha paga o resto.”',
    },
  ]

  let nextStrike = 4
  let flashTime = 0
  let activeBolt = 0

  return {
    group, spots,
    animate(time: number, dt: number, focus: Point): { flash: number; struck: boolean } {
      storm.rotation.y = time * 0.035
      storm.position.y = 44 + Math.sin(time * 0.25) * 1.4
      amber.color.setRGB(1, 0.62, 0.18).multiplyScalar(1.65 + Math.sin(time * 5.2) * 0.22 + Math.sin(time * 13.7) * 0.08)
      altarGlow.intensity = 13 + Math.sin(time * 2.4) * 5

      let struck = false
      nextStrike -= dt
      if (nextStrike <= 0) {
        nextStrike = 3.2 + Math.random() * 5.2
        flashTime = 0.42
        activeBolt = (activeBolt + 1 + Math.floor(Math.random() * 2)) % bolts.length
        struck = Math.hypot(focus.x - cx, focus.z - cz) < 165
      }
      if (flashTime > 0) {
        flashTime = Math.max(0, flashTime - dt)
        const pulse = flashTime > 0.31 || (flashTime > 0.12 && flashTime < 0.2) ? 1 : 0.18
        bolts.forEach((b, i) => { b.visible = i === activeBolt && pulse > 0.5 })
        boltMat.opacity = pulse
        flashLight.intensity = pulse * 140
        return { flash: pulse * (Math.hypot(focus.x - cx, focus.z - cz) < 165 ? 1 : 0.3), struck }
      }
      bolts.forEach((b) => (b.visible = false))
      flashLight.intensity = 0
      return { flash: 0, struck: false }
    },
  }
}
