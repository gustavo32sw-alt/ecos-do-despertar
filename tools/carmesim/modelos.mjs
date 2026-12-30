/**
 * Os modelos do bosque. Um osso é [nome, pai, pivô]; os quadros-chave são graus por osso (`rot`) e metros (`pos`),
 * com X = inclinar para a frente, Y = virar para a esquerda e Z = tombar (positivo abre o braço esquerdo).
 */
import { Kit, mirror } from './malha.mjs'

const ring = (n, r, from = 0) => Array.from({ length: n }, (_, i) => [Math.cos(from + (i / n) * Math.PI * 2) * r, Math.sin(from + (i / n) * Math.PI * 2) * r])

/** Raízes que saem do pé do tronco e entram no chão. */
function roots(k, bone, n, r, reach, thick, from = 0.3) {
  ring(n, 1, from).forEach(([x, z], i) => {
    const far = reach * (0.75 + k.rnd() * 0.5)
    const [sx, sz] = [-z * (k.rnd() - 0.5) * 0.7, x * (k.rnd() - 0.5) * 0.7]
    k.limb(bone, `raiz_${i}`, [[x * r * 0.4, thick * 3.2, z * r * 0.4], [x * r * 1.1, thick * 1.1, z * r * 1.1], [(x + sx) * far * 0.7, thick * 0.35, (z + sz) * far * 0.7], [(x + sx * 1.6) * far, -0.12, (z + sz * 1.6) * far]], [thick * 1.1, thick * 0.9, thick * 0.55, thick * 0.12], { seg: 6 })
  })
}

// ---------- árvores ----------

function slender() {
  const k = new Kit(11)
  k.limb('arvore', 'tronco', [[0, -0.2, 0], [0.1, 1.6, 0.05], [-0.08, 3.4, 0], [0.06, 5.2, -0.05], [0, 7, 0]], [0.36, 0.25, 0.19, 0.13, 0.05], { seg: 8 })
  roots(k, 'arvore', 6, 0.3, 1.1, 0.13)
  const tiers = [[2.7, 1.55, 0.92, 0.4], [3.1, -1.4, 0.88, 0.2], [4.1, 1.2, 0.98, 0.9], [4.4, -1.3, 0.9, 0.7], [5.4, 0.75, 0.88, 1.3], [5.6, -0.8, 0.8, 1.2]]
  tiers.forEach(([y, x, r, tone], i) => {
    const z = (i % 2 ? -1 : 1) * 0.35
    k.limb('arvore', `galho_${i}`, [[0, y - 0.75, 0], [x * 0.5, y - 0.35, z * 0.5], [x, y, z]], [0.1, 0.07, 0.03], { seg: 5 })
    k.leaves('arvore', `${i}`, [x, y + 0.2, z], r, tone, 24, 0.6)
    k.leaves('arvore', `${i}b`, [x * 0.45, y + 0.25, -z * 2.4], r * 0.82, tone + 0.2, 18, 0.6)
  })
  k.leaves('arvore', 'topo', [0, 6.9, 0], 0.95, 1.6, 26, 0.95)
  return k
}

function oak() {
  const k = new Kit(23)
  k.limb('arvore', 'tronco', [[0, -0.3, 0], [0.12, 1, 0.05], [-0.18, 2.1, 0], [0.1, 3.3, 0]], [0.95, 0.62, 0.52, 0.46], { seg: 11, knots: 0.13 })
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4
    k.limb('arvore', `nervura_${i}`, [[Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8], [Math.cos(a + 0.5) * 0.55, 1.1, Math.sin(a + 0.5) * 0.55], [Math.cos(a + 1.1) * 0.42 - 0.12, 2.3, Math.sin(a + 1.1) * 0.42], [Math.cos(a + 1.5) * 0.4, 3.3, Math.sin(a + 1.5) * 0.4]], [0.3, 0.2, 0.16, 0.12], { seg: 6 })
  }
  roots(k, 'arvore', 9, 0.8, 2.5, 0.3)
  ring(7, 2.35, 0.2).forEach(([x, z], i) => {
    const y = 4.1 + (i % 3) * 0.45
    k.limb('arvore', `galho_${i}`, [[0, 2.7, 0], [x * 0.4, 3.35, z * 0.4], [x, y, z]], [0.3, 0.19, 0.07], { seg: 6 })
    k.leaves('arvore', `${i}`, [x * 1.12, y + 0.25, z * 1.12], 1.4 + (i % 2) * 0.2, 0.2 + (i % 3) * 0.35, 30, 0.72)
  })
  ring(5, 1.25, 0.7).forEach(([x, z], i) => k.leaves('arvore', `alto_${i}`, [x, 5.55 + (i % 2) * 0.35, z], 1.4, 1.2 + (i % 2) * 0.4, 30, 0.75))
  k.leaves('arvore', 'topo', [0, 6.4, 0], 1.4, 2, 30, 0.75)
  return k
}

