/** Tudo o que o jogador escolhe ao criar o personagem. Só entra aqui o que já funciona no jogo. */

import { WEAPONS, type WeaponId } from './recipes.ts'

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

/** O que a classe empunha. A arma forjada empresta força e cor; a forma é sempre a da classe. */
export type Arm = 'blade' | 'katana' | 'bow' | 'staff'
export const ARMS: Record<Arm, { light: [name: string, tag: string, text: string]; heavy: [name: string, tag: string, text: string]; names?: Record<WeaponId, string> }> = {
  blade: {
    light: ['Sequência leve', 'Combo 3x', 'Três golpes encadeados; o terceiro causa maior impacto. Esquivar cancela a animação.'],
    heavy: ['Golpe pesado', '26 VIG · Quebra', 'Golpe carregado que interrompe ataques inimigos.'],
  },
  katana: {
    light: ['Sequência leve', 'Combo 3x', 'Três cortes encadeados; o terceiro causa maior impacto. Esquivar cancela a animação.'],
    heavy: ['Corte pesado', '26 VIG · Quebra', 'Corte carregado que interrompe ataques inimigos.'],
    names: { travel: 'Katana de viagem', pedraluz: 'Katana de Pedraluz', arcane: 'Katana Arcanista', guardian: 'Katana do Guardião' },
  },
  bow: {
    light: ['Disparo', '15 m', 'Uma flecha no inimigo mais perto da mira da câmera.'],
    heavy: ['Flecha perfurante', '26 VIG · Quebra', 'Atravessa todos os inimigos em linha e interrompe ataques.'],
    names: { travel: 'Arco de viagem', pedraluz: 'Arco de Pedraluz', arcane: 'Arco Arcanista', guardian: 'Arco do Guardião' },
  },
  staff: {
    light: ['Orbe', '13 m', 'Um orbe de Essência no inimigo mais perto da mira da câmera.'],
    heavy: ['Explosão arcana', '26 VIG · Área', 'O orbe estoura no impacto e acerta todos em volta.'],
    names: { travel: 'Cajado de viagem', pedraluz: 'Cajado de Pedraluz', arcane: 'Cajado Arcanista', guardian: 'Cajado do Guardião' },
  },
}

/** Votos do Paladino: a passiva que ele escolhe. */
export const VOWS = {
  muralha: { name: 'Muralha', text: 'Defender gasta 30% menos Vigor.' },
  vigilia: { name: 'Vigília', text: 'Aparar recupera 6% da vida.' },
  fardo: { name: 'Fardo', text: 'Com menos de 40% da vida, bate 25% mais forte.' },
}
export type VowId = keyof typeof VOWS
/** As três lâminas do Samurai: ritmo, alcance (m somados) e dano. `length` é só o desenho. */
export const BLADES = {
  curta: { name: 'Curta', title: 'Kaze', text: 'Mais rápida, alcance menor, dano 10% menor.', pace: 1.1, reach: -0.35, power: 0.9, length: 0.74 },
  media: { name: 'Média', title: 'Mizu', text: 'O equilíbrio: ritmo, alcance e dano de sempre.', pace: 1, reach: 0, power: 1, length: 1 },
  longa: { name: 'Longa', title: 'Yama', text: 'Mais lenta, alcance maior, dano 15% maior.', pace: 0.9, reach: 0.45, power: 1.15, length: 1.26 },
}
export type BladeId = keyof typeof BLADES
/** Nome de quem não escreve um. */
export const defaultName = (role: ClassId, gender: Gender): string => (role === 'paladino' ? (gender === 'f' ? 'Lívia' : 'Cassian') : 'Viajante')

