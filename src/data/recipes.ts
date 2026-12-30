import type { ItemId } from './items.ts'
import type { QuestId } from './quests.ts'

export type Recipe = {
  name: string
  text: string
  needs: Partial<Record<ItemId, number>>
  gives?: ItemId
  gold?: number
  once?: boolean
  /** Compra: custa moedas. `amount` é quantos vêm por vez. */
  price?: number
  amount?: number
  /** Banca de Varek; sem isto, é da forja de Boris. */
  shop?: 'varek'
  /** Encomenda: só existe enquanto esta missão está ativa. */
  quest?: QuestId
}

/** Forja de Boris e banca de Varek. Custos e preços são provisórios. */
export const RECIPES = {
  staff: { name: 'Cajado Arcanista', text: 'Canaliza Essência por 18 pontos; ataques causam 10% mais dano.', needs: { wood: 4, pedraluz: 3, spore_flask: 2 }, gives: 'staff_arcane', once: true },
  greatsword: { name: 'Montante do Guardião', text: '35% mais dano; skill de Essência custa 40 pontos.', needs: { iron_ore: 6, bark_plate: 3, thorn_antler: 2 }, gives: 'greatsword_guardian', once: true },
  kit: { name: 'Suprimentos da expedição', text: 'Ganchos, cunhas e um lampião de Pedraluz. Conta como a sua parte nos preparativos.', needs: { iron_ore: 4, pedraluz: 1, wood: 3 }, gives: 'expedition_kit', once: true, quest: 'Q08' },
  bindings: { name: 'Amarras de Pedraluz', text: 'Com elas a expedição contém Tharok sem que você precise enfrentá-lo.', needs: { iron_ore: 4, pedraluz: 3, wood: 4 }, gives: 'root_bindings', once: true, quest: 'Q09' },
  sword: { name: 'Espada de Pedraluz', text: 'Fio de ferro com veio de Pedraluz. Bate 20% mais forte e a skill de Essência custa menos. Toma a forma da arma da sua classe.', needs: { iron_ore: 3, pedraluz: 4, wood: 2 }, gives: 'sword_pedraluz', once: true },
  socket: { name: 'Encaixe de Runa', text: 'Prende runas à sua espada, seja qual for. Enquanto não há joalheiro na vila, Boris mesmo instala.', needs: { iron_ore: 2, pedraluz: 2 }, gives: 'rune_socket', once: true },
  rune_anchor: { name: 'Runa da Âncora', text: 'Runa da Raiz (Pedraluz): defesa mais barata e aparo mais pesado.', needs: { iron_ore: 3, pedraluz: 2, clay_heart: 2 }, gives: 'rune_anchor', once: true },
  rune_bark: { name: 'Runa do Cerne', text: 'Runa da Raiz (Pulsante): reduz impacto parado e prende quem bate com raízes.', needs: { guardian_heartwood: 1, pedraluz: 3 }, gives: 'rune_bark', once: true },
  rune_ember: { name: 'Runa do Pavio', text: 'Runa da Chama (Pedraluz): o 3º golpe leve queima o alvo por 3 s.', needs: { pedraluz: 2, russet_fur: 3, glow_spore: 2 }, gives: 'rune_ember', once: true },
  rune_surge: { name: 'Runa do Impulso', text: 'Runa da Chama (Pedraluz): esquivar ou finalizar combo acelera o ritmo.', needs: { pedraluz: 2, thorn_vine: 3, split_tusk: 2 }, gives: 'rune_surge', once: true },
  rune_rupture: { name: 'Runa da Ruptura', text: 'Runa da Chama (Pulsante): golpe pesado após combo explode em área.', needs: { moss_shard: 4, clear_core: 2, pedraluz: 2 }, gives: 'rune_rupture', once: true },
  rune_aim: { name: 'Runa da Mira', text: 'Runa da Estrela (Pedraluz): mais dano em alvos acima de 70% HP ou Contra-corte.', needs: { pedraluz: 2, crystal_spine: 2, fur_tuft: 3 }, gives: 'rune_aim', once: true },
  rune_beacon: { name: 'Runa do Farol', text: 'Runa da Estrela (Pedraluz): aparar ou abater devolve Essência e recarga.', needs: { pedraluz: 2, clear_core: 2, smooth_pebble: 4 }, gives: 'rune_beacon', once: true },
  rune_coldstar: { name: 'Runa da Estrela Fria', text: 'Runa da Estrela (Pulsante): janela maior de aparo/esquiva e revela Rastejantes.', needs: { crystal_spine: 3, white_pelt: 1 }, gives: 'rune_coldstar', once: true },
  camp: { name: 'Kit de Acampamento do Viajante', text: 'Madeira, corda, couro, pedra e metal: tenda, leito e panela para levar nas costas.', needs: { wood: 5, vine_fiber: 2, wolf_pelt: 1, moss_shard: 2, iron_ore: 2 }, gives: 'camp_kit', once: true },
  order: { name: 'Encomenda de ferro', text: 'Boris compra minério para as ferramentas da vila.', needs: { iron_ore: 5 }, gold: 20 },
  buy_camp: { shop: 'varek', name: 'Kit de Acampamento do Viajante', text: 'O mesmo que Boris faria, sem as perguntas dele.', needs: {}, price: 90, gives: 'camp_kit', once: true },
  buy_ring: { shop: 'varek', name: 'Anel do Segundo Fôlego', text: 'Escapar de um golpe por um triz deixa a próxima esquiva mais barata.', needs: {}, price: 140, gives: 'ring_breath', once: true },
  buy_iron: { shop: 'varek', name: 'Minério de Ferro, 3 unidades', text: 'Veio da mina. Não pergunte de qual bolso.', needs: {}, price: 24, gives: 'iron_ore', amount: 3 },
  buy_light: { shop: 'varek', name: 'Pedraluz', text: 'Lapidação ruim, luz boa.', needs: {}, price: 18, gives: 'pedraluz' },
  sell_pelt: { shop: 'varek', name: 'Vender uma Pele de Lobo', text: 'Há quem pague por inverno alheio.', needs: { wolf_pelt: 1 }, gold: 10 },
  sell_antler: { shop: 'varek', name: 'Vender uma Galhada Espinhosa', text: 'Cabo de faca, amuleto, mentira de caçador.', needs: { thorn_antler: 1 }, gold: 8 },
  sell_spores: { shop: 'varek', name: 'Vender um Frasco de Esporos', text: 'Um alquimista ao norte bebe isto. Não recomendo.', needs: { spore_flask: 1 }, gold: 7 },
  sell_sling: { shop: 'varek', name: 'Vender duas Peças de Atiradeira', text: 'Os goblins compram de volta.', needs: { sling_part: 2 }, gold: 7 },
} satisfies Record<string, Recipe>
export type RecipeId = keyof typeof RECIPES