function twisted() {
  const k = new Kit(37)
  const trunk = [[0, -0.2, 0], [0.42, 1.1, 0.1], [-0.12, 2.3, 0.05], [-0.5, 3.4, -0.05], [0.05, 4.5, 0]]
  k.limb('arvore', 'tronco', trunk, [0.62, 0.42, 0.36, 0.29, 0.17], { seg: 9 })
  roots(k, 'arvore', 7, 0.5, 1.7, 0.2)
  // Seiva âmbar correndo pelas rachaduras.
  ;[0.7, 1.9, 2.8].forEach((a, i) => {
    const on = ([x, y, z], r, turn) => [x + Math.sin(turn) * r, y, z + Math.cos(turn) * r]
    k.limb('arvore', `brilho_${i}`, [on([0.17, 0.5, 0.05], 0.5, a - 1.2), on([0.42, 1.1, 0.1], 0.41, a - 0.9), on([0.16, 1.75, 0.08], 0.39, a - 1.1), on([-0.12, 2.3, 0.05], 0.35, a - 0.8)], [0.012, 0.045, 0.03, 0.008], { seg: 5, color: 'ambar' })
  })
  const crowns = [[1.55, 3.9, 0.2, 0.95, 1.4], [-1.6, 4.1, -0.1, 1, 1.7], [0.9, 5.1, -0.7, 1, 2], [-0.8, 5.3, 0.6, 1.05, 2.1], [0.1, 6, 0, 1.05, 2.5], [-1.5, 2.9, 0.5, 0.62, 1.2]]
  crowns.forEach(([x, y, z, r, tone], i) => {
    const from = i === 5 ? [-0.4, 2.4, 0.05] : trunk[i < 2 ? 3 : 4]
    k.limb('arvore', `galho_${i}`, [from, [(from[0] + x) / 2, (from[1] + y) / 2 - 0.25, (from[2] + z) / 2], [x, y, z]], [0.15, 0.1, 0.04], { seg: 5 })
    k.leaves('arvore', `${i}`, [x, y + 0.2, z], r, tone, 28, 0.7)
  })
  k.spike('arvore', 'galhinho_0', [0.2, 2.6, 0], [1.3, 3.1, -0.3], 0.07).spike('arvore', 'galhinho_1', [0.9, 2.9, -0.2], [1.2, 3.5, 0], 0.035)
  return k
}

// ---------- Broto Carmesim: caveira de madeira que anda sobre raízes e cospe folhas ----------

const LEGS = [['fe', 0.34, 0.34], ['fd', -0.34, 0.34], ['te', 0.36, -0.3], ['td', -0.36, -0.3]]
function sprout() {
  const k = new Kit(51)
  k.mass('corpo', 'quadril', [0, 0.92, 0], [0.33, 0.24, 0.28])
  k.limb('tronco', 'tronco', [[0, 0.85, 0], [0.03, 1.15, 0.02], [-0.02, 1.45, 0], [0, 1.72, -0.04]], [0.26, 0.23, 0.3, 0.2], { seg: 9 })
  for (const x of [-0.13, 0.02, 0.15]) k.limb('tronco', 'fibra', [[x * 1.3, 0.86, 0.2], [x, 1.15, 0.25], [x * 1.2, 1.4, 0.25]], [0.05, 0.045, 0.03], { seg: 5 })
  // Crânio
  k.mass('cabeca', 'cranio', [0, 1.86, 0.06], [0.3, 0.32, 0.27], { detail: 2, knots: 0.04 })
  k.limb('cabeca', 'testa', [[-0.27, 1.97, 0.2], [0, 1.93, 0.34], [0.27, 1.97, 0.2]], [0.05, 0.075, 0.05], { seg: 6 })
  k.limb('cabeca', 'nariz', [[0, 1.93, 0.33], [0, 1.8, 0.37]], [0.04, 0.025], { seg: 5 })
  k.mass('cabeca', 'narina', [0, 1.745, 0.325], [0.045, 0.05, 0.025], { color: 'preto' })
  k.limb('cabeca', 'gengiva', [[-0.2, 1.68, 0.2], [0, 1.66, 0.32], [0.2, 1.68, 0.2]], [0.045, 0.055, 0.045], { seg: 6 })
  k.mass('cabeca', 'goela', [0, 1.58, 0.1], [0.19, 0.2, 0.15], { color: 'preto' })
  k.both((s, m) => {
    k.mass('cabeca', `orbita_${s}`, m([0.115, 1.855, 0.275]), [0.088, 0.082, 0.05], { color: 'preto' })
    k.mass('cabeca', `brilho_olho_${s}`, m([0.112, 1.853, 0.322]), [0.036, 0.036, 0.022], { color: 'ambar' })
    k.limb('cabeca', `maca_${s}`, [m([0.27, 1.87, 0.12]), m([0.22, 1.76, 0.25]), m([0.13, 1.72, 0.31])], [0.05, 0.055, 0.03], { seg: 5 })
    for (const [x, z, t] of [[0.035, 0.345, 0.1], [0.1, 0.32, 0.15], [0.16, 0.27, 0.09]]) k.spike('cabeca', `dente_${s}`, m([x, 1.66, z]), m([x * 0.95, 1.66 - t, z + 0.02]), 0.026, 'osso')
  })
  // Mandíbula solta
  k.limb('mandibula', 'queixo', [[-0.23, 1.68, 0.06], [-0.17, 1.46, 0.22], [0, 1.41, 0.31], [0.17, 1.46, 0.22], [0.23, 1.68, 0.06]], [0.04, 0.055, 0.07, 0.055, 0.04], { seg: 6 })
  k.both((s, m) => { for (const [x, z, t] of [[0.045, 0.32, 0.09], [0.11, 0.28, 0.13], [0.165, 0.22, 0.08]]) k.spike('mandibula', `dente_baixo_${s}`, m([x, 1.46, z]), m([x, 1.46 + t, z + 0.02]), 0.024, 'osso') })
  // Copa
  k.limb('copa', 'coroa', [[0, 1.95, -0.04], [0, 2.3, -0.06]], [0.22, 0.3], { seg: 8 })
  ring(6, 0.52, 0.5).forEach(([x, z], i) => k.leaves('copa', `${i}`, [x, 2.38 + (i % 2) * 0.1, z - 0.04], 0.44, 0.3 + (i % 3) * 0.4, 26, 0.8))
  ring(3, 0.24).forEach(([x, z], i) => k.leaves('copa', `alto_${i}`, [x, 2.74, z - 0.04], 0.46, 1.5, 26, 0.8))
  for (const [a, b] of [[[0.3, 2.4, 0.1], [0.95, 2.85, 0.1]], [[-0.3, 2.5, 0], [-0.9, 3, -0.1]], [[0.1, 2.7, -0.1], [0.3, 3.3, -0.2]]]) k.spike('copa', 'galho_seco', a, b, 0.045)
  k.both((s, m) => {
    k.mass(`braco_${s}`, 'ombro', m([0.31, 1.44, 0]), [0.13, 0.13, 0.13])
    k.limb(`braco_${s}`, 'braco', [m([0.3, 1.44, 0]), m([0.5, 1.28, 0]), m([0.62, 1.06, 0.02])], [0.09, 0.075, 0.07])
    k.spike(`braco_${s}`, 'espinho', m([0.5, 1.3, 0]), m([0.68, 1.5, -0.08]), 0.035)
    k.limb(`antebraco_${s}`, 'antebraco', [m([0.62, 1.08, 0.02]), m([0.72, 0.86, 0.08]), m([0.7, 0.62, 0.16])], [0.075, 0.085, 0.06])
    k.spike(`antebraco_${s}`, 'espinho', m([0.72, 0.9, 0.06]), m([0.92, 1, -0.02]), 0.03)
    k.mass(`mao_${s}`, 'palma', m([0.7, 0.58, 0.18]), [0.08, 0.09, 0.07])
    ;[[-0.09, 0.05], [-0.03, 0.11], [0.05, 0.1], [0.1, 0.02]].forEach(([x, z], i) => k.limb(`mao_${s}`, `garra_${i}`, [m([0.7 + x * 0.6, 0.55, 0.18 + z * 0.5]), m([0.7 + x * 1.5, 0.42, 0.2 + z * 1.4]), m([0.7 + x * 1.1, 0.26, 0.22 + z * 1.2])], [0.036, 0.028, 0.004], { seg: 5 }))
  })
  for (const [s, x, z] of LEGS) {
    const [ox, oz] = [x * 1.75, z * 1.75]
    k.limb(`coxa_${s}`, 'coxa', [[x * 0.5, 0.92, z * 0.5], [x * 1.25, 0.93, z * 1.25], [ox, 0.62, oz]], [0.13, 0.11, 0.08])
    k.limb(`pe_${s}`, 'canela', [[ox, 0.66, oz], [ox * 1.12, 0.32, oz * 1.12], [ox * 1.2, 0.06, oz * 1.2]], [0.085, 0.07, 0.075])
    for (const turn of [-0.7, 0, 0.7]) {
      const [a, b] = [Math.cos(turn), Math.sin(turn)]
      const [dx, dz] = [(ox * a - oz * b) * 0.42, (ox * b + oz * a) * 0.42]
      k.limb(`pe_${s}`, 'dedo', [[ox * 1.18, 0.1, oz * 1.18], [ox * 1.2 + dx * 0.6, 0.06, oz * 1.2 + dz * 0.6], [ox * 1.2 + dx, 0, oz * 1.2 + dz]], [0.05, 0.036, 0.006], { seg: 5 })
    }
  }
  return k
}
const pair = (name, parent, at) => [[`${name}_e`, parent && `${parent}_e`, at], [`${name}_d`, parent && `${parent}_d`, mirror(at)]]
const under = (list, parent) => list.map(([name, , at]) => [name, parent, at])
const SPROUT_BONES = [
  ['corpo', null, [0, 0.9, 0]], ['tronco', 'corpo', [0, 0.95, 0]], ['cabeca', 'tronco', [0, 1.62, 0]], ['mandibula', 'cabeca', [0, 1.68, 0.06]], ['copa', 'cabeca', [0, 2.05, -0.04]],
  ...under(pair('braco', '', [0.3, 1.45, 0]), 'tronco'), ...pair('antebraco', 'braco', [0.62, 1.07, 0.02]), ...pair('mao', 'antebraco', [0.7, 0.64, 0.16]),
  ...LEGS.flatMap(([s, x, z]) => [[`coxa_${s}`, 'corpo', [x * 0.55, 0.92, z * 0.55]], [`pe_${s}`, `coxa_${s}`, [x * 1.75, 0.64, z * 1.75]]]),
]

