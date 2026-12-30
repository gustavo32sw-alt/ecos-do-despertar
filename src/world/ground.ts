import * as THREE from 'three'
import { noiseTexture } from '../engine/noise-texture.ts'
import { toon, uTime } from '../engine/sculpt.ts'
import type { ViewCuller } from '../engine/visibility.ts'
import { RUIN_PLAN, dungeonCells } from './dungeon.ts'
import { WATER_CENTER, WATER_RADIUS } from './water.ts'
import { BOUNDS, CLEARINGS, DEPTH, PATHS, PLAZA_RADIUS, POND, WIDTH, edgeDistance, height, inVillage, nearMouth, noise, pathDistance, random, ruinEdge, RUINS, MARKET, PLACES, smoothstep, type Point } from './layout.ts'

export const MAP_SCALE = 4
export const uPlayer = { value: new THREE.Vector3() }

/** O chão é pintado em canvas; o mesmo desenho serve de textura, cor da grama e mapa do jogador. */
export function paintGround(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * MAP_SCALE
  canvas.height = DEPTH * MAP_SCALE
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  const rnd = random(7)
  c.scale(MAP_SCALE, MAP_SCALE)
  c.translate(-BOUNDS.minX, -BOUNDS.minZ)
  c.fillStyle = '#6fae4a'
  c.fillRect(BOUNDS.minX, BOUNDS.minZ, WIDTH, DEPTH)
  for (let i = 0; i < 9000; i++) {
    const [x, z] = [BOUNDS.minX + rnd() * WIDTH, BOUNDS.minZ + rnd() * DEPTH]
    const deep = !inVillage(x, z)
    const tones = edgeDistance(x, z) > 6 ? ['#5f9250', '#6d9a58', '#547f52'] : deep ? ['#5a9c48', '#4c8c45', '#6cab4c', '#7fb850'] : ['#7dbb4c', '#8cc653', '#69a946', '#98cc5a']
    c.fillStyle = tones[(rnd() * tones.length) | 0]
    c.globalAlpha = 0.28
    c.beginPath()
    c.ellipse(x, z, 1.5 + rnd() * 5, 1 + rnd() * 2.4, rnd() * 3, 0, 7)
    c.fill()
  }
  // Rocha exposta no paredão da mina.
  for (let i = 0; i < 1600; i++) {
    const [x, z] = [172 + rnd() * 38, -232 + rnd() * 40]
    const bare = nearMouth(x, z) * smoothstep(0.2, 2, edgeDistance(x, z))
    if (bare < 0.2) continue
    c.globalAlpha = bare * 0.8
    c.fillStyle = ['#8f9096', '#9da0a4', '#82848c', '#7f9a6a'][(rnd() * 4) | 0]
    c.beginPath()
    c.ellipse(x, z, 0.8 + rnd() * 1.6, 0.6 + rnd(), rnd() * 3, 0, 7)
    c.fill()
  }
  for (const { x, z, r } of CLEARINGS) {
    const light = c.createRadialGradient(x, z, 0, x, z, r)
    light.addColorStop(0, 'rgba(176,214,104,.75)')
    light.addColorStop(1, 'rgba(176,214,104,0)')
    c.globalAlpha = 1
    c.fillStyle = light
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  const layers: [number, string, number][] = [[1.5, '#5d8f3f', 0.45], [0.55, '#a37a4c', 1], [0, '#c79d67', 1], [-1.3, '#d9b57e', 0.85]]
  for (const [grow, color, alpha] of layers) {
    c.globalAlpha = alpha
    c.fillStyle = color
    for (const { width, points } of PATHS)
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]]
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.6)
        for (let s = 0; s <= steps; s++) {
          const [x, z] = [a.x + ((b.x - a.x) * s) / steps, a.z + ((b.z - a.z) * s) / steps]
          const radius = width / 2 + grow + (noise(x * 0.9 + grow, z * 0.9) - 0.5) * 0.9
          if (radius <= 0) continue
          c.beginPath()
          c.arc(x + (noise(x / 4, z / 4) - 0.5) * 1.2, z + (noise(z / 4, x / 4) - 0.5) * 1.2, radius, 0, 7)
          c.fill()
        }
      }
  }
  // Chão das ruínas: terra escura e musgo por baixo das lajes; é também o desenho delas no mapa.
  const [west, east] = [RUINS.vault.x - 30, 20]
  for (let x = west; x < east; x += 0.5)
    for (let z = RUINS.vault.z - 12; z < -208; z += 0.5) {
      const edge = ruinEdge(x, z) + (noise(x * 1.3, z * 1.3) - 0.5) * 1.4
      if (edge > 0.6) continue
      c.globalAlpha = smoothstep(0.6, -0.4, edge)
      c.fillStyle = noise(x / 3, z / 3) > 0.62 ? '#7d8f62' : ['#8d8791', '#968f97', '#857f8b'][(rnd() * 3) | 0]
      c.fillRect(x, z, 0.55, 0.55)
    }
  const paving = dungeonCells(RUIN_PLAN.width, RUIN_PLAN.height, RUIN_PLAN.seed)
  c.globalAlpha = 0.9
  for (let row = 0; row < RUIN_PLAN.height; row++) for (let col = 0; col < RUIN_PLAN.width; col++) {
    const x = RUINS.arena.x - 19 + col * RUIN_PLAN.tile
    const z = RUINS.vault.z - 9 + row * RUIN_PLAN.tile
    if (ruinEdge(x, z) > 0.1 || Math.hypot(x - PLACES.ruins_trail.x, z - PLACES.ruins_trail.z) < 16) continue
    c.fillStyle = paving[row * RUIN_PLAN.width + col] ? '#b7ad9f' : '#625e69'
    c.fillRect(x + 0.12, z + 0.12, RUIN_PLAN.tile - 0.24, RUIN_PLAN.tile - 0.24)
  }
  // Mercado das Sombras: terra batida e fria.
  c.globalAlpha = 1
  const dusk = c.createRadialGradient(MARKET.x, MARKET.z, 0, MARKET.x, MARKET.z, MARKET.r + 1)
  dusk.addColorStop(0, 'rgba(92,80,104,.95)')
  dusk.addColorStop(0.75, 'rgba(92,80,104,.8)')
  dusk.addColorStop(1, 'rgba(92,80,104,0)')
  c.fillStyle = dusk
  c.fillRect(MARKET.x - 13, MARKET.z - 13, 26, 26)
  cobbles(c)
  c.fillStyle = '#8a6440'
  for (let row = 0; row < 6; row++) c.fillRect(-82, -13 + row * 2.6, 15, 1.7)
  c.globalAlpha = 1
  // Margem de barro do lago da mata.
  for (let i = 0; i < 90; i++) {
    const [a, far] = [rnd() * 6.28, POND.r + rnd() * 2.6]
    c.globalAlpha = 0.35
    c.fillStyle = i % 3 ? '#6f5a3e' : '#84704c'
    c.beginPath()
    c.arc(POND.x + Math.cos(a) * far, POND.z + Math.sin(a) * far, 0.5 + rnd() * 1.1, 0, 7)
    c.fill()
  }
  c.globalAlpha = 1
  for (const { x, z, r } of [{ ...WATER_CENTER, r: WATER_RADIUS }, POND]) {
    c.fillStyle = '#385c59'
    c.beginPath()
    c.arc(x, z, r + 0.8, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#367c86'
    c.beginPath()
    c.arc(x, z, r, 0, Math.PI * 2)
    c.fill()
  }
  return canvas
}

