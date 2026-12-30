/**
 * Árvores e monstros do Bosque Carmesim, editáveis no Blockbench.
 *   node tools/carmesim/index.mjs esboco <nome|todos> [--refazer]   gera arte/carmesim/<nome>.bbmodel, com ossos e animações
 *   node tools/carmesim/index.mjs montar <nome|todos>               lê os .bbmodel (com as edições feitas lá) e grava os GLB e a textura
 */
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Euler, MathUtils, Quaternion, SplineCurve, Vector2, Vector3 } from 'three'
import { glb } from '../glb.mjs'
import { MODELS } from './modelos.mjs'
import { SIZE, texture } from './textura.mjs'

const UNIT = 16 // unidades do Blockbench por metro
const FPS = 24
const [mode, wanted, flag] = process.argv.slice(2)
const names = wanted === 'todos' ? Object.keys(MODELS) : [wanted]
if (!['esboco', 'montar'].includes(mode) || names.some((n) => !MODELS[n])) throw new Error(`Uso: esboco|montar + todos ou um de: ${Object.keys(MODELS).join(', ')}`)
const file = (name) => `arte/carmesim/${name}.bbmodel`
const round = (x) => Math.round(x * 1e4) / 1e4
/** O Blockbench olha para -Z: metade de uma volta em Y separa os dois mundos. */
const flip = ([x, y, z], k = 1) => [-x * k, y * k, -z * k]

function sketch(name) {
  if (existsSync(file(name)) && flag !== '--refazer') throw new Error(`${file(name)} já existe e pode ter edições suas. Use --refazer para gerar de novo.`)
  const { kit, bones, clips = {} } = MODELS[name]
  const { pieces } = kit()
  const ids = Object.fromEntries(bones.map(([bone]) => [bone, randomUUID()]))
  const elements = pieces.map((p) => ({
    name: p.name, color: 0, origin: flip(p.origin, UNIT).map(round), rotation: [0, 0, 0], export: true, visibility: true, locked: false, render_order: 'default', allow_mirror_modeling: true,
    vertices: Object.fromEntries(p.vertices.map((v, i) => [`v${i}`, flip(v, UNIT).map(round)])),
    faces: Object.fromEntries(p.faces.map((f, i) => [`f${i}`, { uv: Object.fromEntries(f.v.map((v, k) => [`v${v}`, f.uv[k].map((x) => round(x * 16))])), vertices: f.v.map((v) => `v${v}`), texture: 0 }])),
    type: 'mesh', uuid: randomUUID(), bone: p.bone,
  }))
  const node = (bone) => ({ uuid: ids[bone], isOpen: false, children: [...elements.filter((e) => e.bone === bone).map((e) => e.uuid), ...bones.filter(([, parent]) => parent === bone).map(([child]) => node(child))] })
  const outliner = bones.filter(([, parent]) => !parent).map(([bone]) => node(bone))
  for (const e of elements) delete e.bone
  const groups = bones.map(([bone, , at]) => ({ name: bone, origin: flip(at, UNIT).map(round), rotation: [0, 0, 0], color: 0, uuid: ids[bone], export: true, mirror_uv: false, isOpen: false, locked: false, visibility: true, autouv: 0 }))
  const animations = Object.entries(clips).map(([title, clip]) => {
    const animators = {}
    for (const [time, { rot = {}, pos = {}, size = {} }] of Object.entries(clip.keys))
      for (const [channel, values] of [['rotation', rot], ['position', pos], ['scale', size]])
        for (const [bone, value] of Object.entries(values)) {
          const [x, y = 0, z = 0] = value
          const [a, b, c] = channel === 'scale' ? value : flip([x, y, z], channel === 'position' ? UNIT : 1)
          animators[ids[bone]] ??= { name: bone, type: 'bone', keyframes: [] }
          animators[ids[bone]].keyframes.push({ channel, data_points: [{ x: String(round(a)), y: String(round(b)), z: String(round(c)) }], uuid: randomUUID(), time: round(Number(time)), color: -1, interpolation: 'catmullrom' })
        }
    return { uuid: randomUUID(), name: title, loop: clip.loop ? 'loop' : 'hold', override: false, length: clip.length, snapping: FPS, selected: false, anim_time_update: '', blend_weight: '', start_delay: '', loop_delay: '', animators }
  })
  mkdirSync('arte/carmesim', { recursive: true })
  writeFileSync(file(name), JSON.stringify({
    meta: { format_version: '5.0', model_format: 'free', box_uv: false }, name, model_identifier: '', visible_box: [1, 1, 0], variable_placeholders: '', variable_placeholder_buttons: [], timeline_setups: [], unhandled_root_fields: {},
    resolution: { width: 16, height: 16 }, elements, groups, outliner,
    textures: [{ name: 'carmesim.png', folder: '', namespace: '', id: '0', width: SIZE, height: SIZE, uv_width: 16, uv_height: 16, particle: false, render_mode: 'default', visible: true, mode: 'bitmap', saved: false, uuid: randomUUID(), source: `data:image/png;base64,${texture().toString('base64')}` }],
    animations,
  }))
  console.log(file(name), `${elements.length} peças, ${bones.length} ossos,`, Object.keys(clips).join(' '))
}

