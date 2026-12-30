import * as THREE from 'three'

export type ProceduralMaterialMaps = {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d')!]
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Madeira estilizada com tábuas, veios curvos e juntas escuras. */
export function createWoodMaps(repeatX = 1, repeatY = 1): ProceduralMaterialMaps {
  const [colC, col] = makeCanvas(512)
  const [bmpC, bmp] = makeCanvas(512)
  const [rghC, rgh] = makeCanvas(512)

  col.fillStyle = '#7c5132'
  col.fillRect(0, 0, 512, 512)
  bmp.fillStyle = '#888888'
  bmp.fillRect(0, 0, 512, 512)
  rgh.fillStyle = '#c8c8c8'
  rgh.fillRect(0, 0, 512, 512)

  const planks = 6
  const pw = 512 / planks
  for (let p = 0; p < planks; p++) {
    const x0 = p * pw
    const shade = (p % 2 === 0 ? 8 : -8) + Math.sin(p * 2.1) * 6
    col.fillStyle = `rgb(${124 + shade}, ${81 + shade * 0.7}, ${50 + shade * 0.5})`
    col.fillRect(x0 + 2, 0, pw - 4, 512)

    for (let v = 0; v < 14; v++) {
      const vx = x0 + 6 + (v / 14) * (pw - 12)
      col.strokeStyle = v % 3 === 0 ? 'rgba(54, 30, 14, 0.35)' : 'rgba(190, 138, 86, 0.22)'
      col.lineWidth = 1.5
      bmp.strokeStyle = v % 3 === 0 ? 'rgba(40,40,40,0.45)' : 'rgba(220,220,220,0.2)'
      bmp.lineWidth = 1.4
      col.beginPath(); bmp.beginPath()
      for (let y = 0; y <= 512; y += 32) {
        const wave = Math.sin(y * 0.018 + p * 1.7 + v * 0.9) * 3.5
        if (y === 0) { col.moveTo(vx + wave, y); bmp.moveTo(vx + wave, y) }
        else { col.lineTo(vx + wave, y); bmp.lineTo(vx + wave, y) }
      }
      col.stroke(); bmp.stroke()
    }

    col.fillStyle = '#2d1a0d'
    col.fillRect(x0, 0, 3, 512)
    bmp.fillStyle = '#101010'
    bmp.fillRect(x0, 0, 3, 512)
    rgh.fillStyle = '#f0f0f0'
    rgh.fillRect(x0, 0, 3, 512)
  }

  return {
    map: finalizeTexture(colC, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bmpC, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(rghC, repeatX, repeatY, false),
  }
}

/** Tijolo/pedra com argamassa recuada e luz pintada no topo. */
export function createBrickMaps(repeatX = 2, repeatY = 2, baseHex = '#8d8278'): ProceduralMaterialMaps {
  const [colC, col] = makeCanvas(512)
  const [bmpC, bmp] = makeCanvas(512)
  const [rghC, rgh] = makeCanvas(512)
  const base = new THREE.Color(baseHex)

  col.fillStyle = '#47413c'
  col.fillRect(0, 0, 512, 512)
  bmp.fillStyle = '#202020'
  bmp.fillRect(0, 0, 512, 512)
  rgh.fillStyle = '#f2f2f2'
  rgh.fillRect(0, 0, 512, 512)

  const rows = 8
  const cols = 4
  const rh = 512 / rows
  const cw = 512 / cols

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5
    for (let cIdx = -1; cIdx <= cols; cIdx++) {
      const bx = cIdx * cw + offset + 4
      const by = r * rh + 4
      const bw = cw - 8
      const bh = rh - 8

      const tint = base.clone().offsetHSL(0, 0, Math.sin(r * 3.1 + cIdx * 7.7) * 0.05)
      col.fillStyle = `#${tint.getHexString()}`
      col.fillRect(bx, by, bw, bh)

      col.fillStyle = 'rgba(255, 244, 224, 0.14)'
      col.fillRect(bx, by, bw, 5)
      col.fillStyle = 'rgba(20, 16, 28, 0.22)'
      col.fillRect(bx, by + bh - 5, bw, 5)

      bmp.fillStyle = '#d4d4d4'
      bmp.fillRect(bx, by, bw, bh)
      rgh.fillStyle = '#b4b4b4'
      rgh.fillRect(bx, by, bw, bh)
    }
  }

  return {
    map: finalizeTexture(colC, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bmpC, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(rghC, repeatX, repeatY, false),
  }
}

/** Piso de lajes de pedra com oclusão nos cantos. */
export function createFloorTileMaps(repeatX = 3, repeatY = 3): ProceduralMaterialMaps {
  const [colC, col] = makeCanvas(512)
  const [bmpC, bmp] = makeCanvas(512)
  const [rghC, rgh] = makeCanvas(512)

  col.fillStyle = '#534c49'
  col.fillRect(0, 0, 512, 512)
  bmp.fillStyle = '#242424'
  bmp.fillRect(0, 0, 512, 512)
  rgh.fillStyle = '#e6e6e6'
  rgh.fillRect(0, 0, 512, 512)

  const grid = 4
  const s = 512 / grid
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const px = x * s + 5
      const py = y * s + 5
      const sz = s - 10
      const shade = ((x + y * 3) % 3 - 1) * 10
      col.fillStyle = `rgb(${156 + shade}, ${146 + shade}, ${134 + shade})`
      col.fillRect(px, py, sz, sz)
      col.fillStyle = 'rgba(255,250,235,0.12)'
      col.fillRect(px, py, sz, 6)
      bmp.fillStyle = '#dcdcdc'
      bmp.fillRect(px, py, sz, sz)
      rgh.fillStyle = '#a8a8a8'
      rgh.fillRect(px, py, sz, sz)
    }
  }

  return {
    map: finalizeTexture(colC, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bmpC, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(rghC, repeatX, repeatY, false),
  }
}
