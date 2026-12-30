# Ecos do Despertar: GDD unificado

**Versão:** 1.0 · **Data:** 30/12/2026 · **Criador:** Guss (desenvolvimento solo, com apoio de IA) · **Plataforma:** navegador desktop · **Tecnologia:** Three.js, TypeScript e Vite · **Idioma do jogo:** pt-BR

Este arquivo junta três documentos e é a referência única daqui em diante:

| Origem | Data | O que entrou |
|---|---|---|
| `MMORPG-GDD-THREEJS-CAPITULO-01.md` (v0.3) | 29/12 | Base: plataforma, arquitetura, etapas, regras atuais |
| `MMORPG-GDD-CONSOLIDADO-v0.2.md` | 27/12 | Detalhes de itens, biomas futuros, baús e registro de imagens |
| `CAPITULO-01-CLAUDE-CODE.md` | sem data | Blockout espacial, composição, falas e critérios do capítulo |

**Onde os três divergiam:**

| Assunto | Antes | Agora vale |
|---|---|---|
| Engine | Unity 6, URP, C# (v0.2 e Capítulo I) | Three.js no navegador |
| Estrutura de pastas e cenas | `Assets/_Game/...` | A do repositório (`src/`, `public/`, `tools/`) |
| Tamanho do mapa | 900 × 900 m | Referência narrativa. O jogo usa um recorte de 360 × 460 m e a mina como setor separado |
| Etapas | A a F | A a G (v0.3) |
| Mercado das Sombras | X,Z (-120, -95) | (-106, -80), porque o terreno acaba ali |

Nomes, números, custos, coordenadas e habilidades são propostas ajustáveis. Nada é "pronto" sem rodar no navegador e ser verificado.

---

## 1. Estado atual

Conferido em 30/12/2026: `npm test` (30 de 30 passam), `npm run build` (compila; aviso de pacote JS de 968 kB) e abertura no navegador (título, criação de personagem e mundo carregado, sem erro no console). **O capítulo inteiro não foi rejogado nesta data**; o que se diz sobre Q01–Q10 vem de `docs/IMPLEMENTACAO-CAPITULO-01.md` (29 e 30/12).

| Etapa | Estado |
|---|---|
| A. Cena, câmera, controles, HUD, menus, save | implementado |
| B. Valebruma, moradores, Q01 e Q02 (3 rotas) | implementado |
| C. Floresta, inimigos, combate, coleta, Q03 a Q05 | implementado |
| D. Mina, minério, Bento, forja, Q06 a Q08 (3 rotas) | implementado |
| E. Ruínas, selos, Tharok (3 fases), cena final, Q09 (2 rotas), Q10 | implementado, solo |
| F. Acampamento, Varek, QO1, runa e anel | implementado, solo |
| G. Preparação para online | não iniciado |

### Já existe no jogo

- Criação em três passos: nome e gênero; raça (Humano, Goblin), classe e Essência; traje, altura, pele, olhos, penteado e cor do cabelo.
- Classes: Espadachim, Guardião, Vanguarda, Samurai, Arqueiro e Arcano.
- Essências: Chama (Centelha), Vida (Pulso Vital) e Terra (Pele de Pedra).
- Combate: ataque leve em sequência, pesado, defesa/aparo, esquiva, Vigor, loot, XP e nível.
- Inimigos: Goblin Batedor, Goblin Erveiro, Cervino de Espinhos, Rastejante Oco, três lobos (um deles líder), bonecos de treino e Tharok.
- Armas: Espada de viagem, Espada de Pedraluz, Cajado Arcanista, Montante do Guardião.
- Runa da Raiz, Anel do Segundo Fôlego, encaixe de runa, Baú do Guardião.
- Clareira das Cinco Pedras com kit montável, Mercado das Sombras, venda de materiais.
- Menu: Personagem, Missões, Mapa, Inventário, Habilidades, Ajustes. Remapeamento, volumes, tamanho do texto e redução de tremor.
- Save local versionado, com cópia de segurança quando não dá para ler.

### Falta, frente ao planejado

