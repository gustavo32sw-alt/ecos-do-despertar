/** Desenho de cada personagem sobre o corpo base. Cores são sRGB em hexadecimal. */
import { add, dot, mix, probe, sub, unit } from './molde.mjs'
import { around, box, join, line, lock, loft, mirror, thicken } from './pecas.mjs'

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
  for (const [az, el, w, lift, tone] of [[-35, 62, 0.044, 0.04, color], [30, 64, 0.044, 0.045, light], [0, 78, 0.05, 0.055, color], [-85, 60, 0.046, 0.04, color], [85, 60, 0.046, 0.04, color], [-130, 58, 0.05, 0.045, light], [130, 58, 0.05, 0.045, color], [180, 64, 0.052, 0.055, color], [175, 34, 0.05, 0.045, light], [-145, 34, 0.046, 0.04, color], [145, 32, 0.046, 0.04, color], [-108, 34, 0.042, 0.032, color], [108, 34, 0.042, 0.032, dark]]) {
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

/** Orelhas, nariz e presas do goblin; a cor acompanha a pele esverdeada da textura. */
function goblinFace(t, skin, inner, tooth, gold) {
  const s = scalp(t)
  const ear = (() => {
    const root = add(s.at(88, -20, -0.035), [0, 0, 0])
    const tip = add(root, [0.25, 0.085, -0.09])
    const rings = Array.from({ length: 6 }, (_, i) => {
      const k = i / 6
      const at = add(mix(root, tip, k), [0, 0.03 * Math.sin(k * Math.PI), 0])
      const w = 0.066 * (0.72 + 1.3 * k) * (1 - k ** 1.6)
      return [add(at, [0, 0, 0.016 * (1 - k)]), add(at, [0.01, w, 0.004]), add(at, [0, 0, -0.022 * (1 - k)]), add(at, [-0.004, -w, 0.008])]
    })
    return loft('orelha', '', [...rings, [tip]], skin)
  })()
  const inside = (() => {
    const root = add(s.at(88, -20, -0.006), [0, 0, 0.018])
    const tip = add(root, [0.17, 0.062, -0.052])
    return lock('dentro', [root, add(mix(root, tip, 0.5), [0, 0.022, 0.006]), tip], 0.032, 0.006, [0, 0, 1], inner)
  })()
  const fix = (piece) => ({ ...piece, faces: piece.faces.map((f) => ({ ...f, v: [...f.v].reverse() })) })
  const one = join('', '', [fix(ear), inside, box('argola', '', add(s.at(88, -36, 0), [0.004, -0.02, -0.004]), [0.012, 0.04, 0.03], gold)])
  const bridge = s.at(0, -31, -0.012)
  const nose = lock('nariz', [add(bridge, [0, 0.05, -0.008]), add(bridge, [0, 0.012, 0.034]), add(bridge, [0, -0.034, 0.075])], 0.034, 0.034, [0, 1, 0.4], skin)
  const mouth = s.at(13, -52, 0)
  const fang = lock('presa', [add(mouth, [0, -0.008, -0.006]), add(mouth, [0.002, 0.01, 0.006]), add(mouth, [0.004, 0.03, 0.005])], 0.008, 0.008, [0, 0, 1], tooth)
  return join('rosto_goblin', 'cabeca', [one, mirror(one), nose, fang, mirror(fang)])
}

const C = { cream: '#f3e8d2', creamDark: '#dcc9a8', teal: '#2f7680', tealDark: '#245a66', gold: '#dcae4c', red: '#bf4a3c', redDark: '#98372f', leather: '#7d4c2e', leatherDark: '#573420', leatherLight: '#a9713f', metal: '#c3ccd6', cloth: '#4b4553', clothDark: '#3b3643' }

/** Avental sobre uma túnica: `skirt` são as medidas da saia de baixo; `reach` é quanto dela ele cobre. */
function apron(t, color, dark, { skirt, reach = 0.8, bib = 0.6 }) {
  const { b, body } = t
  const sides = 24
  const flare = skirt.flare * reach ** 0.8
  const low = skirtRings(t, { length: skirt.length * reach, flare, sides, extra: 0.016 })
  const chest = around(body, TORSO, t.spine(b.Hips[1] + 0.06, mix(b.Spine, b.Neck, bib)[1], 5), { sides, ease: () => 0.042 })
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
function beard(t, color, light, long) {
  const s = scalp(t)
  const h = t.head
  const pieces = []
  for (const [az, reach, w, tone] of [[0, 1, 0.04, color], [-22, 0.92, 0.036, light], [22, 0.92, 0.036, color], [-44, 0.7, 0.032, color], [44, 0.7, 0.032, light], [-66, 0.4, 0.026, color], [66, 0.4, 0.026, color]]) {
    const root = s.at(az, -60 + Math.abs(az) * 0.12, 0.002)
    pieces.push(lock('barba', [root, add(root, [Math.sin(az * deg) * 0.012, -long * 0.35 * reach, 0.03]), add(root, [-Math.sin(az * deg) * 0.02, -long * reach, 0.032])], w * h, 0.024 * h, s.out(az, -30), tone))
  }
  for (const d of [-1, 1]) {
    const lip = s.at(d * 3, -43, 0.004)
    pieces.push(lock('bigode', [lip, add(lip, [d * 0.03, -0.004, 0.006]), add(lip, [d * 0.055, -0.03, -0.01])], 0.013 * h, 0.012 * h, [0, 0, 1], light))
  }
  return join('barba', 'cabeca', pieces)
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

export const CHARACTERS = {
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
    shape: GOBLIN, triangles: 10000, head: 1.2, skin: 'personagem_goblin.webp',
    pieces: (t) => [
      trousers(t, '#6a5238', '#54402b', { from: 0.2, loose: 0.03 }),
      tunic(t, { main: '#7b5a35', dark: '#5f4427', trim: '#94713f', length: 0.13, flare: 0.05, vneck: 0.08, slit: 2 }),
      belt(t, { main: '#46301f', metal: '#b98a3e', pouch: '#9a7440', wide: 0.04 }),
      bracers(t, '#8d7a5a', '#6d5c41', 0.05, 0.42),
      pauldron(t, '#5f4427', '#94713f'),
      scarf(t, '#a8452f', '#7f3324', { tail: 0.2, fat: 0.028 }),
      goblinFace(t, '#97b95b', '#c98a63', '#f4ecd0', C.gold),
      tuft(t, '#3c3a2a', '#57533a'),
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
    shape: { ...MALE, Head: size(1.12), Hips: size(1.12, 0.92, 1.18), Spine: size(1.18, 0.9, 1.28), Chest: size(1.18, 0.94, 1.18), Neck: size(1.2, 0.8, 1.2), ...both('UpperArm', size(1.12, 0.96, 1.35)), ...both('LowerArm', size(1.12, 0.96, 1.3)), ...both('Hand', size(1.16)), ...both('UpperLeg', size(1.1, 0.84, 1.14)), ...both('LowerLeg', size(1.1, 0.84, 1.14)), ...both('Foot', size(1.12)), ...both('Toes', size(1.12)) },
    triangles: 7000, head: 1.12, skin: 'personagem_base.webp',
    pieces: (t) => [
      trousers(t, '#4d4038', '#3d332c', { from: 0.28, loose: 0.03 }),
      boots(t, { top: 0.84, main: '#43322a', cuff: '#5e473a', sole: '#2b201a' }),
      shirt(t, '#a34a37', '#86392a', { from: 0.5, loose: 0.02, cuff: '#86392a' }),
      tunic(t, { main: '#a34a37', dark: '#86392a', trim: '#86392a', length: 0.36, flare: 0.05, vneck: 0.09 }),
      belt(t, { main: '#43322a', metal: C.metal, pouch: '#7d5a3c', wide: 0.06 }),
      apron(t, '#7a563c', '#5a3d2a', { skirt: { length: 0.36, flare: 0.05 }, reach: 1.1, bib: 0.62 }),
      bracers(t, '#43322a', C.metal, 0.03, 0.38),
      hairMale(t, '#7a3a24', '#9c5236', '#5c2a1a', { spikes: 0.4 }),
      beard(t, '#7a3a24', '#9c5236', 0.2),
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
/** Moicano curto e bagunçado do goblin. */
function tuft(t, color, light) {
  const s = scalp(t)
  return join('cabelo', 'cabeca', [[60, 0.05, color], [78, 0.075, light], [100, 0.085, color], [122, 0.075, color], [145, 0.055, light]].map(([el, lift, tone], i) => {
    const [az, e] = el > 90 ? [180, 180 - el] : [0, el]
    const root = s.at(az, e, -0.004)
    const out = s.out(az, e)
    return lock('tufo', [root, add(add(root, out, lift * 0.6), [i % 2 ? 0.01 : -0.01, 0, -0.02]), add(add(root, out, lift), [i % 2 ? -0.015 : 0.015, 0, -0.07])], 0.036, 0.034, [0, 0.4, 1], tone)
  }))
}
export { tailor, hairMale, C, deg, bell, fromFront, TORSO, leg, arm, sleevePath, dot, thicken }
