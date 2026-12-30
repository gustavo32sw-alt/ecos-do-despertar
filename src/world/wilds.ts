import * as THREE from 'three'
import { Sculpt, glow, toon, tube, uTime, v } from '../engine/sculpt.ts'
import { addBox, addCircle } from './colliders.ts'
import { BOUNDS, DEPTH, LANDMARKS, WIDTH, bed, bridgeReach, height, random, type PlaceId } from './layout.ts'
import type { Spot } from './props.ts'
import { buildBridges } from './bridges.ts'
import { stoneMaterial } from './stone.ts'
import { RIVERS, SEA_LEVEL, onRiver } from './terrain.ts'
import { reserve } from './village.ts'

const [STONE, PALE, ROCK, WOOD, PLANK, DARK, ROOF, CLOTH, GOLD, SNOW] = [0x8a8780, 0xb3ada0, 0x6d6a70, 0x5a3d2e, 0x8a6446, 0x17131b, 0x4a3b52, 0x8a4a35, 0xf0c860, 0xe8eef4]

type Kit = {
  /** Alvenaria (recebe o material de pedra). */ s: Sculpt
  /** Madeira, pano e o resto. */ d: Sculpt
  solid(x: number, z: number, r: number): void
  wall(x: number, z: number, w: number, depth: number): void
  light(color: number, x: number, y: number, z: number, size?: number): void
  rnd: () => number
}

const rocks = (k: Kit, color: number, at: [number, number][], size: number) => {
  for (const [x, z] of at) {
    const r = size * (0.7 + k.rnd() * 0.6)
    k.d.add(new THREE.IcosahedronGeometry(r, 0), color, { at: [x, r * 0.55, z], rot: [k.rnd() * 3, k.rnd() * 3, 0] })
    k.solid(x, z, r * 0.8)
  }
}
const ring = (count: number, r: number, from = 0): [number, number][] =>
  Array.from({ length: count }, (_, i) => [Math.sin(from + (i / count) * Math.PI * 2) * r, Math.cos(from + (i / count) * Math.PI * 2) * r])

const hut = (k: Kit, x: number, z: number, lift: number) => {
  for (const [dx, dz] of ring(4, 2.6, Math.PI / 4)) k.d.box(0.25, lift + 0.4, 0.25, WOOD, { at: [x + dx, lift / 2, z + dz] })
  k.d.box(4.2, 2.4, 3.6, PLANK, { at: [x, lift + 1.4, z] }).box(0.9, 1.5, 0.1, DARK, { at: [x, lift + 0.95, z + 1.82] })
  k.d.add(new THREE.ConeGeometry(3.6, 2, 4), ROOF, { at: [x, lift + 3.6, z], rot: [0, Math.PI / 4, 0] })
  k.wall(x, z, 4.4, 3.8)
  k.light(0xffa347, x + 1.4, lift + 1.7, z + 1.85)
}