| Item | Situação |
|---|---|
| Os 6 monstros com prancha **aprovada** | no jogo desde 30/12, com corpo provisório em código: a prancha não está no repositório. Os 12 drops ainda não têm receita |
| 5 famílias de arma aprovadas | só a Espada de Pedraluz; faltam Arco da Trilha, Escudo de Casca, Espada Pesada da Ruptura e Cajado da Seiva |
| Classes | faltam Curandeiro e Necromante |
| Essências | faltam Geada, Vento e Sombra |
| Árvores de habilidade (classe, Essência, profissão) | não iniciado |
| Profissões | não há sistema; existem só as rotas de ofício nas quests |
| Combos de equipe (Forja em Marcha etc.) | não iniciado |
| Runas e anéis | 1 de 8 runas, 1 de 8 anéis, 1 de 3 tipos de baú |
| Amuletos e armaduras | não iniciado |
| Aviso ao perder o contexto WebGL | não iniciado |
| Exportar/importar save, gamepad | não iniciado (opcionais) |
| Online, comércio entre jogadores, PvP, eco de chefe | não iniciado (fases futuras) |

### A registrar ou decidir

- O ferreiro se chama **Boris** (30/12). Os três documentos de origem diziam "Borin"; o ID interno continua `borin`.
- `docs/ASSETS.md` não registra origem de `samurai`, `cajado_arcanista`, `montante_guardiao`, `espada_aventureiro`, `espada_pedraluz` e dos `loot_*`.
- Cajado Arcanista, Montante do Guardião, os lobos e o traje Samurai não constavam dos três documentos.

---

## 2. Visão e princípios

RPG online de fantasia medieval stylized anime, câmera orbitável em terceira pessoa, combate de ação, profissão e comércio como formas reais de viver no mundo e economia futuramente conduzida pelos jogadores. As referências (mundos de anime, câmera de MMORPG clássico, desafio de RPG de ação, Soulrend como sensação) são de direção: personagens, mapas, interface, golpes, músicas e assets são originais. A página do Soulrend não documenta runas com bônus e penalidade; essa mecânica é proposta própria.

O primeiro lançamento é um **capítulo local jogável no navegador**. Multiplayer, mercado real e mundo persistente vêm depois, com backend e validação no servidor.

**Princípios fechados**

- Combate e profissão coexistem. Quests principais não exigem o golpe final no chefe.
- Classes, profissões, origens e Essência nativa são escolhas separadas.
- Combos de equipe recompensam cooperação sem travar o solo.
- Safe zones itinerantes começam vazias; o jogador monta o acampamento.
- PvP futuro: o vencedor escolhe loot elegível **ou** cópia enfraquecida de habilidade; o derrotado mantém a nativa.
- Necromante invoca esqueletos e pode trocar loot elegível pelo eco de **chefes específicos**, pela regra de grupo combinada antes da luta.
- Runas vêm de baús por dificuldade, com vantagem e custo visíveis.
- Imagens e modelos aprovados não são redesenhados nem substituídos. Conceito novo ganha ID novo.
- Não vender poder, nem indiretamente por moeda recarregável que compre equipamento de combate. Monetização em aberto.

| Fase | Entrega | O que comprova |
|---|---|---|
| 0. Base web | Página, câmera, personagem, movimento, colisões, HUD | Atravessar um blockout sem erros |
| 1. Vertical slice | Valebruma, trilha, clareira, inimigos, coleta, Q01–Q05, save | Loop de 20–30 min recarregável |
| 2. Capítulo I | Mina, ruínas, Tharok, Q06–Q10, profissão, final | Jornada solo completa |
| 3. Opcionais | Mercado, safe zone e kit, classes, árvores, runas | Integrados e balanceados localmente |
| 4. Online experimental | Conta, salas, grupo, inventário e economia no servidor | Dois jogadores, mesmo estado, sem duplicação |
| 5. Mundo persistente | Shards, lojas, economia, PvP, conteúdo recorrente | Operação e segurança sob carga |

---

## 3. Mundo e geografia

**Mundo:** Aetheryn. **Região:** Vale de Eldren. **Vila:** Valebruma. Há séculos a Grande Ruptura dispersou o conhecimento sobre a Essência, capacidade intrínseca dos seres vivos. Cristais reaparecem na floresta e na Mina de Pedraluz. Nas Ruínas de Kael'Thar, Tharok protege um selo antigo. Depois do encontro, um mapa mostra outros selos e um cristal desaparecido.

**Percurso:** caravana → Valebruma → Floresta dos Sussurros → Mina de Pedraluz → Ruínas de Kael'Thar → retorno a Eldric → gancho do Capítulo II. O Mercado das Sombras é opcional e não é o mesmo lugar que as futuras Terras das Sombras.

Convenção: `X` leste/oeste, `Y` altura, `Z` norte/sul; origem no poço da praça. As coordenadas abaixo são as de design; as usadas no jogo estão em `src/world/layout.ts`.

