/** Converte as peças do goblin esculpidas no sculta (arte/personagens/goblin-sculta) em goblin-partes.json. */
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptSimplifier } from 'meshoptimizer'

const dir = 'arte/personagens/goblin-sculta'
// [cor, triângulos no máximo]. Pele, íris e cabelo usam as cores que src/entities/hero.ts troca na criação de personagem.
const [SKIN, HAIR] = ['#96b95b', '#382b25']
const PARTS = { skin: [SKIN, 6000], inner: ['#c68468', 560], white: ['#e9ecd9', 400], iris: ['#477c43', 300], pupil: ['#1b2415', 200], shine: ['#ffffff', 80], lid: ['#2b201a', 256], brow: [HAIR, 256], lip: ['#55692f', 128], tusk: ['#f0e6c8', 256], gold: ['#d9a846', 240], hair: [HAIR, 4444], hairlight: ['#574036', 1530], band: ['#c08a42', 124], foot: [SKIN, 1800], hand: [SKIN, 2000] }

await MeshoptSimplifier.ready
const out = Object.entries(PARTS).map(([name, [color, budget]]) => {
  const lines = readFileSync(`${dir}/${name}.obj`, 'utf8').split('\n')
  // sculta é Z para cima com a frente em -Y; o jogo é Y para cima com a frente em +Z.
  const points = lines.filter((l) => l.startsWith('v ')).map((l) => l.split(/\s+/).slice(1, 4).map(Number)).map(([x, y, z]) => [x, z, -y])
  const ids = new Map()
  const weld = points.map((p) => { const k = p.map((v) => v.toFixed(5)).join(); if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k) })
  const unique = [...ids.keys()].map((k) => k.split(',').map(Number))
  const index = Uint32Array.from(lines.filter((l) => l.startsWith('f ')).flatMap((l) => {
    const f = l.split(/\s+/).slice(1).filter(Boolean).map((v) => weld[parseInt(v) - 1])
    return f.slice(2).flatMap((_, i) => [f[0], f[i + 1], f[i + 2]])
  }))
  const [small] = MeshoptSimplifier.simplify(index, Float32Array.from(unique.flat()), 3, Math.min(index.length, budget * 3), 0.02)
  const used = [...new Set(small)]
  const at = new Map(used.map((v, i) => [v, i]))
  const faces = Array.from({ length: small.length / 3 }, (_, i) => [...small.slice(i * 3, i * 3 + 3)].map((v) => at.get(v)))
  console.log(name, faces.length)
  return { name, color, vertices: used.map((v) => unique[v]), faces }
})
writeFileSync('tools/personagens/goblin-partes.json', JSON.stringify(out))