export type Weapon = { name: string; power: number; essence: number; item?: ItemId }
export const WEAPONS = {
  arcane: { name: 'Cajado Arcanista', power: 1.1, essence: 18, item: 'staff_arcane' },
  guardian: { name: 'Montante do Guardião', power: 1.35, essence: 40, item: 'greatsword_guardian' },
  travel: { name: 'Espada de viagem', power: 1, essence: 35 },
  pedraluz: { name: 'Espada de Pedraluz', power: 1.2, essence: 25, item: 'sword_pedraluz' },
} satisfies Record<string, Weapon>
export type WeaponId = keyof typeof WEAPONS

export type RuneFamily = 'raiz' | 'chama' | 'estrela'
export type RuneGrade = 'pedraluz' | 'pulsante'

/** Runa ou anel. O custo aparece junto do ganho antes de equipar. */
export type Charm = { name: string; item: ItemId; gain: string; cost: string }
export type Rune = Charm & {
  family: RuneFamily
  grade: RuneGrade
  /** Cor do cristal desenhado na lâmina (`player.runeMark`). */
  color: number
  heavyPace?: number
  rootSec?: number
  guardCost?: number
  moveWhileGuard?: number
  parryStagger?: number
  calmWard?: { sec: number; reduction: number; reflectRoot: number; cooldown: number }
  sprintMult?: number
  finisherBurn?: { dps: number; sec: number; staminaCost: number }
  comboSurge?: { pace: number; sec: number }
  dodgeCostDelta?: number
  rupture?: { mult: number; radius: number; hpCostPct: number; essFloor: number }
  highHpMult?: { threshold: number; mult: number }
  lowHpMult?: { threshold: number; mult: number }
  parryRefundEss?: number
  killRefundEss?: number
  essenceCdDelta?: number
  parryWindowMult?: number
  revealHollow?: number
  damageTakenMult?: number
}

