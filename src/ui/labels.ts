export type Box = { x: number; y: number; w: number; h: number }

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** Põe cada plaquinha abaixo do ponto (o desenho fica acima dele); se bater em outra ou num trecho reservado, tenta acima, aos lados e mais longe. */
export function placeLabels(points: Box[], width: number, height: number, reserved: Box[] = []): Box[] {
  const taken: Box[] = [...reserved, ...points.map((p) => ({ x: p.x - 11, y: p.y - 11, w: 22, h: 22 }))]
  return points.map(({ x, y, w, h }) => {
    const spots: Box[] = []
    for (let step = 0; step < 6; step++) {
      const gap = 13 + step * (h + 2)
      for (const [dx, dy] of [[-w / 2, gap], [-w / 2, -gap - h], [gap, -h / 2], [-gap - w, -h / 2]])
        spots.push({ x: Math.max(0, Math.min(width - w, x + dx)), y: Math.max(0, Math.min(height - h, y + dy)), w, h })
    }
    const box = spots.find((s) => taken.every((t) => !overlaps(s, t))) ?? spots[0]
    taken.push(box)
    return box
  })
}
