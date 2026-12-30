import type { QuestStatus } from '../game/state.ts'
import { BLADES, type BladeId, type EssenceId } from './creation.ts'
import type { QuestId } from './quests.ts'

export const NPCS = {
  mira: { name: 'Mira', role: 'Taverneira' },
  borin: { name: 'Boris', role: 'Mestre ferreiro' },
  lyra: { name: 'Lyra', role: 'Batedora da guilda' },
  eldric: { name: 'Eldric', role: 'Arquivista da Essência' },
  bento: { name: 'Bento', role: 'Minerador' },
  varek: { name: 'Varek', role: 'Mercador das sombras' },
  tomas: { name: 'Padre Tomás', role: 'Guardião da capela' },
  daiki: { name: 'Daiki Kuroda', role: 'Mestre do dōjō' },
} as const
export type NpcId = keyof typeof NPCS

type Talk = { npc: NpcId; quest?: QuestId; status?: QuestStatus; essence?: EssenceId
  /** Só depois deste objetivo da quest. */
  step?: string; lines: string[] }

/** Vale a primeira fala que combina com o progresso; as sem `quest` são a conversa padrão. */
export const TALKS: Talk[] = [
  { npc: 'mira', quest: 'Q10', status: 'Completed', lines: ['Então acabou? Não me olhe assim, eu sei que não acabou. Sente. Coma. Amanhã a gente se preocupa.'] },
  { npc: 'mira', quest: 'Q09', status: 'Active', lines: ['Lyra já desceu a trilha das ruínas duas vezes hoje. Se for lutar, vá de barriga cheia.', 'Se não for, Boris tem trabalho para você. Ninguém aqui vai achar pouco.'] },
  { npc: 'mira', quest: 'Q08', status: 'Completed', lines: ['Expedição alimentada é expedição que volta. Faça valer o meu caldo.'] },
  { npc: 'mira', quest: 'Q08', status: 'Active', lines: ['Lyra vai levar gente às ruínas, e gente machucada precisa de bálsamo.', 'Oito ervas e eu preparo o suficiente para todos. Conta como a sua parte.'] },
  { npc: 'mira', quest: 'Q01', status: 'Active', lines: ['Chegou com a caravana? Então chegou na hora certa.', 'Valebruma sempre precisa de mãos dispostas. Você pode começar na ferraria, no mercado ou na trilha.', 'Fale com Boris e com Lyra também. Depois a gente conversa sobre trabalho.'] },
  { npc: 'mira', quest: 'Q02', status: 'Active', lines: ['Meu caldo sem ervas é só água quente com esperança.', 'Me traga cinco ervas das hortas, a oeste, e eu pago na hora.'] },
  { npc: 'mira', quest: 'QO1', status: 'Available', lines: ['Alguém pregou um papel no poste da minha varanda. Não fui eu e não vi quem foi.', 'Se for ler, leia. Eu só vendo caldo.'] },
  { npc: 'mira', lines: ['A panela está no fogo e a porta, aberta. Volte inteiro, sim?'] },
  { npc: 'borin', quest: 'Q10', status: 'Completed', lines: ['Selo vazio, é? Vou precisar de mais ferro.'] },
  { npc: 'borin', quest: 'Q09', status: 'Active', lines: ['Aquilo lá embaixo é mais árvore que bicho. Aço corta, mas Pedraluz segura.', 'Quatro de ferro, três de Pedraluz, quatro lenhas: faço correntes que nem ele arrebenta. Leve a Lyra.'] },
  { npc: 'borin', quest: 'Q08', status: 'Completed', lines: ['A forja está às ordens. Minério bom eu sempre compro.'] },
  { npc: 'borin', quest: 'Q08', status: 'Active', lines: ['Expedição sem gancho é passeio. Use a minha forja: quatro de ferro, uma Pedraluz, três lenhas.', 'Entregue pronto a Lyra. Se sobrar Pedraluz, faça uma espada que preste.'] },
  { npc: 'borin', quest: 'Q06', status: 'Completed', lines: ['Bento vivo! Aquele teimoso.', 'Traga ferro e Pedraluz e use a minha forja. Pago bem pelo que sobrar.'] },
  { npc: 'borin', quest: 'Q01', status: 'Active', lines: ['Hm. Braços bons. Mãos sem calo nenhum, mas isso se resolve.', 'Se a mina parar, nossa vila para junto. Já anda parando mais do que eu gosto.', 'Quando quiser trabalhar, meu forno come lenha o dia inteiro.'] },
  { npc: 'borin', quest: 'Q02', status: 'Active', lines: ['Cinco lenhas secas. Tem galho caído perto do estábulo e na beira da mata.', 'Traga e leve suas moedas. Sem conversa fiada.'] },
  { npc: 'borin', quest: 'Q05', status: 'Completed', lines: ['Então a luz vem da mina... Traga minério e eu preparo o que a expedição precisa.', 'A trilha está livre desde cedo. Leve a espada: goblin adora ferramenta largada.'] },
  { npc: 'borin', lines: ['Ferro escuta quem tem paciência. Volte quando tiver as duas coisas.'] },
  { npc: 'lyra', quest: 'Q10', status: 'Completed', lines: ['Um selo que alguém esvaziou antes de nós. Meus caçadores andaram até alguém, não até alguma coisa.', 'Quando Eldric achar o próximo ponto do mapa, eu vou na frente.'] },
  { npc: 'lyra', quest: 'Q09', status: 'Completed', lines: ['Ele parou. Não morreu: parou. Desça até a câmara atrás da arena e veja o que ele guardava.'] },
  { npc: 'lyra', quest: 'Q09', status: 'Active', lines: ['O entulho saiu. As ruínas ficam no fim da trilha, a oeste da clareira das ervas.', 'Tharok bate devagar e avisa antes. Quando os cristais subirem, quebre os cristais. Quando o chão inteiro acender, corra para a luz verde.', 'Se preferir não lutar, me traga amarras de Pedraluz. Minha gente segura o guardião e o caminho se abre do mesmo jeito.'] },
  { npc: 'lyra', quest: 'Q08', status: 'Completed', lines: ['Você está na lista. A trilha das ruínas está livre.'] },
  { npc: 'lyra', quest: 'Q08', status: 'ReadyToTurnIn', lines: ['Seis a menos na trilha. Os outros vão andar mais tranquilos por sua causa.', 'Seu lugar na expedição está garantido.'] },
  { npc: 'lyra', quest: 'Q08', status: 'Active', lines: ['Então a mina sai nas ruínas. Foi por ali que os meus caçadores sumiram.', 'Preciso da trilha limpa, de ganchos da forja ou de bálsamo da Mira. Escolha uma parte; todas valem o lugar.'] },
  { npc: 'lyra', quest: 'Q01', status: 'Active', lines: ['Você veio pela estrada sul? Sorte sua. O norte está estranho.', 'Os animais estão evitando a clareira. Há luz entre as árvores onde não deveria haver.', 'Se for ficar, arrume um trabalho antes. E treine um pouco: o campo fica logo a leste.'] },
  { npc: 'lyra', quest: 'Q02', status: 'ReadyToTurnIn', lines: ['Três bonecos no chão. Você aprende rápido.', 'A guilda paga por isso. Agora posso te mandar para a floresta sem peso na consciência.'] },
  { npc: 'lyra', quest: 'Q02', status: 'Active', lines: ['Mira precisa de ervas, Boris de lenha. Ou derrube três bonecos no campo de treino e eu pago pela guilda.', 'Qualquer um dos três serve. O trabalho é seu.'] },
  { npc: 'lyra', quest: 'Q03', status: 'Active', lines: ['Passe pelo portão e siga a trilha até a primeira clareira. Há uma placa na bifurcação.', 'Goblins usam atiradeira: esquive quando esticarem o elástico. E desconfie de troncos caídos.'] },
  { npc: 'lyra', quest: 'Q04', status: 'Active', lines: ['O acampamento dos caçadores fica a leste da bifurcação. Procure qualquer coisa que tenham deixado.'] },
  { npc: 'lyra', quest: 'Q05', status: 'Completed', lines: ['Rastros de cristal até a mina... Meus caçadores foram atrás da luz. A trilha a leste do cristal já está aberta: vá na frente, eu junto gente.'] },
  { npc: 'lyra', lines: ['Olhos abertos. A floresta anda sussurrando mais alto.'] },
  { npc: 'eldric', quest: 'Q10', status: 'Completed', lines: ['Já copiei o mapa três vezes. O ponto apagado continua apagado.', 'Descanse. O próximo selo fica longe, e quem esvaziou o primeiro tem vantagem.'] },
  { npc: 'eldric', quest: 'Q10', status: 'ReadyToTurnIn', lines: ['Cinco pontos? Deixe-me ver o desenho. Devagar.', 'Este mapa mostra vários selos. Um deles já estava vazio quando chegamos.', 'Tharok não guardava um tesouro. Guardava a notícia de um roubo.'] },
  { npc: 'eldric', quest: 'Q09', status: 'Completed', lines: ['A câmara está aberta? Então não perca tempo comigo. Leia o que houver lá e volte com cada detalhe.'] },
  { npc: 'eldric', quest: 'Q09', status: 'Active', lines: ['Raiz, Chama, Estrela. E o pedestal pede um condutor: Pedraluz comum, da mina, não o cristal azul.', 'Tharok não é um monstro. É uma ordem antiga que ninguém lembrou de cancelar.'] },
  { npc: 'eldric', quest: 'Q08', status: 'Completed', lines: ['Raiz, Chama, Estrela. Guarde essa ordem. Quem escreveu três vezes queria muito ser lido.'] },
  { npc: 'eldric', quest: 'Q07', status: 'Completed', lines: ['Raiz, Chama, Estrela... a mesma sequência dos selos. As ruínas são uma fechadura, e a mina é o avesso dela.'] },
  { npc: 'eldric', quest: 'Q06', status: 'Completed', lines: ['Uma câmara que ninguém escavou? Leia tudo o que estiver nas paredes. E não toque no que responder.'] },
  { npc: 'eldric', quest: 'Q05', status: 'ReadyToTurnIn', lines: ['Espere. Não o coloque na mesa... veja como ele acende quando você respira.', 'Esta marca pertence à era da Ruptura. Preciso ver de onde você o trouxe.', 'O veio aponta para a Mina de Pedraluz. Se há mais destes lá embaixo, a vila inteira está dormindo sobre um segredo.'] },
  { npc: 'eldric', quest: 'Q05', status: 'Active', lines: ['Uma luz que pulsa, ao norte? Traga-me um fragmento, com cuidado. Não o aperte. Ele aperta de volta.'] },
  { npc: 'eldric', quest: 'Q05', status: 'Completed', lines: ['Ainda estou decifrando o fragmento. A mina é a leste da clareira do cristal. Se a pedra cantar, não cante de volta.'] },
  { npc: 'eldric', essence: 'flame', lines: ['A Essência vive em tudo que respira. A sua é chama; está escrito no jeito como você anda.'] },
  { npc: 'eldric', essence: 'life', lines: ['A Essência vive em tudo que respira. A sua é vida; até as plantas do meu parapeito se viram quando você entra.'] },
  { npc: 'eldric', essence: 'stone', lines: ['A Essência vive em tudo que respira. A sua é terra; o assoalho range mais baixo quando você para.'] },
  { npc: 'bento', quest: 'Q06', status: 'ReadyToTurnIn', lines: ['Minha marreta! E o lampião! Me dê aqui, antes que eu chore na sua frente.', 'A picareta é sua. Já tenho a reserva, e você tem cara de quem vai precisar.', 'Afaste-se. Este desabamento e eu temos três dias de conversa atrasada.'] },
  { npc: 'bento', quest: 'Q06', status: 'Active', lines: ['Luz de gente! Achei que fossem os goblins de novo. Bento, minerador, três dias preso ao próprio orgulho.', 'O teto caiu e eles levaram minhas ferramentas: a picareta no pátio, o lampião na galeria, a marreta no ramal norte.', 'Os dois caçadores passaram por aqui antes. Andando para a luz. Nem me ouviram.'] },
  { npc: 'bento', quest: 'Q07', status: 'Active', lines: ['Eu abri a pedra, mas o que tem atrás não é obra de minerador. As paredes estão escritas.', 'Pedra escura com ferrugem é ferro. A violeta é Pedraluz. A azul não é minério: deixe onde está.'] },
  { npc: 'varek', quest: 'QO1', status: 'Active', lines: ['Seguiu um papel velho até um buraco na hera. Gosto de gente assim: curiosa e um pouco mal aconselhada.', 'Varek. Vendo o que sobra e compro o que ninguém pergunta de onde veio. Moeda de verdade, coisa comum, nada que assombre.', 'Um conselho de graça: anda gente pagando caro por fragmentos de Essência. Azuis, que pulsam. Eu não vendo. E desconfie de quem vender.'] },
  { npc: 'varek', quest: 'Q10', status: 'Completed', lines: ['Um selo vazio, é? Então alguém já tinha comprador antes de roubar.', 'Não fui eu. Eu cobraria mais caro.'] },
  { npc: 'varek', lines: ['As outras bancas? Reservadas. Os donos ainda não chegaram a este mundo.', 'Olhe à vontade. Olhar é barato.'] },
  { npc: 'tomas', quest: 'P1', status: 'ReadyToTurnIn', lines: ['O Badalo de Prata. Pensei que nunca mais o ouviria.', 'Ajoelhe-se não: fique de pé. A Ordem nunca pediu joelho, pediu palavra.', 'Sinta a Essência acordar e escolha o seu voto: Muralha, Vigília ou Fardo. Um só, e para sempre.'] },
  { npc: 'tomas', quest: 'P1', status: 'Active', lines: ['O relicário... ele não reage assim há anos. Sou Tomás. Já fui da Vigília do Alvorecer.', 'Fé se mede segurando golpe. Segure a defesa na frente do boneco do adro, três vezes. No instante certo, você apara.', 'Depois acenda os braseiros. O que vier com o fogo, derrube. E traga o Badalo que caiu ao pé da torre.'] },
  { npc: 'tomas', quest: 'P1', status: 'Completed', lines: ['Guarde o voto limpo. Há quem venda o nosso símbolo na cidade por duas moedas.'] },
  { npc: 'tomas', lines: ['A capela está aberta. O sino é que anda calado.'] },
  { npc: 'daiki', quest: 'P2', status: 'ReadyToTurnIn', lines: ['Pedraluz boa. E sangue branco na bokken... você voltou inteiro.', 'Fole devagar, três dobras, um fio. Aqui está a forja, e aqui a bigorna: não olhe o desenho gasto nela.', 'Curta, Média ou Longa? Escolha a lâmina. Ela vai dizer quem você é antes de você dizer.'] },
  { npc: 'daiki', quest: 'P2', status: 'Active', step: 'orders', lines: ['Três Pedraluz, da galeria da mina. A trilha fica a leste, depois da clareira do cristal.', 'E se o branco aparecer, não corra atrás dele. Deixe que venha.'] },
  { npc: 'daiki', quest: 'P2', status: 'Active', step: 'duel', lines: ['Chega. Você parou o corte antes de eu pedir. Isso não se ensina.', 'Aço precisa de Pedraluz. Traga três da mina; só a galeria, o resto não é para você ainda.', 'Há um lobo branco rondando lá. Leve a bokken. Se ela quebrar, eu me enganei sobre você.'] },
  { npc: 'daiki', quest: 'P2', status: 'Active', lines: ['...Já nos vimos? Não. Esqueça. Daiki. Tome a bokken: madeira primeiro.', 'Três lições. Leia o poste e esquive quando o golpe vier. Depois feche três cortes seguidos nos alvos.', 'Por último, eu. Ataque sem pressa: quem quer vencer depressa já perdeu o fio.'] },
  { npc: 'daiki', quest: 'P2', status: 'Completed', lines: ['A forja ainda está fria. Aço apressado quebra, e aluno também.'] },
  { npc: 'daiki', lines: ['O dōjō não recebe visita. Recebe aluno.'] },
  { npc: 'bento', lines: ['O veio volta a crescer se a gente respeitar. Bata, espere, bata de novo.'] },
]

