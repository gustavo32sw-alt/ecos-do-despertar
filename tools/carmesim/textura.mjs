/** Textura única do Bosque Carmesim (512 px): casca desenhada à esquerda, amostras de cor embaixo dela e cachos de folhas de bordo à direita. */
import { crc32, deflateSync } from 'node:zlib'
import { random } from './malha.mjs'

export const SIZE = 512
/** Altura útil da casca; ela emenda na horizontal. */
export const BARK = { w: 256, h: 480 }
/** Cores chapadas: quadrados de 32 px na faixa de baixo. */
export const SWATCH = { sombra: 0, sangue: 1, brasa: 2, preto: 3, osso: 4, ambar: 5, lava: 6, musgo: 7 }
const SWATCHES = ['#5e1a24', '#8f2426', '#c4512a', '#1a1012', '#d9c49a', '#ffc23d', '#ff4a26', '#6a7a3c']
/** Oito cachos de 128 px: quatro tons (linha), dois desenhos (coluna). */
export const CELL = 128
const TONES = [['#6d1c2a', '#8c2730', '#4a1220'], ['#a32a2b', '#c43a30', '#6f1a22'], ['#c94a2a', '#e0692f', '#8a2a22'], ['#dd7a30', '#f0a03f', '#a3451f']]

const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
const LEAF = [[0, -1], [0.13, -0.62], [0.3, -0.7], [0.27, -0.42], [0.62, -0.62], [0.6, -0.42], [0.92, -0.3], [0.66, -0.12], [0.74, 0.04], [0.36, 0.1], [0.42, 0.34], [0.08, 0.26], [0.05, 0.62]]
const maple = [...LEAF, ...LEAF.slice(1).reverse().map(([x, y]) => [-x, y])]
const inside = (poly, x, y) => {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[ax, ay], [bx, by]] = [poly[i], poly[j]]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

function leaves(pixels) {
  const rnd = random(77)
  const S = 3
  for (let row = 0; row < 4; row++) for (let column = 0; column < 2; column++) {
    const [ox, oy] = [256 + column * CELL, row * CELL]
    const ink = rgb(TONES[row][2])
    const big = new Float32Array((CELL * S) ** 2 * 4)
    const count = 13
    const items = Array.from({ length: count }, (_, i) => {
      const [a, far] = [i * 2.4 + column, Math.sqrt((count - i) / count) * 40]
      return { x: 64 + Math.cos(a) * far, y: 64 + Math.sin(a) * far, r: 17 + rnd() * 6, turn: a + Math.PI / 2 + (rnd() - 0.5), light: 1 - far / 40 + rnd() * 0.5 }
    })
    for (const { x, y, r, turn, light } of items) {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
      const [base, high] = [rgb(TONES[row][0]), rgb(TONES[row][1])]
      const reach = Math.ceil((r + 4) * S)
      for (let py = Math.max(0, Math.floor(y * S - reach)); py < Math.min(CELL * S, y * S + reach); py++)
        for (let px = Math.max(0, Math.floor(x * S - reach)); px < Math.min(CELL * S, x * S + reach); px++) {
          const [dx, dy] = [(px / S - x) / r, (py / S - y) / r]
          const [lx, ly] = [dx * cos + dy * sin, -dx * sin + dy * cos]
          const body = inside(maple, lx, ly)
          if (!body && !inside(maple, lx / 1.16, ly / 1.12 - 0.01)) continue
          const vein = body && (Math.abs(lx) < 0.035 || Math.abs(Math.abs(lx) * 0.75 + ly - 0.1) < 0.03) && ly > -0.75
          const tone = !body ? ink : vein ? ink.map((c, k) => c * 0.4 + base[k] * 0.6) : lx > 0 === light > 0.7 ? high : base
          big.set([...tone, 255], (py * CELL * S + px) * 4)
        }
    }
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const sum = [0, 0, 0, 0]
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const o = ((y * S + j) * CELL * S + x * S + i) * 4
        if (big[o + 3]) for (let k = 0; k < 4; k++) sum[k] += big[o + k]
      }
      const n = sum[3] / 255
      // Transparente mas com a cor da folha: o mipmap não puxa um halo escuro.
      pixels.set(n ? [sum[0] / n, sum[1] / n, sum[2] / n, sum[3] / (S * S)] : [...rgb(TONES[row][0]), 0], ((oy + y) * SIZE + ox + x) * 4)
    }
  }
}

function bark(pixels) {
  const rnd = random(5)
  const grid = Array.from({ length: 64 * 64 }, rnd)
  const noise = (x, y, wrap) => {
    const [ix, iy] = [Math.floor(x), Math.floor(y)]
    const [fx, fy] = [x - ix, y - iy].map((t) => t * t * (3 - 2 * t))
    const g = (a, b) => grid[(((b % 64) + 64) % 64) * 64 + (((a % wrap) + wrap) % wrap)]
    return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy
  }
  const tones = ['#4a3026', '#654433', '#7d5841', '#96704f'].map(rgb)
  const ink = rgb('#2a1a17')
  for (let y = 0; y < BARK.h; y++) for (let x = 0; x < BARK.w; x++) {
    const bend = noise(x / 32, y / 60, 8) * 1.6
    const strand = noise(x / 16 + bend, y / 110, 16)
    const fine = noise(x / 8 + bend * 2, y / 46 + 9, 32)
    const split = Math.abs(strand - 0.5)
    const thin = Math.abs(fine - 0.5)
    const tone = tones[Math.max(0, Math.min(3, Math.floor((strand * 0.75 + fine * 0.45) * 3.6 - 0.35)))]
    const line = Math.max(1 - Math.max(0, split - 0.018) / 0.014, (1 - Math.max(0, thin - 0.012) / 0.012) * 0.65)
    const k = Math.max(0, Math.min(1, line))
    pixels.set([...tone.map((c, i) => c * (1 - k) + ink[i] * k), 255], (y * SIZE + x) * 4)
  }
  SWATCHES.forEach((hex, i) => { for (let y = BARK.h; y < SIZE; y++) for (let x = 0; x < 32; x++) pixels.set([...rgb(hex), 255], (y * SIZE + i * 32 + x) * 4) })
}

export function texture() {
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4)
  bark(pixels)
  leaves(pixels)
  const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1))
  for (let y = 0; y < SIZE; y++) raw.set(pixels.subarray(y * SIZE * 4, (y + 1) * SIZE * 4), y * (SIZE * 4 + 1) + 1)
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(SIZE, 0)
  head.writeUInt32BE(SIZE, 4)
  head.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
