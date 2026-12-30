/** Desenho de cada personagem sobre o corpo base. Cores são sRGB em hexadecimal. */
import { readFileSync } from 'node:fs'
import { add, dot, mix, probe, sub, unit } from './molde.mjs'
import { around, box, join, line, lock, loft, mirror, smoothed, thicken } from './pecas.mjs'

const deg = Math.PI / 180
const bell = (x, center, width) => Math.exp(-(((x - center) / width) ** 2))
const TORSO = ['Hips', 'Spine', 'Chest', 'Neck', 'LeftShoulder', 'RightShoulder']
/** Distância angular até a frente (0) — os anéis começam na frente. */
const fromFront = (angle) => Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)))

/** Medidas usadas por todas as peças de um corpo. */
function tailor(body) {
  const b = body.bone
  const y = (hips) => b.Hips[1] + hips
  const spine = (from, to, count) => line([[0, from, b.Hips[2]], [0, to, mix(b.Chest, b.Neck, 0.5)[2]]], count)
  return { body, b, y, spine }
}

const leg = ({ body, b }, from, to, count, ease, sides = 14) => {
  const path = line([add(b.LeftFoot, [0, -0.06, 0]), b.LeftFoot, b.LeftLowerLeg, b.LeftUpperLeg], 90).filter((p) => p[1] >= from && p[1] <= to)
  return around(body, ['LeftUpperLeg', 'LeftLowerLeg', ...(from < b.LeftFoot[1] ? ['LeftFoot'] : [])], line(path, count), { sides, ease })
}

export function trousers(t, color, dark, { from, loose = 0.02 }) {
  const { body, b } = t
  const pelvis = around(body, ['Hips', 'Spine', 'LeftUpperLeg', 'RightUpperLeg'], line([[0, b.LeftUpperLeg[1] - 0.075, b.Hips[2]], [0, b.Hips[1] + 0.07, b.Hips[2]]], 5), { sides: 20, ease: () => 0.018 })
  const one = loft('perna', '', leg(t, from, b.LeftUpperLeg[1] - 0.02, 11, (k) => 0.012 + loose * bell(k, 0.12, 0.16) + loose * 0.5 * bell(k, 0.55, 0.2)), (r, s) => (r === 5 && s % 7 > 4 ? dark : color))
  return join('calca', 'roupa', [loft('quadril', '', pelvis, color, { start: true }), one, mirror(one)])
}

export function boots(t, { top, main, cuff, sole }) {
  const { body, b } = t
  const height = b.LeftLowerLeg[1] * top
  const shaft = loft('cano', '', leg(t, b.LeftFoot[1] - 0.03, height, 7, (k) => 0.018 + 0.006 * k), main)
  const fold = leg(t, height - 0.055, height + 0.012, 4, (k) => 0.03 + 0.012 * k)
  const inner = leg(t, height - 0.02, height + 0.01, 2, () => 0.01)
  const cuffPiece = loft('dobra', '', [...fold, inner[1]], cuff, { start: true })
  const [heel, toe] = [[b.LeftFoot[0] - 0.008, 0.045, b.LeftFoot[2] - 0.065], [b.LeftToes[0] + 0.02, 0.035, b.LeftToes[2] + 0.1]]
  const foot = around(body, ['LeftFoot', 'LeftToes'], line([heel, toe], 8), { sides: 12, front: [0, 1, 0], min: 0.034, ease: (k) => 0.018 + 0.008 * k }).map((ring) => ring.map(([x, py, z]) => [x, Math.max(0.001, Math.min(py, 0.15)), z]))
  const shoe = loft('pe', '', foot, (r, s) => (s >= 4 && s < 8 ? sole : r > 5 ? cuff : main), { start: true, end: true })
  const strap = loft('tira', '', leg(t, b.LeftFoot[1] + 0.03, b.LeftFoot[1] + 0.058, 2, () => 0.024), cuff)
  const one = join('bota', '', [shaft, cuffPiece, shoe, strap])
  return join('botas', 'roupa', [one, mirror(one)])
}

/** Manga da mão para o ombro; `from`/`to` vão de 0 (pulso) a 1 (ombro). */
const sleevePath = ({ b }, from, to, count) => {
  const all = line([b.LeftHand, b.LeftLowerArm, add(b.LeftUpperArm, [-0.055, 0.022, 0.004])], 101)
  return line(all.slice(Math.round(from * 100), Math.round(to * 100) + 1), count)
}
const arm = (t, from, to, count, ease, sides = 12) => around(t.body, ['LeftUpperArm', 'LeftLowerArm', 'LeftShoulder'], sleevePath(t, from, to, count), { sides, ease })

export function shirt(t, color, dark, { from = 0.42, loose = 0.024, cuff = color }) {
  const { b } = t
  const torso = around(t.body, TORSO, t.spine(mix(b.Chest, b.Neck, 0.25)[1], b.Neck[1] + 0.02, 11), { sides: 24, ease: (k) => 0.009 + 0.007 * k })
  const sleeve = loft('manga', '', arm(t, from, 1, 9, (k) => 0.013 + loose * bell(k, 0.2, 0.25)), (r, s) => ((r + s) % 5 === 0 && r < 5 ? dark : color), { end: true })
  const roll = loft('punho', '', arm(t, from - 0.02, from + 0.075, 3, (k) => 0.026 + 0.008 * Math.sin(k * Math.PI)), cuff, { start: true, end: true })
  const one = join('', '', [sleeve, roll])
  return join('camisa', 'roupa', [loft('tronco', '', torso, color), one, mirror(one)])
}

/** Anéis da saia, da barra para a cintura. `extra` afasta outra camada por cima. */
function skirtRings({ b, body }, { length, flare, sides = 24, ease = 0.022, extra = 0 }) {
  const waist = around(body, ['Hips', 'LeftUpperLeg', 'RightUpperLeg'], line([[0, b.Hips[1] - 0.05, b.Hips[2]], [0, b.Hips[1] + 0.03, b.Hips[2]]], 2), { sides, ease: () => ease + 0.004 })[1]
  return Array.from({ length: 7 }, (_, i) => {
    const k = 1 - i / 6
    return waist.map((p, s) => {
      const back = 1 + 0.12 * (fromFront((s / sides) * Math.PI * 2) / Math.PI)
      return add([p[0], p[1] - length * k * back, p[2]], unit([p[0], 0, p[2] - b.Hips[2]]), flare * k ** 0.8 + 0.011 * k * Math.cos(s * 3) + extra)
    })
  })
}

/** Túnica sem mangas com saia aberta na frente. */
export function tunic(t, { main, dark, trim, length = 0.27, flare = 0.075, collar = 0.02, slit = 1, sides = 24, ease = 0.022, vneck = 0.11 }) {
  const { b, body } = t
  const top = b.Neck[1] - collar
  const torso = around(body, TORSO, t.spine(b.Hips[1] - 0.01, top, 12), {
    sides, ease: (k) => ease + 0.004 * bell(k, 0.25, 0.2),
    // Decote em V: os anéis de cima descem na frente.
    drop: (k, a) => vneck * bell(fromFront(a), 0, 0.55) * Math.max(0, (k - 0.55) / 0.45) ** 1.5,
  })
  const chest = loft('tronco', '', torso, (r, s) => (r === 10 ? trim : s === 0 || s === sides - 1 ? dark : s === 6 || s === 17 ? dark : main))
  const rings = skirtRings(t, { length, flare, sides, ease })
  const skirt = loft('saia', '', rings, (r, s) => (r === 0 ? trim : s % 4 === 3 ? dark : main))
  skirt.faces = skirt.faces.filter((_, i) => { const s = i % sides; return !slit || !(s < slit || s >= sides - slit) || Math.floor(i / sides) > 4 })
  return join('tunica', 'roupa', [chest, thicken(skirt, 0.006)])
}

export function belt(t, { main, metal, pouch, y = 0.02, ease = 0.032, wide = 0.045 }) {
  const { b, body } = t
  const at = b.Hips[1] + y
  const ring = around(body, ['Hips', 'Spine', 'LeftUpperLeg', 'RightUpperLeg'], line([[0, at - wide / 2, b.Hips[2]], [0, at + wide / 2, b.Hips[2]]], 3), { sides: 24, ease: (k) => ease + 0.004 * Math.sin(k * Math.PI) })
  const front = ring[1][0]
  const side = ring[1][8]
  return join('cinto', 'quadril', [
    loft('tira', '', ring, main),
    box('fivela', '', add(front, [0, 0, 0.004]), [0.062, wide + 0.016, 0.016], metal),
    box('miolo', '', add(front, [0, 0, 0.01]), [0.036, wide - 0.012, 0.014], main),
    ...(pouch ? [box('bolsa', '', add(side, [0.035, -0.06, 0.0]), [0.075, 0.12, 0.125], pouch, 0.25), box('aba', '', add(side, [0.039, -0.022, 0.0]), [0.084, 0.055, 0.135], main, 0.25)] : []),
  ])
}

