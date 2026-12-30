/** O mapa pintado (public/assets/textures/mapa_eldren.webp) e onde cada ponto do mundo cai nele. */
import { BOUNDS, DEPTH, PLACES, WIDTH, type PlaceId, type Point } from '../world/layout.ts'
import type { Box } from './labels.ts'

export const ATLAS_SIZE = 788
export const MAP_FONT = '"Alegreya SC", Georgia, serif'

/** Nomes que entram no mapa quando o lugar é descoberto. Valebruma e as regiões já estão pintadas. */
export const ATLAS_SITES: { id: PlaceId; name: string }[] = [
  { id: 'castle_keep', name: 'Castelo do Rei Caído' },
  { id: 'ruin_hall', name: 'Ruínas de Kael’Thar' },
  { id: 'hunters_camp', name: 'Caçadores' },
  { id: 'crystal', name: 'Clareira do Cristal' },
  { id: 'mine_yard', name: 'Mina de Pedraluz' },
  { id: 'shadow_market', name: 'Mercado das Sombras' },
  { id: 'vila_pantano', name: 'Vila do Pântano' },
  { id: 'porto_nevoa', name: 'Porto das Névoas' },
  { id: 'caverna_neve', name: 'Caverna da Serra' },
  { id: 'mina_abandonada', name: 'Mina Abandonada' },
  { id: 'ruinas_bosque', name: 'Ruínas do Bosque' },
  { id: 'templo_submerso', name: 'Templo Submerso' },
  { id: 'crimson_woods', name: 'Bosque Carmesim' },
  { id: 'torre_mago', name: 'Torre do Mago' },
  { id: 'arena_perdida', name: 'Arena Perdida' },
  { id: 'cripta_mira', name: 'Cripta do Cemitério' },
  { id: 'acamp_bandidos', name: 'Bandidos' },
  { id: 'coracao_bosque', name: 'Coração do Bosque' },
  { id: 'tesouro_pico', name: 'Tesouro do Pico' },
]

/** Letreiros pintados na imagem e o moinho: nenhuma plaquinha pode cobri-los. */
export const PAINTED: Box[] = [
  { x: 20, y: 18, w: 212, h: 92 }, { x: 592, y: 126, w: 126, h: 72 }, { x: 204, y: 272, w: 132, h: 70 },
  { x: 580, y: 286, w: 118, h: 62 }, { x: 312, y: 518, w: 168, h: 52 }, { x: 262, y: 704, w: 364, h: 66 }, { x: 484, y: 32, w: 22, h: 42 },
]

const linear = (p: Point): [number, number] => [((p.x - BOUNDS.minX) / WIDTH) * ATLAS_SIZE, ((p.z - BOUNDS.minZ) / DEPTH) * ATLAS_SIZE]

/** Pé de cada desenho na imagem, em pixels. */
export const DRAWN: Partial<Record<PlaceId, [number, number]>> = {
  castle_keep: [399, 77], coracao_bosque: [496, 74], ruinas_bosque: [469, 121], caverna_neve: [269, 113], tesouro_pico: [188, 142],
  mina_abandonada: [157, 239], ruin_hall: [270, 215], crystal: [361, 220], mine_yard: [402, 240], hunters_camp: [385, 260], fork: [359, 266],
  acamp_bandidos: [479, 422], vila_pantano: [624, 406], porto_nevoa: [667, 434], templo_submerso: [667, 534], arena_perdida: [583, 591],
  cripta_mira: [431, 665], torre_mago: [101, 541], square: [394, 592], gate_north: [401, 517], shadow_market: [244, 691], dark_wood: [289, 658],
}
// Pontes, curvas de rio e a costa completam a malha onde não há lugar com nome.
const TIES: [Point, [number, number]][] = [
  ...(Object.entries(DRAWN) as [PlaceId, [number, number]][]).map(([id, at]): [Point, [number, number]] => [PLACES[id], at]),
  [{ x: -4, z: -180 }, [402, 449]], [{ x: 420, z: -170 }, [661, 459]], [{ x: 195, z: 110 }, [536, 630]], [{ x: -260, z: -260 }, [231, 416]],
  [{ x: -582, z: -300 }, [33, 395]], [{ x: -580, z: 23 }, [42, 545]], [{ x: -450, z: 143 }, [101, 634]], [{ x: 528, z: -450 }, [735, 291]], [{ x: 490, z: -300 }, [712, 385]],
  ...[BOUNDS.minX, BOUNDS.minX + WIDTH].flatMap((x) => [BOUNDS.minZ, BOUNDS.minZ + DEPTH].map((z): [Point, [number, number]] => [{ x, z }, linear({ x, z })])),
]

/** Do mundo para a imagem: escala direta, corrigida pelo desvio dos pontos conhecidos mais próximos. */
export function toAtlas(p: Point): [number, number] {
  const [x, y] = linear(p)
  let [dx, dy, total] = [0, 0, 0]
  for (const [world, [ax, ay]] of TIES) {
    const [lx, ly] = linear(world)
    const weight = 1 / ((x - lx) ** 2 + (y - ly) ** 2 + 1e-6)
    dx += (ax - lx) * weight; dy += (ay - ly) * weight; total += weight
  }
  return [x + dx / total, y + dy / total]
}
