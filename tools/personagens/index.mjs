/**
 * Personagens feitos sobre o corpo base do Guss.
 *   node tools/personagens/index.mjs esboco <nome> [--refazer]   gera arte/personagens/<nome>.bbmodel para abrir no Blockbench
 *   node tools/personagens/index.mjs cabelos                     grava os penteados avulsos (cabelo_<estilo>.glb), medidos na cabeça base
 *   node tools/personagens/index.mjs montar <nome>               lê o .bbmodel (com as edições feitas lá) e grava o GLB animável
 */
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { glb } from '../glb.mjs'
import { CHARACTERS, HAIRSTYLES, HAIR_TONES, tailor } from './guarda-roupa.mjs'
import { cross, dot, hit, loadBody, simplify, sub, unit, weigher } from './molde.mjs'

const UNIT = 16 // unidades do Blockbench por metro, a mesma escala dos trajes do projeto Unity
const [mode, name, flag] = process.argv.slice(2)
const character = CHARACTERS[name]
if (mode !== 'cabelos' && (!character || !['esboco', 'montar'].includes(mode))) throw new Error(`Uso: cabelos, ou esboco|montar + um de: ${Object.keys(CHARACTERS).join(', ')}`)
const project = `arte/personagens/${name}.bbmodel`

function png(size, colors) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  colors.forEach((hex, i) => raw.set([1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)).concat(255), Math.floor(i / size) * (size * 4 + 1) + 1 + (i % size) * 4))
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(size, 4)
  head.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

async function sketch() {
  if (existsSync(project) && flag !== '--refazer') throw new Error(`${project} já existe e pode ter edições suas. Use --refazer para gerar de novo.`)
  const body = loadBody(character.shape)
  const light = character.replaceBody ? null : await simplify(body, character.triangles)
  const pieces = character.pieces({ ...tailor(body), head: character.head })
  const colors = [...new Set(pieces.flatMap((p) => p.faces.map((f) => f.color)))]
  if (colors.length > 256) throw new Error('A paleta só tem 256 cores.')
  const toBlock = ([x, y, z]) => [-x * UNIT, y * UNIT, -z * UNIT].map((v) => Math.round(v * 1e4) / 1e4)
  const mesh = (title, vertices, faces) => ({
    name: title, color: 0, origin: [0, 0, 0], rotation: [0, 0, 0], export: true, visibility: true, locked: false, render_order: 'default', allow_mirror_modeling: true,
    vertices: Object.fromEntries(vertices.map((p, i) => [`v${i}`, toBlock(p)])), faces: Object.fromEntries(faces.map((f, i) => [`f${i}`, f])), type: 'mesh', uuid: randomUUID(),
  })
  const elements = character.replaceBody ? [] : [mesh('corpo', light.position, Array.from({ length: light.index.length / 3 }, (_, i) => {
    const ids = light.index.slice(i * 3, i * 3 + 3)
    return { uv: Object.fromEntries(ids.map((v) => [`v${v}`, light.uv[v].map((x) => x * 16)])), vertices: ids.map((v) => `v${v}`), texture: 0 }
  }).filter((f) => !character.replaceHead || !f.vertices.every((id) => {
    const [x, y, z] = light.position[Number(id.slice(1))]
    return y > body.bone.Head[1] - 0.045 && Math.abs(x) < 0.18 && Math.abs(z - body.bone.Head[2]) < 0.18
  })))]
  const groups = new Map(character.replaceBody ? [] : [['corpo', [elements[0].uuid]]])
  for (const piece of pieces) {
    const element = mesh(piece.name, piece.vertices, piece.faces.map(({ v, color }) => {
      const cell = colors.indexOf(color)
      const uv = [(cell % 16) + 0.5, Math.floor(cell / 16) + 0.5]
      return { uv: Object.fromEntries(v.map((i) => [`v${i}`, uv])), vertices: v.map((i) => `v${i}`), texture: 1 }
    }))
    elements.push(element)
    groups.set(piece.group, [...(groups.get(piece.group) ?? []), element.uuid])
  }
  const skin = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', `public/assets/textures/${character.skin}`, '-vf', 'scale=1024:1024', '-f', 'image2pipe', '-c:v', 'png', '-'], { maxBuffer: 1 << 25 })
  const palette = png(16, colors)
  const image = (title, data, id, size) => ({ name: title, folder: '', namespace: '', id, width: size, height: size, uv_width: 16, uv_height: 16, particle: false, render_mode: 'default', visible: true, mode: 'bitmap', saved: false, uuid: randomUUID(), source: `data:image/png;base64,${data.toString('base64')}` })
  writeFileSync(project, JSON.stringify({
    meta: { format_version: '4.10', model_format: 'free', box_uv: false }, name, model_identifier: '', visible_box: [1, 1, 0], variable_placeholders: '', variable_placeholder_buttons: [], timeline_setups: [], unhandled_root_fields: {},
    resolution: { width: 16, height: 16 }, elements,
    outliner: [...groups].map(([title, children]) => ({ name: title, origin: [0, 0, 0], color: 0, uuid: randomUUID(), export: true, mirror_uv: false, isOpen: false, locked: false, visibility: true, autouv: 0, children })),
    textures: [image('pele.png', skin, '0', 1024), image('paleta.png', palette, '1', 16)],
  }))
  console.log(project, character.replaceBody ? 'corpo criado do zero;' : `corpo ${light.index.length / 3} tris;`, pieces.map((p) => `${p.name} ${p.faces.reduce((s, f) => s + f.v.length - 2, 0)}`).join(', '))
}