/** Correia do ombro direito ao quadril esquerdo. */
export function baldric(t, color, metal) {
  const { b, body } = t
  const center = mix(b.Spine, b.Chest, 0.75)
  const tilt = unit([0.62, 0.78, 0])
  const ring = around(body, TORSO, line([add(center, tilt, -0.02), add(center, tilt, 0.02)], 3), { sides: 24, ease: () => 0.046 })
  return join('correia', 'tronco', [loft('tira', '', ring, color), box('fivela', '', add(ring[1][0], [0, 0, 0.004]), [0.05, 0.05, 0.012], metal, 0)])
}

export function scarf(t, color, dark, { tail = 0.42, fat = 0.036 } = {}) {
  const { b, body } = t
  const cast = probe(body, ['Neck', 'Chest'])
  const center = add(b.Neck, [0, 0.012, 0.004])
  const wrap = (lift, extra, turn) => {
    const rings = Array.from({ length: 19 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2
      const dir = [Math.sin(a), 0, Math.cos(a)]
      const r = Math.min(0.085, cast(center, dir, 0.12) || 0.07) + extra
      const at = add(add(center, dir, r), [0, lift - 0.028 * bell(fromFront(a), 0, 0.9) + 0.008 * Math.sin(a * 2 + turn), 0])
      return Array.from({ length: 8 }, (_, k) => {
        const q = (k / 8) * Math.PI * 2
        return add(add(at, dir, Math.cos(q) * fat * 0.8), [0, 1, 0], Math.sin(q) * fat)
      }).reverse()
    })
    return loft('volta', '', rings, (r, s) => (s === 5 || (r + s) % 7 === 0 ? dark : color))
  }
  const strip = (x, long, width, sway) => thicken(loft('ponta', '', Array.from({ length: 8 }, (_, i) => {
    const k = 1 - i / 7
    const at = add(b.Neck, [x + sway * k ** 1.5, -0.01 - long * k, -0.115 - 0.05 * Math.sin(k * 2.6)])
    const w = width * (0.55 + 0.45 * k)
    return [add(at, [w, 0, 0.012]), add(at, [0, 0, -0.012]), add(at, [-w, k === 1 ? 0.03 : 0, 0.01])]
  }), (r) => (r === 0 ? dark : color), { closed: false }), 0.007)
  return join('cachecol', 'tronco', [wrap(-0.012, 0.028, 0), wrap(0.026, 0.016, 2), strip(0.045, tail, 0.05, 0.05), strip(-0.01, tail * 0.72, 0.042, -0.03)])
}

export function bracers(t, main, trim, from = 0.03, to = 0.4) {
  const one = loft('bracadeira', '', arm(t, from, to, 6, (k) => 0.013 + 0.01 * k), (r) => (r === 0 || r === 4 ? trim : main), { start: true, end: true })
  return join('bracadeiras', 'roupa', [one, mirror(one)])
}

export function pauldron(t, main, trim) {
  const { b, body } = t
  const path = line([mix(b.LeftUpperArm, b.LeftLowerArm, 0.42), add(b.LeftUpperArm, [-0.02, 0.04, 0])], 5)
  const rings = around(body, ['LeftUpperArm', 'LeftShoulder'], path, { sides: 12, ease: (k) => 0.05 - 0.02 * k })
  const plate = loft('placa', '', rings, (r) => (r === 0 ? trim : main), { end: true })
  const under = loft('placa2', '', around(body, ['LeftUpperArm', 'LeftShoulder'], line([mix(b.LeftUpperArm, b.LeftLowerArm, 0.6), mix(b.LeftUpperArm, b.LeftLowerArm, 0.3)], 3), { sides: 12, ease: () => 0.05 }), (r) => (r === 0 ? trim : main))
  return join('ombreira', 'roupa', [plate, under])
}

/** Ferramentas de cabelo: `at(az, el, fora)` dá um ponto sobre o couro cabeludo (az 0 = testa, + = esquerda). */
export function scalp(t) {
  const { b, body } = t
  const cast = probe(body, ['Head', 'Neck'])
  const center = add(b.Head, [0, 0.115 * t.head, 0.005])
  const cache = new Map()
  const radius = (az, el) => {
    const key = `${Math.round(az)},${Math.round(el)}`
    if (!cache.has(key)) cache.set(key, cast(center, [Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), Math.cos(az * deg) * Math.cos(el * deg)], 0.3) || 0.1 * t.head)
    return cache.get(key)
  }
  const at = (az, el, out = 0) => add(center, [Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), Math.cos(az * deg) * Math.cos(el * deg)], radius(az, el) + out)
  return { center, at, out: (az, el) => unit(sub(at(az, el, 0.1), center)) }
}
/** Touca de base; `low(az)` diz até onde o cabelo desce em cada lado. */
export function cap(s, low, color, dark, out = 0.014) {
  const sides = 24
  const rings = Array.from({ length: 8 }, (_, r) => Array.from({ length: sides }, (_, i) => {
    const az = ((i / sides) * 360 + 180) % 360 - 180
    const k = r / 7
    return s.at(az, low(az) + (86 - low(az)) * k, out * (0.55 + 0.45 * Math.sin(k * Math.PI)))
  }))
  return loft('touca', 'cabeca', rings, (r, i) => ((r + i) % 6 === 0 ? dark : color), { end: true })
}
/** Mecha pelo couro cabeludo: cada ponto é [az, el, afastamento]. */
export const strand = (s, points, width, color, thick = 0.018) => {
  const path = points.map(([az, el, out]) => s.at(az, el, out))
  const [az, el] = points[Math.floor(points.length / 2)]
  return lock('mecha', path, width * s.scale, thick * s.scale, s.out(az, el), color)
}

function hairMale(t, color, light, dark, { back = 0, spikes = 1 } = {}) {
  const s = { ...scalp(t), scale: t.head }
  const m = (points, width, tone = color, thick) => strand(s, points, width, tone, thick)
  const pieces = [cap(s, (az) => { const a = Math.abs(az); return a < 50 ? 44 : a < 80 ? 44 - (a - 50) * 0.9 : a < 115 ? 17 - (a - 80) * 1.2 : -25 - (a - 115) * 0.3 }, color, dark, 0.02)]
  // Franja solta: nasce no redemoinho, sobe da testa e cai em pontas entre os olhos.
  for (const [az, end, w, tone] of [[-60, -14, 0.03, color], [-43, 0, 0.036, color], [-26, 6, 0.034, light], [-9, -4, 0.036, color], [7, 8, 0.03, color], [22, 3, 0.036, light], [40, 1, 0.034, color], [58, -14, 0.03, color]])
    pieces.push(m([[az * 0.5 + 10, 74, 0.02], [az * 0.85 + 5, 55, 0.05], [az, 34, 0.05], [az * 1.04 - 4, end + 12, 0.032], [az * 1.02 - 8, end, 0.014]], w, tone))
  // Laterais na frente das orelhas e por cima delas.
  for (const side of [-1, 1]) for (const [az, end, w, tone] of [[72, -30, 0.026, color], [88, -6, 0.034, dark], [104, -14, 0.036, color], [122, -34, 0.036, color]])
    pieces.push(m([[side * az * 0.8, 62, 0.018], [side * az, 38, 0.044], [side * (az + 3), 12, 0.036], [side * (az + 8), end, 0.026]], w, tone))
  // Nuca em pontas viradas para fora.
  for (const [az, w, out, tone] of [[138, 0.036, 0.034, color], [153, 0.036, 0.05, dark], [168, 0.038, 0.036, color], [-176, 0.038, 0.052, light], [-162, 0.038, 0.036, color], [-150, 0.036, 0.05, dark], [-136, 0.036, 0.034, color]])
    pieces.push(m([[az, 45, 0.024], [az, 15, 0.044], [az, -18, 0.034], [az, -42, 0.02], [az, -56, out]], w, tone))
  if (back) for (const [az, w, reach, tone] of [[125, 0.034, 0.8, color], [145, 0.042, 0.95, dark], [165, 0.046, 1, color], [180, 0.046, 1.05, light], [-165, 0.046, 1, color], [-145, 0.042, 0.95, dark], [-125, 0.034, 0.8, color]]) {
    const nape = s.at(az, -10, 0.04)
    pieces.push(lock('longa', [s.at(az, 30, 0.036), nape, add(nape, [Math.sin(az * deg) * 0.03, -back * 0.5 * reach, -0.05]), add(nape, [Math.sin(az * deg) * 0.02, -back * reach, -0.035])], w * t.head, 0.022 * t.head, s.out(az, 0), tone))
  }
  // Topo volumoso, varrido para trás e para os lados.
  if (spikes > 0.05) for (const [az, el, w, lift, tone] of [[-35, 62, 0.044, 0.04, color], [30, 64, 0.044, 0.045, light], [0, 78, 0.05, 0.055, color], [-85, 60, 0.046, 0.04, color], [85, 60, 0.046, 0.04, color], [-130, 58, 0.05, 0.045, light], [130, 58, 0.05, 0.045, color], [180, 64, 0.052, 0.055, color], [175, 34, 0.05, 0.045, light], [-145, 34, 0.046, 0.04, color], [145, 32, 0.046, 0.04, color], [-108, 34, 0.042, 0.032, color], [108, 34, 0.042, 0.032, dark]]) {
    const root = s.at(az, el, 0.002)
    const out = s.out(az, el)
    const back = [Math.sin(az * deg) * 0.9, 0.05 + el / 300, Math.cos(az * deg) * 0.35 - 0.75]
    const middle = add(add(root, out, lift * s.scale * spikes), unit(back), 0.03 * s.scale)
    const tip = add(add(middle, unit(back), 0.075 * s.scale), out, 0.012 * s.scale)
    pieces.push(lock('ponta', [root, middle, tip], w * s.scale, 0.03 * s.scale, out, tone))
  }
  return join('cabelo', 'cabeca', pieces)
}

