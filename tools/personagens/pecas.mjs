/** Peças de roupa e cabelo em quads, medidas sobre o corpo. Cada peça: { name, group, vertices, faces: [{ v, color }] }. */
import { add, cross, dot, mix, probe, sub, unit } from './molde.mjs'

/** Costura anéis de mesmo tamanho; um anel de um ponto só fecha em ponta. */
export function loft(name, group, rings, color, { closed = true, start = false, end = false } = {}) {
  const vertices = rings.flat()
  const at = []
  rings.reduce((sum, ring) => (at.push(sum), sum + ring.length), 0)
  const faces = []
  for (let r = 0; r + 1 < rings.length; r++) {
    const [a, b] = [rings[r].length, rings[r + 1].length]
    const n = Math.max(a, b)
    for (let s = 0; s < (closed ? n : n - 1); s++) {
      const q = [at[r] + (s % a), at[r] + ((s + 1) % a), at[r + 1] + ((s + 1) % b), at[r + 1] + (s % b)]
      faces.push({ v: [...new Set(q)], color: typeof color === 'function' ? color(r, s) : color })
    }
  }
  const cap = (r, flip) => {
    const n = rings[r].length
    const center = vertices.push(rings[r].reduce((s, p) => add(s, p, 1 / n), [0, 0, 0])) - 1
    for (let s = 0; s < n; s++) {
      const tri = [at[r] + s, at[r] + ((s + 1) % n), center]
      faces.push({ v: flip ? tri.reverse() : tri, color: typeof color === 'function' ? color(Math.min(r, rings.length - 2), s) : color })
    }
  }
  if (start) cap(0, true)
  if (end) cap(rings.length - 1, false)
  return { name, group, vertices, faces }
}

/**
 * Tubo em volta de um membro. `path` são pontos da ponta de baixo para a de cima; em cada anel mede o corpo
 * em `sides` direções e soma `ease(t, ângulo)` de folga. Ângulo 0 = frente, cresce para a esquerda do personagem.
 */
export function around(body, bones, path, { sides = 16, ease = () => 0.012, front = [0, 0, 1], min = 0.02, drop = () => 0 } = {}) {
  const cast = probe(body, bones)
  return path.map((at, r) => {
    const t = r / (path.length - 1)
    const along = unit(sub(path[Math.min(r + 1, path.length - 1)], path[Math.max(r - 1, 0)]))
    const f = unit(add(front, along, -dot(front, along)))
    const side = cross(along, f)
    const dirs = Array.from({ length: sides }, (_, s) => {
      const angle = (s / sides) * Math.PI * 2
      return { angle, dir: add(f.map((x) => x * Math.cos(angle)), side, Math.sin(angle)) }
    })
    // `drop` desce o anel em alguns ângulos (decotes, barras curvas) medindo o corpo já na altura nova.
    const base = dirs.map(({ angle }) => add(at, along, -drop(t, angle)))
    let radius = dirs.map(({ dir }, s) => cast(base[s], dir, 0.42))
    const known = radius.filter(Boolean)
    const average = known.reduce((a, b) => a + b, 0) / (known.length || 1) || min
    radius = radius.map((x, s) => x || radius[(s + 1) % sides] || radius[(s + sides - 1) % sides] || average)
    const soft = radius.map((x, s) => Math.max(x, (radius[(s + 1) % sides] + radius[(s + sides - 1) % sides] + 2 * x) / 4))
    return dirs.map(({ angle, dir }, s) => add(base[s], dir, Math.max(min, soft[s]) + ease(t, angle)))
  })
}

export const line = (points, count) => {
  const spans = points.slice(1).map((p, i) => Math.hypot(...sub(p, points[i])))
  const total = spans.reduce((a, b) => a + b, 0)
  return Array.from({ length: count }, (_, i) => {
    let d = (i / (count - 1)) * total
    let k = 0
    while (k < spans.length - 1 && d > spans[k]) d -= spans[k++]
    return mix(points[k], points[k + 1], d / spans[k])
  })
}

/** Mecha de cabelo: fita grossa que afina até a ponta. `out` aponta para fora da cabeça. */
export function lock(name, points, width, thick, out, color, group = 'cabeca') {
  const path = line(points, Math.max(5, points.length + 2))
  const rings = path.map((at, i) => {
    const t = i / (path.length - 1)
    if (t === 1) return [at]
    const along = unit(sub(path[i + 1], path[Math.max(0, i - 1)]))
    const normal = unit(add(out, along, -dot(out, along)))
    const side = cross(along, normal)
    const w = width * Math.min(1, 0.62 + t * 1.5) * (1 - t ** 2.2)
    const h = thick * (1 - t ** 2)
    return [add(at, normal, h), add(at, side, w), add(at, normal, -h * 0.5), add(at, side, -w)]
  })
  return loft(name, group, rings, color, { start: true })
}

