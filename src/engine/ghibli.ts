/** Pedra e madeira "pintadas à mão" em canvas, e o material toon com contraluz fria e sombra azulada. */
import * as THREE from 'three'
import { toon } from './sculpt.ts'

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    let t = (a += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SIZE = 512
type Ctx = CanvasRenderingContext2D
export type Painted = { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }

function paper(): Ctx {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  return canvas.getContext('2d')!
}

function textures(color: Ctx, bump: Ctx, repeat: [number, number]): Painted {
  const [map, bumpMap] = [color, bump].map((c) => {
    const tex = new THREE.CanvasTexture(c.canvas)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(...repeat)
    tex.anisotropy = 4
    return tex
  })
  map.colorSpace = THREE.SRGBColorSpace
  return { map, bumpMap }
}

function fill(c: Ctx, style: string, points: number[]): void {
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c[i ? 'lineTo' : 'moveTo'](points[i], points[i + 1])
  c.closePath()
  c.fillStyle = style
  c.fill()
}

/** Blocos irregulares, rejunte escuro, luz em cima, sombra azulada embaixo, rachaduras e musgo. */
export function stoneTextures(seed: number, repeat: [number, number]): Painted {
  const rnd = mulberry32(seed)
  const ctx = paper()
  const bctx = paper()
  ctx.fillStyle = '#4b4a46'
  ctx.fillRect(0, 0, SIZE, SIZE)
  bctx.fillStyle = '#2a2a2a'
  bctx.fillRect(0, 0, SIZE, SIZE)

  const rows = 9
  const rowH = SIZE / rows
  const palette = ['#b9b19c', '#a7a89c', '#9aa39e', '#c2b79e', '#8f9794', '#b3aa96']
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH
    let x = -rnd() * 40
    while (x < SIZE + 40) {
      const w = rowH * (1.1 + rnd() * 1.4)
      const h = rowH * (0.86 + rnd() * 0.12)
      const pad = 2.2
      const base = palette[Math.floor(rnd() * palette.length)]
      const block = (c: Ctx, inset: number, style: string, jitter: number) => {
        const [l, t] = [x + pad + inset, y0 + pad + inset]
        const [rt, b] = [x + w - pad - inset, y0 + h - pad - inset]
        const j = () => (rnd() - 0.5) * jitter
        fill(c, style, [l + j(), t + j(), rt + j(), t + j(), rt + j(), b + j(), l + j(), b + j()])
      }
      block(ctx, -0.5, '#3c3a36', 2)
      block(ctx, 0.8, base, 2)
      const [l, rt, b] = [x + pad + 2, x + w - pad - 2, y0 + h - pad]
      ctx.globalAlpha = 0.55
      fill(ctx, '#e6dcc0', [l, y0 + pad + 2, rt, y0 + pad + 2, rt, y0 + pad + 7, l, y0 + pad + 8])
      ctx.globalAlpha = 0.45
      fill(ctx, '#2f3a4a', [l, b - 3, rt, b - 3, rt, b - 9, l, b - 8])
      ctx.globalAlpha = 1
      if (rnd() < 0.35) {
        ctx.strokeStyle = 'rgba(40,40,45,0.45)'
        ctx.lineWidth = 1
        ctx.beginPath()
        let cx = x + pad + w * (0.2 + rnd() * 0.6)
        let cy = y0 + pad + h * 0.2
        ctx.moveTo(cx, cy)
        for (let k = 0; k < 3; k++) ctx.lineTo((cx += (rnd() - 0.5) * 10), (cy += h * 0.18))
        ctx.stroke()
      }
      block(bctx, 1, '#d8d8d8', 1)
      bctx.globalAlpha = 0.35
      block(bctx, 4, '#888888', 1)
      bctx.globalAlpha = 1
      x += w
    }
  }

  for (let i = 0; i < 26; i++) {
    const [px, py, rad] = [rnd() * SIZE, rnd() * SIZE, 18 + rnd() * 42]
    const g = ctx.createRadialGradient(px, py, 2, px, py, rad)
    g.addColorStop(0, rnd() < 0.45 ? 'rgba(90,130,60,0.38)' : 'rgba(50,60,75,0.28)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2)
  }
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)'
    ctx.fillRect(rnd() * SIZE, rnd() * SIZE, 1.5, 1.5)
  }
  return textures(ctx, bctx, repeat)
}

/** Tábuas envelhecidas: veios, nós, topo queimado de sol e base com musgo. */
export function woodTextures(seed: number, repeat: [number, number]): Painted {
  const rnd = mulberry32(seed)
  const ctx = paper()
  const bctx = paper()
  ctx.fillStyle = '#2d2119'
  ctx.fillRect(0, 0, SIZE, SIZE)
  bctx.fillStyle = '#1a1a1a'
  bctx.fillRect(0, 0, SIZE, SIZE)

  const pw = SIZE / 8
  const tones = ['#8a5a34', '#7c4e2c', '#94643c', '#6f4527', '#9b6d44']
  for (let p = 0; p < 8; p++) {
    const gap = 2.5
    const w = pw - gap
    const x = p * pw + gap * 0.5
    const base = tones[Math.floor(rnd() * tones.length)]
    const grad = ctx.createLinearGradient(0, 0, 0, SIZE)
    for (const [at, color] of [[0, '#b98a5a'], [0.25, base], [0.78, base], [1, '#4a3424']] as const) grad.addColorStop(at, color)
    ctx.fillStyle = grad
    ctx.fillRect(x, 0, w, SIZE)
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(50,30,18,0.35)' : 'rgba(220,180,130,0.16)'
      ctx.lineWidth = 1 + rnd()
      ctx.beginPath()
      const gx = x + 3 + rnd() * (w - 6)
      ctx.moveTo(gx, 0)
      ctx.bezierCurveTo(gx + (rnd() - 0.5) * 8, SIZE * 0.33, gx + (rnd() - 0.5) * 8, SIZE * 0.66, gx + (rnd() - 0.5) * 5, SIZE)
      ctx.stroke()
    }
    if (rnd() < 0.4) {
      ctx.fillStyle = 'rgba(45,25,15,0.65)'
      ctx.beginPath()
      ctx.ellipse(x + w * 0.5, rnd() * SIZE, w * 0.16, 8, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(255,225,170,0.22)'
    ctx.fillRect(x, 0, 2.5, SIZE)
    ctx.fillStyle = 'rgba(20,12,8,0.45)'
    ctx.fillRect(x + w - 3, 0, 3, SIZE)
    bctx.fillStyle = '#cfcfcf'
    bctx.fillRect(x, 0, w, SIZE)
  }
  const moss = ctx.createLinearGradient(0, SIZE * 0.72, 0, SIZE)
  moss.addColorStop(0, 'rgba(70,95,45,0)')
  moss.addColorStop(1, 'rgba(70,95,45,0.55)')
  ctx.fillStyle = moss
  ctx.fillRect(0, SIZE * 0.72, SIZE, SIZE * 0.28)
  return textures(ctx, bctx, repeat)
}

export function ghibliMaterial(painted: Painted, bumpScale: number, rimColor: number, rimStrength: number): THREE.MeshToonMaterial {
  const material = toon({ ...painted, bumpScale })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(rimColor) }
    shader.uniforms.uRimStrength = { value: rimStrength }
    // Antes da neblina e da conversão de cor, para o brilho não atravessar a névoa.
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `float rimEdge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
        outgoingLight += uRimColor * rimEdge * uRimStrength;
        float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        float shade = 1.0 - smoothstep(0.03, 0.26, lum);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.62, 0.82, 1.45), shade * 0.35);
        #include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'ghibli-toon'
  return material
}
