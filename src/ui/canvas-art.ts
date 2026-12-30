import type { ItemId } from '../data/items.ts'

export type ArtId =
  | ItemId
  | 'sword_travel'
  | 'bow_travel'
  | 'coin'
  | 'crest'
  | 'skill_attack'
  | 'skill_heavy'
  | 'skill_block'
  | 'skill_dodge'
  | 'skill_essence'
  | 'skill_life'
  | 'skill_stone'
  | 'slot_helm'
  | 'slot_chest'
  | 'slot_boots'
  | 'slot_shield'
  | 'slot_amulet'

/**
 * Motor de iconografia RPG original em Canvas 2D (master 256x256 -> escala 0..100).
 * Proibido contorno preto cartoon ou silhuetas de emoji (estrela 5 pontas, gota de fogo,
 * nuvem de vento, escudo chapado). Usa planos facetados, chanfros metálicos, refração
 * interna, filigrana geométrica e iluminação de borda (rim light).
 */
type Painter = (g: CanvasRenderingContext2D) => void

function poly(g: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], close = true): void {
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  if (close) g.closePath()
}

function lin(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: readonly (readonly [number, string])[],
): CanvasGradient {
  const gr = g.createLinearGradient(x0, y0, x1, y1)
  for (const [t, c] of stops) gr.addColorStop(t, c)
  return gr
}

function rad(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  stops: readonly (readonly [number, string])[],
): CanvasGradient {
  const gr = g.createRadialGradient(x, y, 0.5, x, y, r)
  for (const [t, c] of stops) gr.addColorStop(t, c)
  return gr
}

function facet(
  g: CanvasRenderingContext2D,
  pts: readonly (readonly [number, number])[],
  fill: string | CanvasGradient,
  rim?: string,
  rimWidth = 1.1,
): void {
  poly(g, pts)
  g.fillStyle = fill
  g.fill()
  if (rim) {
    g.lineWidth = rimWidth
    g.lineJoin = 'miter'
    g.strokeStyle = rim
    g.stroke()
  }
}

/** Pequeno losango luminoso de quatro pontas (faísca heráldica, não estrela de 5 pontas). */
function spark4(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string): void {
  g.beginPath()
  g.moveTo(cx, cy - ry)
  g.quadraticCurveTo(cx + rx * 0.18, cy - ry * 0.18, cx + rx, cy)
  g.quadraticCurveTo(cx + rx * 0.18, cy + ry * 0.18, cx, cy + ry)
  g.quadraticCurveTo(cx - rx * 0.18, cy + ry * 0.18, cx - rx, cy)
  g.quadraticCurveTo(cx - rx * 0.18, cy - ry * 0.18, cx, cy - ry)
  g.closePath()
  g.fillStyle = color
  g.fill()
}

/** Anel geométrico sutil de fundo para dar acabamento de gravura de RPG. */
function filigreeRing(g: CanvasRenderingContext2D, color: string, r = 38): void {
  g.save()
  g.strokeStyle = color
  g.lineWidth = 1
  g.beginPath()
  g.arc(50, 50, r, 0, Math.PI * 2)
  g.stroke()
  g.translate(50, 50)
  g.rotate(Math.PI / 4)
  g.strokeRect(-r * 0.66, -r * 0.66, r * 1.32, r * 1.32)
  g.restore()
}

function aura(g: CanvasRenderingContext2D, color: string, r = 44): void {
  g.fillStyle = rad(g, 50, 50, r, [[0, color], [1, 'rgba(0,0,0,0)']])
  g.beginPath()
  g.arc(50, 50, r, 0, Math.PI * 2)
  g.fill()
}

/** Desenha uma espada longa facetada de alta precisão centrada na origem, apontando para -Y. */
function paintLongsword(
  g: CanvasRenderingContext2D,
  opts: {
    bladeL: string
    bladeR: string
    core?: string
    guardHi: string
    guardLo: string
    gem?: string
    len?: number
  },
): void {
  const L = opts.len ?? 40
  // Metade esquerda da lâmina (luz)
  facet(g, [[0, -L], [-6.2, -L + 13], [-5.2, 13], [0, 13]], opts.bladeL)
  // Metade direita da lâmina (sombra metálica)
  facet(g, [[0, -L], [6.2, -L + 13], [5.2, 13], [0, 13]], opts.bladeR)
  // Sulco central (fuller)
  if (opts.core) {
    facet(g, [[0, -L + 9], [-1.7, -L + 16], [-1.3, 11], [0, 12.5], [1.3, 11], [1.7, -L + 16]], opts.core)
  }
  // Aresta especular
  g.beginPath()
  g.moveTo(0, -L)
  g.lineTo(0, 13)
  g.lineWidth = 0.9
  g.strokeStyle = 'rgba(255,255,255,0.85)'
  g.stroke()

  // Guarda em asa chanfrada
  facet(
    g,
    [[-19, 10], [-7, 12.5], [0, 10.5], [7, 12.5], [19, 10], [15, 16.5], [5, 17.5], [0, 19.5], [-5, 17.5], [-15, 16.5]],
    lin(g, -18, 10, 18, 19, [[0, opts.guardHi], [0.5, opts.guardLo], [1, opts.guardHi]]),
    'rgba(255,248,220,0.6)',
    0.9,
  )
  // Empunhadura segmentada
  facet(g, [[-3.3, 18], [3.3, 18], [2.7, 32], [-2.7, 32]], lin(g, -3.5, 18, 3.5, 18, [[0, '#6e452c'], [0.5, '#3e2314'], [1, '#24130a']]))
  for (const y of [22, 26, 29.5]) {
    g.beginPath()
    g.moveTo(-2.9, y)
    g.lineTo(2.9, y)
    g.lineWidth = 0.9
    g.strokeStyle = 'rgba(242, 206, 132, 0.55)'
    g.stroke()
  }
  // Pomo em diamante
  facet(g, [[0, 30.5], [5, 35.5], [0, 40.5], [-5, 35.5]], lin(g, -5, 31, 5, 40, [[0, opts.guardHi], [1, opts.guardLo]]), 'rgba(255,248,220,0.55)', 0.8)
  if (opts.gem) {
    facet(g, [[0, 11.8], [3.2, 15], [0, 18.2], [-3.2, 15]], opts.gem, '#ffffff', 0.7)
  }
}

/** Prisma cristalino multifacetado (usado em Pedraluz e Cristal Pulsante). */
function paintCrystalPrism(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angle: number,
  cLight: string,
  cMid: string,
  cDark: string,
  cEdge: string,
): void {
  g.save()
  g.translate(cx, cy)
  g.rotate(angle)
  const hw = w / 2
  const hh = h / 2
  const crown = -hh + h * 0.26
  const base = hh - h * 0.16
  // Face esquerda (iluminada)
  facet(g, [[0, -hh], [-hw, crown], [-hw * 0.82, base], [0, hh], [-hw * 0.18, crown + 3]], cLight, cEdge, 0.7)
  // Face central
  facet(g, [[0, -hh], [-hw * 0.18, crown + 3], [0, hh], [hw * 0.24, crown + 2]], cMid)
  // Face direita (profunda)
  facet(g, [[0, -hh], [hw * 0.24, crown + 2], [0, hh], [hw * 0.82, base], [hw, crown]], cDark, cEdge, 0.7)
  // Brilho de aresta
  g.beginPath()
  g.moveTo(0, -hh)
  g.lineTo(-hw * 0.18, crown + 3)
  g.lineTo(0, hh)
  g.lineWidth = 0.9
  g.strokeStyle = 'rgba(255,255,255,0.78)'
  g.stroke()
  g.restore()
}