/** Dois lados com o mesmo gesto: Y e Z trocam de sinal no direito. */
const sides = (name, [x, y = 0, z = 0]) => ({ [`${name}_e`]: [x, y, z], [`${name}_d`]: [x, -y, -z] })

/** Passo das raízes: as pernas em diagonal andam juntas. */
function scuttle(length, lift, swing, lean) {
  const at = (t) => {
    const rot = { corpo: [lean, 0, Math.sin(t * Math.PI * 2) * 3], tronco: [0, Math.sin(t * Math.PI * 2) * 6, 0], copa: [Math.sin(t * Math.PI * 4 + 1) * 3, 0, Math.cos(t * Math.PI * 2) * 4], mandibula: [8 + Math.sin(t * Math.PI * 4) * 6], ...sides('antebraco', [-18]) }
    rot.braco_e = [Math.sin(t * Math.PI * 2) * swing * 0.7, 0, 6]
    rot.braco_d = [-Math.sin(t * Math.PI * 2) * swing * 0.7, 0, -6]
    for (const [s, x, z] of LEGS) {
      const phase = t * Math.PI * 2 + (x * z > 0 ? 0 : Math.PI)
      const up = Math.max(0, Math.cos(phase)) * lift
      rot[`coxa_${s}`] = [-Math.sin(phase) * swing * 0.6, 0, Math.sign(x) * up]
      rot[`pe_${s}`] = [-Math.sin(phase) * swing * 0.4, 0, -Math.sign(x) * up * 0.8]
    }
    return { rot, pos: { corpo: [0, Math.abs(Math.sin(t * Math.PI * 2)) * 0.05 - 0.02, 0] } }
  }
  return { length, loop: true, keys: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [(length * i) / 8, at(i / 8)])) }
}
const splay = (up, out) => Object.fromEntries(LEGS.flatMap(([s, x, z]) => [[`coxa_${s}`, [-Math.sign(z) * out, 0, Math.sign(x) * up]], [`pe_${s}`, [Math.sign(z) * out * 0.8, 0, -Math.sign(x) * up * 0.8]]]))

