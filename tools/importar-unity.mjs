/**
 * Converte os modelos do projeto Unity "My project (1)" para GLB. Só lê a origem.
 * Uso: node tools/importar-unity.mjs "D:/Nova pasta/My project (1)"
 * Unity é mão esquerda e glTF, mão direita: X é espelhado, a ordem dos triângulos inverte e V vira 1 - V.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MeshoptSimplifier } from 'meshoptimizer'
import { glb } from './glb.mjs'

const source = process.argv[2]
if (!source) throw new Error('Informe a pasta do projeto Unity.')
const game = join(source, 'Assets/_Game')
const out = 'public/assets'
mkdirSync(join(out, 'models'), { recursive: true })
mkdirSync(join(out, 'textures'), { recursive: true })
const read = (path) => readFileSync(join(game, path), 'utf8')

// ---------- leitura do formato da Unity ----------

const align = (n) => Math.ceil(n / 16) * 16
function unityMesh(path) {
  const text = read(path)
  const count = Number(/m_VertexCount: (\d+)/.exec(text)[1])
  const data = Buffer.from(/_typelessdata: ([0-9a-f]+)/.exec(text)[1], 'hex')
  const indexBytes = Buffer.from(/m_IndexBuffer: ([0-9a-f]+)/.exec(text)[1], 'hex')
  const wide = /m_IndexFormat: 1/.test(text)
  const [uvAt, skinAt] = [align(count * 24), align(align(count * 24) + count * 8)]
  if (data.length !== skinAt + count * 32) throw new Error(`Layout de vértice inesperado em ${path}`)
  const mesh = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), joints: new Uint8Array(count * 4), weights: new Float32Array(count * 4), groups: [] }
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      const flip = k === 0 ? -1 : 1
      mesh.position[i * 3 + k] = flip * data.readFloatLE(i * 24 + k * 4)
      mesh.normal[i * 3 + k] = flip * data.readFloatLE(i * 24 + 12 + k * 4)
    }
    mesh.uv[i * 2] = data.readFloatLE(uvAt + i * 8)
    mesh.uv[i * 2 + 1] = 1 - data.readFloatLE(uvAt + i * 8 + 4)
    for (let k = 0; k < 4; k++) {
      mesh.weights[i * 4 + k] = data.readFloatLE(skinAt + i * 32 + k * 4)
      mesh.joints[i * 4 + k] = mesh.weights[i * 4 + k] ? data.readUInt32LE(skinAt + i * 32 + 16 + k * 4) : 0
    }
  }
  const [starts, counts] = [/firstByte: (\d+)/g, /indexCount: (\d+)/g].map((re) => [...text.matchAll(re)].map((m) => Number(m[1])))
  starts.forEach((start, g) => {
    const index = new Uint32Array(counts[g])
    for (let i = 0; i < index.length; i++) index[i] = wide ? indexBytes.readUInt32LE(start + i * 4) : indexBytes.readUInt16LE(start + i * 2)
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]
    mesh.groups.push(index)
  })
  // Os ossos nascem sem rotação: a posição é o oposto da translação da pose de ligação.
  mesh.bones = [...text.matchAll(/- e00: [\s\S]*?e03: (\S+)[\s\S]*?e13: (\S+)[\s\S]*?e23: (\S+)/g)].map((m) => [Number(m[1]), -Number(m[2]), -Number(m[3])])
  return mesh
}

function unityClips(path) {
  return read(path).split(/^--- /m).filter((doc) => doc.includes('AnimationClip:')).map((doc) => {
    const clip = { name: /m_Name: (.*)/.exec(doc)[1].trim().split('_').pop(), tracks: [] }
    for (const [section, channel] of [['m_RotationCurves', 'rotation'], ['m_PositionCurves', 'translation'], ['m_ScaleCurves', 'scale']]) {
      const block = new RegExp(`  ${section}:\\n([\\s\\S]*?)\\n  m_`).exec(doc)?.[1] ?? ''
      for (const curve of block.split('  - curve:').slice(1)) {
        const keys = [...curve.matchAll(/time: (\S+)\s+value: \{([^}]*)\}/g)]
        const values = keys.flatMap((k) => {
          const v = k[2].split(',').map((part) => Number(part.split(':')[1]))
          return channel === 'rotation' ? [v[0], -v[1], -v[2], v[3]] : channel === 'translation' ? [-v[0], v[1], v[2]] : v
        })
        clip.tracks.push({ bone: /\n    path: (.*)/.exec(curve)[1].trim(), channel, times: keys.map((k) => Number(k[1])), values })
      }
    }
    return clip
  })
}

/** Os caminhos das curvas de rotação vêm na ordem dos ossos; deles saem nome e pai. */
function skeletonFrom(clips, positions) {
  const paths = clips[0].tracks.filter((t) => t.channel === 'rotation').map((t) => t.bone)
  const bones = paths.slice(1)
  if (bones.length !== positions.length) throw new Error(`Esqueleto com ${bones.length} nomes e ${positions.length} poses`)
  return bones.map((path, i) => ({ name: path.split('/').pop(), parent: bones.indexOf(path.slice(0, path.lastIndexOf('/'))), at: positions[i] }))
}