| ID | Área | X,Z | Raio aprox. | Função e visual |
|---|---|---:|---:|---|
| `village` | Valebruma | 0, 0 | 110 m | Hub seguro: poço, ferraria, taverna, guilda, lotes |
| `forest` | Floresta dos Sussurros | 100, 175 | 180 m | Clareiras, cristais discretos, monstros, recursos, pistas |
| `mine` | Mina de Pedraluz | 285, 240 | 75 m | Pátio, galeria, minério, câmara de cristais |
| `ruins` | Ruínas de Kael'Thar | -170, 300 | 100 m | Arcos, inscrições, mecanismos, arena |
| `shadow_market` | Mercado das Sombras | -120, -95 | 40 m | Passagem oculta e comércio narrativo |

**Conexões:** praça → floresta; floresta → mina; floresta → ruínas por trilha elevada; praça → mercado por caminho secundário. Atalhos abrem com as quests; teleporte não é o único meio.

**Regras de terreno:** fronteiras por montanha, mata, rocha e rio, com colisão; nunca sair do mapa nem ver área vazia. Caminho principal com 4 m mínimos, acessos importantes com 6 m, praça com cerca de 26 m de diâmetro. Elevação sugerida: rio Y 2–8, vila 8–16, floresta 12–40, mina 35–65, ruínas 70–110. Locais com IDs estáveis em dados editáveis.

### 3.1 Valebruma

| ID | Lugar | X,Z | Uso |
|---|---|---:|---|
| `caravan` | Chegada da caravana | 0, -90 | Spawn e introdução |
| `square` | Praça e poço | 0, 0 | Orientação, comércio futuro |
| `tavern` | Taverna de Mira | -34, -24 | Acolhimento e trabalho |
| `forge` | Ferraria de Boris | 40, -20 | Minério, tutorial, forja, reparo |
| `guild` | Posto da guilda | 30, 37 | Missões; grupos no futuro |
| `market` | Lotes de comércio | -33, 28 | Três bancadas vazias; posse futura |
| `training` | Campo de treino | 70, 18 | Combate inicial |
| `stable` | Estábulo | -70, -46 | Montarias futuras, sem voo |
| `eldric_home` | Arquivo de Eldric | -62, 47 | Cristal e lore |
| `garden` | Hortas | -73, 5 | Coleta |
| `gate_north` | Portão da floresta | 30, 85 | Saída |

Composição: casas de silhueta distinta com porta e colisão; taverna e ferraria acessíveis; porta fechada indica conteúdo futuro com honestidade. Ferraria com bigorna, forno, bancada e entrega de minério. Praça livre para 5 jogadores. Zona segura impede dano e aparece no HUD.

### 3.2 Rotas internas

- **Floresta:** portão → clareira de treino → bifurcação (coleta / caçadores) → cristal pulsante → trilhas da mina e das ruínas. 2 a 3 clareiras e um atalho de retorno.
- **Mina:** pátio abandonado → galeria de minério → galeria colapsada → câmara de cristais → porta antiga. Bifurcação curta, sem labirinto. Minério de forja e cristal da história têm IDs diferentes.
- **Ruínas:** escadaria → átrio → sala de três glifos → corredor selado → arena → câmara do mapa. Glifos em ordem visual e cristal da mina, com pistas no cenário e no diário.
- **Mercado:** passagem oculta achada por rumor (pista na taverna ou papel na mina). Só Varek e itens normais; mercado noturno, troca de habilidades e vendedores jogadores ficam para o online.

### 3.3 Direção visual

Fantasia medieval de formas volumosas, copas marcadas, madeira e pedra coloridas, telhados verdes, caminhos de terra, lanternas quentes, magia azul e dourada discreta. Mina com trilhos, escoras e luz quente e azul. Ruínas com arcos quebrados, musgo e glifos. Mercado com bancas simples e luz âmbar. Interface legível e parte do mundo. Imagens 2D são guia, não asset 3D.

---

## 4. História e quests

O jogador chega como viajante, conhece formas de ganhar as primeiras moedas, investiga o sumiço de caçadores, acha a origem dos cristais e participa da expedição às ruínas. Níveis 1–10 e 3 a 5 horas são alvos de balanceamento, não promessa.