function hairPonytail(t, color, light, dark, tie, { long = 0.5, side = 0 } = {}) {
  const s = { ...scalp(t), scale: t.head }
  const m = (points, width, tone = color, thick) => strand(s, points, width, tone, thick)
  const pieces = [cap(s, (az) => { const a = Math.abs(az); return a < 50 ? 44 : a < 80 ? 44 - (a - 50) * 0.9 : a < 115 ? 17 - (a - 80) * 1.2 : -25 - (a - 115) * 0.4 }, color, dark, 0.02)]
  for (const [az, end, w, tone] of [[-46, -6, 0.036, color], [-28, 2, 0.036, light], [-10, -2, 0.036, color], [8, 3, 0.036, color], [26, 0, 0.036, light], [45, -6, 0.036, color]])
    pieces.push(m([[az * 0.45, 76, 0.02], [az * 0.8, 56, 0.044], [az, 34, 0.044], [az * 1.05, end + 12, 0.03], [az * 1.02, end, 0.014]], w, tone))
  // Mechas compridas emoldurando o rosto.
  for (const d of [-1, 1]) for (const [az, drop, w, tone] of [[64, 0.17, 0.028, color], [78, 0.1, 0.03, dark]]) {
    const cheek = s.at(d * az, 0, 0.026)
    pieces.push(lock('mecha', [s.at(d * az * 0.7, 66, 0.02), s.at(d * az, 34, 0.042), cheek, add(cheek, [d * 0.012, -drop * 0.6, 0.012]), add(cheek, [-d * 0.006, -drop, 0.018])], w * t.head, 0.016 * t.head, s.out(d * az, 10), tone))
  }
  for (const d of [-1, 1]) for (const [az, w] of [[100, 0.036], [122, 0.036], [146, 0.036], [168, 0.032]]) pieces.push(m([[d * az, -14 - az * 0.12, 0.012], [d * az, 14, 0.034], [d * (az + 8), 34, 0.034], [180, 46, 0.03]], w))
  // Rabo de cavalo preso no alto, caindo em arco.
  const root = s.at(180 + side, 48, 0.02)
  const h = t.head
  pieces.push(box('laco', 'cabeca', add(root, [0, 0.01, -0.012]), [0.075 * h, 0.05 * h, 0.06 * h], tie))
  for (const [x, w, reach, tone] of [[0, 0.06, 1, color], [-0.045, 0.045, 0.86, light], [0.045, 0.045, 0.9, dark], [-0.02, 0.04, 1.08, dark], [0.025, 0.04, 1.02, color]])
    pieces.push(lock('rabo', [root, add(root, [x * 0.7, 0.05 * h, -0.07 * h]), add(root, [x * 1.4, 0, -0.14 * h]), add(root, [x * 1.7, -long * 0.45 * reach, -0.14 * h]), add(root, [x * 1.2, -long * reach, -0.09 * h])], w * h, 0.032 * h, [0, 0.35, -1], tone))
  return join('cabelo', 'cabeca', pieces)
}

/** Peças esculpidas no sculta (arte/personagens/goblin-sculta), presas ao rig humano. */
const SCULPTED = JSON.parse(readFileSync(new URL('./goblin-partes.json', import.meta.url), 'utf8'))
const sculpted = (part, [x, y, z], group) => ({ name: part.name === 'hair' ? 'cabelo' : TRAITS.includes(part.name) ? `traco_${part.name}` : part.name, group, vertices: part.vertices.map(([a, b, c]) => [x + a, y + b, z + c]), faces: part.faces.map((v) => ({ v, color: part.color })) })
const LIMB = ['foot', 'hand']
const TRAITS = ['inner', 'white', 'iris', 'pupil', 'shine', 'lid', 'brow', 'lip', 'tusk']
const goblinHead = (t) => SCULPTED.filter((part) => !LIMB.includes(part.name)).map((part) => sculpted(part, add(t.b.Head, [0, -0.03, 0]), 'cabeca'))

/** Detalhes da referência: botões e costuras do colete, amarração, remendo, faixa, ferramentas, tachas e dobras de manga. */
function goblinDetails(t) {
  const { b, body } = t
  const hip = b.Hips[1], neck = b.Neck[1]
  const cast = probe(body, ['Chest', 'Spine', 'Hips', 'Neck'])
  /** Ponto à frente do tronco, por fora da roupa. */
  const front = (x, y, out = 0.052) => [x, y, b.Hips[2] + (cast([x, y, b.Hips[2]], [0, 0, 1], 0.4) || 0.1) + out]
  const back = (x, y, out = 0.055) => [x, y, b.Hips[2] - (cast([x, y, b.Hips[2]], [0, 0, -1], 0.4) || 0.1) - out]
  const mid = mix(b.Spine, b.Neck, 0.3)[1]
  const stitch = '#c9a96a', leather = '#6a452e'
  const lace = (dy, side) => lock('cadarco', [front(-0.028 * side, neck - 0.1 - dy), front(0.028 * side, neck - 0.14 - dy)], 0.007, 0.006, [0, 0, 1], '#e3d3ac')
  const roll = loft('dobra', '', arm(t, 0.45, 0.57, 4, (k) => 0.036 + 0.012 * Math.sin(k * Math.PI)), '#d8c39a', { start: true, end: true })
  const hem = loft('barra_calca', '', leg(t, b.LeftLowerLeg[1] * 0.6, b.LeftLowerLeg[1] * 0.8, 4, (k) => 0.032 + 0.012 * Math.sin(k * Math.PI)), '#5a4232', { start: true, end: true })
  const wx = 0.15, wz = front(0.13, hip, 0.06)[2]
  return [
    join('traco_amarracao', 'tronco', [lace(0, 1), lace(0, -1), lace(0.045, 1), lace(0.045, -1)]),
    join('presilhas', 'tronco', [-1, 1].flatMap((d) => [0, 0.075].flatMap((dy) => [box('tira', '', front(d * 0.085, mid + dy, 0.046), [0.06, 0.03, 0.022], leather), box('pino', '', front(d * 0.064, mid + dy, 0.059), [0.012, 0.018, 0.008], '#c9a15a')]))),
    join('traco_costura', 'tronco', Array.from({ length: 6 }, (_, i) => box('ponto', '', back(-0.1 + i * 0.04, mid - 0.04), [0.022, 0.008, 0.006], stitch))),
    join('traco_remendo', 'quadril', [box('pano', '', front(-0.085, hip - 0.13, 0.07), [0.07, 0.07, 0.022], '#6b4329'), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => box('ponto', '', front(-0.085 + i * 0.03, hip - 0.13 + j * 0.026, 0.083), [0.012, 0.006, 0.006], stitch)))]),
    join('faixa', 'quadril', [box('no', '', front(0.045, hip + 0.015, 0.075), [0.055, 0.055, 0.035], '#dcc59c'),
      ...[[0.03, 0.17], [0.075, 0.13]].map(([x, long]) => lock('ponta', [front(0.045, hip, 0.082), front(x, hip - long * 0.6, 0.09), front(x + 0.005, hip - long, 0.092)], 0.022, 0.008, [0, 0, 1], '#cfb68a'))]),
    join('ferramentas', 'quadril', [
      box('chave', '', [wx, hip + 0.02, wz], [0.017, 0.1, 0.012], '#aeb6bd'),
      box('cabeca', '', [wx, hip + 0.072, wz], [0.04, 0.02, 0.015], '#aeb6bd'),
      ...[-1, 1].map((d) => box('boca', '', [wx + d * 0.014, hip + 0.09, wz], [0.013, 0.03, 0.015], '#aeb6bd')),
      smoothed(box('cabo', '', [wx + 0.05, hip + 0.02, wz], [0.032, 0.1, 0.032], '#b8743a')),
      box('bolsa', '', [wx + 0.022, hip - 0.065, wz], [0.105, 0.095, 0.06], '#70462c'),
      ...[-1, 1].map((d) => lock('xis', [[wx + 0.002, hip - 0.065 + d * 0.022, wz + 0.033], [wx + 0.042, hip - 0.065 - d * 0.022, wz + 0.033]], 0.006, 0.004, [0, 0, 1], stitch)),
    ]),
    join('tachas', 'roupa', [0.05, 0.09].map((dy, i) => box('tacha', '', add(b.LeftUpperArm, [0.035 + 0.02 * i, 0.055 - dy, 0.085]), [0.022, 0.022, 0.016], '#c9a15a'))),
    join('dobras', 'roupa', [roll, hem].map(smoothed).flatMap((piece) => [piece, mirror(piece)])),
  ]
}