/** Mantém só os vértices usados por um grupo de triângulos. */
function split(mesh, index, material) {
  const map = new Map()
  const compact = Uint32Array.from(index, (i) => map.get(i) ?? (map.set(i, map.size), map.size - 1))
  const pick = (array, size) => {
    const picked = new array.constructor(map.size * size)
    for (const [from, to] of map) picked.set(array.subarray(from * size, from * size + size), to * size)
    return picked
  }
  return { material, index: compact, position: pick(mesh.position, 3), normal: pick(mesh.normal, 3), uv: pick(mesh.uv, 2), ...(mesh.joints && { joints: pick(mesh.joints, 4), weights: pick(mesh.weights, 4) }) }
}

function obj(path) {
  const [v, vt, vn] = [[], [], []]
  const mesh = { position: [], normal: [], uv: [] }
  const index = []
  const seen = new Map()
  for (const line of read(path).split('\n')) {
    const [kind, ...rest] = line.trim().split(/\s+/)
    if (kind === 'v') v.push(rest.map(Number))
    else if (kind === 'vt') vt.push(rest.map(Number))
    else if (kind === 'vn') vn.push(rest.map(Number))
    else if (kind === 'f') {
      const corners = rest.map((key) => {
        if (!seen.has(key)) {
          const [p, t, n] = key.split('/').map((x) => Number(x) - 1)
          seen.set(key, mesh.position.length / 3)
          mesh.position.push(...v[p].slice(0, 3))
          mesh.uv.push(vt[t]?.[0] ?? 0, 1 - (vt[t]?.[1] ?? 0))
          mesh.normal.push(...(vn[n] ?? [0, 1, 0]))
        }
        return seen.get(key)
      })
      for (let i = 2; i < corners.length; i++) index.push(corners[0], corners[i - 1], corners[i])
    }
  }
  return { position: new Float32Array(mesh.position), normal: new Float32Array(mesh.normal), uv: new Float32Array(mesh.uv), index: Uint32Array.from(index) }
}

// ---------- o que entra no jogo ----------

const creature = (file, meshPath, clipPath) => {
  const mesh = unityMesh(meshPath)
  const clips = unityClips(clipPath)
  glb(file, { primitives: mesh.groups.map((g) => split(mesh, g, 'corpo')), bones: skeletonFrom(clips, mesh.bones), clips, root: 'Corpo' })
}
for (const name of ['bolota', 'galho', 'musgoso', 'cogumelao']) creature(`mob_${name}.glb`, `Models/Forest/mob_${name}_Skinned.asset`, `Models/Forest/mob_${name}.controller`)
for (const [file, name] of [['lobo_branco', 'Lobo_Branco_Lider'], ['lobo_marrom', 'Lobo_Matilha_1'], ['lobo_cinza', 'Lobo_Matilha_2']]) creature(`${file}.glb`, `Models/Wolves/${name}_Skinned.asset`, 'Models/Wolves/Lobo.controller')
creature('tharok.glb', 'Art/Guardian/Tharok_LOD0_Skinned.asset', 'Art/Guardian/Tharok.controller')