| ID | Nome | Gatilho | Objetivo | Resultado |
|---|---|---|---|---|
| `Q01` | Uma nova jornada | Chegada | Conversar com Mira, Boris e Lyra | Diário e mapa |
| `Q02` | Primeiras moedas | Q01 | Ervas para Mira **ou** lenha para Boris **ou** treino | Progresso equivalente |
| `Q03` | Além dos portões | Q02 | Primeira clareira e trilha | Floresta no mapa |
| `Q04` | Os caçadores ausentes | Q03 | Pistas e pertences | Acesso ao cristal |
| `Q05` | O cristal que responde | Q04 | Levar o cristal a Eldric | Mina marcada |
| `Q06` | Ferramentas esquecidas | Q05 | Ferramentas e minerador | Mina reaberta |
| `Q07` | A passagem antiga | Q06 | Inscrições e entrada | Ruínas acessíveis |
| `Q08` | Preparativos | Q07 | Combater **ou** fornecer equipamento/suprimentos | Expedição |
| `Q09` | O guardião esquecido | Q08 | Vencer Tharok **ou** contribuição profissional equivalente | Câmara do mapa |
| `Q10` | O selo vazio | Q09 | Ler o mapa e voltar a Eldric | Final e gancho |
| `QO1` | Rumores da noite | Pista em Q05–Q07 | Achar Varek | Mercado (opcional) |

Estados: `Locked → Available → Active → ReadyToTurnIn → Completed`. Objetivos reagem a eventos com IDs estáveis, nunca ao nome de um mesh. Falas, recompensas e requisitos ficam em dados. Testar as alternativas de Q02, Q08 e Q09.

### 4.1 Personagens

| ID | Personagem | Local | Papel |
|---|---|---|---|
| `mira` | Mira | Taverna | Acolhimento, trabalho, comércio |
| `borin` | Boris | Ferraria | Ferreiro e mestre de ofício |
| `lyra` | Lyra | Guilda / portão | Investigação da floresta |
| `eldric` | Eldric | Arquivo | Essência, cristal, ruínas |
| `varek` | Varek | Mercado oculto | Rumores (opcional) |
| `tharok` | Tharok | Arena | Guardião final |

Um NPC de profissão pode passar o serviço a um jogador quando houver lojas online; a vila nunca fica sem função básica por falta de player.

**Falas de referência** (as do jogo estão em `src/data/dialogue.ts`):

- Mira: "Valebruma sempre precisa de mãos dispostas. Você pode começar na ferraria, no mercado ou na trilha."
- Lyra: "Os animais estão evitando a clareira. Há luz entre as árvores onde não deveria haver."
- Eldric: "Esta marca pertence à era da Ruptura. Preciso ver de onde você o trouxe."
- Boris: "Se a mina parar, nossa vila para junto. Traga minério e eu preparo o que a expedição precisa."
- Eldric, final: "Este mapa mostra vários selos. Um deles já estava vazio quando chegamos."

Cena final: sequência curta com câmera, fade e legendas, sem vídeo pré-renderizado.

---

## 5. Controle, câmera e combate

- **Desktop primeiro:** WASD relativo à câmera, mouse orbita, roda ajusta distância, `E` interage, `Tab`/`Esc` menu; combate configurável e visível no menu.
- Câmera com alvo suave, limites de distância e elevação, teste de obstrução. Ponteiro preso só após ação explícita; menus liberam o cursor e pausam o combate.
- Aceleração, desaceleração, rotação e transição de animação sem patinar. Pulo só se servir à exploração.
- Interação por distância, um alvo por vez, sem atravessar parede.
- Ataque leve, pesado, defesa, esquiva e Essência. Vigor limita defesa, esquiva e pesado. Acerto exige alcance e janela de animação.
- Inimigos com patrulha, perseguição e retorno; avisos visuais e sonoros; recuperação legível. Travamento de alvo a decidir.
- Simulação usa `deltaTime` limitado e estados; efeitos só representam eventos.
- Runa, arma, classe, Essência, anel e combo são camadas distintas; limitar bônus numéricos.
- Com GLB animado, validar clipes (idle, andar, correr, ataque, defesa, esquiva, dano, morte). Sem clipe funcional, é placeholder identificado.

---

## 6. Classes, profissões, origens, Essência

| Classe | Papel | Armas | Ramos propostos | No jogo |
|---|---|---|---|---|
| Guardião | Defesa e proteção | Espada/martelo com escudo | Bloqueio, proteção, controle | sim |
| Espadachim | Velocidade | Espada, duas espadas | Precisão, mobilidade, sequência | sim |
| Vanguarda | Impacto, linha de frente | Espada pesada, machado | Impacto, proteção, metal | sim |
| Arqueiro | Distância | Arco | Precisão, mobilidade, controle | sim |
| Arcano (antes Conjurador) | Magia e controle | Cajado, foco | Elemento, área, utilidade | sim |
| Samurai (pedido em 30/12) | Leitura e contra-ataque | Katana | a definir | sim |
| Curandeiro | Suporte | Cajado, cetro | Cura, prevenção, proteção | não |
| Necromante | Invocação e ecos | Cajado, foco sombrio | Legião, Vínculo, Ecos | não |

