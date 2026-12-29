import type { ItemId } from './items.ts'

export type Objective = {
  id: string
  text: string
  /** Evento de gameplay com ID estável; nunca o nome de um objeto da cena. */
  event: string
  count: number
  /** Onde fica o marcador deste objetivo. */
  target: string
  needs?: { item: ItemId; count: number }
}
export type Route = { name?: string; objectives: Objective[]; turnIn?: string }
export type Quest = { title: string; summary: string; routes: Route[]; reward: { gold: number; xp: number }; done: string }

/** Cada quest conclui quando UMA rota inteira é cumprida: é assim que profissão e combate se equivalem. */
export const QUESTS = {
  Q01: {
    title: 'Uma nova jornada',
    summary: 'A caravana partiu e Valebruma é um rosto novo atrás do outro. Apresente-se a quem mantém a vila de pé.',
    routes: [{ objectives: [
      { id: 'mira', text: 'Conversar com Mira, na taverna', event: 'talk:mira', count: 1, target: 'mira' },
      { id: 'borin', text: 'Conversar com Borin, na ferraria', event: 'talk:borin', count: 1, target: 'borin' },
      { id: 'lyra', text: 'Conversar com Lyra, no posto da guilda', event: 'talk:lyra', count: 1, target: 'lyra' },
    ] }],
    reward: { gold: 5, xp: 20 },
    done: 'Diário e mapa liberados',
  },
  Q02: {
    title: 'Primeiras moedas',
    summary: 'Há mais de um jeito de ganhar a vida em Valebruma. Escolha um trabalho; todos valem o mesmo.',
    routes: [
      { name: 'Coleta', objectives: [{ id: 'herbs', text: 'Entregar 5 ervas a Mira', event: 'deliver:herb', count: 1, target: 'garden', needs: { item: 'herb', count: 5 } }] },
      { name: 'Lenha', objectives: [{ id: 'wood', text: 'Entregar 5 lenhas a Borin', event: 'deliver:wood', count: 1, target: 'woodpile', needs: { item: 'wood', count: 5 } }] },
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
    summary: 'Dois caçadores saíram ao amanhecer e não voltaram. O acampamento deles fica a leste da bifurcação.',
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
    done: 'Mina de Pedraluz marcada no mapa',
  },
} satisfies Record<string, Quest>
export type QuestId = keyof typeof QUESTS
export const QUEST_ORDER = Object.keys(QUESTS) as QuestId[]