/** Valor de um canal no tempo t, com a mesma curva que o Blockbench desenha. */
function sample(keys, t, rest) {
  if (!keys?.length) return rest
  const value = (k) => ['x', 'y', 'z'].map((a) => Number(k.data_points[0][a]))
  const next = keys.findIndex((k) => k.time >= t - 1e-6)
  if (next === 0) return value(keys[0])
  if (next < 0) return value(keys.at(-1))
  const [a, b] = [keys[next - 1], keys[next]]
  const part = (t - a.time) / (b.time - a.time)
  if (a.interpolation === 'step') return value(a)
  const smooth = a.interpolation === 'catmullrom' || b.interpolation === 'catmullrom'
  const around = smooth ? [keys[next - 2], a, b, keys[next + 1]].filter(Boolean) : [a, b]
  const at = (part + (smooth && keys[next - 2] ? 1 : 0)) / (around.length - 1)
  return [0, 1, 2].map((i) => (smooth ? new SplineCurve(around.map((k) => new Vector2(k.time, value(k)[i]))).getPoint(at).y : value(a)[i] + (value(b)[i] - value(a)[i]) * part))
}

/** Junta de volta cada quarteto do icosaedro subdividido: os cantos de fora só aparecem uma vez. */
function coarse(faces) {
  const out = []
  for (let i = 0; i < faces.length; i += 4) {
    const four = faces.slice(i, i + 4)
    const all = four.flatMap((f) => f.vertices)
    const corners = all.filter((v) => all.indexOf(v) === all.lastIndexOf(v))
    if (four.length < 4 || corners.length !== 3) out.push(...four)
    else out.push({ vertices: corners, uv: Object.fromEntries(corners.map((v) => [v, four.find((f) => f.uv[v]).uv[v]])) })
  }
  return out
}

