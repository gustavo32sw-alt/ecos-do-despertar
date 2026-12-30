import { edgeDistance, height, type Point } from './layout.ts'

type Circle = Point & { r: number }
type Box = Point & { hw: number; hd: number; angle: number; height: number; wall: number; top: number }

/** Círculos num quadriculado: com a mata do mundo aberto são milhares. */
const grid = new Map<number, Circle[]>()
const CELL = 8
let widest = 0
const cellKey = (i: number, j: number) => i * 4096 + j
function near(x: number, z: number, reach: number): Circle[] {
  const span = reach + widest
  const found: Circle[] = []
  for (let i = Math.floor((x - span) / CELL); i <= Math.floor((x + span) / CELL); i++)
    for (let j = Math.floor((z - span) / CELL); j <= Math.floor((z + span) / CELL); j++) found.push(...(grid.get(cellKey(i, j)) ?? []))
  return found
}
const boxes: Box[] = []
const walls: Box[] = []

export function addCircle(x: number, z: number, r: number): void {
  const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL))
  const cell = grid.get(key)
  if (cell) cell.push({ x, z, r })
  else grid.set(key, [{ x, z, r }])
  widest = Math.max(widest, r)
}
/** `wall`: até que altura a caixa é parede cheia, que esconde o que está atrás; 0 = dá para ver através.
 * Devolve como retirar a caixa, para as barreiras que a história abre. */
export function addBox(x: number, z: number, w: number, d: number, angle = 0, tall = 4, wall = 0): () => void {
  const box = { x, z, hw: w / 2, hd: d / 2, angle, height: tall, wall, top: wall && height(x, z) + wall }
  if (wall) walls.push(box)
  boxes.push(box)
  return () => {
    boxes.splice(boxes.indexOf(box), 1)
    if (wall) walls.splice(walls.indexOf(box), 1)
  }
}

const toLocal = (box: Box, x: number, z: number): [number, number] => {
  const [cos, sin] = [Math.cos(box.angle), Math.sin(box.angle)]
  const [dx, dz] = [x - box.x, z - box.z]
  return [dx * cos - dz * sin, dx * sin + dz * cos]
}

/** Empurra um corpo circular para fora dos obstáculos e para dentro do limite do mapa. */
export function resolve(position: Point, radius: number): void {
  for (const c of near(position.x, position.z, radius)) {
    const [dx, dz] = [position.x - c.x, position.z - c.z]
    const reach = c.r + radius
    const distance = Math.hypot(dx, dz)
    if (distance < reach && distance > 1e-5) {
      position.x = c.x + (dx / distance) * reach
      position.z = c.z + (dz / distance) * reach
    }
  }
  for (const box of boxes) {
    const [lx, lz] = toLocal(box, position.x, position.z)
    const [ex, ez] = [box.hw + radius, box.hd + radius]
    if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) continue
    const pushX = ex - Math.abs(lx) < ez - Math.abs(lz)
    const nx = pushX ? Math.sign(lx || 1) * ex : lx
    const nz = pushX ? lz : Math.sign(lz || 1) * ez
    const [cos, sin] = [Math.cos(box.angle), Math.sin(box.angle)]
    position.x = box.x + nx * cos + nz * sin
    position.z = box.z - nx * sin + nz * cos
  }
  const edge = edgeDistance(position.x, position.z) + radius
  if (edge > 0) {
    const step = 0.05
    const gx = edgeDistance(position.x + step, position.z) - edgeDistance(position.x - step, position.z)
    const gz = edgeDistance(position.x, position.z + step) - edgeDistance(position.x, position.z - step)
    const length = Math.hypot(gx, gz) || 1
    position.x -= (gx / length) * edge
    position.z -= (gz / length) * edge
  }
}

/** Um círculo deste raio cabe aqui sem encostar em nada? */
export const free = (x: number, z: number, r: number): boolean =>
  !near(x, z, r).some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r) &&
  !boxes.some((box) => { const [lx, lz] = toLocal(box, x, z); return Math.hypot(Math.max(0, Math.abs(lx) - box.hw), Math.max(0, Math.abs(lz) - box.hd)) < r })

/** Há uma construção neste ponto? Usado pela câmera e pela linha de visão das interações. */
export function blocked(x: number, y: number, z: number, ground: number, margin = 0.25): boolean {
  return boxes.some((box) => {
    if (y > ground + box.height + margin) return false
    const [lx, lz] = toLocal(box, x, z)
    return Math.abs(lx) < box.hw + margin && Math.abs(lz) < box.hd + margin
  })
}

/** Este ponto está dentro de uma parede cheia? Encolhe a caixa: na dúvida, não esconde. */
export const walled = (x: number, y: number, z: number): boolean =>
  walls.some((box) => {
    if (y > box.top || Math.abs(x - box.x) > 12 || Math.abs(z - box.z) > 12) return false
    const [lx, lz] = toLocal(box, x, z)
    return Math.abs(lx) < box.hw - 0.4 && Math.abs(lz) < box.hd - 0.4
  })