/** Grupos presos a um osso só; os demais herdam os pesos do corpo. */
const RIGID = { cabeca: 'Head', escudo: 'LeftLowerArm', espada: 'RightHand' }
const ONLY = { quadril: ['Hips', 'Spine'], tronco: ['Chest', 'Spine', 'Neck', 'Hips'] }

function assemble() {
  const model = JSON.parse(readFileSync(project, 'utf8'))
  const body = loadBody(character.shape)
  const weigh = weigher(body)
  const groupOf = new Map()
  const known = new Map((model.groups ?? []).map((g) => [g.uuid, g.name]))
  const walk = (nodes, group) => nodes.forEach((n) => (typeof n === 'string' ? groupOf.set(n, group) : walk(n.children ?? [], n.name ?? known.get(n.uuid))))
  walk(model.outliner, 'roupa')
  // O cabelo fica à parte para o jogo poder trocar o penteado; por isso ele também não recorta a pele.
  // Peças `traco_*` (olhos, rugas, costuras) vão para um material que o jogo desenha sem contorno.
  const primitives = { pele: [], roupas: [], cabelo: [], detalhe: [] }
  for (const e of model.elements) {
    if (e.type !== 'mesh' || e.export === false || e.visibility === false) continue
    const turn = rotation(e.rotation ?? [0, 0, 0])
    const points = Object.fromEntries(Object.entries(e.vertices).map(([key, p]) => {
      const q = turn(p).map((x, k) => (x + (e.origin?.[k] ?? 0)) / UNIT)
      return [key, [-q[0], q[1], -q[2]]]
    }))
    const faces = Object.values(e.faces).filter((f) => f.vertices.length > 2).flatMap((f) => {
      const v = around4(f.vertices, points)
      return v.slice(2).map((_, i) => [v[0], v[i + 1], v[i + 2]].map((key) => ({ key: `${e.uuid}${key}`, p: points[key], uv: f.uv[key].map((x) => x / 16) })))
    })
    const texture = model.textures[Object.values(e.faces)[0].texture]?.name.startsWith('pele') ? 'pele' : e.name === 'cabelo' ? 'cabelo' : e.name.startsWith('traco_') ? 'detalhe' : 'roupas'
    primitives[texture].push({ group: groupOf.get(e.uuid) ?? 'roupa', faces })
  }
  const cloth = primitives.roupas.flatMap((x) => x.faces)
  primitives.pele = primitives.pele.map((x) => ({ ...x, faces: visibleSkin(x.faces, cloth) }))
  const index = Object.fromEntries(body.bones.map((b, i) => [b.name, i]))
  const built = Object.entries(primitives).filter(([, list]) => list.length).map(([material, list]) => {
    const out = { material, position: [], normal: [], uv: [], joints: [], weights: [], index: [] }
    for (const { group, faces } of list) {
      const allowed = ONLY[group] && new Set(ONLY[group])
      const normals = smooth(faces, material === 'pele' ? 180 : 48)
      const [seen, weights] = [new Map(), new Map()]
      faces.forEach((tri, i) => tri.forEach((c, k) => {
        const n = normals[i][k]
        const key = `${c.key}|${c.uv.map((x) => x.toFixed(5))}|${n.map((x) => x.toFixed(2))}`
        if (!seen.has(key)) {
          seen.set(key, out.position.length / 3)
          out.position.push(...c.p)
          out.normal.push(...n)
          out.uv.push(...c.uv)
          if (!weights.has(c.key)) weights.set(c.key, RIGID[group] ? [[index[RIGID[group]], 1]] : weigh(c.p, allowed))
          const w = weights.get(c.key)
          for (let j = 0; j < 4; j++) { out.joints.push(w[j]?.[0] ?? 0); out.weights.push(w[j]?.[1] ?? 0) }
        }
        out.index.push(seen.get(key))
      }))
    }
    return { material, index: Uint32Array.from(out.index), position: new Float32Array(out.position), normal: new Float32Array(out.normal), uv: new Float32Array(out.uv), joints: Uint8Array.from(out.joints), weights: new Float32Array(out.weights) }
  })
  glb(`${name}.glb`, { primitives: built, bones: body.bones })
  const palette = model.textures.find((t) => t.name.startsWith('paleta'))
  writeFileSync(`public/assets/textures/paleta_${name}.png`, Buffer.from(palette.source.split(',')[1], 'base64'))
}

