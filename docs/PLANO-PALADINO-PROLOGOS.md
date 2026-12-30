# Plano: Paladino e prólogos de classe

**Data:** 30/12/2026 · **Situação:** aprovado; etapas 1 e 2 feitas em 30/12 (o voto é escolhido no menu Habilidades até o prólogo existir), 3 a 5 por fazer · **Base:** `docs/LORE.md`, seções 3, 4.1 e 8

## Objetivo

Paladino jogável, com o prólogo *Eco no Campanário*, e o prólogo do Samurai, *O Primeiro Fio*. As outras classes começam como hoje.

**Fica de fora:** arcos finais (Akisakura e Castelo do Rei Caído), relíquias (Aka-no-Koe e Alva-Quebrada), Foco, Fé, Confiança e Devoção.

## Caminhos considerados

| Caminho | Ganho | Custo |
|---|---|---|
| **A. Missões de classe em paralelo ao capítulo (recomendado)** | Usa missões, falas, mina e combate que já existem. A lore permite ("antes ou em paralelo"). | O sistema de missões precisa saber a classe. |
| B. Prólogo em área separada, antes da vila | Isolado, não mexe no capítulo. | Muito cenário novo e o jogador demora a chegar em Valebruma. |
| C. Prólogo só com diálogos | Barato. | A lore pede lições e combate jogáveis. |

## Decisões propostas (confirmar)

| Ponto | Proposta |
|---|---|
| Mina antes da `Q05` | A missão do Samurai libera só o pátio e a galeria. O resto continua fechado. |
| Cristais de Pedraluz | Três pontos próprios, que só aparecem no prólogo e não pedem picareta. Assim a `Q06` não muda. O item é de história e não vale na forja. |
| Lobo Branco no prólogo | Versão própria na galeria, mais fraca (o da floresta tem 240 de vida) e **sem** o drop do Montante do Guardião. |
| Skill de Essência "desperta" | Continua disponível desde o começo; o despertar é fala e efeito. Travar deixaria as duas classes piores que as outras. |
| Nome do Paladino | O jogador escolhe. O campo vem preenchido com Cassian ou Lívia. |
| Arma do Paladino | Espada e escudo nos três votos. A lore não diz qual é. |
| Campanário | O jogo não tem subida nem pulo: braseiros e Badalo ficam no adro da capela. |
| Carta do Padre Tomás | Só aparece no arco final. Corrigir a linha do tempo da lore. |
| Saves antigos de Samurai | Quem já passou da `Q01` fica com o prólogo concluído e a katana Média. |

## Paladino

Números são chute inicial.

- Vida 1,15 · ritmo 0,93 · andar 0,96 · golpe leve 0,95 · pesado 1,05 · defesa 0,8 · aparar 1,1.
- Passiva da classe e voto escolhido ao fim do prólogo:

| Voto | Efeito proposto |
|---|---|
| **Muralha** | Defender gasta 30% menos Vigor. |
| **Vigília** | Aparar recupera 6% da vida. |
| **Fardo** | Com menos de 40% de vida, bate 25% mais forte. |

O Guardião já é a classe de escudo. A diferença do Paladino é sustentar-se e escolher um voto, não aguentar mais.

## Prólogo do Paladino: *Eco no Campanário*

1. Falar com o Padre Tomás na capela (o relicário reage).
2. Treino de defesa: aparar ou bloquear 3 golpes de um boneco.
3. Acender 3 braseiros no adro.
4. Vencer os Espectros de Cinza (criatura nova, corpo provisório em código).
5. Pegar o Badalo de Prata e voltar a Tomás.
6. Escolher o voto; a arma é consagrada.

## Prólogo do Samurai: *O Primeiro Fio*

1. Procurar Daiki no dōjō (fala de *déjà vu*) e receber a *bokken*.
2. Lição 1, Respiração e Leitura: esquivar 3 golpes anunciados.
3. Lição 2, Cadência: completar a sequência de 3 golpes nos alvos.
4. Lição 3, Duelo curto: vencer Daiki, que para antes de cair.
5. Mina: juntar 3 Pedraluz e vencer o Lobo Líder Branco.
6. Escolher a lâmina e assistir Daiki forjar; o brasão de cerejeira aparece na bigorna.

| Lâmina | Efeito proposto |
|---|---|
| **Curta** (*Kaze*) | Mais rápida, alcance menor, dano 0,9. |
| **Média** (*Mizu*) | Como a katana de hoje. |
| **Longa** (*Yama*) | Mais lenta, alcance maior, dano 1,15. |

## Etapas

Cada uma termina jogável, testada e com commit próprio.

| # | Entrega | Arquivos principais | Como conferir |
|---|---|---|---|
| 1 | Missão restrita a classe, correndo ao lado do capítulo; marcador e diário | `data/quests.ts`, `game/quests.ts`, `game/state.ts`, `ui/ui.ts` | Testes: só a classe certa recebe; a ordem `Q01`–`Q10` não muda; save antigo abre |
| 2 | Classe Paladino e votos | `data/creation.ts`, `entities/hero.ts`, `entities/player.ts`, `ui/` | Testes de efeito por voto; lutas no navegador |
| 3 | Capela, Padre Tomás, braseiros, Espectros, Badalo | `world/village.ts`, `main.ts`, `data/dialogue.ts`, `data/creatures.ts` | Prólogo inteiro por script e à mão; colisão da capela |
| 4 | Dōjō, Daiki, três lições, *bokken* | idem, mais um arquivo novo para as lições | Cada lição conclui e pode ser repetida se falhar |
| 5 | Mina parcial, cristais, Lobo do prólogo, escolha da lâmina e forja | `game/quests.ts` (`ways`), `world/mine.ts`, `entities/` | A galeria abre só para o Samurai; `Q06` segue igual |

## Riscos

- A galeria tem goblin e Rastejante Oco, que podem pesar para o nível 1. Medir e, se preciso, só trazê-los depois da `Q05`.
- O Padre Tomás, Daiki, a capela e o dōjō precisam de modelo. Entram provisórios até chegarem os seus.
- `main.ts` já passa de 600 linhas: a lógica dos prólogos vai em arquivo próprio.

## Depois

Arcos finais. Pedem duas regiões novas e dois chefes em duas fases. O código do chefe hoje é só do Tharok e precisa ser generalizado antes.