export const RUNES = {
  root: {
    name: 'Runa da Raiz', item: 'rune_root', family: 'raiz', grade: 'pedraluz', color: 0x4fae6a,
    gain: 'O golpe pesado prende o alvo: ele anda bem mais devagar por 3,5 s. Tharok resiste em parte.',
    cost: 'O golpe pesado fica 25% mais lento.',
    heavyPace: 0.75, rootSec: 3.5,
  },
  anchor: {
    name: 'Runa da Âncora', item: 'rune_anchor', family: 'raiz', grade: 'pedraluz', color: 0x6cd995,
    gain: 'Defender gasta 25% menos Vigor e aparar aumenta o atordoamento em +0,5 s.',
    cost: 'Anda 8% mais devagar enquanto segura a guarda.',
    guardCost: 0.75, moveWhileGuard: 0.92, parryStagger: 0.5,
  },
  bark: {
    name: 'Runa do Cerne', item: 'rune_bark', family: 'raiz', grade: 'pulsante', color: 0x45e6b0,
    gain: 'Firme ou parado por 2 s, reduz o próximo golpe em 30% e prende o atacante por 2,2 s (recarga 10 s).',
    cost: 'Corrida 12% mais lenta.',
    calmWard: { sec: 2, reduction: 0.3, reflectRoot: 2.2, cooldown: 10 }, sprintMult: 0.88,
  },
  ember: {
    name: 'Runa do Pavio', item: 'rune_ember', family: 'chama', grade: 'pedraluz', color: 0xff8a3a,
    gain: 'O 3º golpe leve queima o alvo (6 de dano/s por 3 s).',
    cost: 'O 3º golpe leve consome 6 VIG para acender a chama.',
    finisherBurn: { dps: 6, sec: 3, staminaCost: 6 },
  },
  surge: {
    name: 'Runa do Impulso', item: 'rune_surge', family: 'chama', grade: 'pedraluz', color: 0xffb347,
    gain: 'Esquivar de um golpe ou finalizar o combo dá +12% de ritmo de ataque por 3 s.',
    cost: 'Esquivar custa +4 VIG.',
    comboSurge: { pace: 1.12, sec: 3 }, dodgeCostDelta: 4,
  },
  rupture: {
    name: 'Runa da Ruptura', item: 'rune_rupture', family: 'chama', grade: 'pulsante', color: 0xff5a2c,
    gain: 'Após o 3º golpe leve (até 3 s), o golpe pesado bate +40% e explode em raio de 2,4 m.',
    cost: 'Se estiver com menos de 20 ESS, drena 8% da vida máxima (nunca abaixo de 1 HP).',
    rupture: { mult: 1.4, radius: 2.4, hpCostPct: 0.08, essFloor: 20 },
  },
  aim: {
    name: 'Runa da Mira', item: 'rune_aim', family: 'estrela', grade: 'pedraluz', color: 0x8cc8ff,
    gain: '+22% de dano contra alvos acima de 70% HP ou com Contra-corte ativo.',
    cost: '-10% de dano contra alvos abaixo de 30% HP.',
    highHpMult: { threshold: 0.7, mult: 1.22 }, lowHpMult: { threshold: 0.3, mult: 0.9 },
  },
  beacon: {
    name: 'Runa do Farol', item: 'rune_beacon', family: 'estrela', grade: 'pedraluz', color: 0x79ebff,
    gain: 'Aparar ou abater um inimigo devolve +12 ESS e reduz a recarga da Essência em 1,2 s.',
    cost: 'Recarga base da Essência aumenta em +1 s.',
    parryRefundEss: 12, killRefundEss: 12, essenceCdDelta: 1,
  },
  coldstar: {
    name: 'Runa da Estrela Fria', item: 'rune_coldstar', family: 'estrela', grade: 'pulsante', color: 0x59c4ff,
    gain: 'Janela de aparo e esquiva 25% maior; denuncia Rastejantes Ocos camuflados a até 14 m.',
    cost: 'Recebe +15% de dano em golpes diretos.',
    parryWindowMult: 1.25, revealHollow: 14, damageTakenMult: 1.15,
  },
} satisfies Record<string, Rune>
export type RuneId = keyof typeof RUNES

export const RINGS = {
  breath: { name: 'Anel do Segundo Fôlego', item: 'ring_breath', gain: 'Escapar de um golpe esquivando reduz de 22 para 9 o vigor da próxima esquiva, por 4 s.', cost: 'Nenhum. Dois anéis iguais não somam.' },
} satisfies Record<string, Charm>
export type RingId = keyof typeof RINGS