function goblinVest(t) {
  const rings = around(t.body, TORSO, t.spine(t.b.Hips[1] + 0.025, t.b.Neck[1] - 0.025, 10), { sides: 24, ease: () => 0.038 })
  const vest = loft('colete_aberto', '', rings, (r, s) => '#384937')
  vest.faces = vest.faces.filter((_, i) => { const s = i % 24; return s > 1 && s < 22 })
  return join('colete', 'tronco', [thicken(vest, 0.006)])
}

/** Pele construída em malhas novas; o corpo humano serve só para medir ossos e pesos. */
function goblinBody(t) {
  const green = '#96b95b'
  const { b, body } = t
  const torso = loft('tronco', '', around(body, TORSO, t.spine(b.Hips[1] - 0.065, b.Neck[1] + 0.045, 10), { sides: 16, ease: () => -0.004 }), green, { start: true, end: true })
  const oneArm = loft('braco', '', arm(t, 0, 1, 12, () => -0.003, 12), green, { start: true, end: true })
  const limb = smoothed(oneArm)
  const [foot, hand] = LIMB.map((name) => SCULPTED.find((part) => part.name === name))
  const oneLeg = loft('perna', '', leg(t, 0.09, b.LeftUpperLeg[1] + 0.02, 11, (k) => 0.003 * (1 - k), 12), green, { start: true, end: true })
  const calf = smoothed(oneLeg)
  const shoe = sculpted(foot, [b.LeftFoot[0], 0, b.LeftFoot[2]], '')
  const palm = sculpted(hand, b.LeftHand, '')
  return join('pele_goblin', 'roupa', [smoothed(torso), ...[limb, palm, calf, shoe].flatMap((piece) => [piece, mirror(piece)])])
}

const C = { cream: '#f3e8d2', creamDark: '#dcc9a8', teal: '#2f7680', tealDark: '#245a66', gold: '#dcae4c', red: '#bf4a3c', redDark: '#98372f', leather: '#7d4c2e', leatherDark: '#573420', leatherLight: '#a9713f', metal: '#c3ccd6', cloth: '#4b4553', clothDark: '#3b3643' }

/** Avental sobre uma túnica: `skirt` são as medidas da saia de baixo; `reach` é quanto dela ele cobre. */
function apron(t, color, dark, { skirt, reach = 0.8, bib = 0.6 }) {
  const { b, body } = t
  const sides = 24
  const flare = skirt.flare * reach ** 0.8
  const low = skirtRings(t, { length: skirt.length * reach, flare, sides, extra: 0.034 })
  const chest = around(body, TORSO, t.spine(b.Hips[1] + 0.06, mix(b.Spine, b.Neck, bib)[1], 5), { sides, ease: () => 0.052 })
  const rings = [...low, ...chest]
  const open = rings.map((ring, r) => { const half = r > 9 ? 3 : r > 7 ? 3.6 : 5; return Array.from({ length: 11 }, (_, i) => { const at = ((i - 5) / 5) * half; const lo = Math.floor(at); return mix(ring[(lo + sides) % sides], ring[(lo + 1 + sides) % sides], at - lo) }) })
  return join('avental', 'roupa', [
    thicken(loft('pano', '', open, (r, i) => (r === 0 || i === 0 || i === 9 ? dark : color), { closed: false }), 0.006),
    box('bolso', '', add(open[4][5], [0, 0, 0.008]), [0.12, 0.07, 0.012], dark),
  ])
}
function cape(t, color, trim, { length = 0.85, wide = 0.2 } = {}) {
  const { b } = t
  const rows = Array.from({ length: 10 }, (_, i) => {
    const k = 1 - i / 9
    return Array.from({ length: 13 }, (_, j) => {
      const u = (j - 6) / 6
      const w = wide * (0.86 + 0.5 * k)
      return add(b.Neck, [-u * w, -0.035 - 0.03 * u * u - length * k, -0.135 - 0.07 * Math.sin(k * 1.8) + 0.1 * u * u * (1 - 0.5 * k) + 0.014 * k * Math.cos(j * 2.1)])
    })
  })
  return { ...thicken(loft('capa', 'tronco', rows, (r, j) => (r === 0 ? trim : j % 4 === 3 ? trim === color ? color : shadeOf(color) : color), { closed: false }), 0.007), name: 'capa', group: 'tronco' }
}
const shadeOf = (hex) => `#${[1, 3, 5].map((k) => Math.round(parseInt(hex.slice(k, k + 2), 16) * 0.8).toString(16).padStart(2, '0')).join('')}`
/** Barba e bigode em mechas a partir do queixo. */
function beard(t, color, light, long, width = 1) {
  const s = scalp(t)
  const h = t.head
  const pieces = []
  for (const [az, reach, w, tone] of [[0, 1, 0.04, color], [-22, 0.92, 0.036, light], [22, 0.92, 0.036, color], [-44, 0.7, 0.032, color], [44, 0.7, 0.032, light], [-66, 0.4, 0.026, color], [66, 0.4, 0.026, color]]) {
    const root = s.at(az, -60 + Math.abs(az) * 0.12, 0.002)
    pieces.push(lock('barba', [root, add(root, [Math.sin(az * deg) * 0.012, -long * 0.35 * reach, 0.03]), add(root, [-Math.sin(az * deg) * 0.02, -long * reach, 0.032])], w * h * width, 0.024 * h, s.out(az, -30), tone))
  }
  for (const d of [-1, 1]) {
    const lip = s.at(d * 3, -43, 0.004)
    pieces.push(lock('bigode', [lip, add(lip, [d * 0.03, -0.004, 0.006]), add(lip, [d * 0.055, -0.03, -0.01])], 0.013 * h, 0.012 * h, [0, 0, 1], light))
  }
  return join('barba', 'cabeca', pieces)
}

/** Capacete de minerador: cúpula, aba e lampião na testa. */
function helmet(t, color, dark, light) {
  const s = scalp(t)
  const h = t.head
  const ring = (el, out) => Array.from({ length: 24 }, (_, i) => { const az = ((i / 24) * 360 + 180) % 360 - 180; return s.at(az, el + 10 * Math.cos(az * deg), out) })
  const lamp = s.at(0, 50, 0.085 * h)
  return join('capacete', 'cabeca', [
    cap(s, (az) => 26 + 10 * Math.cos(az * deg), color, color, 0.085 * h),
    loft('aba', '', [ring(24, 0.05 * h), ring(22, 0.1 * h), ring(26, 0.102 * h), ring(29, 0.052 * h)], dark),
    box('suporte', '', add(lamp, [0, 0, -0.012]), [0.075 * h, 0.075 * h, 0.03 * h], dark),
    box('luz', '', add(lamp, [0, 0, 0.012]), [0.05 * h, 0.05 * h, 0.02 * h], light),
  ])
}

/** Capuz: casca aberta no rosto, com a ponta caída para trás. */
function hood(t, color, dark) {
  const s = scalp(t)
  const h = t.head
  const low = (az) => { const a = Math.abs(az); return a < 42 ? 52 - a * 0.25 : a < 78 ? 41.5 - (a - 42) * 2.7 : -56 }
  const shell = thicken(cap(s, low, color, dark, 0.075 * h), 0.012)
  const rim = lock('aba', [-74, -56, -40, -20, 0, 20, 40, 56, 74].map((az) => s.at(az, low(az) + 3, 0.062 * h)), 0.022 * h, 0.022 * h, [0, 0.3, 1], dark)
  const tail = lock('ponta', [s.at(180, 62, 0.04 * h), s.at(180, 34, 0.13 * h), s.at(180, 0, 0.12 * h), s.at(180, -26, 0.05 * h)], 0.11 * h, 0.05 * h, [0, 0, -1], color)
  return join('capuz', 'cabeca', [shell, rim, tail])
}