/** A fala que vale agora para este morador. */
export const talkOf = (npc: NpcId, state: { essence: EssenceId; quests: Record<QuestId, { status: QuestStatus; progress: Record<string, number> }> }): Talk =>
  TALKS.find((t) => t.npc === npc && (!t.quest || state.quests[t.quest].status === t.status) && (!t.step || !!state.quests[t.quest!].progress[t.step]) && (!t.essence || t.essence === state.essence))!

/** Dita no lugar da conversa quando o jogador chega com a encomenda completa; a chave é o objetivo. */
/** Daiki forja a lâmina escolhida, passo a passo. */
export const forging = (blade: BladeId): string[] => [
  `${BLADES[blade].name}. ${BLADES[blade].title}. Segure o fole e não pergunte se já está pronto.`,
  'Aquece até a cor do fim da tarde. Dobra. Bate. A Pedraluz entra no aço como se voltasse para casa.',
  'Água. Ouça o chiado: se rachar, rachou agora. Não rachou.',
  'Na base da bigorna, gasto de tanto golpe, há um brasão de cerejeira. Daiki cobre com o pé e te entrega a katana.',
]

/** Cena final do capítulo, uma legenda por vez. */
export const ENDING = [
  'O mapa mostra cinco selos espalhados por Aetheryn. Valebruma cresceu ao lado do primeiro.',
  'Durante séculos, Tharok guardou uma porta. Alguém passou por ela sem precisar acordá-lo.',
  'Em algum lugar além das montanhas, o cristal que falta já está em outras mãos.',
  'E os outros quatro selos ainda brilham.',
]

export const THANKS: Record<string, string[]> = {
  herbs: ['Cinco, e ainda com cheiro de orvalho. Hoje o caldo merece o nome.', 'Aqui está o combinado. Lyra perguntou por você: fale com ela quando puder.'],
  wood: ['Seca, reta, sem musgo. Serve.', 'Suas moedas. Lyra anda atrás de gente com braço bom. Vá falar com ela.'],
  kit: ['Ganchos, cunhas, até um lampião. Isto traz gente de volta para casa.', 'Você fez a sua parte sem erguer a espada. Seu lugar na expedição está garantido.'],
  bindings: ['Pesam menos do que parecem. E zumbem. Boris se superou.', 'Prendemos as quatro pontas enquanto ele dormia. Tharok está contido e a câmara, aberta. Foi o seu trabalho que fez isso.'],
  balm: ['Oito! Dá bálsamo para a expedição inteira e ainda sobra para o joelho do Boris.', 'Vou avisar Lyra que a sua parte está feita. O lugar é seu.'],
}
