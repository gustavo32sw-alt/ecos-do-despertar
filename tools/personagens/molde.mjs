/** Corpo base (metros, de frente para +Z, esquerda = +X) e as medidas tiradas dele para vestir os personagens. */
import { readFileSync } from 'node:fs'
import { MeshoptSimplifier } from 'meshoptimizer'

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a, b) => add(a, b, -1)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l) }
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)

/** Lê o corpo e, com `shape`, muda proporções osso a osso: `shape[nome] = { size: [x,y,z], move: [x,y,z] }`. */
export function loadBody(shape = {}) {
  const file = readFileSync('arte/personagens/base_corpo.glb')
  const jsonLength = file.readUInt32LE(12)
  const json = JSON.parse(file.subarray(20, 20 + jsonLength))
  const bin = file.subarray(28 + jsonLength)
  const read = (id) => {
    const a = json.accessors[id]
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
    const Type = { 5126: Float32Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType]
    const start = json.bufferViews[a.bufferView].byteOffset
    return new Type(new Uint8Array(bin.subarray(start, start + a.count * size * Type.BYTES_PER_ELEMENT)).buffer)
  }
  const mesh = json.meshes[0].primitives[0]
  const raw = { position: read(mesh.attributes.POSITION), uv: read(mesh.attributes.TEXCOORD_0), joints: read(mesh.attributes.JOINTS_0), weights: Float32Array.from(read(mesh.attributes.WEIGHTS_0), (w) => w / 255), index: Uint32Array.from(read(mesh.indices)) }

  const parentOf = new Map(json.nodes.flatMap((n, i) => (n.children ?? []).map((c) => [c, i])))
  const old = []
  const bones = json.skins[0].joints.map((node, i) => {
    const parent = parentOf.has(node) ? json.skins[0].joints.indexOf(parentOf.get(node)) : -1
    old[i] = parent < 0 ? json.nodes[node].translation : add(old[parent], json.nodes[node].translation)
    return { name: json.nodes[node].name, parent, at: old[i] }
  })
  const sizeOf = (i) => shape[bones[i].name]?.size ?? [1, 1, 1]
  bones.forEach((bone, i) => {
    if (bone.parent < 0) bone.at = add(old[i], shape[bone.name]?.move ?? [0, 0, 0])
    else {
      const [from, size] = [old[bone.parent], sizeOf(bone.parent)]
      bone.at = add(add(bones[bone.parent].at, sub(old[i], from).map((x, k) => x * size[k])), shape[bone.name]?.move ?? [0, 0, 0])
    }
  })
  const position = new Float32Array(raw.position.length)
  for (let v = 0; v < position.length / 3; v++) {
    const p = [...raw.position.subarray(v * 3, v * 3 + 3)]
    for (let k = 0; k < 4; k++) {
      const [bone, w] = [raw.joints[v * 4 + k], raw.weights[v * 4 + k]]
      if (!w) continue
      const size = sizeOf(bone)
      for (let c = 0; c < 3; c++) position[v * 3 + c] += w * (bones[bone].at[c] + (p[c] - old[bone][c]) * size[c])
    }
  }
  // Pés no chão, qualquer que seja a perna.
  let floor = Infinity
  for (let i = 1; i < position.length; i += 3) floor = Math.min(floor, position[i])
  for (let i = 1; i < position.length; i += 3) position[i] -= floor
  for (const bone of bones) bone.at = [bone.at[0], bone.at[1] - floor, bone.at[2]]
  return { ...raw, position, bones, bone: Object.fromEntries(bones.map((b) => [b.name, b.at])) }
}

/** Osso que mais pesa em cada vértice. */
const ruler = (body, v) => {
  let best = 0
  for (let k = 1; k < 4; k++) if (body.weights[v * 4 + k] > body.weights[v * 4 + best]) best = k
  return body.bones[body.joints[v * 4 + best]].name
}

/** Distância da superfície até `from` na direção `dir`, só nos triângulos dos ossos pedidos; fica com o acerto mais distante. */
export function probe(body, boneNames) {
  const wanted = new Set(boneNames)
  const tris = []
  for (let i = 0; i < body.index.length; i += 3) {
    const ids = [body.index[i], body.index[i + 1], body.index[i + 2]]
    if (ids.some((v) => wanted.has(ruler(body, v)))) tris.push(ids.map((v) => [...body.position.subarray(v * 3, v * 3 + 3)]))
  }
  return (from, dir, limit = 0.5) => {
    let far = 0
    for (const [a, b, c] of tris) {
      const t = hit(from, dir, a, b, c)
      if (t > far && t < limit) far = t
    }
    return far
  }
}
export function hit(from, dir, a, b, c) {
  const [e1, e2] = [sub(b, a), sub(c, a)]
  const p = cross(dir, e2)
  const det = dot(e1, p)
  if (Math.abs(det) < 1e-12) return -1
  const s = sub(from, a)
  const u = dot(s, p) / det
  if (u < 0 || u > 1) return -1
  const q = cross(s, e1)
  const v = dot(dir, q) / det
  return v < 0 || u + v > 1 ? -1 : dot(e2, q) / det
}

/** Corpo com menos triângulos, mantendo as costuras da textura. */
export async function simplify(body, triangles) {
  await MeshoptSimplifier.ready
  const [index] = MeshoptSimplifier.simplifyWithAttributes(body.index, body.position, 3, body.uv, 2, [0.6, 0.6], null, triangles * 3, 0.02, [])
  const map = new Map()
  const compact = Array.from(index, (i) => map.get(i) ?? (map.set(i, map.size), map.size - 1))
  const ids = [...map.keys()]
  return { index: compact, position: ids.map((i) => [...body.position.subarray(i * 3, i * 3 + 3)]), uv: ids.map((i) => [...body.uv.subarray(i * 2, i * 2 + 2)]) }
}

/** Pesos do ponto mais próximo do corpo, para a roupa dobrar junto com ele. */
export function weigher(body) {
  const cell = 0.03
  const grid = new Map()
  const key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`
  for (let v = 0; v < body.position.length / 3; v++) {
    const k = key(...body.position.subarray(v * 3, v * 3 + 3))
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(v)
  }
  return (p, allowed) => {
    const near = []
    for (let r = 1; r < 14 && near.length < 6; r = Math.ceil(r * 1.6)) {
      near.length = 0
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++)
        for (const v of grid.get(key(p[0] + x * cell, p[1] + y * cell, p[2] + z * cell)) ?? []) {
          if (allowed && !allowed.has(ruler(body, v))) continue
          near.push([Math.hypot(body.position[v * 3] - p[0], body.position[v * 3 + 1] - p[1], body.position[v * 3 + 2] - p[2]), v])
        }
    }
    near.sort((a, b) => a[0] - b[0])
    const sum = new Map()
    for (const [d, v] of near.slice(0, 6)) for (let k = 0; k < 4; k++) {
      const w = body.weights[v * 4 + k] / (d + 0.004)
      if (w) sum.set(body.joints[v * 4 + k], (sum.get(body.joints[v * 4 + k]) ?? 0) + w)
    }
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const total = top.reduce((s, x) => s + x[1], 0) || 1
    return top.map(([bone, w]) => [bone, w / total])
  }
}