const size = (x, y = x, z = x) => ({ size: [x, y, z] })
const both = (name, value) => ({ [`Left${name}`]: value, [`Right${name}`]: value })
export const MALE = { Head: size(1.13) }
export const FEMALE = {
  Head: size(1.12), Neck: size(0.82, 0.94, 0.82), Chest: size(0.84, 0.94, 0.88), Spine: size(0.8, 0.96, 0.84), Hips: size(1.0, 0.96, 1),
  ...both('Shoulder', size(0.86, 0.9, 0.84)), ...both('UpperArm', size(0.84, 0.94, 0.76)), ...both('LowerArm', size(0.88, 0.94, 0.8)), ...both('Hand', size(0.86)),
  ...both('UpperLeg', size(0.95, 0.96, 0.96)), ...both('LowerLeg', size(0.88, 0.96, 0.88)), ...both('Foot', size(0.86)), ...both('Toes', size(0.86)),
}
export const GOBLIN = {
  Head: size(1.34, 1.08, 1.2), Neck: size(0.84, 0.5, 0.84), Chest: size(0.82, 0.66, 0.92), Spine: size(0.9, 0.62, 1.04), Hips: size(0.9, 0.62, 1),
  ...both('Shoulder', size(0.82, 0.7, 0.85)), ...both('UpperArm', size(0.84, 0.74, 0.86)), ...both('LowerArm', size(0.92, 0.76, 0.94)), ...both('Hand', size(1.12)),
  ...both('UpperLeg', size(0.86, 0.5, 0.86)), ...both('LowerLeg', size(0.92, 0.52, 0.92)), ...both('Foot', size(1.12, 0.9, 1.12)), ...both('Toes', size(1.12, 0.9, 1.12)),
}