const HUMAN = ['Hips:', 'Spine:Hips', 'Chest:Spine', 'Neck:Chest', 'Head:Neck']
for (const s of ['Left', 'Right']) HUMAN.push(`${s}Shoulder:Chest`, `${s}UpperArm:${s}Shoulder`, `${s}LowerArm:${s}UpperArm`, `${s}Hand:${s}LowerArm`)
for (const s of ['Left', 'Right']) HUMAN.push(`${s}UpperLeg:Hips`, `${s}LowerLeg:${s}UpperLeg`, `${s}Foot:${s}LowerLeg`, `${s}Toes:${s}Foot`)
const names = HUMAN.map((x) => x.split(':')[0])
// O corpo inteiro serve de molde: os personagens são montados sobre ele no Blockbench (tools/personagens.mjs).
const base = unityMesh('Models/PlayerBase/Base_Skinned.asset')
glb('../../../arte/personagens/base_corpo.glb', {
  primitives: base.groups.map((g) => split(base, g, 'pele')),
  bones: base.bones.map((at, i) => ({ name: names[i], parent: names.indexOf(HUMAN[i].split(':')[1]), at })),
})
glb('espada_espadachim.glb', { primitives: [{ ...obj('Models/Equipment/espada_espadachim.obj'), material: 'espada' }] })

const texture = (from, to, size) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(game, from), '-vf', `scale=${size}:${size}:flags=${size > 64 ? 'lanczos' : 'neighbor'}`, ...(to.endsWith('.webp') ? ['-quality', '88'] : []), join(out, 'textures', to)])
texture('Models/Forest/mobs.png', 'mobs.webp', 2048)
texture('Models/PlayerBase/personagem_base_BaseColor.png', 'personagem_base.webp', 2048)
texture('Models/Wolves/three-stylized-wolves-3d-model-swcycqbddtd_Material_01_BaseColor.png', 'lobos.webp', 2048)
texture('Art/Guardian/TreeGuardian_BaseColor.png', 'tharok.webp', 2048)
copyFileSync(join(game, 'Models/Equipment/paleta_espadachim.png'), join(out, 'textures/paleta_espadachim.png'))
for (const [from, size] of [['Bark_NormalTree', 512], ['Bark_TwistedTree', 512], ['Bark_DeadTree', 512], ['Leaves_NormalTree_C', 1024], ['Leaf_Pine_C', 1024], ['Leaves_TwistedTree_C', 1024], ['Leaves', 1024], ['Flowers', 512], ['Mushrooms', 256], ['Rocks_Diffuse', 512]])
  texture(`Art/MegaNature/Textures/${from}.png`, `${from.toLowerCase()}.webp`, size)
await natureza()