const BUILD: Partial<Record<PlaceId, { text: string; make: (k: Kit) => void }>> = {
  vila_pantano: {
    text: 'Casas em palafitas, redes apodrecendo e lanternas que ninguém acende há dias. Alguém ainda mora aqui, mas não quer ser visto.',
    make: (k) => { for (const [x, z] of ring(5, 13, 0.4)) hut(k, x, z, 1.1); k.d.box(14, 0.18, 2.4, PLANK, { at: [0, 0.2, 0] }) },
  },
  porto_nevoa: {
    text: 'O cais avança para a névoa. As amarras foram cortadas, não soltas.',
    make: (k) => {
      for (let i = 0; i < 12; i++) k.d.box(2.8, 0.14, 0.85, i % 3 ? PLANK : WOOD, { at: [0, 0.35, i * 0.95 - 3] })
      for (const z of [-3, 1, 5, 8]) for (const x of [-1.5, 1.5]) { k.d.box(0.24, 1.6, 0.24, WOOD, { at: [x, 0.2, z] }); k.solid(x, z, 0.2) }
      k.d.add(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), WOOD, { at: [3.2, 0.75, 4], scale: [0.9, 0.7, 2.2] })
      k.wall(3.2, 4, 1.8, 4.4)
      k.light(0x7fe0ff, -1.5, 1.2, 8)
    },
  },
  caverna_neve: {
    text: 'A boca da caverna solta um bafo gelado em intervalos regulares, como respiração.',
    make: (k) => {
      rocks(k, SNOW, [[-4.6, -1], [-3.4, -3.6], [4.6, -1], [3.4, -3.6], [0, -5.2]], 2.6)
      k.d.add(new THREE.TorusGeometry(2.6, 1.1, 6, 10, Math.PI), ROCK, { at: [0, 0, -1] })
      k.d.add(new THREE.CircleGeometry(2.4, 10, 0, Math.PI), DARK, { at: [0, 0, -1.4] })
      k.wall(0, -2.4, 5, 1.6)
      k.light(0x9fd8ff, -0.8, 1.2, -1.2, 0.18)
    },
  },
  mina_abandonada: {
    text: 'Escoras partidas e um vagonete tombado. A galeria desabou faz muito tempo.',
    make: (k) => {
      for (const x of [-2.2, 2.2]) { k.d.box(0.45, 3.6, 0.45, WOOD, { at: [x, 1.8, 0] }); k.solid(x, 0, 0.35) }
      k.d.box(5.4, 0.5, 0.55, WOOD, { at: [0, 3.7, 0], rot: [0, 0, 0.05] }).box(4, 3.2, 0.3, DARK, { at: [0, 1.6, -0.6] })
      rocks(k, ROCK, [[-4, -1.2], [4, -1.2], [-1.4, -2.4], [1.6, -2.4]], 2)
      k.d.box(1.8, 1, 1.2, 0x4a4d58, { at: [3.4, 0.7, 3.2], rot: [0, 0.4, 0.35] })
      k.wall(3.4, 3.2, 1.8, 1.4)
    },
  },
  ruinas_bosque: {
    text: 'Um círculo de colunas quebradas. O musgo cresce em toda parte, menos sobre os nomes riscados.',
    make: (k) => {
      for (const [x, z] of ring(9, 9)) { const tall = 1.4 + k.rnd() * 4; k.s.add(new THREE.CylinderGeometry(0.55, 0.65, tall, 8), PALE, { at: [x, tall / 2, z] }); k.solid(x, z, 0.65) }
      k.s.add(new THREE.CylinderGeometry(0.55, 0.55, 4.5, 8), PALE, { at: [2.5, 0.5, 1], rot: [0, 0.7, Math.PI / 2] }).box(3.4, 0.4, 3.4, STONE, { at: [0, 0.1, 0] })
    },
  },
  templo_submerso: {
    text: 'Os degraus continuam para baixo da água. Lá no fundo, algo reflete uma luz que não vem do céu.',
    make: (k) => {
      for (let i = 0; i < 3; i++) k.s.box(14 - i * 3, 0.35, 11 - i * 2.4, i % 2 ? STONE : PALE, { at: [0, 0.1 + i * 0.3, 0] })
      for (const x of [-4, 4]) for (const z of [-2.6, 2.6]) { k.s.add(new THREE.CylinderGeometry(0.5, 0.6, 5, 8), STONE, { at: [x, 3, z] }); k.solid(x, z, 0.65) }
      k.s.box(9.6, 0.7, 6.4, PALE, { at: [0, 5.8, 0] })
      k.light(0x3fc9bd, 0, 1.6, 0, 0.4)
    },
  },
  torre_mago: {
    text: 'A torre se agarra à ponta da falésia. Atrás dela não há nada: só o mar, muito abaixo. Uma janela segue acesa, e a luz se move como quem vira páginas.',
    make: () => {}, // a torre é montada em crimson-woods.ts
  },
  arena_perdida: {
    text: 'Arquibancadas de pedra em volta de um chão de areia batida. As marcas de luta são recentes.',
    make: (k) => {
      k.d.add(new THREE.CylinderGeometry(11, 11, 0.12, 24), 0xc9ad7a, { at: [0, 0.03, 0] })
      for (let i = 0; i < 20; i++) {
        if (i % 10 === 0) continue
        const a = (i / 20) * Math.PI * 2
        const [x, z] = [Math.sin(a) * 13, Math.cos(a) * 13]
        k.s.box(3.8, 1.4 + (i % 3) * 0.7, 1.6, i % 2 ? STONE : PALE, { at: [x, 0.7, z], rot: [0, a, 0] })
        k.solid(x, z, 1.5)
      }
    },
  },
  cripta_mira: {
    text: 'Lápides tortas em volta de uma cripta lacrada. Uma delas tem o nome de alguém que você viu na vila.',
    make: (k) => {
      k.s.box(4.6, 3, 3.6, STONE, { at: [0, 1.5, -4] }).add(new THREE.ConeGeometry(3.6, 1.6, 4), ROCK, { at: [0, 3.8, -4], rot: [0, Math.PI / 4, 0] })
      k.d.box(1.3, 2, 0.1, DARK, { at: [0, 1, -2.18] })
      k.wall(0, -4, 4.8, 3.8)
      for (let x = -6; x <= 6; x += 3) for (const z of [1, 4.5]) { k.s.box(0.8, 1 + k.rnd() * 0.5, 0.25, PALE, { at: [x, 0.5, z], rot: [(k.rnd() - 0.5) * 0.3, 0, (k.rnd() - 0.5) * 0.3] }); k.solid(x, z, 0.4) }
    },
  },
  acamp_bandidos: {
    text: 'Barracas remendadas e uma fogueira ainda morna. Há um mapa com a praça do poço circulada.',
    make: (k) => {
      for (const [x, z] of ring(4, 7, 0.6)) { k.d.add(new THREE.ConeGeometry(2.2, 2.6, 4), CLOTH, { at: [x, 1.3, z] }); k.solid(x, z, 1.7) }
      for (const [x, z] of ring(6, 0.9)) k.s.add(new THREE.IcosahedronGeometry(0.3, 0), ROCK, { at: [x, 0.2, z] })
      k.solid(0, 0, 1)
      k.d.box(1, 1, 1, PLANK, { at: [3, 0.5, -1] }).box(0.7, 0.7, 0.7, WOOD, { at: [3.9, 0.35, 0] })
      k.light(0xff7a2a, 0, 0.6, 0, 0.45)
    },
  },
  coracao_bosque: {
    text: 'A árvore pulsa. As raízes descem na direção do castelo.',
    make: (k) => {
      k.d.add(tube([v(0, -0.5, 0), v(0.7, 4, 0.3), v(-0.5, 8, -0.2), v(0.9, 13, 0)], [2.6, 1.6, 1.1, 0.3], 9), 0x2c2430)
      for (const [x, z] of ring(7, 1)) {
        k.d.add(tube([v(x, 1, z), v(x * 4, 0.6, z * 4), v(x * 8, -0.2, z * 8)], [0.8, 0.45, 0.1], 6), 0x2c2430)
        k.d.add(tube([v(0, 7, 0), v(x * 3, 9 + k.rnd() * 2, z * 3), v(x * 6, 11 + k.rnd() * 3, z * 6)], [0.5, 0.25, 0.05], 5), 0x2c2430)
      }
      k.solid(0, 0, 2.6)
      k.light(0xa070ff, 0.2, 3.2, 1.9, 1)
    },
  },
  tesouro_pico: {
    text: 'Um baú meio enterrado, a fechadura coberta de gelo. Sem a chave certa, não abre.',
    make: (k) => {
      k.d.box(1.5, 0.8, 1, WOOD, { at: [0, 0.45, 0] }).add(new THREE.CylinderGeometry(0.5, 0.5, 1.5, 8, 1, false, 0, Math.PI), PLANK, { at: [0, 0.85, 0], rot: [0, 0, Math.PI / 2] }).box(0.22, 0.3, 0.06, GOLD, { at: [0, 0.75, 0.53] })
      k.wall(0, 0, 1.6, 1.1)
      rocks(k, SNOW, [[-2.6, -1], [2.4, -1.6], [0, -2.8]], 1.3)
      k.light(0xf5d76e, 0, 1.5, 0, 0.14)
    },
  },
}