const PAINTERS: Record<ArtId, Painter> = {
  // =========================================================================
  // BRASÃO E 5 HABILIDADES DE COMBATE (Heráldica Tática — Zero aspecto emoji)
  // =========================================================================

  crest(g) {
    filigreeRing(g, 'rgba(244, 214, 138, 0.28)', 40)
    // Escudo losangular interno sutil
    facet(g, [[50, 14], [74, 50], [50, 86], [26, 50]], 'rgba(244, 208, 120, 0.12)', 'rgba(244, 214, 138, 0.4)', 1)
    for (const dir of [-1, 1]) {
      g.save()
      g.translate(50, 52)
      g.rotate(dir * 0.64)
      g.scale(0.86, 0.86)
      paintLongsword(g, {
        bladeL: '#fff9e6',
        bladeR: '#c8a258',
        guardHi: '#ffebb3',
        guardLo: '#9b6e23',
        len: 38,
      })
      g.restore()
    }
    spark4(g, 50, 24, 5, 8, '#fff7d6')
  },

  skill_attack(g) {
    // Golpe triplo em arco crescente + lâmina diagonal cortando o ar
    filigreeRing(g, 'rgba(244, 214, 138, 0.18)', 41)
    // Três arcos de corte afiados (crescentes táticos)
    const arcs = [
      { r: 35, w: 5.5, a0: -2.35, a1: -0.25, col: 'rgba(246, 204, 104, 0.42)' },
      { r: 28, w: 4.5, a0: -2.15, a1: 0.1, col: 'rgba(255, 226, 142, 0.72)' },
      { r: 21, w: 3.5, a0: -1.9, a1: 0.45, col: '#fff6d4' },
    ]
    for (const a of arcs) {
      g.beginPath()
      g.arc(52, 52, a.r, a.a0, a.a1)
      g.arc(50, 54, a.r - a.w, a.a1, a.a0, true)
      g.closePath()
      g.fillStyle = a.col
      g.fill()
    }
    // Lâmina diagonal executando o corte
    g.save()
    g.translate(48, 52)
    g.rotate(0.76)
    g.scale(0.88, 0.88)
    paintLongsword(g, {
      bladeL: '#ffffff',
      bladeR: '#9eb6d4',
      guardHi: '#fae09a',
      guardLo: '#a17326',
      len: 38,
    })
    g.restore()
    spark4(g, 75, 27, 6, 6, '#fffbe6')
    spark4(g, 64, 18, 3.5, 3.5, '#ffd978')
  },

  skill_heavy(g) {
    // Impacto descendente esmagador: montante cravando + ondas sísmicas angulares (NÃO estrela)
    aura(g, 'rgba(255, 174, 52, 0.28)', 42)
    // Fendas de choque no solo em chevron duplo
    facet(
      g,
      [[14, 72], [35, 62], [50, 70], [65, 62], [86, 72], [68, 70], [50, 80], [32, 70]],
      lin(g, 14, 62, 86, 80, [[0, 'rgba(255,168,46,0.2)'], [0.5, '#ffd875'], [1, 'rgba(255,168,46,0.2)']]),
    )
    facet(
      g,
      [[22, 82], [50, 89], [78, 82], [50, 85]],
      '#ffbe47',
    )
    // Estilhaços ascendentes de impacto
    for (const pts of [
      [[24, 64], [17, 47], [29, 57]],
      [[76, 64], [83, 47], [71, 57]],
      [[34, 58], [28, 36], [39, 51]],
      [[66, 58], [72, 36], [61, 51]],
    ] as const) {
      facet(g, pts, lin(g, 50, 35, 50, 68, [[0, '#fff4c2'], [1, '#df8518']]))
    }
    // Lâmina pesada cravada verticalmente (ponta para baixo!)
    g.save()
    g.translate(50, 44)
    g.rotate(Math.PI)
    facet(g, [[0, -31], [-9, -15], [-7.5, 20], [0, 20]], '#fff9e6')
    facet(g, [[0, -31], [9, -15], [7.5, 20], [0, 20]], '#d89d3c')
    facet(g, [[-17, 19], [17, 19], [13, 24], [-13, 24]], '#f7d57e')
    facet(g, [[-3.2, 24], [3.2, 24], [2.8, 34], [-2.8, 34]], '#7c4c24')
    g.restore()
    spark4(g, 50, 72, 11, 5, '#ffffff')
  },

  skill_block(g) {
    // Bastião heráldico facetado com deflexão de aparar (parry flash), sem cara de emoji
    aura(g, 'rgba(120, 196, 255, 0.24)', 42)
    // Moldura octogonal chanfrada de aço e ouro
    const outer = [[50, 12], [77, 21], [74, 53], [50, 86], [26, 53], [23, 21]] as const
    const innerL = [[50, 17], [28, 24.5], [30.5, 51.5], [50, 79]] as const
    const innerR = [[50, 17], [72, 24.5], [69.5, 51.5], [50, 79]] as const
    facet(g, outer, lin(g, 22, 12, 78, 86, [[0, '#fae29c'], [0.5, '#b88936'], [1, '#f4d37d']]), 'rgba(255,250,230,0.75)', 1)
    facet(g, innerL, lin(g, 28, 17, 50, 79, [[0, '#eef7ff'], [0.55, '#7aaad9'], [1, '#365e8d']]))
    facet(g, innerR, lin(g, 50, 17, 72, 79, [[0, '#9ec7ee'], [0.55, '#4674a6'], [1, '#1f3b61']]))
    // Brasão interno em chevron & lança vertical
    facet(g, [[50, 24], [53, 45], [50, 71], [47, 45]], '#fae199')
    facet(g, [[34, 42], [50, 34], [66, 42], [63, 47], [50, 40], [37, 47]], '#f5cf76')
    // Feixe diagonal de golpe aparado (parry glint)
    g.beginPath()
    g.moveTo(19, 36)
    g.lineTo(81, 22)
    g.lineWidth = 1.8
    g.strokeStyle = 'rgba(255,255,255,0.85)'
    g.stroke()
    spark4(g, 65, 26, 8, 8, '#ffffff')
  },

  skill_dodge(g) {
    // Impulso fantasma aerodinâmico: lâminas de asa em chevron triplo + pós-imagem (NÃO nuvem/vento)
    aura(g, 'rgba(86, 226, 255, 0.26)', 42)
    const chevrons = [
      { dx: -16, s: 0.74, col: 'rgba(86, 214, 255, 0.34)' },
      { dx: -2, s: 0.88, col: 'rgba(130, 234, 255, 0.68)' },
      { dx: 13, s: 1.0, col: '#e8fcff' },
    ]
    for (const c of chevrons) {
      g.save()
      g.translate(50 + c.dx, 50)
      g.scale(c.s, c.s)
      facet(
        g,
        [[-14, -26], [16, 0], [-14, 26], [-4, 0]],
        c.col,
      )
      g.restore()
    }
    // Traços de velocidade horizontais cortantes
    for (const [x0, y, w] of [[12, 34, 24], [8, 50, 28], [14, 66, 22]] as const) {
      facet(g, [[x0, y], [x0 + w, y - 1.6], [x0 + w + 5, y], [x0 + w, y + 1.6]], '#7be8ff')
    }
    spark4(g, 79, 50, 6, 6, '#ffffff')
  },

  skill_essence(g) {
    // Centelha: Lâmina encantada envolta em línguas angulares de fogo solar (NÃO gota de fogo emoji)
    aura(g, 'rgba(255, 132, 24, 0.38)', 44)
    // Espiral de chamas cristalinas/angulares envolvendo a diagonal
    facet(
      g,
      [[24, 74], [20, 52], [31, 56], [33, 33], [43, 41], [54, 15], [57, 36], [73, 25], [67, 48], [81, 46], [66, 68], [46, 77]],
      lin(g, 24, 76, 74, 16, [[0, '#c9380e'], [0.48, '#ff8b1f'], [0.85, '#ffd95e'], [1, '#fffbe0']]),
    )
    facet(
      g,
      [[34, 70], [36, 48], [48, 53], [56, 27], [60, 48], [71, 44], [58, 66]],
      lin(g, 34, 70, 68, 28, [[0, '#ff7b19'], [0.55, '#ffd257'], [1, '#ffffff']]),
    )
    // Lâmina incandescente cruzando o núcleo
    g.save()
    g.translate(47, 53)
    g.rotate(0.72)
    g.scale(0.84, 0.84)
    paintLongsword(g, {
      bladeL: '#ffffff',
      bladeR: '#ffb340',
      core: '#ff5e14',
      guardHi: '#fff2b8',
      guardLo: '#b86814',
      len: 37,
    })
    g.restore()
    spark4(g, 28, 30, 4, 4, '#ffe88a')
    spark4(g, 76, 64, 4.5, 4.5, '#ffd25a')
  },

  skill_life(g) {
    // Pulso Vital: broto de cristal verde sobre um anel de pulso
    aura(g, 'rgba(70, 224, 140, 0.34)', 44)
    filigreeRing(g, 'rgba(150, 255, 196, 0.55)', 36)
    for (const side of [-1, 1]) {
      const x = (dx: number) => 50 + side * dx
      facet(g, [[50, 78], [x(12), 50], [x(33), 38], [x(27), 62]], lin(g, 50, 78, x(33), 38, [[0, '#0f7a4c'], [1, '#6fe8a6']]))
      facet(g, [[50, 78], [x(33), 38], [x(27), 62]], 'rgba(8, 84, 54, 0.45)')
    }
    facet(g, [[50, 14], [36, 44], [50, 80]], lin(g, 36, 14, 50, 80, [[0, '#f2fff6'], [0.5, '#7bf0b0'], [1, '#1c9a63']]))
    facet(g, [[50, 14], [64, 44], [50, 80]], lin(g, 64, 14, 50, 80, [[0, '#b6ffd6'], [0.5, '#2fbf7f'], [1, '#0b6a43']]))
    spark4(g, 45, 34, 6, 6, '#ffffff')
  },

  skill_stone(g) {
    // Pele de Pedra: placas de rocha encaixadas, com brilho âmbar nas juntas
    aura(g, 'rgba(232, 176, 92, 0.34)', 44)
    facet(g, [[50, 13], [80, 30], [78, 64], [50, 87], [22, 64], [20, 30]], '#ffc766')
    facet(g, [[48, 17], [24, 31], [33, 46], [48, 38]], lin(g, 24, 17, 48, 46, [[0, '#f0e4cf'], [1, '#a08a6c']]))
    facet(g, [[52, 17], [76, 31], [67, 46], [52, 38]], lin(g, 76, 17, 52, 46, [[0, '#cbb797'], [1, '#7c6950']]))
    facet(g, [[50, 42], [65, 50], [61, 66], [50, 73], [39, 66], [35, 50]], lin(g, 35, 42, 65, 73, [[0, '#fff2da'], [0.5, '#b59c79'], [1, '#6d5b45']]))
    facet(g, [[23, 36], [31, 50], [35, 67], [25, 62]], '#8d7859')
    facet(g, [[77, 36], [69, 50], [65, 67], [75, 62]], '#5f4f3b')
    facet(g, [[29, 67], [38, 70], [49, 77], [49, 83]], '#75634a')
    facet(g, [[71, 67], [62, 70], [51, 77], [51, 83]], '#4c3f2f')
    spark4(g, 33, 27, 5, 5, '#ffffff')
  },

  // =========================================================================
  // 26 ITENS + ESPADAS + MOEDA (Ilustração Facetada RPG — Zero contorno cartoon)
  // =========================================================================

  herb(g) {
    aura(g, 'rgba(46, 194, 112, 0.22)', 40)
    filigreeRing(g, 'rgba(46, 174, 102, 0.22)', 37)
    // Ramo botânico de três folhas lanceoladas com nervuras luminosas
    const leaf = (cx: number, cy: number, rot: number, sc: number) => {
      g.save()
      g.translate(cx, cy)
      g.rotate(rot)
      g.scale(sc, sc)
      facet(g, [[0, -28], [-11, -7], [-7, 14], [0, 22], [0, -28]], lin(g, -11, -28, 0, 22, [[0, '#b5f78b'], [0.55, '#42be6a'], [1, '#1c7442']]))
      facet(g, [[0, -28], [11, -7], [7, 14], [0, 22], [0, -28]], lin(g, 0, -28, 11, 22, [[0, '#7de06d'], [0.6, '#279652'], [1, '#135530']]))
      g.beginPath()
      g.moveTo(0, 24)
      g.lineTo(0, -25)
      g.lineWidth = 1.2
      g.strokeStyle = 'rgba(235, 255, 210, 0.8)'
      g.stroke()
      g.restore()
    }
    leaf(35, 52, -0.58, 0.78)
    leaf(65, 54, 0.62, 0.76)
    leaf(50, 44, 0.08, 1.04)
    // Caule trançado
    g.beginPath()
    g.moveTo(50, 64)
    g.quadraticCurveTo(49, 76, 44, 86)
    g.lineWidth = 3.2
    g.lineCap = 'round'
    g.strokeStyle = '#1e6e3e'
    g.stroke()
    spark4(g, 58, 22, 3.5, 3.5, '#dcffba')
  },

  wood(g) {
    filigreeRing(g, 'rgba(168, 118, 66, 0.22)', 37)
    // Feixe duplo de toras talhadas de carvalho em isometria sem contorno preto
    const log = (ox: number, oy: number, sc: number) => {
      g.save()
      g.translate(ox, oy)
      g.scale(sc, sc)
      // Casca superior e lateral
      facet(g, [[-24, 6], [12, -18], [26, -11], [-10, 14]], lin(g, -20, -18, 20, 14, [[0, '#a66b3f'], [0.5, '#7c4a26'], [1, '#583217']]))
      facet(g, [[-10, 14], [26, -11], [24, 3], [-12, 27]], lin(g, -10, -10, 26, 26, [[0, '#6a3d1e'], [1, '#3e210e']]))
      // Lasca clara exposta pelo machado
      facet(g, [[-4, 9], [18, -6], [14, -1], [-6, 13]], '#dfa96e')
      // Face frontal com anéis de cerne
      facet(g, [[-24, 6], [-10, 14], [-12, 27], [-25, 19]], lin(g, -25, 6, -10, 27, [[0, '#f3d4a0'], [1, '#c59052']]), '#8a582b', 1)
      facet(g, [[-20, 11], [-14, 15], [-15, 22], [-21, 18]], '#b67d43')
      g.restore()
    }
    log(46, 39, 0.88)
    log(54, 53, 0.96)
  },

  sling_part(g) {
    filigreeRing(g, 'rgba(168, 122, 74, 0.2)', 37)
    // Forquilha entalhada com chanfros de madeira e amarração de couro cruzada
    facet(g, [[45, 84], [46, 54], [22, 23], [30, 17], [50, 44], [50, 84]], lin(g, 22, 17, 50, 84, [[0, '#dfb07a'], [1, '#8c5930']]))
    facet(g, [[50, 84], [50, 44], [70, 17], [78, 23], [54, 54], [55, 84]], lin(g, 50, 17, 78, 84, [[0, '#b5804c'], [1, '#5d371a']]))
    // Amarração de couro âmbar
    for (const y of [56, 63, 70]) {
      facet(g, [[43.5, y], [56.5, y - 2], [56.5, y + 3.5], [43.5, y + 5.5]], lin(g, 43, y, 57, y, [[0, '#f0b85a'], [1, '#9d6218']]))
    }
    // Elástico trançado nas pontas
    g.beginPath()
    g.moveTo(27, 22)
    g.quadraticCurveTo(50, 34, 73, 22)
    g.lineWidth = 2.2
    g.strokeStyle = '#e7c58a'
    g.stroke()
  },

  moss_shard(g) {
    aura(g, 'rgba(56, 212, 255, 0.26)', 40)
    // Rocha angular facetada + manto de musgo + fissura de essência ciano
    facet(g, [[22, 66], [26, 35], [48, 20], [52, 48], [36, 76]], lin(g, 22, 20, 52, 76, [[0, '#78889c'], [1, '#434f61']]))
    facet(g, [[48, 20], [75, 34], [78, 64], [60, 79], [36, 76], [52, 48]], lin(g, 48, 20, 78, 79, [[0, '#5a687c'], [1, '#2b3442']]))
    // Capuz de musgo vivo facetado
    facet(g, [[25, 40], [27, 33], [48, 19], [69, 31], [58, 41], [44, 37], [34, 44]], lin(g, 25, 19, 69, 44, [[0, '#9bf078'], [0.6, '#38a85c'], [1, '#1d6938']]))
    // Veio energético bifurcado
    facet(g, [[40, 68], [49, 50], [45, 39], [50, 46], [63, 43], [53, 52], [47, 69]], '#76f0ff')
    spark4(g, 51, 49, 5, 5, '#ffffff')
  },

  thorn_antler(g) {
    filigreeRing(g, 'rgba(182, 152, 112, 0.22)', 37)
    // Galhada de cervo multi-ramificada em marfim sombreado
    g.beginPath()
    g.moveTo(24, 80)
    g.quadraticCurveTo(28, 48, 68, 16)
    g.quadraticCurveTo(64, 31, 51, 42)
    g.lineTo(78, 36)
    g.quadraticCurveTo(68, 49, 48, 52)
    g.lineTo(68, 57)
    g.quadraticCurveTo(56, 65, 40, 63)
    g.quadraticCurveTo(34, 73, 33, 83)
    g.closePath()
    g.fillStyle = lin(g, 24, 16, 76, 83, [[0, '#fff9eb'], [0.48, '#d9bfa0'], [1, '#7a5b3e']])
    g.fill()
    // Esplendor lateral superior
    facet(g, [[37, 49], [25, 27], [35, 39], [44, 44]], lin(g, 25, 27, 44, 49, [[0, '#fffdf5'], [1, '#b89974']]))
  },

  vine_fiber(g) {
    filigreeRing(g, 'rgba(94, 178, 98, 0.22)', 37)
    // Meada em oito (8) de corda botânica trançada com cinta dourada central
    for (const [rot, colHi, colLo] of [[-0.5, '#a9eb7c', '#3c9e56'], [0.5, '#86d665', '#277a40']] as const) {
      g.save()
      g.translate(50, 50)
      g.rotate(rot)
      g.beginPath()
      g.ellipse(0, 0, 27, 13, 0, 0, Math.PI * 2)
      g.lineWidth = 7.5
      g.strokeStyle = lin(g, -27, -13, 27, 13, [[0, colHi], [1, colLo]])
      g.stroke()
      g.lineWidth = 1.4
      g.strokeStyle = 'rgba(235,255,210,0.65)'
      g.stroke()
      g.restore()
    }
    facet(g, [[43, 38], [57, 38], [55, 62], [45, 62]], lin(g, 43, 38, 57, 62, [[0, '#f4cf7e'], [1, '#9c6723']]), 'rgba(255,248,220,0.6)', 0.9)
  },

  bark_plate(g) {
    filigreeRing(g, 'rgba(148, 102, 64, 0.22)', 37)
    // Couraça escamosa em três placas sobrepostas de ferro-madeira
    const plate = (yOff: number, w: number, h: number, hi: string, lo: string) => {
      facet(g, [[50, yOff], [50 - w, yOff + 10], [50 - w * 0.82, yOff + h], [50, yOff + h + 8]], lin(g, 50 - w, yOff, 50, yOff + h, [[0, hi], [1, lo]]))
      facet(g, [[50, yOff], [50 + w, yOff + 10], [50 + w * 0.82, yOff + h], [50, yOff + h + 8]], lin(g, 50, yOff, 50 + w, yOff + h, [[0, lo], [1, '#2d1a0d']]))
    }
    plate(15, 26, 22, '#ba8556', '#784c2a')
    plate(33, 24, 22, '#a67246', '#663e20')
    plate(51, 20, 22, '#916038', '#523017')
  },

  sap_drop(g) {
    aura(g, 'rgba(255, 186, 48, 0.36)', 40)
    // Gema de âmbar lapidada em gota (briolette multifacetada)
    facet(g, [[50, 14], [30, 50], [36, 74], [50, 84], [43, 52]], lin(g, 30, 14, 50, 84, [[0, '#fff9cc'], [0.5, '#ffc43d'], [1, '#d47110']]))
    facet(g, [[50, 14], [43, 52], [50, 84], [58, 52]], lin(g, 43, 14, 58, 84, [[0, '#fffef0'], [0.45, '#ffd768'], [1, '#e08214']]))
    facet(g, [[50, 14], [58, 52], [50, 84], [64, 74], [70, 50]], lin(g, 50, 14, 70, 84, [[0, '#f5b232'], [0.6, '#b8560a'], [1, '#752f04']]))
    spark4(g, 43, 38, 5, 7, '#ffffff')
  },

  spore_flask(g) {
    aura(g, 'rgba(88, 238, 216, 0.28)', 42)
    // Frasco alquímico facetado com aro metálico e esporos cristalinos (sem visual de tubo emoji)
    // Gargalo e aro de ouro velho
    facet(g, [[43, 15], [57, 15], [55, 23], [45, 23]], lin(g, 43, 15, 57, 23, [[0, '#d7a166'], [1, '#7f5026']]))
    facet(g, [[40, 23], [60, 23], [58, 28], [42, 28]], lin(g, 40, 23, 60, 28, [[0, '#fae09c'], [1, '#a37426']]))
    // Corpo octogonal de cristal
    facet(
      g,
      [[43, 28], [57, 28], [73, 47], [69, 73], [50, 84], [31, 73], [27, 47]],
      lin(g, 27, 28, 73, 84, [[0, 'rgba(225,252,255,0.86)'], [0.45, 'rgba(72,206,204,0.52)'], [1, 'rgba(20,94,114,0.88)']]),
      'rgba(215, 250, 255, 0.78)',
      1.1,
    )
    // Líquido luminescente na metade inferior
    facet(
      g,
      [[29.5, 56], [50, 52], [70.5, 56], [67.5, 72], [50, 82], [32.5, 72]],
      rad(g, 48, 66, 24, [[0, '#dcfff8'], [0.5, '#4ee4d4'], [1, '#15848f']]),
    )
    spark4(g, 43, 64, 4, 4, '#ffffff')
    spark4(g, 56, 58, 3.5, 3.5, '#d6fff7')
    spark4(g, 51, 43, 3, 3, '#b5fff4')
  },

  // Espólios das seis criaturas da floresta
  moss_bristle(g) {
    filigreeRing(g, 'rgba(120, 176, 84, 0.24)', 37)
    for (let i = 0; i < 7; i++) {
      const [x, top] = [26 + i * 8, 20 + Math.abs(i - 3) * 6]
      facet(g, [[44 + i * 2, 84], [x - 4, top + 26], [x, top], [x + 4, top + 26], [47 + i * 2, 84]], lin(g, x, top, 50, 84, [[0, i % 2 ? '#b8ec7c' : '#7cc254'], [0.5, '#4c7a35'], [1, '#4a3024']]))
    }
    facet(g, [[40, 70], [62, 69], [61, 77], [41, 78]], lin(g, 40, 70, 62, 78, [[0, '#e8c07c'], [1, '#8d5f30']]))
  },
  split_tusk(g) {
    filigreeRing(g, 'rgba(214, 190, 142, 0.24)', 37)
    facet(g, [[24, 72], [38, 82], [62, 66], [74, 40], [72, 14], [60, 38], [44, 56]], lin(g, 24, 82, 74, 14, [[0, '#a5835a'], [0.45, '#ead7ae'], [1, '#fffaf0']]))
    facet(g, [[38, 82], [62, 66], [74, 40], [72, 14], [66, 44], [52, 62]], lin(g, 38, 82, 74, 14, [[0, '#6f5236'], [1, '#d3b98a']]))
    g.beginPath()
    g.moveTo(68, 26)
    g.lineTo(60, 42)
    g.lineTo(62, 50)
    g.lineTo(50, 60)
    g.lineWidth = 2
    g.strokeStyle = '#4f3825'
    g.stroke()
  },
  sap_gel(g) {
    aura(g, 'rgba(255, 178, 48, 0.3)', 40)
    facet(g, [[18, 66], [26, 44], [44, 33], [62, 36], [78, 50], [82, 68], [66, 79], [36, 80]], lin(g, 18, 33, 82, 80, [[0, '#ffe08a'], [0.5, '#eda129'], [1, '#a8560d']]))
    facet(g, [[30, 54], [44, 40], [60, 43], [54, 54], [38, 60]], 'rgba(255, 246, 204, 0.72)')
    facet(g, [[64, 77], [70, 76], [69, 88], [66, 91], [63, 87]], '#d98a1c')
    spark4(g, 38, 48, 4, 4, '#ffffff')
  },
  clear_core(g) {
    aura(g, 'rgba(255, 240, 176, 0.45)', 43)
    facet(g, [[50, 18], [76, 34], [78, 64], [50, 84], [22, 64], [24, 34]], rad(g, 46, 46, 40, [[0, '#ffffff'], [0.5, '#fff0b4'], [1, '#d9a244']]))
    facet(g, [[50, 18], [62, 42], [50, 50], [38, 42]], 'rgba(255,255,255,0.75)')
    facet(g, [[78, 64], [50, 84], [50, 50], [62, 42]], 'rgba(196, 130, 40, 0.38)')
    spark4(g, 45, 42, 6, 8, '#ffffff')
  },
  chitin_plate(g) {
    filigreeRing(g, 'rgba(104, 160, 190, 0.26)', 37)
    facet(g, [[50, 15], [26, 28], [20, 54], [32, 78], [50, 86]], lin(g, 20, 15, 50, 86, [[0, '#a8d8ea'], [0.4, '#4c7f9c'], [1, '#1d3a50']]))
    facet(g, [[50, 15], [74, 28], [80, 54], [68, 78], [50, 86]], lin(g, 80, 15, 50, 86, [[0, '#5e93b0'], [0.5, '#2f5a75'], [1, '#132a3b']]))
    facet(g, [[32, 34], [42, 27], [40, 48], [29, 54]], 'rgba(226, 248, 255, 0.5)')
  },
  glow_spore(g) {
    aura(g, 'rgba(120, 255, 220, 0.46)', 44)
    for (const [x, y, r] of [[50, 50, 21], [26, 34, 8], [75, 38, 9], [68, 74, 7], [30, 73, 6]] as const) {
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fillStyle = rad(g, x - r * 0.3, y - r * 0.3, r * 1.2, [[0, '#ffffff'], [0.45, '#9ff5df'], [1, '#1f9a86']])
      g.fill()
    }
    spark4(g, 44, 43, 5, 6, '#ffffff')
  },
  fur_tuft(g) {
    filigreeRing(g, 'rgba(214, 186, 146, 0.24)', 37)
    for (const [x, y, rot, hi, lo] of [[33, 42, -0.55, '#e6cda6', '#8f6c49'], [67, 42, 0.55, '#c7a57c', '#73543a'], [50, 36, 0, '#fff6e2', '#b08d68']] as const) {
      g.save()
      g.translate(x, y)
      g.rotate(rot)
      facet(g, [[0, -24], [-13, 2], [-8, 34], [0, 42], [8, 34], [13, 2]], lin(g, 0, -24, 0, 42, [[0, hi], [1, lo]]))
      g.restore()
    }
    facet(g, [[40, 70], [60, 70], [57, 82], [43, 82]], lin(g, 40, 70, 60, 82, [[0, '#8fc25c'], [1, '#3f6b30']]))
  },
  thorn_vine(g) {
    filigreeRing(g, 'rgba(104, 160, 78, 0.26)', 38)
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698
      const at = (r: number, turn: number): [number, number] => [50 + Math.cos(a + turn) * r, 50 + Math.sin(a + turn) * r]
      facet(g, [at(26, -0.13), at(39, 0.12), at(26, 0.13)], '#e6e0a4')
    }
    g.beginPath()
    for (let t = 0; t <= 11.5; t += 0.1) g.lineTo(50 + Math.cos(t) * (27 - t * 1.4), 50 + Math.sin(t) * (27 - t * 1.4))
    g.lineWidth = 6
    g.lineCap = 'round'
    g.strokeStyle = lin(g, 22, 22, 78, 78, [[0, '#a4d86c'], [1, '#2f6330']])
    g.stroke()
  },
  smooth_pebble(g) {
    filigreeRing(g, 'rgba(150, 176, 190, 0.24)', 37)
    for (const [x, y, w, h, hi, lo] of [[60, 64, 24, 14, '#b9c8cf', '#4f6069'], [40, 48, 25, 16, '#eaf3f5', '#73858e']] as const) {
      g.beginPath()
      g.ellipse(x, y, w, h, -0.25, 0, Math.PI * 2)
      g.fillStyle = lin(g, x - w, y - h, x + w, y + h, [[0, hi], [1, lo]])
      g.fill()
    }
    facet(g, [[24, 44], [38, 36], [50, 38], [34, 46]], 'rgba(255,255,255,0.6)')
  },
  clay_heart(g) {
    aura(g, 'rgba(255, 132, 84, 0.32)', 41)
    facet(g, [[50, 84], [22, 56], [22, 34], [36, 24], [50, 36]], lin(g, 22, 24, 50, 84, [[0, '#d99a6c'], [0.5, '#a4613c'], [1, '#5c3322']]))
    facet(g, [[50, 84], [78, 54], [77, 32], [63, 23], [50, 36]], lin(g, 78, 23, 50, 84, [[0, '#b0704a'], [1, '#43241a']]))
    facet(g, [[48, 40], [54, 50], [48, 57], [56, 72], [50, 66], [43, 57], [48, 50]], '#ffb27a')
    spark4(g, 34, 36, 3.5, 3.5, '#ffe6cc')
  },
  russet_fur(g) {
    filigreeRing(g, 'rgba(226, 128, 70, 0.24)', 37)
    facet(g, [[30, 84], [22, 56], [34, 30], [62, 14], [56, 32], [74, 30], [66, 46], [78, 52], [62, 66], [46, 82]], lin(g, 22, 84, 74, 14, [[0, '#7c3219'], [0.5, '#d8733a'], [1, '#ffbf82']]))
    facet(g, [[34, 74], [34, 54], [44, 36], [56, 28], [48, 46], [56, 48], [46, 62]], 'rgba(255, 212, 166, 0.55)')
  },
  crystal_spine(g) {
    aura(g, 'rgba(178, 156, 255, 0.36)', 42)
    paintCrystalPrism(g, 34, 60, 13, 38, -0.4, '#ece4ff', '#a994ec', '#5b469e', 'rgba(240,232,255,0.6)')
    paintCrystalPrism(g, 56, 48, 18, 68, 0.22, '#ffffff', '#b8a6f2', '#5f49a8', 'rgba(255,255,255,0.75)')
    facet(g, [[24, 78], [42, 72], [66, 76], [72, 85], [40, 90]], lin(g, 24, 72, 72, 90, [[0, '#a3a9b6'], [1, '#444a57']]))
    spark4(g, 58, 26, 4, 5, '#ffffff')
  },

  wolf_pelt(g) {
    filigreeRing(g, 'rgba(132, 148, 174, 0.22)', 37)
    // Manto de pelagem em camadas chanfradas com broche de bronze
    facet(
      g,
      [[32, 20], [50, 25], [68, 20], [80, 39], [70, 54], [75, 77], [50, 71], [25, 77], [30, 54], [20, 39]],
      lin(g, 20, 20, 80, 78, [[0, '#a6b3c7'], [0.52, '#626f84'], [1, '#333b4a']]),
      'rgba(220, 230, 245, 0.45)',
      0.9,
    )
    facet(g, [[37, 30], [50, 35], [63, 30], [59, 61], [50, 58], [41, 61]], lin(g, 37, 30, 63, 62, [[0, '#dce4f0'], [1, '#8492a8']]))
    facet(g, [[50, 27], [55, 32], [50, 37], [45, 32]], '#e5b65c')
  },

  white_pelt(g) {
    aura(g, 'rgba(136, 218, 255, 0.38)', 42)
    facet(
      g,
      [[32, 20], [50, 25], [68, 20], [80, 39], [70, 54], [75, 77], [50, 71], [25, 77], [30, 54], [20, 39]],
      lin(g, 20, 20, 80, 78, [[0, '#ffffff'], [0.55, '#d5ecff'], [1, '#7ea8d1']]),
      '#ffffff',
      1,
    )
    facet(g, [[37, 30], [50, 35], [63, 30], [59, 61], [50, 58], [41, 61]], lin(g, 37, 30, 63, 62, [[0, '#ffffff'], [1, '#e4f4ff']]))
    facet(g, [[50, 27], [55, 32], [50, 37], [45, 32]], '#74e4ff')
    spark4(g, 68, 26, 4, 4, '#ffffff')
  },

  pulse_crystal(g) {
    aura(g, 'rgba(66, 208, 255, 0.46)', 44)
    filigreeRing(g, 'rgba(116, 226, 255, 0.32)', 38)
    paintCrystalPrism(g, 32, 56, 17, 42, -0.34, '#c4f8ff', '#45c4f5', '#176db0', 'rgba(220,252,255,0.6)')
    paintCrystalPrism(g, 68, 57, 16, 40, 0.36, '#b5f4ff', '#38b5eb', '#145e9c', 'rgba(220,252,255,0.6)')
    paintCrystalPrism(g, 50, 48, 24, 68, 0, '#f0feff', '#5fd8ff', '#1670bd', 'rgba(255,255,255,0.8)')
    spark4(g, 46, 24, 6, 8, '#ffffff')
    spark4(g, 73, 32, 3.5, 3.5, '#bff8ff')
  },

  pickaxe(g) {
    filigreeRing(g, 'rgba(154, 170, 196, 0.22)', 37)
    // Cabo diagonal chanfrado
    g.save()
    g.translate(50, 52)
    g.rotate(0.76)
    facet(g, [[-3.2, -26], [3.2, -26], [3.8, 34], [-3.8, 34]], lin(g, -4, 0, 4, 0, [[0, '#dfb078'], [0.5, '#9d6838'], [1, '#593618']]))
    // Cabeça dupla de aço forjado
    facet(
      g,
      [[-32, -16], [-10, -25], [0, -26], [10, -25], [32, -16], [22, -14], [6, -18], [-6, -18], [-22, -14]],
      lin(g, -32, -26, 32, -14, [[0, '#ffffff'], [0.48, '#a9bad1'], [1, '#516178']]),
      'rgba(255,255,255,0.7)',
      0.8,
    )
    facet(g, [[-5.5, -28], [5.5, -28], [4.5, -16], [-4.5, -16]], '#e6be6a')
    g.restore()
  },

  silver_clapper(g) {
    aura(g, 'rgba(214, 232, 255, 0.4)', 40)
    g.beginPath()
    g.arc(50, 18, 8, 0, Math.PI * 2)
    g.lineWidth = 3.4
    g.strokeStyle = '#c9d6e8'
    g.stroke()
    facet(g, [[46, 25], [54, 25], [56, 60], [44, 60]], lin(g, 44, 0, 56, 0, [[0, '#ffffff'], [0.5, '#b4c2d6'], [1, '#5d6c84']]))
    facet(g, [[50, 56], [65, 68], [60, 83], [50, 87], [40, 83], [35, 68]], rad(g, 45, 66, 26, [[0, '#ffffff'], [0.5, '#c3d0e4'], [1, '#526079']]), 'rgba(255,255,255,0.7)', 1)
  },

  miner_lamp(g) {
    aura(g, 'rgba(255, 186, 62, 0.42)', 43)
    // Lanterna de latão octogonal com núcleo de chama em losango
    g.beginPath()
    g.arc(50, 18, 7, Math.PI, 0)
    g.lineWidth = 2.2
    g.strokeStyle = '#d5a347'
    g.stroke()
    facet(g, [[34, 24], [66, 24], [72, 31], [28, 31]], lin(g, 28, 24, 72, 31, [[0, '#fae09a'], [1, '#99681e']]))
    facet(g, [[32, 31], [68, 31], [64, 70], [36, 70]], rad(g, 50, 52, 22, [[0, '#ffffff'], [0.35, '#ffe68a'], [0.75, '#f2941e'], [1, '#5b2d12']]), '#e7be6a', 1.2)
    // Grades verticais da gaiola
    for (const x of [42, 50, 58]) {
      g.beginPath()
      g.moveTo(x, 31)
      g.lineTo(x + (x - 50) * 0.12, 70)
      g.lineWidth = 1.4
      g.strokeStyle = '#754e16'
      g.stroke()
    }
    facet(g, [[30, 70], [70, 70], [74, 79], [26, 79]], lin(g, 26, 70, 74, 79, [[0, '#f4cf7c'], [1, '#875916']]))
  },

  miner_hammer(g) {
    filigreeRing(g, 'rgba(154, 170, 196, 0.22)', 37)
    g.save()
    g.translate(50, 52)
    g.rotate(0.75)
    facet(g, [[-3.4, -22], [3.4, -22], [4, 34], [-4, 34]], lin(g, -4, 0, 4, 0, [[0, '#d7a46a'], [0.5, '#915d30'], [1, '#543216']]))
    // Bloco de marreta chanfrado em 3 faces
    facet(g, [[-23, -29], [23, -29], [26, -23], [-26, -23]], '#edf3fc')
    facet(g, [[-26, -23], [26, -23], [26, -11], [-26, -11]], lin(g, -26, -23, 26, -11, [[0, '#b6c5da'], [0.5, '#7e8fa8'], [1, '#4c5a70']]))
    facet(g, [[-26, -11], [26, -11], [22, -7], [-22, -7]], '#3a4659')
    facet(g, [[-6, -29], [6, -29], [6, -7], [-6, -7]], lin(g, -6, -29, 6, -7, [[0, '#f5d484'], [1, '#9d6f22']]))
    g.restore()
  },

  iron_ore(g) {
    filigreeRing(g, 'rgba(142, 156, 180, 0.22)', 37)
    // Aglomerado mineral poligonal de hematita/ferro com reflexos especulares
    facet(g, [[20, 62], [25, 34], [47, 19], [53, 47], [34, 77]], lin(g, 20, 19, 53, 77, [[0, '#9aa8bd'], [1, '#4b5668']]))
    facet(g, [[47, 19], [74, 29], [80, 59], [62, 79], [34, 77], [53, 47]], lin(g, 47, 19, 80, 79, [[0, '#6d7b91'], [1, '#2b3340']]))
    // Veios cobreados de minério bruto
    facet(g, [[31, 43], [45, 33], [49, 41], [36, 49]], lin(g, 31, 33, 49, 49, [[0, '#f6ad62'], [1, '#a8511b']]))
    facet(g, [[48, 63], [65, 52], [69, 60], [54, 70]], lin(g, 48, 52, 69, 70, [[0, '#eba055'], [1, '#964414']]))
    facet(g, [[55, 34], [66, 37], [61, 45]], '#d6e2f2')
  },

  pedraluz(g) {
    aura(g, 'rgba(182, 102, 255, 0.48)', 44)
    filigreeRing(g, 'rgba(208, 154, 255, 0.34)', 38)
    paintCrystalPrism(g, 31, 58, 16, 38, -0.4, '#f0d9ff', '#b366ff', '#5c239c', 'rgba(246,225,255,0.65)')
    paintCrystalPrism(g, 69, 57, 15, 36, 0.38, '#ebd0ff', '#a555f5', '#4f1c8a', 'rgba(246,225,255,0.65)')
    paintCrystalPrism(g, 50, 48, 26, 68, 0, '#fbf2ff', '#c678ff', '#6525b0', 'rgba(255,255,255,0.85)')
    spark4(g, 45, 23, 6, 8, '#ffffff')
    spark4(g, 72, 29, 4, 4, '#f0d4ff')
  },

  expedition_kit(g) {
    filigreeRing(g, 'rgba(176, 132, 74, 0.22)', 37)
    // Manta enrolada no topo
    facet(g, [[26, 20], [74, 20], [77, 31], [23, 31]], lin(g, 23, 20, 77, 31, [[0, '#62b37c'], [1, '#2b6b43']]), 'rgba(210,248,220,0.45)', 0.8)
    // Corpo da mochila de couro estruturado
    facet(g, [[24, 31], [76, 31], [79, 77], [21, 77]], lin(g, 21, 31, 79, 77, [[0, '#cb8b4d'], [0.55, '#915829'], [1, '#583214']]))
    // Aba chanfrada superior
    facet(g, [[24, 31], [76, 31], [71, 53], [50, 58], [29, 53]], lin(g, 24, 31, 76, 58, [[0, '#dfa265'], [1, '#8c5324']]), 'rgba(255,232,196,0.5)', 0.9)
    // Tiras e fivelas metálicas
    for (const x of [36, 64]) {
      facet(g, [[x - 3, 31], [x + 3, 31], [x + 3, 72], [x - 3, 72]], '#5c3416')
      facet(g, [[x - 4.5, 49], [x + 4.5, 49], [x + 4.5, 58], [x - 4.5, 58]], lin(g, x - 4, 49, x + 4, 58, [[0, '#fff0b5'], [1, '#b88228']]))
    }
  },

  staff_arcane(g) {
    g.strokeStyle = '#795136'; g.lineWidth = 8; g.beginPath(); g.moveTo(30,90); g.lineTo(64,25); g.stroke();
    g.fillStyle = '#77c9e5'; g.beginPath(); g.moveTo(64,5); g.lineTo(78,22); g.lineTo(64,39); g.lineTo(50,22); g.closePath(); g.fill();
  },
  greatsword_guardian(g) {
    g.fillStyle = '#aebbc5'; g.beginPath(); g.moveTo(50,5); g.lineTo(63,26); g.lineTo(59,70); g.lineTo(41,70); g.lineTo(37,26); g.closePath(); g.fill();
    g.fillStyle = '#ad8752'; g.fillRect(28,67,44,7); g.fillStyle = '#573b2d'; g.fillRect(46,74,8,22);
  },
  sword_pedraluz(g) {
    aura(g, 'rgba(182, 102, 255, 0.42)', 43)
    filigreeRing(g, 'rgba(206, 152, 255, 0.3)', 38)
    g.save()
    g.translate(50, 51)
    g.rotate(0.76)
    paintLongsword(g, {
      bladeL: '#f7f2ff',
      bladeR: '#9d7fe0',
      core: '#cc6eff',
      guardHi: '#fff0b8',
      guardLo: '#a87828',
      gem: '#d884ff',
      len: 43,
    })
    g.restore()
    spark4(g, 69, 25, 5, 5, '#f5deff')
  },

  bow_travel(g) {
    filigreeRing(g, 'rgba(162, 178, 202, 0.25)', 38)
    g.save()
    g.translate(50, 50)
    g.rotate(0.76)
    g.lineCap = 'round'
    g.strokeStyle = '#efe6cf'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(10, -40); g.lineTo(10, 40); g.stroke()
    g.strokeStyle = lin(g, -14, 0, 12, 0, [[0, '#c98a52'], [1, '#6b3f25']]); g.lineWidth = 6.5
    g.beginPath(); g.moveTo(10, -40); g.quadraticCurveTo(-28, 0, 10, 40); g.stroke()
    g.strokeStyle = '#dcae4c'; g.lineWidth = 8; g.beginPath(); g.moveTo(-9, -6); g.lineTo(-9, 6); g.stroke()
    g.strokeStyle = '#d9c39a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(28, 0); g.lineTo(-30, 0); g.stroke()
    facet(g, [[-41, 0], [-28, -6], [-28, 6]], '#eef4fb')
    g.restore()
  },

  sword_travel(g) {
    filigreeRing(g, 'rgba(162, 178, 202, 0.25)', 38)
    g.save()
    g.translate(50, 51)
    g.rotate(0.76)
    paintLongsword(g, {
      bladeL: '#f5f9ff',
      bladeR: '#8599b5',
      core: '#607491',
      guardHi: '#f5da93',
      guardLo: '#996c24',
      len: 42,
    })
    g.restore()
  },

  root_bindings(g) {
    aura(g, 'rgba(188, 114, 255, 0.35)', 42)
    // Elos losangulares forjados em Pedraluz interligados
    for (const [cx, cy, rot] of [[31, 63, -0.65], [50, 50, 0.55], [69, 37, -0.65]] as const) {
      g.save()
      g.translate(cx, cy)
      g.rotate(rot)
      g.beginPath()
      g.moveTo(0, -13)
      g.lineTo(18, 0)
      g.lineTo(0, 13)
      g.lineTo(-18, 0)
      g.closePath()
      g.lineWidth = 5.5
      g.strokeStyle = lin(g, -18, -13, 18, 13, [[0, '#f3dcff'], [0.5, '#bf6eff'], [1, '#6829ad']])
      g.stroke()
      g.lineWidth = 1.2
      g.strokeStyle = 'rgba(255,255,255,0.75)'
      g.stroke()
      g.restore()
    }
    spark4(g, 50, 50, 5, 5, '#ffffff')
  },

  guardian_heartwood(g) {
    aura(g, 'rgba(72, 232, 152, 0.36)', 43)
    // Cerne ancestral esculpido envolvendo um núcleo esmeralda facetado
    facet(g, [[50, 13], [73, 28], [76, 58], [50, 86], [24, 58], [27, 28]], lin(g, 24, 13, 76, 86, [[0, '#9c6339'], [0.55, '#593319'], [1, '#2b1609']]), 'rgba(232, 186, 134, 0.45)', 0.9)
    // Fendas luminosas de seiva viva
    facet(g, [[50, 21], [56, 37], [68, 49], [55, 60], [50, 77], [45, 60], [32, 49], [44, 37]], rad(g, 50, 49, 24, [[0, '#eafff2'], [0.48, '#4be69b'], [1, '#127a4b']]))
    spark4(g, 50, 49, 7, 9, '#ffffff')
  },

  rune_root(g) {
    aura(g, 'rgba(82, 228, 146, 0.34)', 42)
    // Estela octogonal de obsidiana com sigilo geométrico gravado em luz
    facet(g, [[34, 14], [66, 14], [78, 30], [74, 74], [50, 86], [26, 74], [22, 30]], lin(g, 22, 14, 78, 86, [[0, '#4c5c75'], [0.5, '#2b3648'], [1, '#161d29']]), 'rgba(166, 236, 198, 0.55)', 1)
    facet(g, [[37, 20], [63, 20], [71, 33], [68, 70], [50, 79], [32, 70], [29, 33]], lin(g, 29, 20, 71, 79, [[0, '#2a3648'], [1, '#131924']]))
    // Sigilo rúnico da Raiz
    g.strokeStyle = '#72f5ad'
    g.lineWidth = 3.2
    g.lineCap = 'square'
    g.beginPath()
    g.moveTo(50, 27); g.lineTo(50, 70)
    g.moveTo(50, 39); g.lineTo(36, 28); g.moveTo(50, 39); g.lineTo(64, 28)
    g.moveTo(50, 54); g.lineTo(35, 66); g.moveTo(50, 54); g.lineTo(65, 66)
    g.stroke()
    spark4(g, 50, 39, 4.5, 4.5, '#e8fff2')
  },

  rune_socket(g) {
    aura(g, 'rgba(196, 130, 255, 0.34)', 41)
    // Engaste anelar de ouro chanfrado com 4 garras de Pedraluz (sem parecer engrenagem ⚙️)
    g.beginPath()
    g.arc(50, 50, 24, 0, Math.PI * 2)
    g.lineWidth = 8
    g.strokeStyle = lin(g, 24, 24, 76, 76, [[0, '#fff0b3'], [0.5, '#d6a243'], [1, '#875c18']])
    g.stroke()
    g.beginPath()
    g.arc(50, 50, 19, 0, Math.PI * 2)
    g.lineWidth = 1.2
    g.strokeStyle = 'rgba(255,250,230,0.8)'
    g.stroke()
    for (const [x, y] of [[50, 24], [76, 50], [50, 76], [24, 50]] as const) {
      facet(g, [[x, y - 6.5], [x + 6.5, y], [x, y + 6.5], [x - 6.5, y]], rad(g, x - 1, y - 1, 7, [[0, '#ffffff'], [0.5, '#cc7dff'], [1, '#6824b3']]), '#fff2ff', 0.8)
    }
  },

  ring_breath(g) {
    aura(g, 'rgba(86, 224, 255, 0.36)', 41)
    // Aro elíptico metálico em perspectiva 3D realista (não anel vertical chapado de emoji)
    g.save()
    g.translate(50, 56)
    g.rotate(-0.18)
    g.beginPath()
    g.ellipse(0, 0, 25, 16, 0, 0, Math.PI * 2)
    g.lineWidth = 7.5
    g.strokeStyle = lin(g, -25, -16, 25, 16, [[0, '#fff2ba'], [0.45, '#e0ac48'], [1, '#8a5d16']])
    g.stroke()
    g.beginPath()
    g.ellipse(0, -1, 25, 15.5, 0, 0, Math.PI)
    g.lineWidth = 1.5
    g.strokeStyle = 'rgba(255,252,235,0.85)'
    g.stroke()
    g.restore()
    // Castão + safira celeste lapidada em marquise
    facet(g, [[50, 17], [62, 31], [55, 44], [45, 44], [38, 31]], lin(g, 38, 17, 62, 44, [[0, '#ffffff'], [0.45, '#64e5ff'], [1, '#1777bd']]), '#fff6d6', 1.2)
    spark4(g, 48, 25, 5, 5, '#ffffff')
  },

  camp_kit(g) {
    aura(g, 'rgba(255, 188, 84, 0.28)', 41)
    // Pavilhão de campanha em perspectiva 3/4 com esteios de madeira e brilho interno
    facet(g, [[14, 72], [44, 24], [50, 77]], lin(g, 14, 24, 50, 77, [[0, '#fbf0d9'], [1, '#c99856']]))
    facet(g, [[44, 24], [76, 29], [86, 68], [50, 77]], lin(g, 44, 24, 86, 77, [[0, '#e0b372'], [1, '#8a5c28']]))
    // Abertura iluminada pela fogueira
    facet(g, [[33, 74], [44, 44], [50, 77]], rad(g, 44, 70, 20, [[0, '#fff4b8'], [0.55, '#f29b28'], [1, '#4d2810']]))
    // Cumeeira dourada
    g.beginPath()
    g.moveTo(44, 21); g.lineTo(44, 26)
    g.moveTo(44, 24); g.lineTo(76, 29)
    g.lineWidth = 2
    g.strokeStyle = '#fae19c'
    g.stroke()
  },

  coin(g) {
    // Moeda chanfrada octogonal/circular do Vale com cunho em losango
    g.beginPath()
    g.arc(50, 50, 34, 0, Math.PI * 2)
    g.fillStyle = lin(g, 16, 16, 84, 84, [[0, '#fff4ba'], [0.45, '#ebb33e'], [1, '#9b620d']])
    g.fill()
    g.lineWidth = 2
    g.strokeStyle = 'rgba(255, 250, 224, 0.85)'
    g.stroke()

    g.beginPath()
    g.arc(50, 50, 25, 0, Math.PI * 2)
    g.fillStyle = lin(g, 25, 25, 75, 75, [[0, '#d49420'], [1, '#f7ce65']])
    g.fill()

    facet(g, [[50, 31], [62, 50], [50, 69], [38, 50]], lin(g, 38, 31, 62, 69, [[0, '#fffbe0'], [1, '#dfa22c']]), '#965d0b', 1.2)
  },

  // =========================================================================
  // SILHUETAS DE EQUIPAMENTO (Slots de Armadura do Capítulo II)
  // =========================================================================

  slot_helm(g) {
    facet(g, [[28, 72], [26, 40], [38, 22], [62, 22], [74, 40], [72, 72], [58, 72], [58, 49], [42, 49], [42, 72]], lin(g, 26, 22, 74, 72, [[0, 'rgba(130,148,176,0.55)'], [1, 'rgba(78,94,120,0.35)']]), 'rgba(100,116,142,0.65)', 1.2)
  },
  slot_chest(g) {
    facet(g, [[32, 22], [42, 22], [50, 31], [58, 22], [68, 22], [80, 36], [72, 46], [66, 41], [66, 78], [34, 78], [34, 41], [28, 46], [20, 36]], lin(g, 20, 22, 80, 78, [[0, 'rgba(130,148,176,0.55)'], [1, 'rgba(78,94,120,0.35)']]), 'rgba(100,116,142,0.65)', 1.2)
  },
  slot_boots(g) {
    facet(g, [[33, 23], [54, 23], [54, 58], [74, 65], [74, 77], [30, 77]], lin(g, 30, 23, 74, 77, [[0, 'rgba(130,148,176,0.55)'], [1, 'rgba(78,94,120,0.35)']]), 'rgba(100,116,142,0.65)', 1.2)
  },
  slot_shield(g) {
    facet(g, [[50, 19], [75, 28], [71, 57], [50, 80], [29, 57], [25, 28]], lin(g, 25, 19, 75, 80, [[0, 'rgba(130,148,176,0.55)'], [1, 'rgba(78,94,120,0.35)']]), 'rgba(100,116,142,0.65)', 1.2)
  },
  slot_amulet(g) {
    g.beginPath()
    g.arc(50, 37, 16, Math.PI * 0.85, Math.PI * 0.15, true)
    g.lineWidth = 2.4
    g.strokeStyle = 'rgba(100,116,142,0.65)'
    g.stroke()
    facet(g, [[50, 48], [62, 63], [50, 79], [38, 63]], lin(g, 38, 48, 62, 79, [[0, 'rgba(130,148,176,0.55)'], [1, 'rgba(78,94,120,0.35)']]), 'rgba(100,116,142,0.65)', 1.2)
  },
}