/** Árvores e plantas do Stylized Nature MegaKit (Quaternius, CC0). */
async function natureza() {
  // O FBXLoader só precisa do DOM para baixar texturas, que aqui são tratadas à parte.
  globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) }
  globalThis.window = globalThis
  const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js')
  const folder = 'Art/MegaNature'
  const models = ['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_3', 'Pine_4', 'Pine_5', 'TwistedTree_1', 'TwistedTree_2', 'DeadTree_1', 'Bush_Common', 'Bush_Common_Flowers', 'Fern_1', 'Mushroom_Common', 'Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3', 'Plant_1_Big', 'Flower_3_Group', 'Flower_4_Group']
  for (const model of models) {
    const bytes = readFileSync(join(game, folder, 'Models', `${model}.fbx`))
    const scene = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
    scene.updateMatrixWorld(true)
    const parts = new Map()
    scene.traverse((node) => {
      if (!node.isMesh) return
      const geometry = node.geometry.clone().applyMatrix4(node.matrixWorld)
      const materials = [node.material].flat()
      const { position, normal, uv } = geometry.attributes
      const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: position.count, materialIndex: 0 }]
      for (const group of groups) {
        const { name } = materials[group.materialIndex]
        if (!parts.has(name)) parts.set(name, { seen: new Map(), position: [], normal: [], uv: [], index: [] })
        const data = parts.get(name)
        const { seen } = data
        for (let i = group.start; i < group.start + group.count; i++) {
          const key = [position, normal, uv].flatMap((a) => Array.from({ length: a.itemSize }, (_, k) => a.array[i * a.itemSize + k].toFixed(4))).join()
          if (!seen.has(key)) {
            seen.set(key, seen.size)
            data.position.push(position.getX(i) / 100, position.getY(i) / 100, position.getZ(i) / 100) // cm -> m
            data.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i))
            data.uv.push(uv.getX(i), 1 - uv.getY(i))
          }
          data.index.push(seen.get(key))
        }
      }
    })
    const primitives = [...parts].map(([material, d]) => ({ material, position: new Float32Array(d.position), normal: new Float32Array(d.normal), uv: new Float32Array(d.uv), index: Uint32Array.from(d.index) }))
    if (/Tree|Pine/.test(model)) {
      await MeshoptSimplifier.ready
      primitives.push(...primitives.map(simplify))
      for (const part of primitives) if (part.material.includes('Bark')) thin(part, part.material.startsWith('longe:') ? 160 : 1100)
    }
    glb(`${model.toLowerCase()}.glb`, { primitives })
  }
}

/** Troncos têm muito mais triângulos do que a silhueta pede. */
function thin(part, triangles) {
  const [index] = MeshoptSimplifier.simplify(part.index, part.position, 3, triangles * 3, 0.2, ['Permissive', 'Prune'])
  Object.assign(part, split(part, index, part.material))
}

/** Versão para longe: um terço das folhas, maiores, e só os galhos grossos. */
function simplify(mesh) {
  const parent = Uint32Array.from({ length: mesh.position.length / 3 }, (_, i) => i)
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  // Vértices no mesmo ponto contam como ligados, mesmo com UV ou normal diferente.
  const at = new Map()
  for (let i = 0; i < parent.length; i++) {
    const key = Array.from(mesh.position.subarray(i * 3, i * 3 + 3), (x) => x.toFixed(3)).join()
    if (at.has(key)) parent[find(i)] = find(at.get(key))
    else at.set(key, i)
  }
  for (let i = 0; i < mesh.index.length; i += 3) for (const k of [1, 2]) parent[find(mesh.index[i + k])] = find(mesh.index[i])
  const pieces = new Map()
  for (let i = 0; i < mesh.index.length; i += 3) {
    const root = find(mesh.index[i])
    if (!pieces.has(root)) pieces.set(root, [])
    pieces.get(root).push(mesh.index[i], mesh.index[i + 1], mesh.index[i + 2])
  }
  const leaves = mesh.material.startsWith('Leaves')
  const sorted = [...pieces.values()].sort((x, y) => y.length - x.length)
  const kept = leaves ? [...pieces.values()].filter((_, i) => i % 3 === 0) : sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 4)))
  const result = split(mesh, Uint32Array.from(kept.flat()), `longe:${mesh.material}`)
  if (leaves && pieces.size > 30) {
    let from = 0
    for (const piece of kept) {
      const count = new Set(piece).size
      const center = [0, 0, 0]
      for (let i = from; i < from + count; i++) for (let k = 0; k < 3; k++) center[k] += result.position[i * 3 + k] / count
      for (let i = from; i < from + count; i++) for (let k = 0; k < 3; k++) result.position[i * 3 + k] = center[k] + (result.position[i * 3 + k] - center[k]) * 1.65
      from += count
    }
  }
  console.log('  ', result.material, mesh.index.length / 3, '->', result.index.length / 3, 'tris,', pieces.size, 'peças')
  return result
}
