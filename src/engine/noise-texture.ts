import * as THREE from 'three'
import { createNoise4D } from 'simplex-noise'
import { random } from '../world/layout.ts'

const SIZE = 128
let made: THREE.DataTexture | undefined

/**
 * Ruído simplex que se repete sem emenda, calculado uma vez e lido como textura por céu e água.
 * R: manchas largas. G: manchas finas. B: veios, para a malha de luz da água.
 */
export function noiseTexture(): THREE.DataTexture {
  if (made) return made
  const noise = createNoise4D(random(2718))
  // Duas voltas de círculo em 4D: as bordas opostas caem no mesmo ponto.
  const loop = (u: number, v: number, scale: number, shift: number) => {
    const r = scale / (Math.PI * 2)
    const [a, b] = [u * Math.PI * 2, v * Math.PI * 2]
    return noise(Math.cos(a) * r + shift, Math.sin(a) * r, Math.cos(b) * r + shift, Math.sin(b) * r)
  }
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = [x / SIZE, y / SIZE]
      const wide = loop(u, v, 4, 0) * 0.65 + loop(u, v, 9, 5) * 0.35
      const fine = loop(u, v, 12, 11) * 0.65 + loop(u, v, 24, 17) * 0.35
      const vein = 1 - Math.abs(loop(u, v, 7, 23) * 0.8 + loop(u, v, 14, 29) * 0.2)
      data.set([wide * 127.5 + 127.5, fine * 127.5 + 127.5, vein * 255, 255], (y * SIZE + x) * 4)
    }
  made = new THREE.DataTexture(data, SIZE, SIZE)
  made.wrapS = made.wrapT = THREE.RepeatWrapping
  made.magFilter = THREE.LinearFilter
  made.minFilter = THREE.LinearMipmapLinearFilter
  made.generateMipmaps = true
  made.needsUpdate = true
  return made
}
