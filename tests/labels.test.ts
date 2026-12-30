import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeLabels } from '../src/ui/labels.ts'

test('plaquinhas do mapa não se sobrepõem nem saem da folha', () => {
  const points = Array.from({ length: 8 }, (_, i) => ({ x: 100 + i * 6, y: 100 + (i % 3) * 5, w: 120, h: 28 }))
  const boxes = placeLabels(points, 900, 900)
  boxes.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 900 && a.y + a.h <= 900)
    for (const b of boxes.slice(i + 1)) assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))
  })
})

test('plaquinhas desviam dos letreiros pintados no mapa', () => {
  const sign = { x: 40, y: 110, w: 120, h: 40 }
  const [box] = placeLabels([{ x: 100, y: 100, w: 80, h: 22 }], 900, 900, [sign])
  assert.ok(box.y + box.h <= sign.y || box.y >= sign.y + sign.h || box.x >= sign.x + sign.w || box.x + box.w <= sign.x)
})