const SPROUT_CLIPS = {
  Idle: { length: 2.4, loop: true, keys: {
    0: { rot: { tronco: [0, 0, 0], cabeca: [4, 0, 0], mandibula: [4], copa: [0, 0, 2], ...sides('braco', [0, 0, 3]), ...sides('antebraco', [-6]), ...sides('mao', [0]) }, pos: { corpo: [0, 0, 0] } },
    0.8: { rot: { tronco: [3, 4, 0], cabeca: [0, 8, -5], mandibula: [12], copa: [3, 0, -2], ...sides('braco', [-5, 0, 7]), ...sides('antebraco', [-14]), ...sides('mao', [10]) }, pos: { corpo: [0, -0.03, 0] } },
    1.6: { rot: { tronco: [2, -4, 0], cabeca: [2, -9, 5], mandibula: [3], copa: [-3, 0, -3], ...sides('braco', [3, 0, 5]), ...sides('antebraco', [-9]), ...sides('mao', [-6]) }, pos: { corpo: [0, -0.015, 0] } },
    2.4: { rot: { tronco: [0, 0, 0], cabeca: [4, 0, 0], mandibula: [4], copa: [0, 0, 2], ...sides('braco', [0, 0, 3]), ...sides('antebraco', [-6]), ...sides('mao', [0]) }, pos: { corpo: [0, 0, 0] } },
  } },
  Walk: scuttle(0.9, 20, 26, 3),
  Run: scuttle(0.52, 28, 38, 12),
  // Rajada de folhas: puxa o ar para trás, incha a copa e cospe aos 0,7 s.
  Attack: { length: 1.5, keys: {
    0: { rot: { tronco: [0], cabeca: [4], mandibula: [4], copa: [0], ...sides('braco', [0, 0, 3]), ...sides('antebraco', [-6]), ...sides('mao', [0]), ...splay(0, 0) }, pos: { corpo: [0, 0, 0] }, size: { copa: [1, 1, 1] } },
    0.35: { rot: { tronco: [-16], cabeca: [-14], mandibula: [0], copa: [-8], ...sides('braco', [28, 0, 30]), ...sides('antebraco', [-55]), ...sides('mao', [-20]), ...splay(5, 3) }, pos: { corpo: [0, -0.08, -0.08] }, size: { copa: [1.12, 1.16, 1.12] } },
    0.62: { rot: { tronco: [-27], cabeca: [-24], mandibula: [-2], copa: [-14], ...sides('braco', [48, 0, 48]), ...sides('antebraco', [-70]), ...sides('mao', [-30]), ...splay(9, 5) }, pos: { corpo: [0, -0.13, -0.17] }, size: { copa: [1.22, 1.26, 1.22] } },
    0.72: { rot: { tronco: [18], cabeca: [-16], mandibula: [50], copa: [-6], ...sides('braco', [38, 0, 66]), ...sides('antebraco', [-12]), ...sides('mao', [25]), ...splay(-3, -6) }, pos: { corpo: [0, 0.03, 0.2] }, size: { copa: [0.9, 0.86, 0.9] } },
    0.85: { rot: { tronco: [15], cabeca: [-14, 9, 0], mandibula: [54], copa: [-4, 0, 8], ...sides('braco', [34, 0, 62]), ...sides('antebraco', [-16]), ...sides('mao', [20]), ...splay(-2, -5) }, pos: { corpo: [0, 0.01, 0.18] }, size: { copa: [0.98, 0.97, 0.98] } },
    1: { rot: { tronco: [13], cabeca: [-12, -9, 0], mandibula: [46], copa: [-4, 0, -8], ...sides('braco', [26, 0, 50]), ...sides('antebraco', [-20]), ...sides('mao', [10]), ...splay(-1, -3) }, pos: { corpo: [0, 0, 0.13] }, size: { copa: [0.97, 0.96, 0.97] } },
    1.5: { rot: { tronco: [0], cabeca: [4], mandibula: [4], copa: [0], ...sides('braco', [0, 0, 3]), ...sides('antebraco', [-6]), ...sides('mao', [0]), ...splay(0, 0) }, pos: { corpo: [0, 0, 0] }, size: { copa: [1, 1, 1] } },
  } },
  Hit: { length: 0.55, keys: {
    0: { rot: { tronco: [0], cabeca: [0], mandibula: [4], copa: [0], ...sides('braco', [0]) }, pos: { corpo: [0, 0, 0] } },
    0.12: { rot: { tronco: [-20, 14, 6], cabeca: [-18, 16, 8], mandibula: [34], copa: [-18, 0, 10], ...sides('braco', [-28, 0, 34]) }, pos: { corpo: [0, 0.03, -0.14] } },
    0.3: { rot: { tronco: [8, -5, -3], cabeca: [8, -6, -3], mandibula: [14], copa: [12, 0, -6], ...sides('braco', [8, 0, 10]) }, pos: { corpo: [0, -0.04, -0.05] } },
    0.55: { rot: { tronco: [0], cabeca: [0], mandibula: [4], copa: [0], ...sides('braco', [0]) }, pos: { corpo: [0, 0, 0] } },
  } },
  Dead: { length: 1.7, keys: {
    0: { rot: { corpo: [0], tronco: [0], cabeca: [0], mandibula: [4], copa: [0], ...sides('braco', [0]), ...sides('antebraco', [0]), ...splay(0, 0) }, pos: { corpo: [0, 0, 0] } },
    0.35: { rot: { corpo: [-6, 0, 5], tronco: [-22], cabeca: [-28], mandibula: [54], copa: [-14], ...sides('braco', [-70, 0, 36]), ...sides('antebraco', [-50]), ...splay(14, 6) }, pos: { corpo: [0, 0.06, -0.05] } },
    0.95: { rot: { corpo: [4, 0, -4], tronco: [38, 6, 8], cabeca: [28, 10, 0], mandibula: [20], copa: [18], ...sides('braco', [-14, 0, 10]), ...sides('antebraco', [-12]), ...splay(38, 14) }, pos: { corpo: [0, -0.5, 0.06] } },
    1.7: { rot: { corpo: [6, 0, -5], tronco: [62, 6, 12], cabeca: [32, 14, 4], mandibula: [30], copa: [24], ...sides('braco', [-46, 0, 20]), ...sides('antebraco', [-8]), ...splay(46, 18) }, pos: { corpo: [0, -0.66, 0.1] } },
  } },
}