**Profissões:** Ferreiro, Joalheiro, Alquimista, Cozinheiro, Coletor, Mercador. Ferreiro faz armas, armaduras e encaixes; Joalheiro lapida gemas, joias e runas; Alquimista faz poções. Limite de profissões em aberto.

**Origens:** Anão e Híbrido são possibilidades para Vanguarda (impacto em metal pesado; mobilidade e troca de arma), sem travar origem a classe. O jogo hoje oferece as raças Humano e Goblin, só visuais.

**Essência nativa:** uma, permanente, independente da classe. Fragmento copiado no PvP é mais fraco, e o original fica com o derrotado.

| Essência | Skill | Efeito | No jogo |
|---|---|---|---|
| Chama | Centelha | Próximo ataque com calor | sim |
| Geada | Toque Frio | Lentidão breve | não |
| Vida | Pulso Vital | Recuperação pequena | sim |
| Terra | Pele de Pedra | Redução breve de dano | sim |
| Vento | Passo Ágil | Reposicionamento curto | não |
| Sombra | Véu Breve | Menor detecção até atacar | não |

**Três árvores separadas:** classe, Essência e profissão. Três caminhos por classe; dá para misturar, não maximizar tudo. Redistribuição e custos em aberto. Não mostrar telas cheias de skills inexistentes. Primeiro Vanguarda e Necromante.

### 6.1 Combos de equipe

**Forja em Marcha** (Vanguarda + Ferreiro): o Ferreiro prepara a arma e ela ganha força temporária se a parte de corte/impacto for metálica ou mineral. Arma toda de madeira não recebe; cabo de madeira em espada de ferro não cancela; metal decorativo em cajado não ativa. Nível do Ferreiro e domínio do Vanguarda influenciam força e duração.

| Dupla | Combo | Efeito |
|---|---|---|
| Guardião + Curandeiro | Bastião Vivo | Cura gera proteção breve próxima |
| Arqueiro + Vento | Flecha Corrente | Alcance ou alvo secundário |
| Vanguarda + Terra | Impacto Sísmico | Golpe pesado abre defesa |
| Espadachim + Geada | Corte de Gelo | Reposiciona após lentidão |
| Ferreiro + Arqueiro | Ponta Preparada | Efeito em flecha preparada |

No local, parceiro simulado só se a tela disser que é simulação. Combos nunca são obrigatórios no solo.

---

## 7. Bestiário e drops

**Floresta (níveis 1–6).** Os seis primeiros têm prancha aprovada.

| Criatura | Comportamento | Drops | Uso | No jogo |
|---|---|---|---|---|
| Javali de Musgo | Investida | Cerdas Musgosas, Presa Fendida | Reforço | sim (corpo provisório) |
| Gota de Seiva | Área pegajosa | Gel de Seiva, Núcleo Translúcido | Poções, cajado | sim (corpo provisório) |
| Besouro Cogumelo | Defende de frente | Placa de Quitina, Esporo Luminoso | Armadura, alquimia | sim (corpo provisório) |
| Lebre de Espinhos | Fuga e contra-ataque | Tufo de Pelo, Vinha Espinhosa | Costura, armadilha | sim (corpo provisório) |
| Barrolho | Perto de água | Seixo Polido, Coração de Barro | Construção | sim (corpo provisório) |
| Raposa de Pedra | Esquiva rápida | Pelo Ruivo, Espinho de Cristal | Equipamento | sim (corpo provisório) |
| Goblin Batedor | Atiradeira e recuo | Peça de Atiradeira, Lasca de Musgo | Arco, ferraria | sim |
| Goblin Erveiro | Esporos e apoio | Ervas, Frasco de Esporos | Bálsamo | sim |
| Cervino de Espinhos | Investida | Galhada Espinhosa, Fibra de Vinha | Armadilha de Raízes | sim |
| Rastejante Oco | Camuflagem | Placa de Casca, Gota de Seiva | Escudo, broquel | sim |

Os lobos (Matilha e Lobo Branco) vêm do projeto Unity e dropam Pele de Lobo, Pele do Lobo Branco e o Montante do Guardião. Monstros de cristal precisam de ID, local, drops e aprovação antes de entrar.

**Região gelada (futura, 10–18)**