/** Padre Tomás: hábito remendado (NPC) e a armadura da Vigília que ele esconde sob o altar. */
const priestShape = { ...MALE, Chest: size(0.97, 1.02, 0.97), ...both('UpperArm', size(0.96, 1, 0.92)), ...both('LowerArm', size(0.96, 1, 0.92)) }
/** Cabeça própria do Padre Tomás: rosto velho e anguloso. `frown` > 0 fecha o cenho (versão de armadura). */
function priestFace(t, frown) {
  const [cx, cy, cz] = t.b.Head
  const SKIN = '#f7d3bb', SHADE = '#e3b29a', LINE = '#bd8874', BROW = '#77787d'
  // [altura, meia largura, frente, fundo]: maçãs altas, faces encovadas, queixo quadrado.
  const R = [[-0.052, 0.032, 0.09, 0.02], [-0.035, 0.056, 0.11, 0.055], [-0.005, 0.072, 0.114, 0.08], [0.03, 0.088, 0.114, 0.105], [0.065, 0.114, 0.118, 0.122], [0.1, 0.114, 0.114, 0.132], [0.14, 0.108, 0.118, 0.133], [0.18, 0.105, 0.112, 0.128], [0.215, 0.092, 0.094, 0.11], [0.245, 0.062, 0.062, 0.075], [0.26, 0.012, 0.015, 0.015]]
  const sides = 32
  const rings = R.map(([y, rx, zf, zb]) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
    return [cx + rx * Math.sign(s) * Math.abs(s) ** 0.85, cy + y, cz + (c > 0 ? zf * c ** 0.6 : zb * c)]
  }))
  /** Ponto na superfície da frente, para assentar os traços. */
  const on = (x, y, out = 0) => {
    const k = Math.max(1, R.findIndex((r) => r[0] >= y))
    const [a, b] = [R[k - 1], R[k]]
    const [rx, zf] = [1, 2].map((i) => mix([a[i]], [b[i]], (y - a[0]) / (b[0] - a[0]))[0])
    const side = Math.min(1, Math.abs(x) / rx) ** (1 / 0.85)
    return [cx + x, cy + y, cz + zf * Math.sqrt(1 - side * side) ** 0.6 + out]
  }
  const line = (name, points, w, color, out = 0.002) => lock(name, points.map(([x, y]) => on(x, y, out)), w, 0.0025, [0, 0, 1], color)
  const disc = (name, x, y, rx, ry, out, color) => loft(name, '', [0, 0.004].map((d, r) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; const k = r ? 0.7 : 1; return on(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, out + d) })), color, { start: true, end: true })
  const half = (d) => [
    disc('branco', d * 0.047, 0.094, 0.022, 0.0115, 0.001, '#f2ece4'),
    disc('iris', d * 0.045, 0.093, 0.01, 0.0105, 0.005, '#7a4a28'),
    disc('pupila', d * 0.045, 0.093, 0.0045, 0.0055, 0.009, '#24160f'),
    box('brilho', '', on(d * 0.042, 0.098, 0.016), [0.004, 0.004, 0.002], '#ffffff'),
    line('palpebra', [[d * 0.022, 0.1], [d * 0.046, 0.108], [d * 0.07, 0.098]], 0.0048, '#4a3128', 0.012),
    line('vinco_olho', [[d * 0.028, 0.116], [d * 0.05, 0.12], [d * 0.072, 0.11]], 0.0022, LINE),
    line('bolsa', [[d * 0.028, 0.077], [d * 0.048, 0.072], [d * 0.068, 0.08]], 0.0024, LINE),
    lock('sobrancelha', [on(d * 0.014, 0.128 - frown, 0.012), on(d * 0.048, 0.136, 0.012), on(d * 0.082, 0.122 + frown * 0.4, 0.008)], 0.009, 0.006, [0, 0, 1], BROW),
    line('pe_de_galinha', [[d * 0.077, 0.096], [d * 0.095, 0.103]], 0.0018, LINE),
    line('pe_de_galinha2', [[d * 0.077, 0.087], [d * 0.095, 0.08]], 0.0018, LINE),
    line('sulco', [[d * 0.022, 0.056], [d * 0.04, 0.035], [d * 0.047, 0.012]], 0.0028, LINE),
    line('face_encovada', [[d * 0.082, 0.064], [d * 0.066, 0.035], [d * 0.05, 0.002]], 0.004, SHADE),
    loft('orelha', '', [[0.05, 0.008, 0.012], [0.075, 0.014, 0.022], [0.108, 0.017, 0.026], [0.124, 0.008, 0.014]].map(([y, rx, rz]) => ellipse(cx + d * 0.116, cy + y, cz - 0.01, rx, rz, 8)), SKIN, { start: true, end: true }),
  ]
  const nose = loft('nariz', '', [[0.052, 0.012, 0.004], [0.06, 0.019, 0.024], [0.075, 0.011, 0.02], [0.1, 0.008, 0.01], [0.122, 0.009, 0.002]].map(([y, w, h]) =>
    [on(0, y, h), on(-w, y, -0.003), on(0, y, -0.012), on(w, y, -0.003)]), (r, s) => (r === 0 ? SHADE : SKIN), { start: true, end: true })
  const all = [
    loft('cabeca_propria', '', rings, SKIN, { start: true, end: true }),
    ...half(-1), ...half(1), nose,
    // Barba curta assentada no queixo e na mandíbula, com o bigode caído.
    ...[[0, -0.105, 0.03], [-0.026, -0.092, 0.026], [0.026, -0.092, 0.026], [-0.05, -0.068, 0.022], [0.05, -0.068, 0.022]].map(([x, tip, w], i) =>
      lock('barba', [on(x * 0.8, -0.006, -0.002), on(x, -0.04, 0.008), [cx + x * 0.8, cy + tip, cz + 0.105]], w, 0.016, [0, 0, 1], i % 2 ? '#bcbdc0' : '#9a9b9f')),
    ...[-1, 1].flatMap((d) => [
      lock('costeleta', [on(d * 0.1, 0.07, -0.002), on(d * 0.078, 0.01, 0.002), on(d * 0.048, -0.028, 0.004), on(d * 0.01, -0.038, 0.006)], 0.016, 0.009, [d, 0, 1], '#8f9094'),
      lock('bigode', [on(d * 0.002, 0.032, 0.012), on(d * 0.032, 0.026, 0.012), on(d * 0.052, -0.004, 0.006)], 0.011, 0.008, [0, 0, 1], '#bcbdc0'),
    ]),
    line('testa', [[-0.05, 0.163], [0, 0.168], [0.05, 0.162]], 0.0022, LINE),
    line('testa2', [[-0.038, 0.182], [0.002, 0.186], [0.04, 0.183]], 0.0018, LINE),
    line('boca', [[-0.028, 0.014], [0, 0.019], [0.028, 0.014]], 0.0032, '#9a5a52', 0.004),
  ]
  // Volumes ganham contorno no jogo; traços finos, não.
  const solid = (piece) => ['cabeca_propria', 'orelha', 'nariz', 'barba', 'costeleta', 'bigode'].includes(piece.name)
  return [join('rosto', 'cabeca', all.filter(solid)), join('traco_rosto', 'cabeca', all.filter((piece) => !solid(piece)))]
}
const priestHead = (t, frown = 0) => [
  ...priestFace(t, frown),
  hairMale(t, '#8f9094', '#b4b5b8', '#6c6d72', { back: 0.16, spikes: 0 }),
]
const ellipse = (x, y, z, rx, rz, sides = 24) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return [x + Math.sin(a) * rx, y, z + Math.cos(a) * rz] })
/** Relicário em losango no peito, com o cordão. */
function reliquary(t, z) {
  const y = t.b.Chest[1] + 0.045
  const cord = (side) => lock('cordao', [[side * 0.08, t.b.Neck[1] + 0.01, z - 0.07], [side * 0.05, y + 0.14, z - 0.005], [0, y + 0.055, z]], 0.007, 0.005, [0, 0, 1], '#4a3526')
  return join('relicario', 'tronco', [cord(-1), cord(1),
    loft('ouro', '', [ellipse(0, y - 0.065, z, 0.014, 0.01, 8), ellipse(0, y - 0.035, z, 0.04, 0.018, 8), ellipse(0, y + 0.03, z, 0.04, 0.018, 8), ellipse(0, y + 0.06, z, 0.016, 0.01, 8)], '#d9ad45', { start: true, end: true }),
    box('brilho', '', [0, y, z + 0.018], [0.012, 0.055, 0.008], '#fff0a8'), box('brilho2', '', [0, y, z + 0.018], [0.045, 0.012, 0.008], '#fff0a8'),
  ])
}
function habit(t) {
  const hip = t.b.Hips[1]
  const mantle = loft('pelerine', '', [[1.245, 0.325, 0.188], [1.34, 0.31, 0.18], [1.43, 0.265, 0.158], [1.48, 0.17, 0.13], [1.525, 0.09, 0.095]].map(([y, rx, rz]) => ellipse(0, y, -0.02, rx, rz)), (r, s) => (r === 0 ? '#c9bca2' : s % 6 === 3 ? '#d8cdb6' : '#e6ddc8'))
  const cord = (x, long) => [lock('corda', [[x, hip + 0.03, 0.17], [x * 1.1, hip - long * 0.5, 0.215], [x * 1.15, hip - long, 0.235]], 0.014, 0.014, [0, 0, 1], '#bda173'), box('borla', '', [x * 1.15, hip - long - 0.04, 0.237], [0.04, 0.085, 0.032], '#a98c5e')]
  const beads = Array.from({ length: 12 }, (_, i) => box('conta', '', [0.1 + 0.018 * Math.sin((i / 11) * Math.PI), hip - i * 0.028, 0.17 + 0.045 * Math.min(1, i / 8)], [0.022, 0.022, 0.022], '#6e2f28'))
  return [
    join('pelerine', 'roupa', [thicken(mantle, 0.008), box('remendo', '', [0.17, 1.36, 0.14], [0.07, 0.06, 0.02], '#b3a283')]),
    lock('capuz_caido', [[-0.14, 1.47, -0.14], [0, 1.4, -0.22], [0.14, 1.47, -0.14]], 0.06, 0.045, [0, 0, -1], '#d8cdb6', 'tronco'),
    join('cordas', 'quadril', [...cord(0.015, 0.32), ...cord(0.065, 0.42)]),
    join('terco', 'quadril', [...beads, box('cruz_v', '', [0.1, hip - 0.385, 0.22], [0.018, 0.085, 0.012], '#c9a24e'), box('cruz_h', '', [0.1, hip - 0.37, 0.221], [0.052, 0.018, 0.012], '#c9a24e')]),
    join('remendo_saia', 'quadril', [box('pano', '', [0.13, hip - 0.55, 0.235], [0.09, 0.12, 0.012], '#6f5a45')]),
  ]
}
const STEEL = '#c3ccd6', STEEL_DARK = '#8f9aa8', GOLD = '#d9ad45'
function vigilArmor(t) {
  const { b } = t
  const hip = b.Hips[1]
  const limb = (name, rings, color, edge) => { const one = loft(name, '', rings, (r) => (r === 0 ? edge : color)); return join(name, 'roupa', [one, mirror(one)]) }
  const shoulder = pauldron(t, STEEL, GOLD)
  const panel = (name, z, group) => join(name, group, [thicken(loft('pano', '', Array.from({ length: 7 }, (_, i) => {
    const k = 1 - i / 6
    const w = 0.085 + 0.045 * k
    return [-w, -w / 2, 0, w / 2, w].map((x) => [x, hip - 0.56 * k - (x === 0 ? 0.05 * k : 0), z + 0.055 * k])
  }), (r, s) => (r === 0 || s === 0 || s === 3 ? '#8e2f38' : '#e8dfcc'), { closed: false }), 0.008)])
  const x = b.LeftHand[0] + 0.07, y = b.LeftHand[1] - 0.02, z = 0.13
  const outline = [[0, 0.34], [-0.19, 0.29], [-0.18, 0], [-0.1, -0.23], [0, -0.34], [0.1, -0.23], [0.18, 0], [0.19, 0.29]]
  const face = (k, dz) => outline.map(([dx, dy]) => [x + dx * k, y + dy * k, z + dz])
  const rays = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; const p = (r) => [x + Math.sin(a) * r, y + 0.04 + Math.cos(a) * r, z + 0.05]; return lock('raio', [p(0.085), p(i % 2 ? 0.13 : 0.17)], 0.012, 0.006, [0, 0, 1], GOLD) })
  const shield = join('escudo', 'escudo', [
    loft('placa', '', [face(1, -0.025), face(1, 0.012), face(0.86, 0.024), face(0.05, 0.048)], (r) => (r < 2 ? GOLD : STEEL), { start: true, end: true }),
    ...rays,
    loft('sino', '', [[-0.03, 0.062], [-0.012, 0.048], [0.05, 0.036], [0.085, 0.012]].map(([dy, rx]) => ellipse(x, y + dy, z + 0.055, rx, 0.022, 10)), GOLD, { start: true, end: true }),
    box('badalo', '', [x, y - 0.048, z + 0.058], [0.022, 0.028, 0.02], GOLD),
  ])
  const hx = -b.LeftHand[0], hy = b.LeftHand[1] - 0.06, hz = 0.07
  const along = (d) => [hx - d * 0.46, hy - d * 0.89, hz + d * 0.12]
  const sword = join('espada', 'espada', [
    lock('punho', [along(-0.11), along(0.04)], 0.02, 0.02, [0, 0, 1], '#6e2f28'),
    box('pomo', '', along(-0.13), [0.05, 0.05, 0.045], GOLD),
    lock('guarda', [[hx - 0.135, hy + 0.015, hz + 0.01], along(0.06), [hx + 0.045, hy - 0.11, hz + 0.01]], 0.022, 0.02, [0, 0, 1], GOLD),
    lock('lamina', [along(0.07), along(0.4), along(0.72), along(0.84)], 0.042, 0.009, [0, 0, 1], '#e4eaf2'),
    lock('vinco', [along(0.08), along(0.62)], 0.008, 0.012, [0, 0, 1], GOLD),
  ])
  return [
    limb('coxote', leg(t, 0.56, 0.78, 5, () => 0.032), STEEL, GOLD),
    limb('rebraco', arm(t, 0.52, 0.85, 5, () => 0.024), STEEL, STEEL_DARK),
    limb('manopla', arm(t, 0, 0.13, 3, () => 0.018), STEEL_DARK, GOLD),
    join('joelheiras', 'roupa', [-1, 1].map((s) => box('joelho', '', [s * b.LeftLowerLeg[0], b.LeftLowerLeg[1], b.LeftLowerLeg[2] + 0.1], [0.09, 0.11, 0.045], GOLD))),
    join('ombreiras', 'roupa', [shoulder, mirror(shoulder)]),
    panel('tabardo', 0.165, 'quadril'),
    shield, sword,
  ]
}