/** Caixa com cantos chanfrados, para fivelas, bolsas e placas. */
export function box(name, group, center, [w, h, d], color, turn = 0) {
  const ring = (y, k) => [[1, 0.7], [0.7, 1], [-0.7, 1], [-1, 0.7], [-1, -0.7], [-0.7, -1], [0.7, -1], [1, -0.7]].map(([x, z]) => {
    const [a, b] = [(x * w * k) / 2, (z * d * k) / 2]
    return [center[0] + a * Math.cos(turn) + b * Math.sin(turn), center[1] + y, center[2] - a * Math.sin(turn) + b * Math.cos(turn)]
  }).reverse()
  return loft(name, group, [ring(-h / 2, 0.86), ring(-h * 0.36, 1), ring(h * 0.36, 1), ring(h / 2, 0.86)], color, { start: true, end: true })
}
export const mirror = (piece, name) => ({ ...piece, name, vertices: piece.vertices.map(([x, y, z]) => [-x, y, z]), faces: piece.faces.map((f) => ({ ...f, v: [...f.v].reverse() })) })
/** Junta várias peças numa só malha do Blockbench. */
export function join(name, group, pieces) {
  const joined = { name, group, vertices: [], faces: [] }
  for (const piece of pieces) {
    const base = joined.vertices.length
    joined.vertices.push(...piece.vertices)
    joined.faces.push(...piece.faces.map((f) => ({ v: f.v.map((i) => i + base), color: f.color })))
  }
  return joined
}
/** Espessura para panos abertos (capa, avental): copia a face para trás. */
export function thicken(piece, depth) {
  const n = piece.vertices.length
  const normal = piece.vertices.map(() => [0, 0, 0])
  for (const { v } of piece.faces) {
    const face = unit(cross(sub(piece.vertices[v[1]], piece.vertices[v[0]]), sub(piece.vertices[v[2]], piece.vertices[v[0]])))
    for (const i of v) normal[i] = add(normal[i], face)
  }
  const edges = new Map()
  for (const { v, color } of piece.faces) v.forEach((a, i) => {
    const b = v[(i + 1) % v.length]
    if (edges.has(`${b},${a}`)) edges.delete(`${b},${a}`)
    else edges.set(`${a},${b}`, color)
  })
  return {
    ...piece,
    vertices: [...piece.vertices, ...piece.vertices.map((p, i) => add(p, unit(normal[i]), -depth))],
    faces: [...piece.faces, ...piece.faces.map((f) => ({ ...f, v: f.v.map((i) => i + n).reverse() })), ...[...edges].map(([e, color]) => {
      const [a, b] = e.split(',').map(Number)
      return { v: [b, a, a + n, b + n], color }
    })],
  }
}

/** Subdivide uma peça (Catmull-Clark): cada face vira uma por canto e a forma arredonda. Bordas abertas continuam no lugar. */
export function smoothed(piece) {
  const mean = (points) => [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)
  const P = piece.vertices
  const centers = piece.faces.map(({ v }) => mean(v.map((i) => P[i])))
  const edges = new Map()
  const around = P.map(() => ({ faces: [], edges: [] }))
  const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`)
  piece.faces.forEach(({ v }, f) => v.forEach((a, i) => {
    const b = v[(i + 1) % v.length]
    const k = key(a, b)
    if (!edges.has(k)) { edges.set(k, { a, b, faces: [] }); around[a].edges.push(k); around[b].edges.push(k) }
    edges.get(k).faces.push(f)
    around[a].faces.push(f)
  }))
  const middle = (e) => mean([P[e.a], P[e.b]])
  const moved = P.map((p, i) => {
    const near = around[i].edges.map((k) => edges.get(k))
    const open = near.filter((e) => e.faces.length !== 2)
    if (open.length === 2) return mix(mean(open.map(middle)), p, 0.5)
    if (open.length || !near.length) return p
    const [n, face, edge] = [near.length, mean(around[i].faces.map((f) => centers[f])), mean(near.map(middle))]
    return p.map((x, k) => (face[k] + 2 * edge[k] + (n - 3) * x) / n)
  })
  const vertices = [...moved, ...centers]
  const at = new Map()
  for (const [k, e] of edges) {
    at.set(k, vertices.length)
    vertices.push(e.faces.length === 2 ? mean([P[e.a], P[e.b], ...e.faces.map((f) => centers[f])]) : middle(e))
  }
  return { ...piece, vertices, faces: piece.faces.flatMap(({ v, color }, f) => v.map((a, i) => ({ v: [a, at.get(key(a, v[(i + 1) % v.length])), P.length + f, at.get(key(v[(i + v.length - 1) % v.length], a))], color }))) }
}
