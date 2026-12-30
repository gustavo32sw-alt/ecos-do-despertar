import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ATLAS_SIZE, DRAWN, toAtlas } from '../src/ui/atlas.ts'
import { BOUNDS, DEPTH, PLACES, WIDTH, edgeDistance, type PlaceId } from '../src/world/layout.ts'

test('cada lugar cai em cima do seu desenho no mapa pintado', () => {
  for (const [id, [x, y]] of Object.entries(DRAWN) as [PlaceId, [number, number]][]) {
    const at = toAtlas(PLACES[id])
    assert.ok(Math.hypot(at[0] - x, at[1] - y) < 0.5, id)
  }
})

test('o marcador nunca anda ao contrário nem sai da imagem', () => {
  const step = 10
  for (let x = BOUNDS.minX; x <= BOUNDS.minX + WIDTH - step; x += step)
    for (let z = BOUNDS.minZ; z <= BOUNDS.minZ + DEPTH - step; z += step) {
      const [a, east, south] = [toAtlas({ x, z }), toAtlas({ x: x + step, z }), toAtlas({ x, z: z + step })]
      assert.ok(east[0] > a[0] && south[1] > a[1], `${x},${z}`)
      assert.ok(edgeDistance(x, z) > 0 || (Math.min(...a) > 0 && Math.max(...a) < ATLAS_SIZE), `${x},${z}`)
    }
})
