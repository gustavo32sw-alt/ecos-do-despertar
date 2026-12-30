import { Map as RotMap, RNG } from 'rot-js'

export const MINE_PLAN = { width: 27, height: 27, seed: 318254 }
export const RUIN_PLAN = { width: 56, height: 47, seed: 62250, tile: 1.7 }

/** Planta fixa para detalhes das galerias e da arena, sem mover os caminhos das missões. */
export function dungeonCells(width: number, height: number, seed: number): Uint8Array {
  const previous = RNG.getState()
  const cells = new Uint8Array(width * height)
  try {
    RNG.setSeed(seed)
    new RotMap.Digger(width, height, { timeLimit: 1000 }).create((x, y, wall) => {
      cells[y * width + x] = wall ? 0 : 1
    })
  } finally {
    RNG.setState(previous)
  }
  return cells
}