function hairs() {
  const { shape, head } = CHARACTERS.viajante
  const body = loadBody(shape)
  for (const [style, make] of Object.entries(HAIRSTYLES)) {
    const { vertices, faces } = make({ ...tailor(body), head })
    const points = vertices.map((p) => sub(p, body.bone.Head))
    const tris = faces.flatMap(({ v, color }) => v.slice(2).map((_, i) => [v[0], v[i + 1], v[i + 2]].map((k) => ({ p: points[k], uv: [(HAIR_TONES.indexOf(color) + 0.5) / HAIR_TONES.length, 0.5] }))))
    const normals = smooth(tris, 48)
    const corners = tris.flat()
    glb(`cabelo_${style}.glb`, { primitives: [{ material: 'cabelo', index: Uint32Array.from(corners.keys()), position: new Float32Array(corners.flatMap((c) => c.p)), normal: new Float32Array(normals.flat(2)), uv: new Float32Array(corners.flatMap((c) => c.uv)) }] })
  }
}

function rotation([x, y, z]) {
  if (!x && !y && !z) return (p) => p
  const [a, b, c] = [x, y, z].map((d) => (d * Math.PI) / 180)
  // Blockbench gira em ZYX: X primeiro.
  return ([px, py, pz]) => {
    let p = [px, py * Math.cos(a) - pz * Math.sin(a), py * Math.sin(a) + pz * Math.cos(a)]
    p = [p[0] * Math.cos(b) + p[2] * Math.sin(b), p[1], -p[0] * Math.sin(b) + p[2] * Math.cos(b)]
    return [p[0] * Math.cos(c) - p[1] * Math.sin(c), p[0] * Math.sin(c) + p[1] * Math.cos(c), p[2]]
  }
}
/** O Blockbench não garante a ordem dos cantos de um quad: se cruzar, troca os dois últimos. */
function around4(keys, points) {
  if (keys.length < 4) return keys
  const [a, b, c, d] = keys.map((k) => points[k])
  const n1 = cross(sub(b, a), sub(c, a))
  const n2 = cross(sub(c, a), sub(d, a))
  return dot(n1, n2) < 0 ? [keys[0], keys[1], keys[3], keys[2]] : keys
}
/** Normais suaves até o ângulo de quina. */
function smooth(faces, crease) {
  const limit = Math.cos((crease * Math.PI) / 180)
  const place = (p) => p.map((x) => Math.round(x * 5000)).join()
  const flat = faces.map(([a, b, c]) => cross(sub(b.p, a.p), sub(c.p, a.p)))
  const direction = flat.map(unit)
  const meet = new Map()
  faces.forEach((tri, i) => tri.forEach((c) => { const k = place(c.p); if (!meet.has(k)) meet.set(k, []); meet.get(k).push(i) }))
  return faces.map((tri, i) => tri.map((c) => {
    const sum = [0, 0, 0]
    for (const j of meet.get(place(c.p))) if (dot(direction[i], direction[j]) >= limit) for (let k = 0; k < 3; k++) sum[k] += flat[j][k]
    return unit(sum)
  }))
}
/** Tira a pele coberta pela roupa, para não furar o tecido quando o corpo dobra. */
function visibleSkin(faces, cloth) {
  const cell = 0.05
  const grid = new Map()
  for (const tri of cloth) {
    const [lo, hi] = [0, 1, 2].map((k) => [Math.min(...tri.map((c) => c.p[k])), Math.max(...tri.map((c) => c.p[k]))]).reduce(([a, b], [x, y]) => [[...a, Math.floor(x / cell)], [...b, Math.floor(y / cell)]], [[], []])
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const k = `${x},${y},${z}`
      if (!grid.has(k)) grid.set(k, new Set())
      grid.get(k).add(tri)
    }
  }
  const normals = smooth(faces, 180)
  const covered = new Map()
  const isCovered = (c, n) => {
    if (covered.has(c.key)) return covered.get(c.key)
    const near = new Set()
    for (const d of [0, 0.03, 0.06]) {
      const k = c.p.map((x, i) => Math.floor((x + n[i] * d) / cell)).join()
      for (const tri of grid.get(k) ?? []) near.add(tri)
    }
    const from = c.p.map((x, i) => x - n[i] * 0.004)
    let hidden = false
    for (const tri of near) { const t = hit(from, n, ...tri.map((q) => q.p)); if (t > 0 && t < 0.075) { hidden = true; break } }
    covered.set(c.key, hidden)
    return hidden
  }
  const all = faces.map((tri, i) => tri.every((c, k) => isCovered(c, normals[i][k])))
  // Só some o triângulo cujos vizinhos também estão cobertos: a borda continua por baixo do tecido.
  const open = new Set()
  faces.forEach((tri, i) => { if (!all[i]) tri.forEach((c) => open.add(c.key)) })
  return faces.filter((tri, i) => !all[i] || tri.some((c) => open.has(c.key)))
}

if (mode === 'cabelos') hairs()
else if (mode === 'esboco') await sketch()
else assemble()