function cobbles(c: CanvasRenderingContext2D): void {
  const rnd = random(13)
  c.fillStyle = '#8b7b6b'
  c.beginPath()
  c.arc(0, 0, PLAZA_RADIUS, 0, 7)
  c.fill()
  const stones = ['#cdbfa6', '#bfb09a', '#d8ccb4', '#b3a692']
  for (let ring = 0; ring < 18; ring++) {
    const radius = 0.7 + ring * 0.76
    const count = Math.max(5, Math.round((radius * Math.PI * 2) / 1.05))
    for (let i = 0; i < count; i++) {
      const gap = 0.05 / radius
      const [a, b] = [((i + (ring % 2) / 2) / count) * Math.PI * 2 + gap, ((i + 1 + (ring % 2) / 2) / count) * Math.PI * 2 - gap]
      const stone = (inner: number, outer: number, color: string) => {
        c.fillStyle = color
        c.beginPath()
        c.arc(0, 0, radius + outer, a, b)
        c.arc(0, 0, radius - inner, b, a, true)
        c.fill()
      }
      stone(0.33, 0.33, stones[(rnd() * 4) | 0])
      stone(-0.22, 0.31, 'rgba(255,248,228,.28)')
    }
  }
}

/** O mapa tem 4 px por metro; a praça, vista de perto, ganha uma textura própria mais fina. */
function buildPlaza(): THREE.Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const c = canvas.getContext('2d')!
  c.translate(1024, 1024)
  c.scale(1024 / PLAZA_RADIUS, 1024 / PLAZA_RADIUS)
  cobbles(c)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const geometry = new THREE.RingGeometry(0, PLAZA_RADIUS, 48, 14).rotateX(-Math.PI / 2)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) + 0.05)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, toon({ map }))
  mesh.receiveShadow = true
  return mesh
}