| Criatura | Materiais | Craft |
|---|---|---|
| Goblin Rastreador Glacial | Fragmento de Gelo, Faixa de Pele | Manto do Viajante |
| Goblin Engenhoqueiro | Lente de Geada, Mecanismo de Cobre | Lanterna de Geada |
| Toupeira das Neves | Garra Gelada, Pele Invernal | Luvas de Escavação |
| Mariposa da Geada | Membrana de Asa, Pó de Geada | Pó Isolante |

**Terras das Sombras (futuras, 16–25)**

| Criatura | Materiais | Craft |
|---|---|---|
| Goblin Sussurrante | Tecido Sombrio, Vidro Fumê | Capuz do Crepúsculo |
| Goblin Sucateiro | Gancho de Ferro, Estilhaço do Ocaso | Gancho do Explorador |
| Fagulha do Ocaso | Vapor do Ocaso, Brasa Pálida | Lanterna de Brasa Pálida |
| Aranha da Penumbra | Casulo de Seda, Quitina Sombria | Capa de Seda Sombria |

Cada goblin tem papel e silhueta do seu bioma. Taxas e raridade em aberto.

---

## 8. Materiais, armas, anéis, runas

| Material | Função |
|---|---|
| Ferro | Base versátil e reparável |
| Diamante | Resistência e precisão em bordas ou peças |
| Pedraluz | Conduz Essência; diferente do cristal da quest |
| Umbraférreo | Peso, impacto, defesa |
| Alvorita | Leveza e mobilidade, menos resistente |

**Craft:** base estrutural + material da parte funcional + componente especial de monstro.

**Armas básicas aprovadas:** Arco da Trilha, Espada de Pedraluz, Escudo de Casca, Espada Pesada da Ruptura, Cajado da Seiva. O próximo tier segue metal, gema e propriedade; a prancha de "nível 2" florestal **não é** a progressão final.

**Conceitos novos (não aprovados):** Peitoral de Ferro, Ombreiras de Quitina, Manoplas de Pedraluz, Botas Reforçadas, Capuz do Crepúsculo, Manto do Viajante, Adagas de Ferro, segunda Espada de Pedraluz (**renomear e dar ID próprio**), Espada Pesada Diamantina, Machado de Umbraférreo, Lança de Alvorita.

**Slots propostos:** dois anéis e um amuleto; anéis iguais não somam.

| Anel | Habilidade | No jogo |
|---|---|---|
| Segundo Fôlego | Esquiva bem-sucedida barateia a próxima | sim |
| Guarda de Pedra | Bloqueio perfeito protege aliado | não |
| Brasa Guardada | Sequência prepara marca de calor | não |
| Marca da Geada | Segura alvo já lento | não |
| Trilheiro | Revela pistas e recursos | não |
| Mãos da Forja | Craft preciso devolve material | não |
| Sussurro | Menos percepção ao sair do escuro | não |
| Eco de Pedraluz | Skill precisa devolve Essência | não |

**Amuletos:** Guardião, Rastreador, Sintonia. Números e aquisição em aberto.

| Runa | Vantagem | Custo |
|---|---|---|
| Brasa | Acertos seguidos preparam calor | Geada dessa arma rende menos |
| Geada | Acerto preciso desacelera | Próximos ataques gastam mais Vigor |
| Raiz (no jogo) | Dificulta o avanço do alvo | Golpe ativador mais lento |
| Bastião | Aparar gera proteção | Arma lenta por um instante |
| Vendaval | Ataque após esquiva alcança mais | Errar encarece a próxima esquiva |
| Eco | Acerto com skill devolve Essência | Falha atrasa a recuperação |
| Ocaso | Alvo distraído percebe menos | Fraca em confronto longo |
| Fratura | Pesados seguidos reduzem defesa | Mais gasto de Vigor |

**Baús:** Explorador (trilha oculta, custo leve), Desafio (inimigos e enigmas, estilo mais definido), Guardião (encontro difícil, runas fortes com desvantagem maior). Básicos com 0 ou 1 encaixe, avançados até 2. Ferreiro prepara; Joalheiro lapida, instala e remove. Mostrar ganho e custo antes de equipar; não empilhar efeitos iguais; sem runa exclusiva por dinheiro real; regras de baú em grupo e antiexploração a definir.

---

## 9. Safe zones e acampamento

Clareira média, plana e **vazia**, com cinco pedras rúnicas, linha luminosa circular, barreira discreta e entrada visível. Sem tenda, cama, fogueira, móveis, baú ou NPC. Ninguém ganha kit por entrar. Vários pontos candidatos no mapa, escolhidos por seed/servidor, estáveis durante o ciclo; nunca sobre jogadores, em arena, gargalo ou spawn hostil. Dano entre jogadores e criaturas não passa dentro do limite.

