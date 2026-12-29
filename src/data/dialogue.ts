import type { QuestStatus } from '../game/state.ts'
import type { QuestId } from './quests.ts'

export const NPCS = {
  mira: { name: 'Mira', role: 'Taverneira' },
  borin: { name: 'Borin', role: 'Mestre ferreiro' },
  lyra: { name: 'Lyra', role: 'Batedora da guilda' },
  eldric: { name: 'Eldric', role: 'Arquivista da Essência' },
} as const
export type NpcId = keyof typeof NPCS

type Talk = { npc: NpcId; quest?: QuestId; status?: QuestStatus; lines: string[] }

/** Vale a primeira fala que combina com o progresso; as sem `quest` são a conversa padrão. */
export const TALKS: Talk[] = [
  { npc: 'mira', quest: 'Q01', status: 'Active', lines: ['Chegou com a caravana? Então chegou na hora certa.', 'Valebruma sempre precisa de mãos dispostas. Você pode começar na ferraria, no mercado ou na trilha.', 'Fale com Borin e com Lyra também. Depois a gente conversa sobre trabalho.'] },
  { npc: 'mira', quest: 'Q02', status: 'Active', lines: ['Meu caldo sem ervas é só água quente com esperança.', 'Me traga cinco ervas das hortas, a oeste, e eu pago na hora.'] },
  { npc: 'mira', lines: ['A panela está no fogo e a porta, aberta. Volte inteiro, sim?'] },
  { npc: 'borin', quest: 'Q01', status: 'Active', lines: ['Hm. Braços bons. Mãos sem calo nenhum, mas isso se resolve.', 'Se a mina parar, nossa vila para junto. Já anda parando mais do que eu gosto.', 'Quando quiser trabalhar, meu forno come lenha o dia inteiro.'] },
  { npc: 'borin', quest: 'Q02', status: 'Active', lines: ['Cinco lenhas secas. Tem galho caído perto do estábulo e na beira da mata.', 'Traga e leve suas moedas. Sem conversa fiada.'] },
  { npc: 'borin', quest: 'Q05', status: 'Completed', lines: ['Então a luz vem da mina... Traga minério e eu preparo o que a expedição precisa.', 'Mas espere abrirem a trilha. Hoje aquilo é só pedra caída.'] },
  { npc: 'borin', lines: ['Ferro escuta quem tem paciência. Volte quando tiver as duas coisas.'] },
  { npc: 'lyra', quest: 'Q01', status: 'Active', lines: ['Você veio pela estrada sul? Sorte sua. O norte está estranho.', 'Os animais estão evitando a clareira. Há luz entre as árvores onde não deveria haver.', 'Se for ficar, arrume um trabalho antes. E treine um pouco: o campo fica logo a leste.'] },
  { npc: 'lyra', quest: 'Q02', status: 'ReadyToTurnIn', lines: ['Três bonecos no chão. Você aprende rápido.', 'A guilda paga por isso. Agora posso te mandar para a floresta sem peso na consciência.'] },
  { npc: 'lyra', quest: 'Q02', status: 'Active', lines: ['Mira precisa de ervas, Borin de lenha. Ou derrube três bonecos no campo de treino e eu pago pela guilda.', 'Qualquer um dos três serve. O trabalho é seu.'] },
  { npc: 'lyra', quest: 'Q03', status: 'Active', lines: ['Passe pelo portão e siga a trilha até a primeira clareira. Há uma placa na bifurcação.', 'Goblins usam atiradeira: esquive quando esticarem o elástico. E desconfie de troncos caídos.'] },
  { npc: 'lyra', quest: 'Q04', status: 'Active', lines: ['O acampamento dos caçadores fica a leste da bifurcação. Procure qualquer coisa que tenham deixado.'] },
  { npc: 'lyra', quest: 'Q05', status: 'Completed', lines: ['Rastros de cristal até a mina... Meus caçadores foram atrás da luz. Vou atrás deles assim que abrirem a passagem.'] },
  { npc: 'lyra', lines: ['Olhos abertos. A floresta anda sussurrando mais alto.'] },
  { npc: 'eldric', quest: 'Q05', status: 'ReadyToTurnIn', lines: ['Espere. Não o coloque na mesa... veja como ele acende quando você respira.', 'Esta marca pertence à era da Ruptura. Preciso ver de onde você o trouxe.', 'O veio aponta para a Mina de Pedraluz. Se há mais destes lá embaixo, a vila inteira está dormindo sobre um segredo.'] },
  { npc: 'eldric', quest: 'Q05', status: 'Active', lines: ['Uma luz que pulsa, ao norte? Traga-me um fragmento, com cuidado. Não o aperte. Ele aperta de volta.'] },
  { npc: 'eldric', quest: 'Q05', status: 'Completed', lines: ['Ainda estou decifrando o fragmento. Quando a trilha da mina abrir, vá com alguém em quem confie.'] },
  { npc: 'eldric', lines: ['A Essência vive em tudo que respira. A sua é chama; está escrito no jeito como você anda.'] },
]