export function buildTerrain(canvas: HTMLCanvasElement): THREE.Group {
  const geometry = new THREE.PlaneGeometry(WIDTH, DEPTH, WIDTH / 2, DEPTH / 2).rotateX(-Math.PI / 2)
  geometry.translate((BOUNDS.minX + BOUNDS.maxX) / 2, 0, (BOUNDS.minZ + BOUNDS.maxZ) / 2)
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i++) position.setY(i, height(position.getX(i), position.getZ(i)))
  geometry.computeVertexNormals()
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const mesh = new THREE.Mesh(geometry, toon({ map }))
  mesh.receiveShadow = true
  return new THREE.Group().add(mesh, buildPlaza())
}

/** Grama em blocos de 20 m, para o recorte de câmera e a distância descartarem o que não aparece. */
export function buildGrass(canvas: HTMLCanvasElement, blocked: (x: number, z: number) => boolean): THREE.Group {
  const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
  const rnd = random(21)
  const [position, normal, color, index]: number[][] = [[], [], [], []]
  for (let blade = 0; blade < 5; blade++) {
    const angle = rnd() * 6.28
    const [ox, oz, tall, lean] = [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5, 0.26 + rnd() * 0.24, 0.1 + rnd() * 0.14]
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
    const base = position.length / 3
    const push = (side: number, y: number, forward: number, tone: number) => {
      position.push(ox + dx * side - dz * forward, y, oz + dz * side + dx * forward)
      normal.push(0, 1, 0)
      color.push(tone, tone, tone * 0.92)
    }
    push(-0.045, 0, 0, 0.8)
    push(0.045, 0, 0, 0.8)
    push(-0.032, tall * 0.55, lean * 0.35, 1.05)
    push(0.032, tall * 0.55, lean * 0.35, 1.05)
    push(0, tall, lean, 1.42)
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4)
  }
  const tuft = new THREE.BufferGeometry()
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  tuft.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  tuft.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  tuft.setIndex(index)

  const material = toon({ vertexColors: true, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime
    shader.uniforms.uPlayer = uPlayer
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform float uTime;\nuniform vec3 uPlayer;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        float gust = sin(uTime * 1.6 + root.x * .22 + root.z * .16) * .6 + sin(uTime * 3.1 + root.x * .7) * .25;
        vec2 away = root.xz - uPlayer.xz;
        float near = 1.0 - smoothstep(.2, 1.1, length(away));
        float lift = position.y * position.y * 3.2;
        transformed.x += gust * lift * .35;
        transformed.y *= 1.0 - near * .65;`,
      )
    // As normais apontam para cima: face traseira não pode inverter a luz.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
  }

  const group = new THREE.Group()
  const cell = 20
  const dummy = new THREE.Object3D()
  const tint = new THREE.Color()
  for (let cx = BOUNDS.minX; cx < BOUNDS.maxX; cx += cell)
    for (let cz = BOUNDS.minZ; cz < BOUNDS.maxZ; cz += cell) {
      if (edgeDistance(cx + cell / 2, cz + cell / 2) > 26) continue
      const matrices: THREE.Matrix4[] = []
      const tints: THREE.Color[] = []
      for (let i = 0; i < 900; i++) {
        const [x, z] = [cx + rnd() * cell, cz + rnd() * cell]
        if (noise(x / 5, z / 5) < 0.24 || pathDistance(x, z) < 0.25 || edgeDistance(x, z) > 12 || blocked(x, z)) continue
        dummy.position.set(x, height(x, z) - 0.03, z)
        dummy.rotation.y = rnd() * 6.28
        dummy.scale.setScalar(0.75 + rnd() * 0.75)
        dummy.updateMatrix()
        matrices.push(dummy.matrix.clone())
        const o = (Math.floor((z - BOUNDS.minZ) * MAP_SCALE) * canvas.width + Math.floor((x - BOUNDS.minX) * MAP_SCALE)) * 4
        tint.setRGB(pixels[o] / 255, pixels[o + 1] / 255, pixels[o + 2] / 255, THREE.SRGBColorSpace)
        tints.push(tint.clone())
      }
      if (!matrices.length) continue
      const mesh = new THREE.InstancedMesh(tuft, material, matrices.length)
      matrices.forEach((m, i) => (mesh.setMatrixAt(i, m), mesh.setColorAt(i, tints[i])))
      mesh.computeBoundingSphere()
      mesh.receiveShadow = true
      mesh.userData.center = { x: cx + cell / 2, z: cz + cell / 2 }
      group.add(mesh)
    }
  return group
}

/** Esconde blocos além da distância; roda poucas vezes por segundo. */
export function cullByDistance(group: THREE.Object3D, from: Point, limit: number, view: ViewCuller): void {
  for (const child of group.children) {
    const center = child.userData.center as Point
    const sphere = (child as THREE.InstancedMesh).boundingSphere!
    const away = Math.hypot(center.x - from.x, center.z - from.z)
    // LOD: os tufos estão em ordem sorteada, então cortar o fim da lista rareia a grama por igual.
    const mesh = child as THREE.InstancedMesh
    const total = (mesh.userData.total ??= mesh.count) as number
    mesh.count = Math.ceil(total * (1 - 0.6 * smoothstep(26, limit, away)))
    child.visible = away < limit && view.sees(sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius)
  }
}

export const HORIZON = 0xcfe9f2

export function buildSky(): THREE.Group {
  const sky = new THREE.Group()
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(760, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTime, uNoise: { value: noiseTexture() }, uSun: { value: SUN.clone().normalize() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        varying vec3 vDir; uniform vec3 uSun; uniform float uTime; uniform sampler2D uNoise;
        void main(){
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.);
          vec3 col = mix(vec3(.62,.82,.89), vec3(.2,.52,.86), smoothstep(0., .32, h));
          col = mix(col, vec3(.06,.25,.68), smoothstep(.28, .95, h));
          float s = max(dot(d, uSun), 0.);
          col += vec3(1.,.8,.5) * (pow(s, 14.) * .18 + pow(s, 420.) * 1.6);
          // Nuvens altas pintadas: forma do ruído simplex, com corpo, borda iluminada e barriga azulada em tons chapados.
          vec2 uv = d.xz / (h + .3) * .16 + uTime * vec2(.0011, .0004);
          float body = texture2D(uNoise, uv * vec2(1., 1.7)).r * .72 + texture2D(uNoise, uv * vec2(2.3, 3.6) + .37).g * .28;
          float toward = texture2D(uNoise, (uv + uSun.xz * .035) * vec2(1., 1.7)).r * .72 + texture2D(uNoise, (uv + uSun.xz * .035) * vec2(2.3, 3.6) + .37).g * .28;
          float shape = smoothstep(.585, .605, body) * smoothstep(.1, .24, h);
          float veil = smoothstep(.52, .54, body) * smoothstep(.1, .3, h);
          vec3 paint = mix(vec3(.74,.86,.96), vec3(1.,.995,.97), smoothstep(-.012, .004, body - toward));
          col = mix(col, vec3(1.), veil * .16);
          col = mix(col, paint, shape * .82);
          gl_FragColor = vec4(col, 1.);
        }`,
    }),
  )
  dome.renderOrder = -10
  sky.add(dome)

  const rnd = random(5)
  const cloudMaterial = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN.clone().normalize() } },
    vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vN; varying float vY; uniform vec3 uSun;
      void main(){ float l = dot(normalize(vN), uSun) * .5 + .5 + vY * .006;
        vec3 c = mix(vec3(.55,.7,.86), vec3(.78,.88,.95), smoothstep(.42,.47,l));
        c = mix(c, vec3(1.,.99,.95), smoothstep(.62,.67,l)); gl_FragColor = vec4(c, 1.); }`,
  })
  const puff = new THREE.IcosahedronGeometry(1, 3)
  const clouds = new THREE.InstancedMesh(puff, cloudMaterial, 15 * 9)
  const cloudMatrix = new THREE.Matrix4()
  for (let i = 0; i < 15; i++) {
    const cloud = new THREE.Object3D()
    const size = 16 + rnd() * 20
    const angle = (i / 15) * 6.28 + rnd() * 0.3
    cloud.position.set(Math.cos(angle) * 620, 110 + rnd() * 150, Math.sin(angle) * 620)
    cloud.lookAt(0, cloud.position.y, 0)
    cloud.updateMatrix()
    for (let j = 0; j < 9; j++) {
      const part = new THREE.Object3D()
      const spread = (j / 8 - 0.5) * 2
      const tall = 1 - spread * spread
      part.scale.set(size * (0.45 + tall * 0.5), size * (0.3 + tall * 0.55 + rnd() * 0.2), size * 0.5)
      part.position.set(spread * size * 2.1, tall * size * 0.4 + rnd() * 4, (rnd() - 0.5) * size * 0.6)
      part.updateMatrix()
      cloudMatrix.multiplyMatrices(cloud.matrix, part.matrix)
      clouds.setMatrixAt(i * 9 + j, cloudMatrix)
    }
  }
  clouds.computeBoundingSphere()
  sky.add(clouds)
  const [positions, colors]: number[][] = [[], []]
  const [low, high, snow] = [new THREE.Color(0x9ccbd6), new THREE.Color(0x5d92b8), new THREE.Color(0xeaf6fa)]
  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * 6.28 + rnd() * 0.1
    const [r, w, tall] = [500 + rnd() * 60, 70 + rnd() * 60, 70 + rnd() * 105]
    const [cx, cz, tx, tz] = [Math.cos(angle) * r, Math.sin(angle) * r, -Math.sin(angle), Math.cos(angle)]
    const peak = [cx, tall, cz]
    const at = (t: number, y: number) => [cx + tx * w * t, y, cz + tz * w * t]
    const tri = (a: number[], b: number[], d: number[], ca: THREE.Color, cb: THREE.Color, cd: THREE.Color) => {
      positions.push(...a, ...b, ...d)
      colors.push(...ca.toArray(), ...cb.toArray(), ...cd.toArray())
    }
    tri(peak, at(-1, -20), at(0.15, -20), high, low, low)
    tri(peak, at(0.15, -20), at(1, -20), high.clone().multiplyScalar(0.86), low, low)
    if (tall > 125) {
      // A neve fica um pouco à frente da encosta para não disputar profundidade com ela.
      const front = (p: number[]) => [p[0] * 0.98, p[1] + 0.5, p[2] * 0.98]
      const [left, middle, right] = [at(-0.18, tall * 0.8), at(0.03, tall * 0.7), at(0.18, tall * 0.82)].map(front)
      tri(front(peak), left, middle, snow, snow, snow)
      tri(front(peak), middle, right, low, low, low)
    }
  }
  const peaks = new THREE.BufferGeometry()
  peaks.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  peaks.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  sky.add(new THREE.Mesh(peaks, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })))
  return sky
}

export const SUN = new THREE.Vector3(-0.62, 0.85, 0.5)
