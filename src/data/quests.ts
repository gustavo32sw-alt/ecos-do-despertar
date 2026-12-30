import type { ClassId } from './creation.ts'
import type { NpcId } from './dialogue.ts'
import type { ItemId } from './items.ts'

export type Objective = {
  id: string
  text: string
  /** Evento de gameplay com ID estável; nunca o nome de um objeto da cena. */
  event: string
  count: number
  /** Onde fica o marcador deste objetivo. */
  target: string
  /** Encomenda: o que levar e a quem entregar. */
  needs?: { item: ItemId; count: number; to: NpcId }
}
/** `ordered`: um objetivo só recebe marcador depois do anterior. */
/** `strict`: e, além do marcador, o evento só conta depois do anterior. */
export type Route = { name?: string; objectives: Objective[]; turnIn?: NpcId; ordered?: boolean; strict?: boolean }
export type Quest = { title: string; summary: string; routes: Route[]; reward: { gold: number; xp: number }; done: string; consumes?: ItemId[]
  /** Opcional: fica disponível depois desta quest e começa quando este evento acontece. Não entra na ordem do capítulo. */
  after?: string; starts?: string
  /** Missão de classe: só estas a recebem, desde o começo, ao lado do capítulo. */
  classes?: readonly ClassId[] }

/** Cada quest conclui quando UMA rota inteira é cumprida: é assim que profissão e combate se equivalem. */
export const QUESTS = {
  Q01: {
    title: 'Uma nova jornada',
    summary: 'A caravana partiu e Valebruma é um rosto novo atrás do outro. Apresente-se a quem mantém a vila de pé.',
    routes: [{ objectives: [
      { id: 'mira', text: 'Conversar com Mira, na taverna', event: 'talk:mira', count: 1, target: 'mira' },
      { id: 'borin', text: 'Conversar com Boris, na ferraria', event: 'talk:borin', count: 1, target: 'borin' },
      { id: 'lyra', text: 'Conversar com Lyra, no posto da guilda', event: 'talk:lyra', count: 1, target: 'lyra' },
    ] }],
    reward: { gold: 5, xp: 20 },
    done: 'Diário e mapa liberados',
  },
  Q02: {
    title: 'Primeiras moedas',
    summary: 'Há mais de um jeito de ganhar a vida em Valebruma. Escolha um trabalho; todos valem o mesmo.',
    routes: [
      { name: 'Coleta', objectives: [{ id: 'herbs', text: 'Entregar 5 ervas a Mira', event: 'deliver:herb', count: 1, target: 'garden', needs: { item: 'herb', count: 5, to: 'mira' } }] },
      { name: 'Lenha', objectives: [{ id: 'wood', text: 'Entregar 5 lenhas a Boris', event: 'deliver:wood', count: 1, target: 'woodpile', needs: { item: 'wood', count: 5, to: 'borin' } }] },
      { name: 'Treino', objectives: [{ id: 'dummies', text: 'Derrubar 3 bonecos no campo de treino', event: 'kill:dummy', count: 3, target: 'training' }], turnIn: 'lyra' },
    ],
    reward: { gold: 30, xp: 40 },
    done: 'Você ganhou suas primeiras moedas',
  },
  Q03: {
    title: 'Além dos portões',
    summary: 'Lyra notou luz entre as árvores onde não deveria haver. Reconheça o começo da Floresta dos Sussurros.',
    routes: [{ objectives: [
      { id: 'clearing', text: 'Chegar à primeira clareira', event: 'reach:clearing', count: 1, target: 'clearing' },
      { id: 'sign', text: 'Ler a placa da bifurcação', event: 'inspect:fork_sign', count: 1, target: 'fork_sign' },
    ] }],
    reward: { gold: 15, xp: 40 },
    done: 'Floresta dos Sussurros marcada no mapa',
  },
  Q04: {
    title: 'Os caçadores ausentes',
    summary: 'Dois caçadores saíram há quatro dias, com comida para três, e não voltaram. O acampamento deles fica a leste da bifurcação.',
    routes: [{ objectives: [
      { id: 'bow', text: 'Examinar o arco partido', event: 'inspect:clue_bow', count: 1, target: 'clue_bow' },
      { id: 'tracks', text: 'Examinar os rastros luminosos', event: 'inspect:clue_tracks', count: 1, target: 'clue_tracks' },
      { id: 'pack', text: 'Abrir a mochila abandonada', event: 'inspect:clue_pack', count: 1, target: 'clue_pack' },
    ] }],
    reward: { gold: 20, xp: 55 },
    done: 'Os rastros seguem para o norte, até uma luz azul',
  },
  Q05: {
    title: 'O cristal que responde',
    summary: 'Algo pulsa na clareira ao norte. Leve um fragmento a Eldric, no Arquivo.',
    routes: [{ objectives: [{ id: 'crystal', text: 'Recolher o cristal pulsante', event: 'pick:crystal', count: 1, target: 'crystal' }], turnIn: 'eldric' }],
    reward: { gold: 50, xp: 90 },
    done: 'Trilha da Mina de Pedraluz aberta',
    consumes: ['pulse_crystal'],
  },
  Q06: {
    title: 'Ferramentas esquecidas',
    summary: 'A trilha da mina foi desobstruída. Lá dentro, alguém ainda bate na pedra. Junte as ferramentas espalhadas e descubra quem é.',
    routes: [{ objectives: [
      { id: 'pick', text: 'Recuperar a picareta no pátio', event: 'pick:tool_pick', count: 1, target: 'tool_pick' },
      { id: 'lamp', text: 'Recuperar o lampião na galeria', event: 'pick:tool_lamp', count: 1, target: 'tool_lamp' },
      { id: 'hammer', text: 'Recuperar a marreta no ramal norte', event: 'pick:tool_hammer', count: 1, target: 'tool_hammer' },
    ], turnIn: 'bento' }],
    reward: { gold: 40, xp: 110 },
    done: 'Bento abriu o desabamento. A forja de Boris aceita minério',
    consumes: ['miner_lamp', 'miner_hammer'],
  },
  Q07: {
    title: 'A passagem antiga',
    summary: 'Atrás do desabamento há uma câmara que nenhum minerador escavou. Alguém escreveu nas paredes antes da vila existir.',
    routes: [{ objectives: [
      { id: 'root', text: 'Ler a inscrição da Raiz', event: 'inspect:rune_root', count: 1, target: 'rune_root' },
      { id: 'flame', text: 'Ler a inscrição da Chama', event: 'inspect:rune_flame', count: 1, target: 'rune_flame' },
      { id: 'star', text: 'Ler a inscrição na porta antiga', event: 'inspect:rune_star', count: 1, target: 'rune_star' },
      { id: 'ruins', text: 'Encontrar a entrada das ruínas', event: 'reach:ruins_trail', count: 1, target: 'ruins_trail' },
    ] }],
    reward: { gold: 45, xp: 130 },
    done: "Entrada das Ruínas de Kael'Thar encontrada",
  },
  Q08: {
    title: 'Preparativos',
    summary: 'Lyra reúne uma expedição às ruínas. Lutar, forjar ou abastecer: qualquer uma dessas partes garante o seu lugar.',
    routes: [
      { name: 'Patrulha', objectives: [{ id: 'patrol', text: 'Vencer 6 criaturas na mata ou na mina', event: 'kill:wild', count: 6, target: 'gather_glade' }], turnIn: 'lyra' },
      { name: 'Ofício', objectives: [{ id: 'kit', text: 'Forjar suprimentos e entregar a Lyra', event: 'deliver:kit', count: 1, target: 'forge_fire', needs: { item: 'expedition_kit', count: 1, to: 'lyra' } }] },
      { name: 'Mantimentos', objectives: [{ id: 'balm', text: 'Entregar 8 ervas a Mira', event: 'deliver:balm', count: 1, target: 'garden', needs: { item: 'herb', count: 8, to: 'mira' } }] },
    ],
    reward: { gold: 80, xp: 170 },
    done: 'Seu lugar na expedição está garantido',
  },
  Q09: {
    title: 'O guardião esquecido',
    summary: 'As ruínas estão abertas e Tharok guarda o caminho. Os três selos respondem na ordem das inscrições da mina: Raiz, Chama, Estrela. Enfrente-o, ou forje o que a expedição precisa para contê-lo. O espólio do guardião só vai para quem luta.',
    routes: [
      { name: 'Guardião', ordered: true, objectives: [
        { id: 'glyphs', text: 'Acender os três selos na ordem certa', event: 'solve:glyphs', count: 1, target: 'ruin_glyphs' },
        { id: 'socket', text: 'Encaixar uma Pedraluz da mina no pedestal', event: 'solve:socket', count: 1, target: 'ruin_socket' },
        { id: 'tharok', text: 'Vencer Tharok', event: 'kill:tharok', count: 1, target: 'ruin_arena' },
      ] },
      { name: 'Ofício', objectives: [{ id: 'bindings', text: 'Forjar amarras e entregar a Lyra', event: 'deliver:bindings', count: 1, target: 'forge_fire', needs: { item: 'root_bindings', count: 1, to: 'lyra' } }] },
    ],
    reward: { gold: 120, xp: 260 },
    done: 'Tharok descansa. A câmara do mapa está aberta',
  },
  Q10: {
    title: 'O selo vazio',
    summary: 'Atrás da arena, a câmara que Tharok guardava. O que está gravado ali precisa chegar a Eldric.',
    routes: [{ objectives: [{ id: 'map', text: 'Ler o mapa na câmara das ruínas', event: 'inspect:star_map', count: 1, target: 'star_map' }], turnIn: 'eldric' }],
    reward: { gold: 150, xp: 300 },
    done: 'Fim do Capítulo I',
  },
  P1: {
    title: 'Eco no Campanário',
    summary: 'O relicário trincado do Padre Tomás reagiu a você. Antes de consagrar uma arma, ele quer ver se a sua fé aguenta.',
    classes: ['paladino'],
    routes: [{ ordered: true, strict: true, objectives: [
      { id: 'meet', text: 'Procurar o Padre Tomás, na capela', event: 'talk:tomas', count: 1, target: 'tomas' },
      { id: 'drill', text: 'Defender golpes do boneco da capela', event: 'block:sentinel', count: 3, target: 'sentinel' },
      { id: 'fire', text: 'Acender os braseiros do adro', event: 'light:brazier', count: 3, target: 'braziers' },
      { id: 'ash', text: 'Vencer os Espectros de Cinza', event: 'kill:specter', count: 3, target: 'braziers' },
      { id: 'clapper', text: 'Pegar o Badalo de Prata, ao pé da torre', event: 'pick:silver_clapper', count: 1, target: 'clapper' },
    ], turnIn: 'tomas' }],
    consumes: ['silver_clapper'],
    reward: { gold: 30, xp: 80 },
    done: 'Arma consagrada. Faça o seu voto',
  },
  P2: {
    title: 'O Primeiro Fio',
    summary: 'O dōjō de Daiki Kuroda, na borda da vila, parece um lugar que você já viu. Ele não entrega aço a quem ainda não sabe esperar.',
    classes: ['samurai'],
    routes: [{ ordered: true, strict: true, objectives: [
      { id: 'meet', text: 'Procurar Daiki Kuroda, no dōjō', event: 'talk:daiki', count: 1, target: 'daiki' },
      { id: 'breath', text: 'Respiração e Leitura: esquivar os golpes do poste', event: 'dodge:striker', count: 3, target: 'striker' },
      { id: 'cadence', text: 'Cadência: fechar a sequência de 3 cortes nos alvos', event: 'combo:mark', count: 3, target: 'marks' },
      { id: 'duel', text: 'Duelo curto: vencer Daiki', event: 'kill:sensei', count: 1, target: 'duel' },
      { id: 'orders', text: 'Ouvir o que Daiki pede', event: 'talk:daiki', count: 1, target: 'daiki' },
      { id: 'stones', text: 'Juntar Pedraluz na galeria da mina', event: 'pick:prologue_stone', count: 3, target: 'stones' },
      { id: 'alpha', text: 'Vencer o Lobo Líder Branco', event: 'kill:leader', count: 1, target: 'leader' },
    ], turnIn: 'daiki' }],
    reward: { gold: 30, xp: 80 },
    done: 'Daiki acende a forja',
  },
  QO1: {
    title: 'Rumores da noite',
    summary: 'Um bilhete sem assinatura fala de um mercado que não aparece em mapa nenhum, a sudoeste, depois do estábulo. Por enquanto ele fica aberto a qualquer hora.',
    after: 'Q05', starts: 'inspect:rumor',
    routes: [{ ordered: true, objectives: [
      { id: 'ivy', text: 'Procurar a passagem atrás da hera, além do estábulo', event: 'inspect:ivy', count: 1, target: 'ivy' },
      { id: 'varek', text: 'Encontrar Varek', event: 'talk:varek', count: 1, target: 'varek' },
    ] }],
    reward: { gold: 20, xp: 60 },
    done: 'Mercado das Sombras descoberto',
  },
} satisfies Record<string, Quest>
export type QuestId = keyof typeof QUESTS
export const ALL_QUESTS = Object.keys(QUESTS) as QuestId[]
/** O capítulo anda em fila; opcionais e missões de classe correm ao lado. */
export const inChapter = (q: Quest): boolean => !q.after && !q.classes
export const QUEST_ORDER = ALL_QUESTS.filter((id) => inChapter(QUESTS[id]))