// ---------- Ancião de Casca: gigante de madeira com seiva em brasa ----------

function elder() {
  const k = new Kit(83)
  const vein = (bone, name, points, r = 0.035) => k.limb(bone, `brilho_${name}`, points, [0.008, r, r * 0.8, 0.008], { seg: 5, color: 'lava' })
  k.mass('quadril', 'bacia', [0, 1.95, 0], [0.62, 0.4, 0.46], { detail: 2 })
  k.limb('quadril', 'tanga', [[0, 2.05, 0.4], [0, 1.75, 0.48], [0, 1.4, 0.4]], [0.22, 0.17, 0.02], { seg: 6 })
  k.limb('peito', 'ventre', [[0, 1.95, 0], [0, 2.35, 0.03], [0, 2.75, 0.02]], [0.46, 0.44, 0.6], { seg: 11 })
  k.mass('peito', 'torax', [0, 3.0, 0], [0.9, 0.6, 0.6], { detail: 2, knots: 0.06 })
  k.mass('peito', 'costas', [0, 3.1, -0.28], [0.78, 0.58, 0.48], { detail: 2 })
  k.both((s, m) => {
    k.mass('peito', `peitoral_${s}`, m([0.36, 3.02, 0.36]), [0.38, 0.3, 0.26], { detail: 2 })
    for (const y of [2.2, 2.42, 2.62]) k.mass('peito', `gomo_${s}`, m([0.15, y, 0.4]), [0.15, 0.11, 0.1])
    k.limb('peito', `flanco_${s}`, [m([0.5, 2.05, 0.1]), m([0.5, 2.45, 0.2]), m([0.72, 2.85, 0.2])], [0.12, 0.13, 0.08], { seg: 6 })
    vein('peito', `peito_${s}`, [m([0.1, 2.72, 0.53]), m([0.28, 2.82, 0.62]), m([0.4, 3.05, 0.63]), m([0.62, 3.16, 0.5])])
    vein('peito', `ventre_${s}`, [m([0.05, 2.7, 0.55]), m([0.24, 2.52, 0.5]), m([0.2, 2.3, 0.5]), m([0.34, 2.1, 0.42])], 0.028)
  })
  vein('peito', 'coluna', [[0, 3.55, -0.66], [0.05, 3.2, -0.78], [-0.04, 2.8, -0.68], [0, 2.3, -0.46]], 0.07)
  k.mass('peito', 'brilho_nucleo', [0, 2.86, 0.56], [0.09, 0.15, 0.06], { color: 'lava' })
  // Cabeça baixa entre os ombros
  k.limb('cabeca', 'pescoco', [[0, 3.3, 0], [0, 3.55, 0.25]], [0.34, 0.28], { seg: 8 })
  k.mass('cabeca', 'cranio', [0, 3.68, 0.36], [0.3, 0.36, 0.32], { detail: 2, knots: 0.05 })
  k.limb('cabeca', 'focinho', [[0, 3.8, 0.6], [0, 3.62, 0.74], [0, 3.52, 0.7]], [0.08, 0.075, 0.05], { seg: 6 })
  k.mass('cabeca', 'goela', [0, 3.4, 0.48], [0.18, 0.14, 0.16], { color: 'preto' })
  k.limb('cabeca', 'coroa', [[0, 3.8, 0.6], [0, 4.05, 0.62], [0, 4.35, 0.5]], [0.09, 0.07, 0.01], { seg: 5 })
  k.both((s, m) => {
    k.limb('cabeca', `cenho_${s}`, [m([0.03, 3.72, 0.68]), m([0.17, 3.82, 0.62]), m([0.34, 3.98, 0.42])], [0.05, 0.07, 0.04], { seg: 5 })
    k.mass('cabeca', `orbita_${s}`, m([0.15, 3.71, 0.61]), [0.1, 0.055, 0.05], { color: 'preto', turn: [0, 0, s === 'e' ? 0.45 : -0.45] })
    k.mass('cabeca', `brilho_olho_${s}`, m([0.145, 3.71, 0.65]), [0.065, 0.032, 0.025], { color: 'lava', turn: [0, 0, s === 'e' ? 0.45 : -0.45] })
    k.limb('cabeca', `maca_${s}`, [m([0.3, 3.68, 0.4]), m([0.25, 3.54, 0.58]), m([0.1, 3.5, 0.7])], [0.07, 0.075, 0.04], { seg: 6 })
    k.limb('cabeca', `chifre_${s}`, [m([0.22, 3.92, 0.35]), m([0.5, 4.15, 0.42]), m([0.62, 4.5, 0.34])], [0.08, 0.055, 0.006], { seg: 6 })
    k.spike('cabeca', `ponta_${s}`, m([0.46, 4.12, 0.42]), m([0.78, 4.2, 0.55]), 0.035)
    for (const [x, z, t] of [[0.05, 0.71, 0.11], [0.12, 0.67, 0.17], [0.19, 0.6, 0.1]]) k.spike('cabeca', `dente_${s}`, m([x, 3.49, z]), m([x, 3.49 - t, z + 0.03]), 0.032, 'osso')
    for (const [x, z, t] of [[0.08, 0.68, 0.1], [0.16, 0.6, 0.14]]) k.spike('mandibula', `dente_baixo_${s}`, m([x, 3.29, z]), m([x, 3.29 + t, z + 0.03]), 0.03, 'osso')
  })
  k.limb('mandibula', 'queixo', [[-0.27, 3.5, 0.3], [-0.2, 3.28, 0.52], [0, 3.2, 0.68], [0.2, 3.28, 0.52], [0.27, 3.5, 0.3]], [0.06, 0.08, 0.1, 0.08, 0.06], { seg: 6 })
  for (const x of [-0.12, 0, 0.12]) k.spike('mandibula', 'barba', [x, 3.22, 0.62], [x * 1.4, 2.95 - Math.abs(x), 0.66], 0.045)
  // Copa larga sobre as costas
  k.limb('copa', 'tronco_copa', [[0, 3.35, -0.25], [0.05, 3.85, -0.28], [0, 4.3, -0.22]], [0.5, 0.36, 0.42], { seg: 9 })
  ring(8, 1.12, 0.2).forEach(([x, z], i) => {
    k.limb('copa', `galho_${i}`, [[0, 3.9, -0.25], [x * 0.55, 4.2, z * 0.5 - 0.25], [x, 4.45, z * 0.85 - 0.25]], [0.16, 0.1, 0.04], { seg: 5 })
    k.leaves('copa', `${i}`, [x * 1.05, 4.55 + (i % 2) * 0.14, z * 0.85 - 0.25], 0.72, 0.4 + (i % 3) * 0.4, 30, 0.72)
  })
  ring(5, 0.55).forEach(([x, z], i) => k.leaves('copa', `alto_${i}`, [x, 5.12 + (i % 2) * 0.1, z - 0.25], 0.74, 1.5 + (i % 2) * 0.4, 30, 0.72))
  for (const [a, b] of [[[0.7, 4.5, -0.2], [1.75, 5.25, -0.1]], [[-0.7, 4.5, -0.2], [-1.7, 5.4, -0.3]], [[0.2, 5, -0.4], [0.5, 6, -0.6]]]) k.limb('copa', 'galho_seco', [a, a.map((x, i) => (x + b[i]) / 2 + (i === 1 ? -0.1 : 0.05)), b], [0.09, 0.05, 0.005], { seg: 5 })
  k.both((s, m) => {
    // Ombreiras de casca
    k.mass(`braco_${s}`, 'ombro', m([1.02, 3.2, 0]), [0.42, 0.4, 0.4], { detail: 2 })
    ;[[0, 0.52, 0.5], [0.12, 0.42, 0.46], [0.22, 0.3, 0.4]].forEach(([d, w, t], i) => k.mass(`braco_${s}`, `placa_${i}`, m([1.05 + d, 3.5 - i * 0.2, 0.02]), [w, 0.1, t], { turn: [0, 0, (s === 'e' ? -1 : 1) * (0.35 + i * 0.25)] }))
    k.spike(`braco_${s}`, 'espinho_0', m([1.1, 3.5, 0.1]), m([1.5, 4.0, 0.15]), 0.09).spike(`braco_${s}`, 'espinho_1', m([1.2, 3.42, -0.15]), m([1.72, 3.72, -0.25]), 0.07)
    k.limb(`braco_${s}`, 'braco', [m([1.02, 3.2, 0]), m([1.24, 2.8, 0]), m([1.34, 2.42, 0.03])], [0.3, 0.26, 0.2], { seg: 9 })
    k.limb(`braco_${s}`, 'musgo', [m([1.12, 2.95, 0.26]), m([1.14, 2.72, 0.32]), m([1.12, 2.5, 0.3])], [0.05, 0.035, 0.005], { seg: 5, color: 'musgo' })
    vein(`braco_${s}`, `braco_${s}`, [m([1, 3.35, 0.38]), m([1.1, 3.12, 0.41]), m([1.2, 2.85, 0.27]), m([1.3, 2.6, 0.22])])
    // Antebraço enorme, em lascas
    k.limb(`antebraco_${s}`, 'antebraco', [m([1.34, 2.46, 0.03]), m([1.44, 2.05, 0.1]), m([1.42, 1.6, 0.2])], [0.22, 0.37, 0.24], { seg: 10 })
    ;[[2.35, 0.3, 0.72], [2.1, 0.4, 0.62], [1.85, 0.36, 0.5]].forEach(([y, o, t], i) => k.limb(`antebraco_${s}`, `lasca_${i}`, [m([1.42 + o * 0.45, y - 0.35, 0.05 - i * 0.05]), m([1.46 + o * 0.85, y, -0.02]), m([1.5 + o * 0.9, y + t * 0.75, -0.12])], [0.12, 0.13, 0.01], { seg: 5 }))
    vein(`antebraco_${s}`, `antebraco_${s}`, [m([1.36, 2.35, 0.26]), m([1.32, 2.15, 0.44]), m([1.44, 1.95, 0.5]), m([1.38, 1.7, 0.42])], 0.045)
    k.mass(`mao_${s}`, 'palma', m([1.42, 1.45, 0.24]), [0.24, 0.2, 0.2])
    ;[[-0.16, 0.12], [-0.02, 0.2], [0.13, 0.16], [0.22, 0]].forEach(([x, z], i) => k.limb(`mao_${s}`, `dedo_${i}`, [m([1.42 + x, 1.38, 0.24 + z]), m([1.42 + x * 1.7, 1.12, 0.3 + z * 1.5]), m([1.4 + x * 1.2, 0.86, 0.34 + z * 1.5])], [0.095, 0.08, 0.012], { seg: 6 }))
    // Pernas curtas e largas
    k.limb(`coxa_${s}`, 'coxa', [m([0.36, 1.95, 0]), m([0.52, 1.55, 0.08]), m([0.56, 1.1, 0.06])], [0.34, 0.36, 0.25], { seg: 9 })
    k.mass(`perna_${s}`, 'joelho', m([0.57, 1.1, 0.2]), [0.2, 0.22, 0.16])
    k.limb(`perna_${s}`, 'canela', [m([0.56, 1.12, 0.05]), m([0.62, 0.65, 0]), m([0.62, 0.1, 0.04])], [0.25, 0.32, 0.5], { seg: 10 })
    vein(`perna_${s}`, `perna_${s}`, [m([0.55, 0.95, 0.3]), m([0.62, 0.72, 0.35]), m([0.56, 0.5, 0.42]), m([0.66, 0.25, 0.5])], 0.045)
    ring(6, 1, 0.3).forEach(([x, z], i) => k.limb(`perna_${s}`, `raiz_${i}`, [m([0.62 + x * 0.25, 0.4, 0.04 + z * 0.25]), m([0.62 + x * 0.5, 0.14, 0.04 + z * 0.55]), m([0.62 + x * 0.78, 0, 0.04 + z * 0.9])], [0.16, 0.14, 0.015], { seg: 6 }))
  })
  return k
}
const ELDER_BONES = [
  ['quadril', null, [0, 1.95, 0]], ['peito', 'quadril', [0, 2.1, 0]], ['cabeca', 'peito', [0, 3.4, 0.1]], ['mandibula', 'cabeca', [0, 3.48, 0.32]], ['copa', 'peito', [0, 3.5, -0.25]],
  ...under(pair('braco', '', [0.98, 3.2, 0]), 'peito'), ...pair('antebraco', 'braco', [1.34, 2.44, 0.03]), ...pair('mao', 'antebraco', [1.42, 1.58, 0.2]),
  ...under(pair('coxa', '', [0.38, 1.9, 0]), 'quadril'), ...pair('perna', 'coxa', [0.56, 1.1, 0.06]),
]