/** Multiplicadores sobre o Espadachim, que é a medida do jogo. `focus`: ritmo da Essência; `answer`: força do golpe após esquivar ou aparar; `origin`: de onde vem a classe na história. */
export type Class = { arm: Arm; focus?: number; answer?: number; name: string; origin: string; text: string; skill: string; effect: string; hp: number; pace: number; move: number; light: number; heavy: number; guard: number; parry: number; shield?: boolean }
export const CLASSES = {
  espadachim: {
    arm: 'blade', name: 'Espadachim', origin: 'A esgrima das estradas. Nasceu com as escoltas de caravana, que precisavam vencer antes de o assaltante sacar.',
    text: 'Velocidade e sequências.',
    skill: 'Mão leve', effect: 'A sequência de golpes mais rápida com lâmina.',
    hp: 1, pace: 1, move: 1, light: 1, heavy: 1, guard: 1, parry: 1,
  },
  guardiao: {
    arm: 'blade', name: 'Guardião', origin: 'A tradição das vilas sem muralha. Quando o perigo vinha, alguém com escudo virava o portão.',
    text: 'Defesa. Leva escudo.',
    shield: true, skill: 'Muralha', effect: '+25% de vida, defender gasta metade do Vigor e aparar é mais fácil. Bate 10% mais fraco.',
    hp: 1.25, pace: 0.92, move: 0.95, light: 0.9, heavy: 0.9, guard: 0.5, parry: 1.4,
  },
  paladino: {
    arm: 'blade', shield: true, name: 'Paladino', origin: 'Herdeiro da antiga Ordem da Vigília do Alvorecer, quase extinta no Castelo do Rei Caído.',
    text: 'Fé e proteção. Leva escudo.',
    skill: 'Juramento', effect: '+15% de vida e defesa mais barata. Escolhe um voto: Muralha, Vigília ou Fardo.',
    hp: 1.15, pace: 0.93, move: 0.96, light: 0.95, heavy: 1.05, guard: 0.8, parry: 1.1,
  },
  vanguarda: {
    arm: 'blade', name: 'Vanguarda', origin: 'Veio das minas. Quem passava o dia quebrando rocha descobriu que o mesmo golpe servia fora dali.',
    text: 'Impacto. Usa uma lâmina maior.',
    skill: 'Quebra-linha', effect: 'O golpe pesado bate 35% mais forte e os leves, 20%. Ataca mais devagar.',
    hp: 1.1, pace: 0.84, move: 0.95, light: 1.2, heavy: 1.35, guard: 1.2, parry: 1,
  },
  samurai: {
    arm: 'katana', answer: 1.6, name: 'Samurai', origin: 'Um caminho trazido por mestres andarilhos de além das montanhas. Ensina a ler o ataque antes de responder.',
    text: 'Leitura e precisão. Usa katana.',
    skill: 'Contra-corte', effect: 'Esquivar ou aparar na hora certa deixa o próximo golpe 60% mais forte por 3 segundos. 5% menos vida.',
    hp: 0.95, pace: 0.97, move: 1, light: 1, heavy: 1.1, guard: 1, parry: 1.2,
  },
  arqueiro: {
    arm: 'bow', name: 'Arqueiro', origin: 'O ofício dos caçadores de beira de mata, como os de Lyra. Quem erra a flecha volta sem jantar.',
    text: 'Distância e mobilidade. Usa arco.',
    skill: 'Pés leves', effect: 'Anda 8% mais rápido e atira a até 15 metros. 12% menos vida e defesa mais cara.',
    hp: 0.88, pace: 1, move: 1.08, light: 1, heavy: 1, guard: 1.3, parry: 0.9,
  },
  arcano: {
    arm: 'staff', focus: 2, name: 'Arcano', origin: 'Herda o pouco que restou do saber da Essência depois da Grande Ruptura. O cajado guarda o que os livros perderam.',
    text: 'Magia em área. Usa cajado.',
    skill: 'Fluxo', effect: 'A Essência volta duas vezes mais rápido e a skill recarrega na metade do tempo. 18% menos vida.',
    hp: 0.82, pace: 1, move: 1, light: 1, heavy: 0.9, guard: 1.3, parry: 0.9,
  },
} satisfies Record<string, Class>
export type ClassId = keyof typeof CLASSES
export const weaponName = (weapon: WeaponId, role: ClassId): string => ARMS[CLASSES[role].arm].names?.[weapon] ?? WEAPONS[weapon].name

/** Essência nativa: a skill da tecla de Essência. `color` tinge os efeitos. */
export type Essence = { name: string; skill: string; text: string; art: 'skill_essence' | 'skill_life' | 'skill_stone'; color: number }
export const ESSENCES = {
  flame: { name: 'Chama', skill: 'Centelha', text: 'Incendeia a arma: o próximo ataque causa dano extra e queima.', art: 'skill_essence', color: 0xff8a3a },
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
  { name: 'Branco', color: '#e9e6e0', light: '#ffffff', dark: '#bdb8b2' },
  { name: 'Azul', color: '#3f7fc4', light: '#74aee6', dark: '#2c5c94' },
  { name: 'Violeta', color: '#7a55a8', light: '#a582d1', dark: '#593b80' },
  { name: 'Vermelho', color: '#a8232f', light: '#d64a4f', dark: '#7a1822' },
]
/** O primeiro é o original da textura. */
export const EYES: Tone[] = [
  { name: 'Cinza', color: '#8d9896' }, { name: 'Castanho', color: '#8a5128' }, { name: 'Mel', color: '#d6952c' }, { name: 'Verde', color: '#3fa65a' },
  { name: 'Azul', color: '#3486dc' }, { name: 'Violeta', color: '#9159d8' }, { name: 'Vermelho', color: '#d8323c' }, { name: 'Rosa', color: '#e8649c' },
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
export const SIZE = { min: 0.85, max: 1.15 }
export type Look = { size: number; skin: number; eyes: number; style: StyleId; hair: number }
export const defaultLook = (body: BodyId): Look => ({ size: 1, skin: 0, eyes: 0, ...OWN_HAIR[body] })
export type Choice = { gender: Gender; body: BodyId; class: ClassId; essence: EssenceId; look: Look }
