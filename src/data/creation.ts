/** Tudo o que o jogador escolhe ao criar o personagem. Só entra aqui o que já funciona no jogo. */

/** Corpos jogáveis; mudam só a aparência. */
export const BODIES = ['viajante', 'viajante_f', 'goblin', 'samurai'] as const
export type BodyId = (typeof BODIES)[number]
export type Gender = 'm' | 'f'
export type RaceId = 'human' | 'goblin'

export const RACES: Record<RaceId, { name: string; text: string }> = {
  human: { name: 'Humano', text: 'Chegou pela estrada sul e ficou para ver por que o norte está quieto.' },
  goblin: { name: 'Goblin', text: 'Saiu da floresta quando ela começou a sussurrar.' },
}
/** Trajes de cada raça e gênero; o primeiro é o inicial. O goblin ainda tem um corpo só. */
export const outfits = (race: RaceId, gender: Gender): BodyId[] => (race === 'goblin' ? ['goblin'] : gender === 'f' ? ['viajante_f'] : ['viajante', 'samurai'])
export const OUTFITS: Record<BodyId, string> = { viajante: 'Viajante', viajante_f: 'Viajante', goblin: 'Goblin', samurai: 'Samurai' }
export const raceOf = (body: BodyId): RaceId => (body === 'goblin' ? 'goblin' : 'human')

/** Multiplicadores sobre o Espadachim, que é a medida do jogo. */
export type Class = { name: string; text: string; skill: string; effect: string; hp: number; pace: number; move: number; light: number; heavy: number; guard: number; parry: number }
export const CLASSES = {
  espadachim: {
    name: 'Espadachim', text: 'Velocidade e sequências.',
    skill: 'Mão leve', effect: 'Os golpes e passos mais rápidos das três classes.',
    hp: 1, pace: 1, move: 1, light: 1, heavy: 1, guard: 1, parry: 1,
  },
  guardiao: {
    name: 'Guardião', text: 'Defesa. Leva escudo.',
    skill: 'Muralha', effect: '+25% de vida, defender gasta metade do Vigor e aparar é mais fácil. Bate 10% mais fraco.',
    hp: 1.25, pace: 0.92, move: 0.95, light: 0.9, heavy: 0.9, guard: 0.5, parry: 1.4,
  },
  vanguarda: {
    name: 'Vanguarda', text: 'Impacto. Usa uma lâmina maior.',
    skill: 'Quebra-linha', effect: 'O golpe pesado bate 35% mais forte e os leves, 20%. Ataca mais devagar.',
    hp: 1.1, pace: 0.84, move: 0.95, light: 1.2, heavy: 1.35, guard: 1.2, parry: 1,
  },
} satisfies Record<string, Class>
export type ClassId = keyof typeof CLASSES

/** Essência nativa: a skill da tecla de Essência. `color` tinge os efeitos. */
export type Essence = { name: string; skill: string; text: string; art: 'skill_essence' | 'skill_life' | 'skill_stone'; color: number }
export const ESSENCES = {
  flame: { name: 'Chama', skill: 'Centelha', text: 'Incendeia a lâmina: o próximo golpe causa dano extra e queima.', art: 'skill_essence', color: 0xff8a3a },
  life: { name: 'Vida', skill: 'Pulso Vital', text: 'Recupera 18% da vida na hora.', art: 'skill_life', color: 0x7dffb0 },
  stone: { name: 'Terra', skill: 'Pele de Pedra', text: 'Por 6 segundos, os golpes tiram 40% menos vida.', art: 'skill_stone', color: 0xe0b878 },
} satisfies Record<string, Essence>
export type EssenceId = keyof typeof ESSENCES

export type Tone = { name: string; color: string }
/** A primeira cor de cada raça é a original do modelo. */
export const SKINS: Record<RaceId, Tone[]> = {
  human: [
    { name: 'Clara', color: '#fcdbc2' }, { name: 'Rosada', color: '#f6c4ac' }, { name: 'Dourada', color: '#e8b98c' }, { name: 'Morena', color: '#c98f63' },
    { name: 'Castanha', color: '#a06a45' }, { name: 'Marrom', color: '#7a4c32' }, { name: 'Retinta', color: '#553425' },
  ],
  goblin: [
    { name: 'Verde-folha', color: '#96b95b' }, { name: 'Musgo', color: '#6f8f4a' }, { name: 'Oliva', color: '#a8a552' }, { name: 'Azulada', color: '#6fa79a' },
    { name: 'Cinza', color: '#9aa393' }, { name: 'Terracota', color: '#bd8257' },
  ],
}

/** Cor principal, mechas claras e mechas escuras. */
export const HAIRS: (Tone & { light: string; dark: string })[] = [
  { name: 'Castanho', color: '#5b3627', light: '#84523a', dark: '#44271d' },
  { name: 'Preto', color: '#181a1b', light: '#292c2d', dark: '#0e1011' },
  { name: 'Índigo', color: '#34406b', light: '#5468a6', dark: '#262f52' },
  { name: 'Loiro', color: '#e0b45c', light: '#f4d48a', dark: '#b98c3e' },
  { name: 'Ruivo', color: '#b5522f', light: '#d97a48', dark: '#8f3d24' },
  { name: 'Prateado', color: '#c3cbd8', light: '#eef2f8', dark: '#97a1b3' },
  { name: 'Rosa', color: '#d9809f', light: '#f2abc2', dark: '#b05f7e' },
  { name: 'Verde', color: '#3f7a58', light: '#62a37c', dark: '#2c5a40' },
  { name: 'Terra', color: '#382b25', light: '#574036', dark: '#2a201b' },
]
/** Penteados soltos ficam em cabelo_<id>.glb; ver tools/personagens. O do goblin só existe no próprio corpo. */
export const STYLES = { solto: 'Solto', liso: 'Curto', longo: 'Longo', rabo: 'Rabo de cavalo', coque: 'Coque' }
export type StyleId = keyof typeof STYLES
/** Penteado e cor que já vêm no modelo de cada corpo. */
export const OWN_HAIR: Record<BodyId, { style: StyleId; hair: number }> = {
  viajante: { style: 'solto', hair: 0 }, viajante_f: { style: 'rabo', hair: 2 }, samurai: { style: 'solto', hair: 1 }, goblin: { style: 'coque', hair: 8 },
}
export const stylesFor = (body: BodyId): StyleId[] => (body === 'goblin' ? ['coque'] : ['solto', 'liso', 'longo', 'rabo'])

/** Altura em relação ao modelo; a colisão não muda, por isso a faixa é curta. */
export const SIZE = { min: 0.9, max: 1.1 }
export type Look = { size: number; skin: number; style: StyleId; hair: number }
export const defaultLook = (body: BodyId): Look => ({ size: 1, skin: 0, ...OWN_HAIR[body] })
export type Choice = { gender: Gender; body: BodyId; class: ClassId; essence: EssenceId; look: Look }
