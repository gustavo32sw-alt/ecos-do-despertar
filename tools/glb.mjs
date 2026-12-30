import { writeFileSync } from 'node:fs'

// ---------- escrita de GLB ----------

export function glb(file, { primitives, bones, clips = [], root }) {
  const chunks = []
  let length = 0
  const json = { asset: { version: '2.0', generator: 'importar-unity.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [{ primitives: [] }], materials: [], buffers: [], bufferViews: [], accessors: [] }
  const accessor = (array, type, { target, normalized, bounds } = {}) => {
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type]
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
    const pad = (4 - (bytes.length % 4)) % 4
    json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target && { target }) })
    chunks.push(bytes, Buffer.alloc(pad))
    length += bytes.length + pad
    const entry = { bufferView: json.bufferViews.length - 1, componentType: { Float32Array: 5126, Uint8Array: 5121, Uint16Array: 5123, Uint32Array: 5125 }[array.constructor.name], count: array.length / size, type, ...(normalized && { normalized }) }
    if (bounds) {
      entry.min = Array(size).fill(Infinity)
      entry.max = Array(size).fill(-Infinity)
      for (let i = 0; i < array.length; i++) [entry.min[i % size], entry.max[i % size]] = [Math.min(entry.min[i % size], array[i]), Math.max(entry.max[i % size], array[i])]
    }
    return json.accessors.push(entry) - 1
  }
  for (const p of primitives) {
    const attributes = { POSITION: accessor(p.position, 'VEC3', { target: 34962, bounds: true }), NORMAL: accessor(p.normal, 'VEC3', { target: 34962 }), TEXCOORD_0: accessor(p.uv, 'VEC2', { target: 34962 }) }
    if (p.color) attributes.COLOR_0 = accessor(p.color, 'VEC3', { target: 34962 })
    if (bones) {
      attributes.JOINTS_0 = accessor(p.joints, 'VEC4', { target: 34962 })
      const bytes = new Uint8Array(p.weights.length)
      for (let i = 0; i < bytes.length; i += 4) {
        const w = Array.from(p.weights.slice(i, i + 4), (x) => Math.round(x * 255))
        w[w.indexOf(Math.max(...w))] += 255 - w.reduce((a, b) => a + b)
        bytes.set(w, i)
      }
      attributes.WEIGHTS_0 = accessor(bytes, 'VEC4', { target: 34962, normalized: true })
    }
    const small = p.position.length / 3 < 65536
    json.materials.push({ name: p.material })
    json.meshes[0].primitives.push({ attributes, indices: accessor(small ? Uint16Array.from(p.index) : p.index, 'SCALAR', { target: 34963 }), material: json.materials.length - 1 })
  }
  if (bones) {
    const first = root ? 1 : 0
    if (root) json.nodes.push({ name: root, children: [] })
    bones.forEach(({ name, parent, at }) => {
      const from = parent < 0 ? [0, 0, 0] : bones[parent].at
      const node = json.nodes.push({ name, translation: at.map((x, k) => x - from[k]) }) - 1
      if (parent >= 0) (json.nodes[first + parent].children ??= []).push(node)
      else if (root) json.nodes[0].children.push(node)
    })
    const inverse = new Float32Array(bones.flatMap(({ at }) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[0], -at[1], -at[2], 1]))
    json.skins = [{ joints: bones.map((_, i) => i + first), inverseBindMatrices: accessor(inverse, 'MAT4'), skeleton: first }]
    json.scenes[0].nodes.push(0)
  }
  json.scenes[0].nodes.push(json.nodes.push({ name: 'Malha', mesh: 0, ...(bones && { skin: 0 }) }) - 1)
  if (clips.length) {
    json.animations = clips.map((clip) => {
      const animation = { name: clip.name, samplers: [], channels: [] }
      for (const t of clip.tracks) {
        const node = json.nodes.findIndex((n) => n.name === t.bone.split('/').pop())
        const still = t.values.every((x, i) => Math.abs(x - (t.channel === 'rotation' ? Number(i % 4 === 3) : t.channel === 'scale' ? 1 : 0)) < 1e-5)
        const type = t.channel === 'rotation' ? 'VEC4' : 'VEC3'
        const step = Number(type.at(-1))
        // Curva parada na pose de repouso vira uma única chave: outro clipe ainda precisa ser desfeito.
        const [times, values] = still ? [[0], t.values.slice(0, step)] : [t.times, t.values]
        animation.samplers.push({ input: accessor(new Float32Array(times), 'SCALAR', { bounds: true }), output: accessor(new Float32Array(values), type) })
        animation.channels.push({ sampler: animation.samplers.length - 1, target: { node, path: t.channel } })
      }
      return animation
    })
  }
  json.buffers.push({ byteLength: length })
  let text = Buffer.from(JSON.stringify(json))
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)])
  const header = Buffer.alloc(20)
  ;[0x46546c67, 2, 28 + text.length + length, text.length, 0x4e4f534a].forEach((x, i) => header.writeUInt32LE(x, i * 4))
  const body = Buffer.alloc(8)
  body.writeUInt32LE(length, 0)
  body.writeUInt32LE(0x004e4942, 4)
  const all = Buffer.concat([header, text, body, ...chunks])
  writeFileSync(`public/assets/models/${file}`, all)
  const triangles = primitives.reduce((n, p) => n + p.index.length / 3, 0)
  console.log(file.padEnd(20), `${(all.length / 1024).toFixed(0)} KB`, `${triangles} tris`, bones ? `${bones.length} ossos` : '', clips.map((c) => c.name).join(' '))
}
