import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arrival, at, bed, BOUNDS, BRIDGES, edgeDistance, height, inMine, MARKET, MARKET_MOUTH, PASSES, PATHS, PLACES, RUIN_HALLS, type PlaceId, type Point } from '../src/world/layout.ts'
import { CRIMSON_WOODS_REGION } from '../src/data/crimson-woods.ts'
import { SEA_LEVEL, riverDistance } from '../src/world/terrain.ts'
import { newGame, parseSave, START } from '../src/game/state.ts'

const STEP = 3
/** Tudo o que se alcança a pé a partir da chegada; `shut` fecha passagens. */
function walk(shut: (Point & { r: number })[] = []): (p: Point) => boolean {
  const key = (i: number, j: number) => i * 10000 + j
  const open = (i: number, j: number) => {
    const [x, z] = [i * STEP, j * STEP]
    return x > BOUNDS.minX && x < BOUNDS.maxX && z > BOUNDS.minZ && z < BOUNDS.maxZ &&
      edgeDistance(x, z) <= 0 && !shut.some((s) => Math.hypot(x - s.x, z - s.z) < s.r)
  }
  const first: [number, number] = [Math.round(START.x / STEP), Math.round(START.z / STEP)]
  const seen = new Set([key(...first)])
  const queue = [first]
  for (let n = 0; n < queue.length; n++) {
    const [i, j] = queue[n]
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as [number, number][])
      if (!seen.has(key(a, b)) && open(a, b)) { seen.add(key(a, b)); queue.push([a, b]) }
  }
  return (p) => [0, 1, -1, 2, -2].some((a) => [0, 1, -1, 2, -2].some((b) => seen.has(key(Math.round(p.x / STEP) + a, Math.round(p.z / STEP) + b))))
}

test('todo lugar da superfície é alcançável a pé', () => {
  const reached = walk()
  const lost = Object.entries(PLACES).filter(([, p]) => !inMine(p.x) && !reached(p)).map(([id]) => id)
  assert.deepEqual(lost, [])
})

test('ruínas e mercado continuam fechados fora da entrada', () => {
  const [from, to, half] = RUIN_HALLS[0]
  assert.equal(walk([{ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, r: half + 4 }])(PLACES.ruin_vault), false)
  const length = Math.hypot(MARKET.x - MARKET_MOUTH.x, MARKET.z - MARKET_MOUTH.z)
  const ivy = { x: MARKET_MOUTH.x + ((MARKET.x - MARKET_MOUTH.x) / length) * 4.6, z: MARKET_MOUTH.z + ((MARKET.z - MARKET_MOUTH.z) / length) * 4.6, r: 17 }
  assert.equal(walk([ivy])(MARKET), false)
})

test('a vila não se moveu, o resto andou em bloco e saves antigos vão junto', () => {
  assert.deepEqual(at(30, 85), { x: 30, z: -85 })
  assert.equal(at(266, 220).x, 766)
  const old = { ...newGame('A'), version: 1, position: { x: 95, z: -305 } }
  assert.deepEqual(parseSave(JSON.stringify(old)).position, at(95, 305))
  for (const id of ['square', 'castle_keep', 'vila_pantano', 'ruin_vault'] as const) assert.ok(Number.isFinite(height(PLACES[id].x, PLACES[id].z)))
})

test('a viagem rápida nunca deixa você dentro de um paredão', () => {
  const stuck = (Object.keys(PLACES) as PlaceId[]).filter((id) => !inMine(PLACES[id].x) && edgeDistance(arrival(id).x, arrival(id).z) > 0)
  assert.deepEqual(stuck, [])
})

test('Valebruma é fechada por montanhas: sem os desfiladeiros não se sai', () => {
  const reached = walk([...PASSES.map((pass) => ({ ...pass[1], r: 16 })), { x: -88, z: 72, r: 24 }])
  assert.equal(reached(PLACES.square), true)
  for (const id of ['hunters_camp', 'torre_mago', 'vila_pantano', 'castle_keep'] as const) assert.equal(reached(PLACES[id]), false, id)
})

test('o bosque carmesim só se alcança pela estrada do norte, e a torre só pelo bosque', () => {
  const { road, center } = CRIMSON_WOODS_REGION
  const gate = { x: (road[3].x + road[4].x) / 2, z: (road[3].z + road[4].z) / 2, r: 20 }
  const outside = walk([gate])
  assert.equal(outside(center), false)
  assert.equal(outside(PLACES.torre_mago), false)
  assert.equal(outside(PLACES.vila_pantano), true)
  assert.equal(walk([{ ...road[9], r: 26 }, { ...road[10], r: 26 }])(PLACES.torre_mago), false)
})

test('a estrada do bosque é livre do começo ao pé da torre', () => {
  const { road } = CRIMSON_WOODS_REGION
  for (let i = 1; i < road.length; i++)
    for (let t = 0; t <= 1; t += 0.005) {
      const [x, z] = [road[i - 1].x + (road[i].x - road[i - 1].x) * t, road[i - 1].z + (road[i].z - road[i - 1].z) * t]
      assert.ok(edgeDistance(x, z) < -1, `${x.toFixed(1)},${z.toFixed(1)}`)
    }
})

test('Brotos e Ancião nascem onde dá para lutar', () => {
  const { nests, elder } = CRIMSON_WOODS_REGION
  for (const p of [...nests, elder]) {
    assert.ok(edgeDistance(p.x, p.z) < -3 && Math.hypot(p.x + 320, p.z + 70) < 98, `${p.x},${p.z}`)
    assert.ok(p === elder || Math.hypot(p.x - elder.x, p.z - elder.z) > 38, `${p.x},${p.z} perto demais do Ancião`)
  }
})

test('atrás da torre só há mar, bem abaixo', () => {
  const { x, z } = PLACES.torre_mago
  for (let d = 14; x - d > BOUNDS.minX + 9; d += 4) assert.ok(bed(x - d, z) < SEA_LEVEL - 4, `${d} m`)
  assert.ok(height(x, z) - SEA_LEVEL > 40)
})

test('toda estrada que cruza um rio passa por cima de uma ponte', () => {
  assert.equal(BRIDGES.length, 9)
  for (const { points } of PATHS)
    for (let i = 1; i < points.length; i++)
      for (let t = 0; t < 1; t += 0.02) {
        const [x, z] = [points[i - 1].x + (points[i].x - points[i - 1].x) * t, points[i - 1].z + (points[i].z - points[i - 1].z) * t]
        if (riverDistance(x, z) < 6) assert.ok(height(x, z) > bed(x, z) + 0.6, `${x.toFixed()},${z.toFixed()}`)
      }
})

test('as pontes encostam no chão nas pontas e nunca afundam nele', () => {
  for (const b of BRIDGES)
    for (let u = -b.half - 0.5; u <= b.half + 0.5; u += 0.25) {
      const [x, z] = [b.x + b.dx * u, b.z + b.dz * u]
      assert.ok(height(x, z) > bed(x, z) - 0.05, `${b.x.toFixed()},${b.z.toFixed()} u=${u}`)
      assert.ok(Math.abs(height(x + b.dx * 0.25, z + b.dz * 0.25) - height(x, z)) < 0.2, `degrau em ${b.x.toFixed()},${b.z.toFixed()} u=${u}`)
    }
})