function water(): THREE.Group {
  const group = new THREE.Group()
  const material = toon({ color: 0x3a9ab8, transparent: true, opacity: 0.85 })
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH * 2.6, DEPTH * 2.6).rotateX(-Math.PI / 2), material)
  sea.position.set((BOUNDS.minX + BOUNDS.maxX) / 2, SEA_LEVEL, (BOUNDS.minZ + BOUNDS.maxZ) / 2)
  group.add(sea)
  for (const river of RIVERS) {
    const points = new THREE.CatmullRomCurve3(river.map(([x, z]) => v(x, 0, z))).getSpacedPoints(Math.ceil(river.length * 30))
    // A curva suave se afasta do leito em até 5 m; em volta das pontes a água volta para o meio dele.
    for (const p of points) {
      const [x, z] = onRiver(river, p.x, p.z)
      p.lerp(v(x, 0, z), bridgeReach(p.x, p.z))
    }
    const vertices: number[] = []
    const index: number[] = []
    points.forEach((p, i) => {
      const next = points[Math.min(i + 1, points.length - 1)]
      const prev = points[Math.max(i - 1, 0)]
      const length = Math.hypot(next.x - prev.x, next.z - prev.z)
      const [sx, sz] = [(-(next.z - prev.z) / length) * 9, ((next.x - prev.x) / length) * 9]
      // Abaixo da margem mais baixa: onde não há leito (área montada), a água some sob o chão.
      const y = Math.min(bed(p.x + sx, p.z + sz), bed(p.x - sx, p.z - sz)) - 0.6
      vertices.push(p.x + sx, y, p.z + sz, p.x - sx, y, p.z - sz)
      if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1)
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    group.add(new THREE.Mesh(geometry, material))
  }
  return group
}