function assemble(name) {
  const model = JSON.parse(readFileSync(file(name), 'utf8'))
  const known = new Map((model.groups ?? []).map((g) => [g.uuid, g]))
  const bones = []
  const boneOf = new Map()
  const walk = (nodes, parent) => nodes.forEach((n) => {
    if (typeof n === 'string') return void boneOf.set(n, parent)
    const group = known.get(n.uuid) ?? n
    const index = bones.push({ name: group.name, uuid: n.uuid, parent, at: flip(group.origin, 1 / UNIT) }) - 1
    walk(n.children ?? [], index)
  })
  walk(model.outliner, -1)
  const animated = model.animations?.length > 0
  const parts = {}
  for (const e of model.elements) {
    if (e.type !== 'mesh' || e.export === false || e.visibility === false) continue
    const kind = e.name.startsWith('folhas') ? 'folhas' : e.name.startsWith('brilho') ? 'brilho' : 'casca'
    const spin = new Quaternion().setFromEuler(new Euler(...(e.rotation ?? [0, 0, 0]).map(MathUtils.degToRad), 'ZYX'))
    const middle = new Vector3(...flip(e.origin, 1 / UNIT))
    const points = Object.fromEntries(Object.entries(e.vertices).map(([key, p]) => [key, new Vector3(...flip(new Vector3(...p).applyQuaternion(spin).add(new Vector3(...e.origin)).toArray(), 1 / UNIT))]))
    const faces = Object.values(e.faces).filter((f) => f.vertices.length > 2)
    const smooth = new Map()
    for (const f of faces) {
      const [a, b, c] = f.vertices.map((v) => points[v])
      const normal = b.clone().sub(a).cross(c.clone().sub(a))
      for (const v of f.vertices) smooth.set(v, (smooth.get(v) ?? new Vector3()).add(normal))
    }
    // Longe: miolo de 20 faces, menos cartas, maiores; raízes, garras, galhos finos e tampas somem.
    let card = 0
    const far = kind === 'folhas'
      ? [...coarse(faces.filter((f) => f.vertices.length === 3)), ...faces.filter((f) => f.vertices.length > 3 && card++ % 3 === 0)]
      : faces.filter((f) => f.vertices.length > 3 && !/^(raiz|galhinho|nervura)/.test(e.name))
    for (const lod of animated ? ['perto'] : ['perto', 'longe']) {
      const title = animated ? kind : `${lod === 'longe' ? 'longe:' : ''}${{ folhas: 'Leaves', casca: 'Bark', brilho: 'brilho' }[kind]}_Carmesim`
      const out = (parts[title] ??= { material: title, position: [], normal: [], uv: [], joints: [], weights: [], index: [] })
      for (const f of lod === 'longe' ? far : faces) {
        const first = out.position.length / 3
        const center = f.vertices.reduce((s, v) => s.add(points[v]), new Vector3()).divideScalar(f.vertices.length)
        const grow = lod === 'longe' && kind === 'folhas' && f.vertices.length === 4 ? 1.6 : 1
        for (const v of f.vertices) {
          const p = points[v].clone().sub(center).multiplyScalar(grow).add(center)
          // Folhas iluminadas como uma bola só, não carta por carta.
          const n = kind === 'folhas' ? points[v].clone().sub(middle).add(new Vector3(0, 0.12, 0)).normalize() : smooth.get(v).clone().normalize()
          out.position.push(...p.toArray())
          out.normal.push(...n.toArray())
          out.uv.push(...f.uv[v].map((x) => x / 16))
          out.joints.push(boneOf.get(e.uuid), 0, 0, 0)
          out.weights.push(1, 0, 0, 0)
        }
        for (let i = 2; i < f.vertices.length; i++) out.index.push(first, first + i - 1, first + i)
      }
    }
  }
  const primitives = Object.values(parts).map((p) => ({ ...p, position: new Float32Array(p.position), normal: new Float32Array(p.normal), uv: new Float32Array(p.uv), joints: Uint8Array.from(p.joints), weights: new Float32Array(p.weights), index: Uint32Array.from(p.index) }))
  const clips = (model.animations ?? []).map((a) => {
    const times = Array.from({ length: Math.round(a.length * FPS) + 1 }, (_, i) => Math.min(a.length, i / FPS))
    // Todo osso entra em todo clipe: assim nenhum deixa a pose do anterior presa.
    const tracks = bones.flatMap((bone) => {
      const keys = (channel) => a.animators[bone.uuid]?.keyframes.filter((k) => k.channel === channel).sort((x, y) => x.time - y.time)
      const from = bone.parent < 0 ? [0, 0, 0] : bones[bone.parent].at
      const list = [{ bone: bone.name, channel: 'rotation', times, values: times.flatMap((t) => {
        const q = new Quaternion().setFromEuler(new Euler(...sample(keys('rotation'), t, [0, 0, 0]).map(MathUtils.degToRad), 'ZYX'))
        return [-q.x, q.y, -q.z, q.w]
      }) }]
      if (model.animations.some((other) => other.animators[bone.uuid]?.keyframes.some((k) => k.channel === 'position')))
        list.push({ bone: bone.name, channel: 'translation', times, values: times.flatMap((t) => flip(sample(keys('position'), t, [0, 0, 0]), 1 / UNIT).map((x, k) => x + bone.at[k] - from[k])) })
      if (model.animations.some((other) => other.animators[bone.uuid]?.keyframes.some((k) => k.channel === 'scale')))
        list.push({ bone: bone.name, channel: 'scale', times, values: times.flatMap((t) => sample(keys('scale'), t, [1, 1, 1])) })
      return list
    })
    return { name: a.name, tracks }
  })
  glb(`${name}.glb`, animated ? { primitives, bones, clips } : { primitives })
  return Buffer.from(model.textures[0].source.split(',')[1], 'base64')
}

for (const name of names) {
  if (mode === 'esboco') sketch(name)
  else writeFileSync('public/assets/textures/carmesim.png', assemble(name))
}