function stomp(length, swing, lean) {
  const at = (t) => {
    const s = Math.sin(t * Math.PI * 2)
    const c = Math.cos(t * Math.PI * 2)
    return {
      rot: {
        quadril: [lean, s * 6, c * 3], peito: [lean * 0.6, -s * 10, -c * 2], cabeca: [-lean, s * 5, 0], mandibula: [6], copa: [Math.sin(t * Math.PI * 4) * 3, 0, c * 3],
        coxa_e: [-s * swing, 0, 0], coxa_d: [s * swing, 0, 0], perna_e: [Math.max(0, c) * swing * 1.2], perna_d: [Math.max(0, -c) * swing * 1.2],
        braco_e: [s * swing * 0.9, 0, 4], braco_d: [-s * swing * 0.9, 0, -4], antebraco_e: [-16 - s * 10], antebraco_d: [-16 + s * 10],
      },
      pos: { quadril: [0, Math.abs(c) * 0.09 - 0.06, 0] },
    }
  }
  return { length, loop: true, keys: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [(length * i) / 8, at(i / 8)])) }
}
const REST = { quadril: [0], peito: [4], cabeca: [0], mandibula: [3], copa: [0], ...sides('braco', [0, 0, 2]), ...sides('antebraco', [-10]), ...sides('mao', [0]), ...sides('coxa', [0]), ...sides('perna', [0]) }
const ELDER_CLIPS = {
  Idle: { length: 3.2, loop: true, keys: {
    0: { rot: REST, pos: { quadril: [0, 0, 0] } },
    1.1: { rot: { ...REST, peito: [8, 3, 0], cabeca: [-4, 9, 0], mandibula: [9], copa: [3, 0, 2], ...sides('braco', [-4, 0, 6]), ...sides('antebraco', [-18]), ...sides('mao', [8]) }, pos: { quadril: [0, -0.04, 0] } },
    2.2: { rot: { ...REST, peito: [5, -3, 0], cabeca: [-2, -9, 0], mandibula: [2], copa: [-2, 0, -2], ...sides('braco', [3, 0, 3]), ...sides('antebraco', [-13]), ...sides('mao', [-5]) }, pos: { quadril: [0, -0.02, 0] } },
    3.2: { rot: REST, pos: { quadril: [0, 0, 0] } },
  } },
  Walk: stomp(1.5, 22, 4),
  Run: stomp(0.95, 32, 10),
  // Raízes: ergue os dois punhos e crava no chão aos 0,7 s.
  Attack: { length: 1.9, keys: {
    0: { rot: REST, pos: { quadril: [0, 0, 0] } },
    0.38: { rot: { ...REST, quadril: [-5], peito: [-14], cabeca: [-10], mandibula: [22], copa: [-8], ...sides('braco', [-128, 0, 14]), ...sides('antebraco', [-42]), ...sides('mao', [-20]) }, pos: { quadril: [0, 0.03, -0.1] } },
    0.6: { rot: { ...REST, quadril: [-8], peito: [-24], cabeca: [-14], mandibula: [34], copa: [-14], ...sides('braco', [-158, 0, 8]), ...sides('antebraco', [-52]), ...sides('mao', [-30]) }, pos: { quadril: [0, 0.06, -0.16] } },
    0.72: { rot: { ...REST, quadril: [16], peito: [30], cabeca: [-34], mandibula: [44], copa: [-26], ...sides('braco', [-46, 0, -6]), ...sides('antebraco', [-6]), ...sides('mao', [20]), ...sides('coxa', [-58, 0, 6]), ...sides('perna', [62]) }, pos: { quadril: [0, -0.62, 0.18] } },
    1.15: { rot: { ...REST, quadril: [16], peito: [32], cabeca: [-38], mandibula: [38], copa: [-30], ...sides('braco', [-48, 0, -5]), ...sides('antebraco', [-8]), ...sides('mao', [22]), ...sides('coxa', [-58, 0, 6]), ...sides('perna', [62]) }, pos: { quadril: [0, -0.64, 0.18] } },
    1.9: { rot: REST, pos: { quadril: [0, 0, 0] } },
  } },
  // Pulso de seiva: encolhe em volta do núcleo e abre o peito num rugido aos 0,7 s.
  Attack2: { length: 1.8, keys: {
    0: { rot: REST, pos: { quadril: [0, 0, 0] }, size: { copa: [1, 1, 1] } },
    0.4: { rot: { ...REST, quadril: [10], peito: [28], cabeca: [16], mandibula: [0], copa: [12], ...sides('braco', [-52, -24, -16]), ...sides('antebraco', [-78]), ...sides('mao', [-20]), ...sides('coxa', [-34, 0, 4]), ...sides('perna', [40]) }, pos: { quadril: [0, -0.26, 0] }, size: { copa: [0.94, 0.92, 0.94] } },
    0.62: { rot: { ...REST, quadril: [13], peito: [35], cabeca: [20], mandibula: [0], copa: [16], ...sides('braco', [-58, -28, -20]), ...sides('antebraco', [-88]), ...sides('mao', [-30]), ...sides('coxa', [-42, 0, 5]), ...sides('perna', [50]) }, pos: { quadril: [0, -0.36, 0] }, size: { copa: [0.9, 0.86, 0.9] } },
    0.74: { rot: { ...REST, quadril: [-6], peito: [-22], cabeca: [-26], mandibula: [50], copa: [-12], ...sides('braco', [22, 0, 74]), ...sides('antebraco', [-26]), ...sides('mao', [-30]) }, pos: { quadril: [0, 0.05, 0] }, size: { copa: [1.14, 1.16, 1.14] } },
    1.2: { rot: { ...REST, quadril: [-6], peito: [-20], cabeca: [-28, 6, 0], mandibula: [46], copa: [-8, 0, 3], ...sides('braco', [18, 0, 68]), ...sides('antebraco', [-30]), ...sides('mao', [-20]) }, pos: { quadril: [0, 0.03, 0] }, size: { copa: [1.05, 1.06, 1.05] } },
    1.8: { rot: REST, pos: { quadril: [0, 0, 0] }, size: { copa: [1, 1, 1] } },
  } },
  Hit: { length: 0.7, keys: {
    0: { rot: REST, pos: { quadril: [0, 0, 0] } },
    0.14: { rot: { ...REST, quadril: [-4, 6, 0], peito: [-14, 16, 5], cabeca: [-12, 14, 0], mandibula: [30], copa: [-12, 0, 6], ...sides('braco', [-16, 0, 26]), ...sides('antebraco', [-34]) }, pos: { quadril: [0, -0.03, -0.14] } },
    0.38: { rot: { ...REST, peito: [12, -5, 0], cabeca: [6, -4, 0], mandibula: [12], copa: [8, 0, -4], ...sides('braco', [6, 0, 6]) }, pos: { quadril: [0, -0.05, -0.05] } },
    0.7: { rot: REST, pos: { quadril: [0, 0, 0] } },
  } },
  Dead: { length: 2.4, keys: {
    0: { rot: REST, pos: { quadril: [0, 0, 0] } },
    0.5: { rot: { ...REST, quadril: [-6], peito: [-24], cabeca: [-34], mandibula: [54], copa: [-10], ...sides('braco', [-30, 0, 54]), ...sides('antebraco', [-60]) }, pos: { quadril: [0, 0.02, -0.08] } },
    1.2: { rot: { ...REST, quadril: [10], peito: [26], cabeca: [20], mandibula: [22], copa: [10], ...sides('braco', [-30, 0, 10]), ...sides('antebraco', [-30]), ...sides('coxa', [-76, 0, 8]), ...sides('perna', [104]) }, pos: { quadril: [0, -0.92, 0.1] } },
    1.9: { rot: { ...REST, quadril: [30], peito: [48, 6, 6], cabeca: [26, 8, 0], mandibula: [30], copa: [20], ...sides('braco', [-66, 0, 16]), ...sides('antebraco', [-10]), ...sides('coxa', [-92, 0, 10]), ...sides('perna', [118]) }, pos: { quadril: [0, -1.2, 0.2] } },
    2.4: { rot: { ...REST, quadril: [32], peito: [52, 6, 8], cabeca: [28, 8, 0], mandibula: [26], copa: [24], ...sides('braco', [-70, 0, 18]), ...sides('antebraco', [-8]), ...sides('coxa', [-94, 0, 10]), ...sides('perna', [118]) }, pos: { quadril: [0, -1.24, 0.2] } },
  } },
}

const TREE = [['arvore', null, [0, 0, 0]]]
export const MODELS = {
  arvore_carmesim_1: { kit: slender, bones: TREE },
  arvore_carmesim_2: { kit: oak, bones: TREE },
  arvore_carmesim_3: { kit: twisted, bones: TREE },
  broto_carmesim: { kit: sprout, bones: SPROUT_BONES, clips: SPROUT_CLIPS },
  anciao_casca: { kit: elder, bones: ELDER_BONES, clips: ELDER_CLIPS },
}