**Kit do Viajante:** mochila de lona e couro; tenda creme de borda verde, hastes, corda, saco de dormir, panela e caixa. Monta tenda, leito e fogueira, só dentro da zona. Sem armazenamento ilimitado nem bônus de combate.

| Obtenção | Condição |
|---|---|
| Construir por peças | Madeira, fibra, tecido/couro, pedra, metal |
| Kit fechado por artesão | Peças reunidas; monta e desmonta |
| Comprar | Moeda do jogo; mesmo kit |

**No jogo:** um ponto fixo, kit pela forja ou por 90 moedas com Varek, prévia verde/vermelha, desmontar devolve o kit, sem descanso nem cozinha. Falta: posições variáveis, permissões de grupo, duração, construção por peças.

---

## 10. Tharok, necromante, grupo e PvP

**Tharok:** fase 1 com golpe frontal e área telegrafada; fase 2 com dois ou três cristais protetores; fase 3 com ataque de Essência avisado e saída legível. Checkpoint antes da arena, recomeço sem punição. Recompensa: fragmento de craft, runa e item raro. A rota profissional abre a história sem fingir que venceu o chefe. **No jogo:** 1100 de vida; aparar o golpe frontal o deixa aberto.

**Necromante:** Erguer Ossos invoca um esqueleto temporário. Ramos Legião (quantidade), Vínculo (poucos e fortes) e Ecos de Chefes. Limites de desempenho e legibilidade. Alguns NPCs recusam negócio, sempre com via alternativa.

Só chefes marcados como **Guardião de Eco** dão alma. Proposta: Tharok é o primeiro; o eco guarda uma habilidade defensiva. Um eco ativo por vez, sem acumular por duplicata. Em grupo, escolher antes do boss: sorteio, contribuição ou venda/divisão; o necromante não toma sozinho a recompensa coletiva. No local, mostrar só a decisão solo.

**PvP futuro:** zonas, consentimento, temporização, itens elegíveis e cópia reduzida de skill pedem especificação própria, com validação no servidor.

---

## 11. Interface e acessibilidade

- Menu lateral: Personagem, Missões, Mapa, Inventário, Habilidades, Ajustes, com o mundo atrás de painel translúcido com detalhes dourados.
- Personagem: nome, classe, nível, HP, MP, XP, slots (elmo, peitoral, botas, arma, escudo, amuleto), atributos, prévia 3D real; placeholder declarado.
- HUD: vida, Vigor, Essência, skills, área, quest, interação, zona segura, loot. HTML/CSS sobre o canvas, sem clique em menu virar ataque.
- Inventário com ID estável, raridade, quantidade, filtros, comparação e tooltip de runa com ganho **e** custo. Escolha de boss mostra o que se abre mão.
- Controles remapeáveis, legendas, escala de texto, contraste, volumes separados, redução de tremor.
- Carregamento com progresso real, erro legível e "tentar de novo". Perda de WebGL ou de asset avisa sem apagar o save.
- Mobile só depois, com controles e desempenho próprios.

---

## 12. Arquitetura

- Vite, TypeScript, Three.js; versões fixadas no lockfile. `WebGLRenderer`, `GLTFLoader`, HTML/CSS para UI.
- Uma única estratégia de colisão (a atual é simples, em `src/world/colliders.ts`).
- Fluxo: entrada → intenção → simulação → eventos → estado → HUD/áudio e objetos 3D.
- Dados tipados com IDs estáveis, em `src/data/`. Inventário nunca vive em `Mesh.userData`.
- Save com versão e migração; guardar só dados (`itemId`, `quantity`, `questId`, posição segura), nunca objetos 3D ou DOM. Não salvar no meio do chefe. Nada de senha; estado local não é confiável para multiplayer.
- Servidor futuro autoritativo: movimento, combate, inventário, loot, moeda, trocas, craft, acampamentos. Banco só no backend; nenhuma credencial no bundle.

Pastas reais: `src/{combat,data,engine,entities,game,ui,world}`, `tests/`, `tools/`, `arte/`, `public/assets/{models,textures}`, `docs/`.

**Desempenho:** meta de 60 FPS, mínimo 30, no hardware definido por Guss. Medir FPS, draw calls, triângulos, carga e memória. Instancing, LOD e culling conforme medição; limitar sombras, luzes, partículas e pixel ratio; descartar recursos ao trocar de setor. Medido em 29/12 (RTX 2060 SUPER, 1280×720): 8 a 10 ms por quadro no vale.