const masterCache = new Map<ArtId, HTMLCanvasElement>()

function getMaster(id: ArtId): HTMLCanvasElement {
  let master = masterCache.get(id)
  if (master) return master
  master = document.createElement('canvas')
  master.width = master.height = 256
  const g = master.getContext('2d')!
  g.save()
  g.scale(2.56, 2.56)
  g.shadowColor = 'rgba(10, 16, 28, 0.24)'
  g.shadowBlur = 2.5
  g.shadowOffsetY = 1
  ;(PAINTERS[id] ?? PAINTERS.coin)(g)
  g.restore()
  masterCache.set(id, master)
  return master
}

/** Cria um <canvas> HiDPI com a iconografia original do jogo (supersampling 256px). */
export function artCanvas(id: ArtId, size = 44, className = 'art'): HTMLCanvasElement {
  const c = document.createElement('canvas')
  const dpr = Math.min(2, Math.max(1, Math.ceil(globalThis.devicePixelRatio || 1)))
  c.width = c.height = size * dpr
  c.style.width = `${size}px`
  c.style.height = `${size}px`
  c.className = className
  c.setAttribute('aria-hidden', 'true')
  const g = c.getContext('2d')!
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(getMaster(id), 0, 0, c.width, c.height)
  return c
}

/** Raridade/cor visual para slots de inventário e forja conforme o tipo do item. */
export function itemTier(kind: string): 'epic' | 'gold' | 'green' | 'slate' {
  if (kind === 'Arma' || kind === 'Runa' || kind === 'Material raro' || kind === 'Troféu') return 'epic'
  if (kind === 'Anel' || kind === 'História' || kind === 'Encomenda' || kind === 'Kit' || kind === 'Peça') return 'gold'
  if (kind === 'Recurso' || kind === 'Ferramenta') return 'green'
  return 'slate'
}
