# Capítulo I: estado da implementação

| Etapa | Estado |
|---|---|
| A. Base: cena, câmera, controles, HUD, menus, save | implementado |
| B. Valebruma e moradores, Q01 e Q02 (3 rotas) | implementado |
| C. Floresta dos Sussurros, inimigos, combate, coleta, Q03 a Q05 | implementado |
| D. Mina de Pedraluz: galerias, minério, Bento, forja, Q06 a Q08 (3 rotas) | implementado |
| E. Ruínas de Kael'Thar, selos, Tharok (3 fases), câmara do mapa, cena final, Q09 (2 rotas) e Q10 | implementado, só no modo solo |
| F. Acampamento em zona segura, mercado de Varek, QO1, runa e anel iniciais | implementado, só no modo solo |
| Forja e troca de equipamento | parcial: 1 arma, 2 encomendas de missão, encaixe de runa, kit de acampamento, venda de ferro; sem armaduras nem as outras 4 famílias de arma |
| Runas e anéis | parcial: 1 runa (Raiz) e 1 anel (Segundo Fôlego), um espaço para cada; as outras runas e anéis do GDD só estão planejados |
| Online | não iniciado |

## Rodar

`npm install`, `npm run dev` (http://localhost:5173), `npm test`, `npm run build`.

## Decisões minhas, a revisar

- Visual de Mira, Boris, Lyra, Eldric e dos três viajantes: o GDD só descreve papéis.
- Feminino e Goblin são aparências jogáveis na tela inicial. O inimigo "Goblin Batedor" usa o mob já existente.
- Dano, vida, preços, experiência e tempos são provisórios.
- A mina é um setor separado, a leste (perto da coordenada do GDD), ligado ao vale por portas com escurecimento de tela. Tem mapa próprio.
- A passagem antiga sai num arco perto da trilha das ruínas e vira atalho. A barreira das ruínas abre ao concluir a Q08.
- Nenhuma criatura nova na mina: a mina reaproveita Goblin Batedor e Rastejante Oco. Criaturas de cristal só com sua aprovação.
- Bento (nome, visual e falas), textos das inscrições, custos das receitas e bônus da Espada de Pedraluz (+20% de dano, Centelha a 25 de Essência) são propostas.
- A Espada de Pedraluz usa o mesmo modelo da espada de viagem com um veio violeta.
- Morte leva à praça sem perda. A posição só é salva fora de combate.

- As ruínas ficam a céu aberto, no próprio vale, a oeste da trilha: escadaria, átrio, Salão dos Selos, arena e câmara.
- Q09 pela rota de ofício: forjar Amarras de Pedraluz e entregar a Lyra. Paga o mesmo ouro e experiência; só quem luta leva o Cerne do Guardião. A Runa da Raiz fica no Baú do Guardião, na câmara, ao alcance das duas rotas. Tharok aparece acorrentado, e não vencido.
- Tharok: 1100 de vida. Fase 1, golpe frontal e abalo em área; fase 2, três cristais que o protegem; fase 3, explosão na arena toda com duas zonas verdes. Aparar o golpe frontal o deixa aberto.
- Cair ou sair da arena recomeça a luta do início; quem cai nas ruínas volta à porta da arena. A luta não é salva no meio.
- O Cerne ainda não tem uso. Eco do Necromante e divisão de espólio em grupo não existem: não há essa classe nem modo online.
- Textos das ruínas, da cena final e a história dos cinco selos são propostas.

- Clareira das Cinco Pedras: um só ponto fixo, a oeste da trilha do cristal. Nasce vazia. Criaturas não entram nem ferem quem está dentro. A escolha do lugar por servidor fica para o modo online.
- Kit de Acampamento: forja (5 lenhas, 2 fibras, 1 pele, 2 lascas, 2 ferros) ou Varek (90 moedas). Um por jogador, montado de uma vez só, com prévia verde ou vermelha. Desmontar devolve o kit. Descanso, cozinha e duração não estão definidos no GDD: o acampamento não dá bônus e a caixa não guarda itens.
- Mercado das Sombras: o GDD sugeria (-120, -95); ficou em (-106, -80) porque ali o terreno acaba. Aberto a qualquer hora, sem relógio de noite. Bancas vazias avisam que lojas de jogadores dependem do online. O mapa só mostra o lugar depois que a hera é afastada.
- QO1 começa num bilhete na taverna ou num papel na mina, a partir do fim da Q05, e nunca expira. Paga 20 moedas e 60 de experiência.
- Runa da Raiz: o golpe pesado reduz o passo do alvo a 35% por 3,5 s (Tharok: 60% por 2 s) e fica 25% mais lento. Precisa do encaixe feito por Boris (2 ferros, 2 Pedraluz).
- Anel do Segundo Fôlego: 140 moedas com Varek; escapar de um golpe esquivando baixa o vigor da próxima esquiva de 22 para 9, por 4 s.
- Visual e falas de Varek, preços e números acima são propostas.

## Criação de personagem em três passos (30/12/2026)

1. Nome e gênero. 2. Raça (Humano, Goblin), classe e skill de Essência. 3. Traje, altura, cor da pele, dos olhos, penteado e cor do cabelo.

- Dados em `src/data/creation.ts`. Classe nova = uma entrada em `CLASSES`; Essência nova = uma entrada em `ESSENCES` mais o efeito em `Player`.
- Classes prontas: Espadachim (a medida), Guardião (escudo, +25% de vida, defesa pela metade do Vigor) e Vanguarda (lâmina maior, pesado +35%, mais lenta). Samurai, Arqueiro e Arcano entraram em 30/12 (abaixo). Curandeiro e Necromante não existem ainda e a tela diz isso.
- Essências prontas: Chama/Centelha, Vida/Pulso Vital (18% da vida) e Terra/Pele de Pedra (6 s, 40% menos dano). Geada, Vento e Sombra não existem ainda.
- Os números de classe e Essência são chute meu, sem teste de equilíbrio com gente jogando.
- Save antigo continua valendo: vira Espadachim com a aparência original do corpo.
- Provisório: goblin tem um corpo e um penteado só; o traje Samurai só existe no masculino; escudo feito em código.
- Verificado no navegador (1280x720): os três passos, Voltar e Enter, aviso antes de apagar save, prévia ao vivo, giro com o mouse, recarregar, dano e custos das classes, as skills Pulso Vital e Pele de Pedra.

## Seis criaturas da floresta (30/12/2026)

- Javali de Musgo: investida longa, fica exposto depois. Gota de Seiva: deixa uma poça que tira 55% do passo por 6 s; esquivar escapa. Besouro Cogumelo: na frente, golpe leve causa 20%; o pesado ou o flanco passam. Lebre de Espinhos: foge por uns 3 s e revida. Barrolho: espera enterrado no lago e recupera 5 de vida por segundo na água. Raposa de Pedra: salta do primeiro golpe, a cada 3,4 s.
- São 14 na floresta. Contam como criatura na patrulha da Q08. Lago novo em (112, 146), a leste da bifurcação; as outras árvores não mudaram de lugar.
- Corpos em `src/entities/forest-bodies.ts`, provisórios até chegar a prancha aprovada. Números e textos são proposta.

## Samurai, Arqueiro e Arcano (30/12/2026)

- Samurai: katana; esquivar ou aparar um ataque deixa o próximo golpe 60% mais forte por 3 s. Arqueiro: flecha a até 15 m, pesado atravessa a linha. Arcano: orbe a até 13 m, pesado estoura em 2,6 m; Essência volta duas vezes mais rápido.
- Quem atira mira no alvo mais perto do centro da câmera. Parede e borda do mapa param o tiro. De dentro de um abrigo, tiro só acerta boneco de treino.
- A arma forjada mantém força e custo, e toma a forma da classe (`ARMS` em `src/data/creation.ts`): a Espada de Pedraluz vira Arco de Pedraluz. Modelos do arco, da katana e do cajado feitos em código, provisórios.
- Criação: oito cores de olho, quatro cores de cabelo novas, altura de 85% a 115%, abas para pular entre os passos. Em tela estreita o painel fica embaixo e o personagem aparece.
- Verificado no navegador: cada classe venceu javali, besouro, raposa, goblin e lobo com jogador simulado e vida reposta. Números são proposta. Flecha e orbe ferem o Tharok; **falta** jogar a luta inteira com as classes novas.

## Desempenho e visual (30/12/2026)

- Modo padrão (240 linhas): cenário e personagens são desenhados uma vez cada; antes, a cena inteira ia também em resolução cheia só para recortar os personagens. O contorno dos personagens, que se perdia nesse recorte, voltou.
- Frustum culling: árvores, plantas, grama, moradores e criaturas fora da câmera não são desenhados. Árvore às costas perto do jogador fica só na sombra, em versão leve, para a sombra não piscar ao girar.
- Occlusion culling: rocha (mina), relevo e casas fechadas escondem moradores, criaturas e peças pequenas. Árvores e a mata inteira não entram nessa conta.
- LOD: árvore leve ao longe (já existia); grama rareia de 26 a 62 m; contorno de personagem sai a 30 m; criatura a mais de 35 m anima a cada três quadros; peça menor que 2 linhas de imagem não é desenhada.
- `simplex-noise`: textura única para as nuvens altas e a água. `rot-js`: já usado no entulho da mina e no piso das ruínas; não há raid nem masmorra gerada.
- Corrigido: o primeiro quadro podia ter tempo negativo e deixar o começo do jogo em câmera lenta.

| Lugar | Chamadas antes → depois | Milhões de triângulos antes → depois |
|---|---|---|
| Praça | 1137 → 399 | 3,22 → 1,72 |
| Sul da vila | 1273 → 451 | 3,71 → 2,10 |
| Primeira clareira | 924 → 351 | 4,35 → 2,53 |
| Mata | 428 → 266 | 3,00 → 1,91 |
| Lago | 598 → 303 | 4,22 → 2,43 |
| Ruínas | 350 → 228 | 1,95 → 1,31 |
| Mercado | 255 → 170 | 1,55 → 1,00 |
| Mina | 191 → 113 | 0,24 → 0,13 |

Contagem por quadro, no navegador sem placa de vídeo. **Falta medir** quadros por segundo em placa real. `npm test`: 39 testes. As seis criaturas foram vencidas no navegador por um jogador simulado, com teleporte entre elas e vida reposta.

## Verificado em 29/12/2026: Etapa F

- `npm test` (22 testes): QO1 não altera a ordem do capítulo; save anterior carrega; kit só dentro das pedras, um por vez, devolvido ao desmontar ou se o save estiver inválido; compra sem moeda não muda nada; nenhuma revenda dá lucro; runa sem encaixe não equipa.
- No navegador, com entrada simulada: da taverna ao mercado e da trilha à clareira a pé; hera fechada barra a passagem; bilhete e papel da mina; conversa e compras; montar, recusar, cancelar, recarregar e desmontar; as 7 espécies atacam fora e não entram nem ferem dentro; baú, encaixe, equipar runa e anel; efeito medido num cervino (3,3 m andados em vez de 9,5 m), em Tharok (3,9 m em vez de 6,6 m) e na esquiva. As idas à mina, à forja e à câmara foram feitas com teleporte, com save preparado.
- Desempenho em 1280x720, RTX 2060 SUPER: 7,5 ms por quadro no mercado e 9,2 ms na clareira.

## Verificado em 29/12/2026: Etapa E

- `npm test` (15 testes): as duas rotas da Q09 pagando igual e chegando ao fim da Q10, ordem dos selos, selos resolvidos sobrevivem ao save, encomenda de missão encerrada não gasta material.
- No navegador, com entrada simulada: caminhada da trilha à câmara; selos em ordem errada e certa; pedestal; portas; luta vencida duas vezes por um jogador automático que desvia dos avisos (85 e 100 s, 3 golpes levados em cada, nível 7, uma vez com cada espada); morrer, sair e voltar; explosão fora da zona segura (60 de dano); rota de ofício com forja e entrega; mapa; cena final; barreira fechada antes da Q08. As idas à vila, à Lyra e ao Eldric foram feitas com teleporte.
- Desempenho em 1280x720, RTX 2060 SUPER, incluindo a espera da placa de vídeo: 10,7 ms por quadro na arena, 12,9 ms na vila (medição mais rígida que a das etapas anteriores).

## Verificado em 29/12/2026: Etapa D

- `npm test` (12 testes): Q06 a Q08, as três rotas da Q08 pagando igual, forja sem material não gasta nada, save anterior à mina continua em Q06.
- No navegador, com entrada simulada: Q06 e Q07 do início ao fim a pé; mineração de ferro e Pedraluz; aviso sem picareta; forja; entrega a Lyra (rota sem luta) e a Mira; combate, morte e retorno; mapa da mina; recarregar dentro da mina; barreiras fechadas antes da hora. O trecho entre a mina e a vila foi feito com teleporte. Na rota de patrulha foram vencidas 2 das 6 criaturas; o restante está só no teste automático.
- Desempenho em 1280x720, RTX 2060 SUPER: cerca de 3 ms por quadro na mina e 5 ms no pátio. A primeira entrada trava cerca de meio segundo, sob a tela escura.

## Verificado em 29/12/2026: Etapas A a C

- `npm test`: quests (três rotas da Q02, ordem, entrega) e save (ida e volta, dados corrompidos, versão futura).
- No navegador, com teclado e mouse simulados e tempo avançado por script: Q01 a Q05 do início ao fim andando pelo mapa; golpe pesado, leve, bloqueio, esquiva e Centelha; loot, nível, morte e retorno; recarregar e continuar; menus. As rotas de ervas e lenha foram testadas com o personagem teleportado entre os pontos.
- Desempenho em 1280x720, qualidade alta, RTX 2060 SUPER: 8 a 10 ms por quadro, 310 a 480 chamadas de desenho, 1,7 a 2,8 milhões de triângulos.

## Não verificado

- Dificuldade de Tharok para uma pessoa: os números foram ajustados só com o jogador automático.
- Sessão com mouse e teclado reais (captura do mouse, sensação do combate) e volume dos sons.
- Computador com vídeo integrado, Firefox, Safari, celular (sem controles de toque).