---

## 13. Registro de imagens

| Título salvo | Função | Situação |
|---|---|---|
| Seis criaturas da floresta.png | Criaturas iniciais | **Canônica aprovada** |
| Tesouros das Criaturas da Floresta.png | Drops iniciais | Referência de itens |
| Cinco relíquias da floresta encantada.png | Cinco equipamentos básicos | **Aprovados** |
| Criaturas e tesouros da floresta.png | Goblins e novos monstros | Conceito, validar um a um |
| Quadro de criaturas e espólios gélidos.png | Bioma gelado | Conceito |
| Criaturas e tesouros do bioma sombrio.png | Bioma sombrio | Conceito |
| Arsenal fantástico de segundo nível.png | Tier 2 florestal | **Não adotar** |
| Conjunto de armaduras de fantasia.png | Armaduras | Conceito |
| Arsenal e relíquias de fantasia medieval.png | Armas e acessórios | Conceito |
| Oito anéis mágicos de fantasia.png | Anéis | Conceito |
| Oito runas mágicas para armas medievais.png | Runas | Conceito |

Arquivo ausente no repositório: pedir a Guss. Descrição não garante fidelidade visual. Procedência dos assets em `docs/ASSETS.md`.

---

## 14. Próximas etapas e regras de trabalho

**Etapa G, preparação para online:** especificar protocolo, identidade, salas, persistência e autoridade antes de codar; teste com dois clientes só com o jogo local estável; auditar duplicação de item, replay, compra simultânea, dano forjado, save adulterado e acampamento irregular.

**Trabalho:** inspecionar antes de alterar, preservar o que existe e as imagens aprovadas, etapas pequenas, placeholder identificado, sem serviço pago ou pacote sem avaliar com Guss, nunca copiar cenários, personagens, interfaces ou textos de outros jogos.

**Relatório a cada etapa:** o que mudou, arquivos, comando de execução, teste manual no navegador, testes automatizados, placeholders, pendências (`implementado`, `parcial`, `não iniciado`).

---

## 15. Critérios de aceite

Marcado só o que tem evidência.

- [x] `npm run dev`, `npm test` e `npm run build` funcionam (30/12).
- [ ] Cena abre, redimensiona e informa erros de carregamento (abre e tem "tentar de novo"; falta o aviso de perda do WebGL).
- [ ] Movimento e câmera bons para uma pessoa com mouse e teclado reais (nunca testado assim).
- [ ] Q01–Q10 com rotas profissionais testadas à mão (testadas por script em 29/12, parte com teletransporte).
- [x] Personagem, Essência, inventário e quests sobrevivem a recarregar; save antigo tratado (testes).
- [ ] Combate com alcance, aviso, defesa e drops sem recompensa dupla (implementado, não reconferido).
- [ ] Tharok vencível e reiniciável por uma pessoa (dificuldade só testada por jogador automático).
- [x] Safe zone nasce vazia; kit só dentro dela; desmonta e salva (registrado em 29/12).
- [x] Mercado opcional não bloqueia o final.
- [x] Interface diz o que ainda não existe.
- [ ] Todos os assets com origem e licença (faltam registros).
- [ ] Desempenho em hardware modesto, Firefox e Safari (medido só em RTX 2060 SUPER).

---

## 16. Decisões pendentes

1. Nome definitivo do jogo; confirmar Aetheryn, Vale de Eldren, Valebruma, minérios, classes, runas, tiers e itens.
2. Origem e licença de cada asset, incluindo o corpo base, antes de publicar.
3. ~~As seis criaturas da prancha entram no jogo?~~ Decidido em 30/12: entram, junto com os mobs do Unity. Falta a prancha para refazer os corpos.
4. Dimensões finais dos setores, hardware alvo, mobile.
5. Origens jogáveis; Vanguarda aberto a qualquer origem.
6. Árvores completas, requisitos e respec; controles finais e travamento de alvo.
7. Balanceamento de custos, duração e cooldowns de runas, anéis e combos.
8. Ocupação, tempo e custo de acampamento; descanso, cozinha, persistência.
9. Loot de baú em grupo, repetição de dungeon, antiexploração.
10. Quantos Guardiões de Eco e o que o grupo recebe quando alguém escolhe a alma.
11. Regras de PvP e captura de habilidade.
12. Quais pranchas novas viram canônicas.
13. Monetização sem vender poder.
14. Stack e custo do backend, só depois de validar o protótipo local.
