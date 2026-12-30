/** Peças de madeira e folhas do Bosque Carmesim, em metros, de frente para +Z e com a esquerda em +X. */
import { CatmullRomCurve3, IcosahedronGeometry, Quaternion, Vector3 } from 'three'
import { BARK, CELL, SIZE, SWATCH } from './textura.mjs'

export function random(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const V = (p) => new Vector3(...p)
const swatch = (name) => [(SWATCH[name] * 32 + 16) / SIZE, (BARK.h + 16) / SIZE]
export const mirror = ([x, y, z]) => [-x, y, z]

/** Junta as peças de um modelo. Cada peça: { name, bone, origin, vertices, faces: [{ v, uv }] }, com uv de 0 a 1. */
export class Kit {
  pieces = []
  constructor(seed) { this.rnd = random(seed) }

  /** Membro de madeira torta por pontos; `knots` é o quanto a casca é irregular. `color` troca a casca por uma cor chapada. */
  limb(bone, name, points, radii, { seg = 7, knots = 0.14, color, rows = (points.length - 1) * 2 } = {}) {
    const curve = new CatmullRomCurve3(points.map(V))
    const [vertices, faces, lengths] = [[], [], [0]]
    let side = new Vector3(1, 0, 0)
    let last
    for (let i = 0; i <= rows; i++) {
      const t = i / rows
      const at = curve.getPoint(t)
      if (last) lengths.push(lengths[i - 1] + at.distanceTo(last))
      last = at
      const along = curve.getTangent(t)
      if (Math.abs(along.dot(side)) > 0.9) side = new Vector3(0, 0, 1)
      side = side.clone().addScaledVector(along, -side.dot(along)).normalize()
      const other = along.clone().cross(side)
      const k = Math.min(Math.floor(t * (radii.length - 1)), radii.length - 2)
      const mixAt = t * (radii.length - 1) - k
      const r = radii[k] * (1 - mixAt) + radii[k + 1] * mixAt
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2
        const grow = r * (1 + (this.rnd() - 0.5) * 2 * knots)
        vertices.push(at.clone().addScaledVector(side, Math.cos(a) * grow).addScaledVector(other, Math.sin(a) * grow).toArray())
      }
    }
    const average = radii.reduce((a, b) => a + b) / radii.length
    const scale = Math.min(420, BARK.w / (2 * Math.PI * average))
    let top = this.rnd() * 200
    const flat = color && swatch(color)
    const uv = (u, v) => flat ?? [(2 + u * (BARK.w - 4)) / SIZE, Math.min(v, BARK.h - 1) / SIZE]
    for (let i = 0; i < rows; i++) {
      const tall = (lengths[i + 1] - lengths[i]) * scale
      if (top + tall > BARK.h - 2) top = 0
      for (let j = 0; j < seg; j++) {
        const [a, b] = [i * seg + j, i * seg + ((j + 1) % seg)]
        faces.push({ v: [a, b, b + seg, a + seg], uv: [uv(j / seg, top), uv((j + 1) / seg, top), uv((j + 1) / seg, top + tall), uv(j / seg, top + tall)] })
      }
      top += tall
    }
    for (const [ring, tip, turn] of [[0, curve.getPoint(0), true], [rows, curve.getPoint(1), false]]) {
      const middle = vertices.push(tip.toArray()) - 1
      for (let j = 0; j < seg; j++) {
        const [a, b] = [ring * seg + j, ring * seg + ((j + 1) % seg)]
        faces.push({ v: turn ? [b, a, middle] : [a, b, middle], uv: turn ? [uv((j + 1) / seg, 4), uv(j / seg, 4), uv((j + 0.5) / seg, 24)] : [uv(j / seg, 4), uv((j + 1) / seg, 4), uv((j + 0.5) / seg, 24)] })
      }
    }
    return this.push(bone, name, vertices, faces)
  }

  /** Massa arredondada de madeira ou de cor chapada. */
  mass(bone, name, at, size, { detail = 1, knots = 0.07, color, turn = [0, 0, 0] } = {}) {
    const shape = new IcosahedronGeometry(1, detail).attributes.position
    const spin = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), turn[0]).premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn[1])).premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turn[2]))
    const [ids, vertices, faces] = [new Map(), [], []]
    const scale = Math.min(420, BARK.w / (Math.PI * Math.max(...size)))
    for (let i = 0; i < shape.count; i += 3) {
      const corners = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(shape, i + k))
      const v = corners.map((p) => {
        const key = p.toArray().map((x) => x.toFixed(3)).join()
        if (!ids.has(key)) {
          const grow = 1 + (this.rnd() - 0.5) * 2 * knots
          ids.set(key, vertices.push(p.clone().multiplyScalar(grow).multiply(V(size)).applyQuaternion(spin).add(V(at)).toArray()) - 1)
        }
        return ids.get(key)
      })
      const middle = Math.atan2(corners[0].x + corners[1].x + corners[2].x, corners[0].z + corners[1].z + corners[2].z)
      const uv = corners.map((p) => {
        if (color) return swatch(color)
        const a = Math.atan2(p.x, p.z)
        const near = a - middle > Math.PI ? a - Math.PI * 2 : a - middle < -Math.PI ? a + Math.PI * 2 : a
        return [Math.max(2, Math.min(BARK.w - 2, ((near + Math.PI) / (Math.PI * 2)) * BARK.w)) / SIZE, (30 + (1 - p.y) * size[1] * scale * 0.9) % BARK.h / SIZE]
      })
      faces.push({ v, uv })
    }
    return this.push(bone, name, vertices, faces)
  }

  /** Dente, garra, espinho ou galho seco: um cone fino. */
  spike(bone, name, from, to, r, color) {
    return this.limb(bone, name, [from, to], [r, r * 0.55, 0.004], { seg: 5, knots: 0.05, color, rows: 2 })
  }

  /** Cacho de folhas: miolo opaco e cartas de folha de bordo em volta. `tone` vai de 0 (vinho) a 3 (âmbar). */
  leaves(bone, name, at, r, tone, cards = 26, squash = 0.78) {
    const core = new IcosahedronGeometry(r * 0.72, 1).attributes.position
    const [ids, vertices, faces] = [new Map(), [], []]
    for (let i = 0; i < core.count; i += 3) {
      const v = [0, 1, 2].map((k) => {
        const p = new Vector3().fromBufferAttribute(core, i + k)
        const key = p.toArray().map((x) => x.toFixed(3)).join()
        if (!ids.has(key)) ids.set(key, vertices.push([p.x, p.y * squash, p.z].map((x) => x * (0.92 + this.rnd() * 0.16))) - 1)
        return ids.get(key)
      })
      faces.push({ v, uv: v.map(() => swatch(tone < 1.5 ? 'sombra' : 'sangue')) })
    }
    for (let i = 0; i < cards; i++) {
      const y = 1 - ((i + 0.5) / cards) * 1.75
      const a = i * 2.39996 + this.rnd() * 0.5
      const out = new Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y))
      const lean = out.clone().add(new Vector3(this.rnd() - 0.5, this.rnd() - 0.2, this.rnd() - 0.5).multiplyScalar(1.5)).normalize()
      const spin = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), lean)
      const half = r * (0.46 + this.rnd() * 0.16)
      const shade = Math.max(0, Math.min(3, Math.round(tone + y * 0.9 + (this.rnd() - 0.5) * 1.1)))
      const [cu, cv] = [(256 + (i % 2) * CELL) / SIZE, (shade * CELL) / SIZE]
      const c = CELL / SIZE
      const first = vertices.length
      const roll = this.rnd() * 6.28
      for (let k = 0; k < 4; k++) {
        const b = roll + Math.PI / 4 + (k * Math.PI) / 2
        const p = new Vector3(Math.cos(b), Math.sin(b), 0).multiplyScalar(half * Math.SQRT2).applyQuaternion(spin).addScaledVector(out, r * 0.8)
        vertices.push([p.x, p.y * squash, p.z])
      }
      faces.push({ v: [first, first + 1, first + 2, first + 3], uv: [[cu, cv + c], [cu + c, cv + c], [cu + c, cv], [cu, cv]] })
    }
    this.pieces.push({ name: `folhas_${name}`, bone, origin: at, vertices, faces })
    return this
  }

  /** A mesma peça dos dois lados: `make(lado, espelho)` com lado 'e' (+X) e 'd' (-X). */
  both(make) {
    make('e', (p) => p)
    make('d', mirror)
    return this
  }

  push(bone, name, vertices, faces) {
    const origin = vertices.reduce((s, p) => s.map((x, k) => x + p[k] / vertices.length), [0, 0, 0])
    this.pieces.push({ name, bone, origin, vertices: vertices.map((p) => p.map((x, k) => x - origin[k])), faces })
    return this
  }
}