/** A redoma de Valebruma: quase invisível de frente, com um brilho nas bordas e faixas que sobem devagar. */
function dome(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(104, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime },
      vertexShader: `varying vec3 vNormalView; varying vec3 vView; varying vec3 vLocal;
void main(){ vLocal = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vView = -mv.xyz; vNormalView = normalMatrix * normal; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime; varying vec3 vNormalView; varying vec3 vView; varying vec3 vLocal;
void main(){
float rim = pow(1. - abs(dot(normalize(vNormalView), normalize(vView))), 3.);
float band = smoothstep(.985, 1., sin(vLocal.y * .42 - uTime * .5 + sin(atan(vLocal.z, vLocal.x) * 9.) * .8));
float base = 1. - smoothstep(0., 14., vLocal.y);
gl_FragColor = vec4(vec3(.45, .8, 1.), rim * .2 + band * .045 + base * .06);
}`,
    }),
  )
  return mesh
}

/** Os lugares novos do mundo aberto, mais os rios e o mar. */
export function buildWilds() {
  const group = new THREE.Group().add(water(), dome(), buildBridges())
  const spots: Spot[] = []
  const rnd = random(1200)
  for (const site of LANDMARKS) {
    const plan = BUILD[site.id]
    if (!plan) continue
    const y = height(site.x, site.z)
    const place = new THREE.Group()
    place.position.set(site.x, y, site.z)
    const k: Kit = {
      s: new Sculpt(), d: new Sculpt(), rnd,
      solid: (x, z, r) => addCircle(site.x + x, site.z + z, r),
      wall: (x, z, w, depth) => void addBox(site.x + x, site.z + z, w, depth, 0, 4),
      light: (color, x, ly, z, size = 0.25) => {
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(size), glow(color, 1.6))
        lamp.position.set(x, ly, z)
        place.add(lamp)
      },
    }
    // Uma pedra em cada quadrante garante geometria nas duas malhas.
    k.s.box(0.3, 0.2, 0.3, STONE, { at: [0.5, -0.3, 0.5] })
    k.d.box(0.3, 0.2, 0.3, WOOD, { at: [-0.5, -0.3, -0.5] })
    plan.make(k)
    const masonry = k.s.mesh()
    ;(masonry.children[0] as THREE.Mesh).material = stoneMaterial(y)
    place.add(masonry, k.d.mesh())
    group.add(place)
    reserve(site, site.r)
    const front = { x: site.x, z: site.z + site.r * 0.75 }
    spots.push({
      id: `wild_${site.id}`, kind: 'inspect', label: `Examinar ${site.name}`, text: plan.text,
      mesh: new THREE.Object3D(), position: v(front.x, height(front.x, front.z), front.z), gone: 0,
    })
  }
  return { group, spots }
}
