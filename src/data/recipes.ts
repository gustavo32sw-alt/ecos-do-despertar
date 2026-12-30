import type { ItemId } from './items.ts'
import type { QuestId } from './quests.ts'

export type Recipe = { name: string; text: string; needs: Partial<Record<ItemId, number>>; gives?: ItemId; gold?: number; once?: boolean
  /** Compra: custa moedas. `amount` é quantos vêm por vez. */
  price?: number; amount?: number
  /** Banca de Varek; sem isto, é da forja de Boris. */
  shop?: 'varek'
  /** Encomenda: só existe enquanto esta missão está ativa. */
  quest?: QuestId }
/** Forja de Boris e banca de Varek. Custos e preços são provisórios. */
export const RECIPES = {
  staff: { name: 'Cajado Arcanista', text: 'Canaliza Essência por 18 pontos; ataques causam 10% mais dano.', needs: { wood: 4, pedraluz: 3, spore_flask: 2 }, gives: 'staff_arcane', once: true },
  greatsword: { name: 'Montante do Guardião', text: '35% mais dano; skill de Essência custa 40 pontos.', needs: { iron_ore: 6, bark_plate: 3, thorn_antler: 2 }, gives: 'greatsword_guardian', once: true },
  kit: { name: 'Suprimentos da expedição', text: 'Ganchos, cunhas e um lampião de Pedraluz. Conta como a sua parte nos preparativos.', needs: { iron_ore: 4, pedraluz: 1, wood: 3 }, gives: 'expedition_kit', once: true, quest: 'Q08' },
  bindings: { name: 'Amarras de Pedraluz', text: 'Com elas a expedição contém Tharok sem que você precise enfrentá-lo.', needs: { iron_ore: 4, pedraluz: 3, wood: 4 }, gives: 'root_bindings', once: true, quest: 'Q09' },
  sword: { name: 'Espada de Pedraluz', text: 'Fio de ferro com veio de Pedraluz. Bate 20% mais forte e a skill de Essência custa menos. Toma a forma da arma da sua classe.', needs: { iron_ore: 3, pedraluz: 4, wood: 2 }, gives: 'sword_pedraluz', once: true },
  socket: { name: 'Encaixe de Runa', text: 'Prende uma runa à sua espada, seja qual for. Enquanto não há joalheiro na vila, Boris mesmo instala.', needs: { iron_ore: 2, pedraluz: 2 }, gives: 'rune_socket', once: true },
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

/** Runa ou anel. O custo aparece junto do ganho antes de equipar. */
export type Charm = { name: string; item: ItemId; gain: string; cost: string }
export const RUNES = {
  root: { name: 'Runa da Raiz', item: 'rune_root', gain: 'O golpe pesado prende o alvo: ele anda bem mais devagar por 3,5 s. Tharok resiste em parte.', cost: 'O golpe pesado fica 25% mais lento.' },
} satisfies Record<string, Charm>
export type RuneId = keyof typeof RUNES
export const RINGS = {
  breath: { name: 'Anel do Segundo Fôlego', item: 'ring_breath', gain: 'Escapar de um golpe esquivando reduz de 22 para 9 o vigor da próxima esquiva, por 4 s.', cost: 'Nenhum. Dois anéis iguais não somam.' },
} satisfies Record<string, Charm>
export type RingId = keyof typeof RINGS