export const CHARACTERS = {
  tomas: {
    shape: priestShape, triangles: 7000, head: 1.13, replaceHead: true, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#3d3129', '#322821', { from: 0.2, loose: 0.01 }),
      boots(t, { top: 0.62, main: '#5a3d2a', cuff: '#70503a', sole: '#33241a' }),
      shirt(t, '#5f4a39', '#4c3b2e', { from: 0.1, loose: 0.034, cuff: '#4c3b2e' }),
      tunic(t, { main: '#5f4a39', dark: '#4c3b2e', trim: '#43342a', length: 0.8, flare: 0.1, vneck: 0.02, slit: 0 }),
      belt(t, { main: '#bda173', metal: '#a98c5e', wide: 0.045 }),
      ...habit(t),
      reliquary(t, 0.19),
      ...priestHead(t),
    ],
  },
  tomas_armadura: {
    shape: priestShape, triangles: 7000, head: 1.13, replaceHead: true, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#4a4f58', '#3b4048', { from: 0.3, loose: 0.01 }),
      boots(t, { top: 1.0, main: STEEL, cuff: GOLD, sole: STEEL_DARK }),
      shirt(t, '#565c66', '#454a53', { from: 0.08, loose: 0.02, cuff: STEEL_DARK }),
      tunic(t, { main: STEEL, dark: STEEL_DARK, trim: GOLD, length: 0.17, flare: 0.04, vneck: 0, slit: 0, ease: 0.034 }),
      belt(t, { main: '#6b432a', metal: GOLD, pouch: '#7d5a3c', wide: 0.065, ease: 0.05 }),
      cape(t, '#6d2b36', '#d8cdb6', { length: 1.18, wide: 0.29 }),
      ...vigilArmor(t),
      reliquary(t, 0.2),
      ...priestHead(t, 0.012),
    ],
  },
  samurai: {
    shape: MALE, triangles: 10500, head: 1.13, skin: 'personagem_base.webp',
    pieces: (t) => {
      const hip = t.b.Hips[1]
      const neck = t.b.Neck[1]
      const lapel = (side) => lock('gola', [[side * 0.11, neck - 0.025, 0.13], [side * 0.035, neck - 0.13, 0.17], [-side * 0.15, hip + 0.1, 0.18]], 0.034, 0.01, [0, 0, 1], side < 0 ? '#a3a39c' : '#777a75')
      const outerSleeve = loft('manga_haori', 'roupa', arm(t, 0.05, 1, 10, (k) => 0.035 + 0.075 * bell(k, 0.4, 0.42)), '#252828', { end: true })
      const sheath = lock('bainha', [[-0.26, hip + 0.015, 0.12], [-0.02, hip - 0.055, 0.14], [0.29, hip - 0.13, 0.07], [0.61, hip - 0.21, -0.04]], 0.027, 0.028, [0, 1, 0], '#151719')
      return [
        trousers(t, '#222527', '#171a1c', { from: 0.11, loose: 0.085 }),
        boots(t, { top: 0.38, main: '#292c2b', cuff: '#888479', sole: '#171919' }),
        shirt(t, '#a5a49c', '#74766f', { from: 0.2, loose: 0.06, cuff: '#82847e' }),
        tunic(t, { main: '#373a39', dark: '#292c2b', trim: '#303332', length: 0.51, flare: 0.17, vneck: 0.16, slit: 2 }),
        join('mangas_haori', 'roupa', [outerSleeve, { ...mirror(outerSleeve), faces: mirror(outerSleeve).faces.map((face) => ({ ...face, color: '#444746' })) }]),
        cape(t, '#202323', '#282b2b', { length: 0.66, wide: 0.3 }),
        join('golas', 'tronco', [lapel(-1), lapel(1)]),
        belt(t, { main: '#d3d0c4', metal: '#242627', wide: 0.09, y: 0.025 }),
        join('katana_embainhada', 'quadril', [sheath, box('punho', '', [-0.32, hip + 0.035, 0.12], [0.19, 0.042, 0.044], '#292929'), box('guarda', '', [-0.235, hip + 0.014, 0.12], [0.024, 0.11, 0.105], '#77756e')]),
        hairMale(t, '#181a1b', '#292c2d', '#0e1011', { spikes: 1.2 }),
      ]
    },
  },
  viajante: {
    shape: MALE, triangles: 11000, head: 1.13, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, C.cloth, C.clothDark, { from: 0.36, loose: 0.03 }),
      boots(t, { top: 0.86, main: C.leather, cuff: C.leatherLight, sole: C.leatherDark }),
      shirt(t, C.cream, C.creamDark, { from: 0.46, cuff: C.creamDark }),
      tunic(t, { main: C.teal, dark: C.tealDark, trim: C.gold }),
      belt(t, { main: C.leatherDark, metal: C.gold, pouch: C.leatherLight }),
      baldric(t, C.leather, C.gold),
      pauldron(t, C.leather, C.gold),
      bracers(t, C.leather, C.leatherLight),
      scarf(t, C.red, C.redDark),
      hairMale(t, '#5b3627', '#84523a', '#44271d'),
    ],
  },
  viajante_f: {
    shape: FEMALE, triangles: 11000, head: 1.12, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, C.cloth, C.clothDark, { from: 0.34, loose: 0.006 }),
      boots(t, { top: 1.02, main: C.leather, cuff: C.leatherLight, sole: C.leatherDark }),
      shirt(t, C.cream, C.creamDark, { from: 0.4, loose: 0.03, cuff: C.creamDark }),
      tunic(t, { main: C.teal, dark: C.tealDark, trim: C.gold, length: 0.25, flare: 0.115, vneck: 0.09 }),
      belt(t, { main: C.leather, metal: C.gold, pouch: C.leatherLight, wide: 0.085, y: 0.05 }),
      bracers(t, C.leather, C.leatherLight, 0.03, 0.32),
      scarf(t, C.red, C.redDark, { tail: 0.38, fat: 0.032 }),
      hairPonytail(t, '#34406b', '#5468a6', '#262f52', C.red),
    ],
  },
  goblin: {
    shape: GOBLIN, triangles: 10000, head: 1.2, skin: 'personagem_goblin.webp', replaceBody: true,
    pieces: (t) => [
      goblinBody(t),
      ...[
        trousers(t, '#4a382b', '#3f3025', { from: 0.21, loose: 0.05 }),
        shirt(t, '#b6803e', '#a87436', { from: 0.52, loose: 0.03, cuff: '#a87436' }),
        tunic(t, { main: '#b6803e', dark: '#ab7738', trim: '#a87436', length: 0.2, flare: 0.045, vneck: 0.05, slit: 0 }),
        goblinVest(t),
        belt(t, { main: '#d0b894', metal: '#d0b894', wide: 0.06 }),
        bracers(t, '#573b2b', '#6a4833', 0.06, 0.22),
        pauldron(t, '#654635', '#7d573d'),
        scarf(t, '#9f4438', '#933d32', { tail: 0.05, fat: 0.033 }),
      ].map(smoothed),
      ...goblinDetails(t),
      ...goblinHead(t),
    ],
  },
  mira: {
    shape: FEMALE, triangles: 7000, head: 1.12, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#6e4a3e', '#5a3b32', { from: 0.3, loose: 0.004 }),
      boots(t, { top: 0.7, main: C.leather, cuff: C.leatherLight, sole: C.leatherDark }),
      shirt(t, C.cream, C.creamDark, { from: 0.36, loose: 0.032, cuff: '#d98a4e' }),
      tunic(t, { main: '#cf7a45', dark: '#b06336', trim: C.cream, length: 0.52, flare: 0.17, vneck: 0.1, slit: 0 }),
      belt(t, { main: C.leather, metal: C.gold, wide: 0.05, y: 0.05 }),
      apron(t, '#fff5e2', '#e8d5b4', { skirt: { length: 0.52, flare: 0.17 }, bib: 0.42 }),
      hairPonytail(t, '#b5522f', '#d97a48', '#8f3d24', C.cream, { long: 0.34 }),
    ],
  },
  lyra: {
    shape: FEMALE, triangles: 7000, head: 1.12, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#5f4b3a', '#4b3a2d', { from: 0.34, loose: 0.004 }),
      boots(t, { top: 1.0, main: '#5d3f2c', cuff: '#7f5a3c', sole: '#3f2a1e' }),
      shirt(t, '#e8e0c0', '#cfc49c', { from: 0.3, loose: 0.018, cuff: '#cfc49c' }),
      tunic(t, { main: '#548f58', dark: '#417345', trim: '#e0cf92', length: 0.2, flare: 0.09, vneck: 0.08 }),
      belt(t, { main: '#5d3f2c', metal: '#c9b26a', pouch: '#7f5a3c', wide: 0.05, y: 0.03 }),
      baldric(t, '#5d3f2c', '#c9b26a'),
      bracers(t, '#5d3f2c', '#7f5a3c', 0.03, 0.4),
      cape(t, '#33664a', '#33664a', { length: 0.62, wide: 0.17 }),
      scarf(t, '#3f7a58', '#2f6046', { tail: 0.05, fat: 0.042 }),
      hairPonytail(t, '#e0b45c', '#f4d48a', '#b98c3e', '#548f58', { long: 0.42, side: 14 }),
    ],
  },
  borin: {
    shape: { ...MALE, Head: size(1.2), Hips: size(1.25, 0.88, 1.27), Spine: size(1.32, 0.9, 1.35), Chest: size(1.34, 0.94, 1.32), Neck: size(1.25, 0.8, 1.23), ...both('Shoulder', size(1.18, 0.94, 1.15)), ...both('UpperArm', size(1.24, 0.96, 1.36)), ...both('LowerArm', size(1.2, 0.96, 1.34)), ...both('Hand', size(1.16)), ...both('UpperLeg', size(1.18, 0.83, 1.2)), ...both('LowerLeg', size(1.14, 0.83, 1.16)), ...both('Foot', size(1.15)), ...both('Toes', size(1.15)) },
    triangles: 8500, head: 1.2, skin: 'personagem_base.webp',
    pieces: (t) => {
      const { b } = t
      const hip = b.Hips[1]
      const strap = (side) => lock('tira_avental', [[side * 0.16, b.Neck[1] - 0.09, 0.11], [side * 0.2, b.Chest[1] - 0.1, 0.17], [side * 0.2, hip + 0.11, 0.2]], 0.033, 0.014, [0, 0, 1], '#8d5a35')
      const braid = (side) => {
        const root = scalp(t).at(side * 26, -48, 0.035)
        return join('tranca', 'cabeca', [lock('barba_trancada', [root, add(root, [side * 0.012, -0.12, 0.024]), add(root, [side * 0.025, -0.29, 0.035])], 0.027, 0.027, [0, 0, 1], '#3e302a'), box('argola', '', add(root, [side * 0.025, -0.28, 0.035]), [0.045, 0.033, 0.04], '#b99352')])
      }
      return [
        trousers(t, '#332e2b', '#272320', { from: 0.24, loose: 0.05 }),
        boots(t, { top: 0.78, main: '#4a3327', cuff: '#694632', sole: '#251d1a' }),
        shirt(t, '#423934', '#302925', { from: 0.43, loose: 0.045, cuff: '#71635b' }),
        tunic(t, { main: '#423934', dark: '#302925', trim: '#302925', length: 0.3, flare: 0.06, vneck: 0.06 }),
        apron(t, '#9b6337', '#704624', { skirt: { length: 0.4, flare: 0.08 }, reach: 1.12, bib: 0.68 }),
        join('tiras_avental', 'tronco', [strap(-1), strap(1)]),
        belt(t, { main: '#432b21', metal: '#ad8c53', pouch: '#744b30', wide: 0.075 }),
        bracers(t, '#493128', '#826347', 0.02, 0.31),
        join('ferramentas', 'quadril', [lock('cabo_martelo', [[0.28, hip + 0.02, 0.13], [0.28, hip - 0.2, 0.14]], 0.018, 0.018, [0, 0, 1], '#63432d'), box('cabeca_martelo', '', [0.28, hip - 0.21, 0.14], [0.13, 0.055, 0.06], '#777875'), box('pano', '', [-0.28, hip - 0.2, 0.2], [0.14, 0.25, 0.018], '#c9bdab')]),
        hairMale(t, '#49372f', '#706058', '#2d2522', { back: 0.12, spikes: 0.04 }),
        join('coque', 'cabeca', [box('cabelo_preso', '', scalp(t).at(180, -32, 0.035), [0.105, 0.09, 0.105], '#49372f'), lock('rabo_curto', [scalp(t).at(180, -32, 0.035), add(scalp(t).at(180, -32, 0.035), [0, -0.055, -0.015]), add(scalp(t).at(180, -32, 0.035), [0, -0.09, -0.03])], 0.035, 0.024, [0, 0, -1], '#3a2d29')]),
        join('barba_cheia', 'cabeca', [lock('base', [scalp(t).at(0, -42, 0.026), add(scalp(t).at(0, -42, 0.026), [0, -0.13, 0.025]), add(scalp(t).at(0, -42, 0.026), [0, -0.27, 0.035])], 0.095, 0.046, [0, 0, 1], '#3d302a')]),
        beard(t, '#49372f', '#706058', 0.29, 1.7), braid(-1), braid(1),
      ]
    },
  },
  bento: {
    shape: { ...MALE, Hips: size(1.04, 0.94, 1.08), Spine: size(1.06, 0.92, 1.12), Chest: size(1.08, 0.95, 1.08), ...both('UpperArm', size(1.05, 0.97, 1.16)), ...both('LowerArm', size(1.06, 0.97, 1.18)), ...both('UpperLeg', size(1.04, 0.88, 1.06)), ...both('LowerLeg', size(1.04, 0.88, 1.06)) },
    triangles: 7000, head: 1.13, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#54616b', '#434e57', { from: 0.3, loose: 0.03 }),
      boots(t, { top: 0.8, main: '#4a3a30', cuff: '#6b5444', sole: '#2e241e' }),
      shirt(t, '#d9cba6', '#bba982', { from: 0.46, loose: 0.026, cuff: '#bba982' }),
      tunic(t, { main: '#7c6446', dark: '#634f37', trim: '#4a3a30', length: 0.17, flare: 0.05, vneck: 0.12 }),
      belt(t, { main: '#4a3a30', metal: C.metal, pouch: '#8a6843', wide: 0.055 }),
      bracers(t, '#4a3a30', '#6b5444', 0.03, 0.36),
      scarf(t, '#d99a3a', '#b37a28', { tail: 0.12, fat: 0.036 }),
      hairMale(t, '#5a4a40', '#776457', '#43372f', { spikes: 0.1 }),
      beard(t, '#5a4a40', '#776457', 0.11),
      helmet(t, '#d8a23c', '#9a6f28', '#fff3c4'),
    ],
  },
  varek: {
    shape: { ...MALE, Chest: size(0.9, 1.02, 0.92), Spine: size(0.88, 1.02, 0.92), ...both('UpperArm', size(0.9, 1.02, 0.84)), ...both('LowerArm', size(0.9, 1.02, 0.84)), ...both('UpperLeg', size(0.95, 1.02, 0.95)), ...both('LowerLeg', size(0.95, 1.02, 0.95)) },
    triangles: 7000, head: 1.13, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#2f2b3d', '#25212f', { from: 0.3, loose: 0.012 }),
      boots(t, { top: 0.95, main: '#3a2c33', cuff: '#574049', sole: '#1f181d' }),
      shirt(t, '#5b4a72', '#48395c', { from: 0.1, loose: 0.03, cuff: '#2f7a75' }),
      tunic(t, { main: '#3d3157', dark: '#302645', trim: '#2f8a80', length: 0.46, flare: 0.09, vneck: 0.07 }),
      belt(t, { main: '#2a2029', metal: '#c9b26a', pouch: '#6a4a3a', wide: 0.06 }),
      baldric(t, '#4a343c', '#c9b26a'),
      bracers(t, '#2a2029', '#2f8a80', 0.03, 0.34),
      cape(t, '#352a4e', '#2f8a80', { length: 0.94, wide: 0.2 }),
      scarf(t, '#2f7a75', '#245f5c', { tail: 0.1, fat: 0.042 }),
      hairMale(t, '#24202e', '#4a4260', '#1a1722', { spikes: 0 }),
      hood(t, '#42345f', '#302645'),
    ],
  },
  eldric: {
    shape: { ...MALE, Chest: size(0.93, 1, 0.95), Spine: size(0.92, 1, 0.95), ...both('UpperArm', size(0.94, 1, 0.86)), ...both('LowerArm', size(0.94, 1, 0.86)) },
    triangles: 7000, head: 1.13, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#3f3866', '#332d55', { from: 0.2, loose: 0.01 }),
      boots(t, { top: 0.6, main: '#3f3450', cuff: '#5a4c70', sole: '#292138' }),
      shirt(t, '#6a59ae', '#54468f', { from: 0.05, loose: 0.05, cuff: C.gold }),
      tunic(t, { main: '#5b4a9a', dark: '#483a80', trim: C.gold, length: 0.74, flare: 0.13, vneck: 0.07 }),
      belt(t, { main: '#3a2f63', metal: C.gold, pouch: '#7d5a3c', wide: 0.06 }),
      cape(t, '#3b3278', C.gold, { length: 1.02, wide: 0.2 }),
      scarf(t, '#e6dcc6', '#cbbd9e', { tail: 0.05, fat: 0.03 }),
      hairMale(t, '#e4e8f0', '#ffffff', '#c2c9d8', { back: 0.36, spikes: 0.25 }),
      beard(t, '#e4e8f0', '#ffffff', 0.27),
    ],
  },
}
/** Penteados avulsos da criação de personagem, em quatro cores fixas que o jogo troca: principal, clara, escura e laço. */
export const HAIR_TONES = ['#100000', '#200000', '#300000', C.red]
const [H, HL, HD, TIE] = HAIR_TONES
export const HAIRSTYLES = {
  solto: (t) => hairMale(t, H, HL, HD),
  liso: (t) => hairMale(t, H, HL, HD, { spikes: 0.1 }),
  longo: (t) => hairMale(t, H, HL, HD, { back: 0.36, spikes: 0.5 }),
  rabo: (t) => hairPonytail(t, H, HL, HD, TIE),
}
export { tailor, hairMale, C, deg, bell, fromFront, TORSO, leg, arm, sleevePath, dot, thicken }
