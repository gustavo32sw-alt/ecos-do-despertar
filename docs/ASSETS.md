# Assets em uso

Estados: **aprovado** (arte do usuário), **esboço** (gerado, aguardando sua revisão), **provisório** (trocar depois).

| Asset | Origem | Licença | Estado |
|---|---|---|---|
| `viajante`, `viajante_f`, `goblin`, `mira`, `borin`, `lyra`, `eldric` | Corpo base do usuário (`PlayerBase` do projeto Unity, mesmo de `Desktop/model`) + roupas e cabelos gerados por `tools/personagens` | Do projeto. Confirmar a origem do corpo base antes de publicar | visual mantido pelo usuário |
| `cabelo_solto`, `cabelo_liso`, `cabelo_longo`, `cabelo_rabo` | `node tools/personagens/index.mjs cabelos` | Do projeto | esboço |
| Escudo do Guardião | Geometria em código (`src/entities/hero.ts`) | Do projeto | provisório |
| `bento`, `varek` | Mesmo corpo base e mesma ferramenta | Do projeto, mesma ressalva | esboço |
| Mina (rocha, escoras, trilhos, vagonete, cristais, inscrições, porta), picareta, lampião, marreta, veio da Espada de Pedraluz | Geometria em código (`src/world/mine.ts`, `src/entities/player.ts`) | Do projeto | provisório |
| Ruínas (muros, lajes, colunas, selos, portas, raízes, mapa, correntes) e cristais de Tharok | Geometria em código (`src/world/ruins.ts`, `src/entities/tharok.ts`) | Do projeto | provisório |
| Mercado (hera, bancas, panos, lanternas), clareira (pedras, barreira), kit de acampamento, baú, raízes da runa | Geometria em código (`src/world/market.ts`, `camp.ts`, `ruins.ts`, `src/combat/effects.ts`) | Do projeto | provisório |
| `mob_bolota`, `mob_musgoso`, `mob_galho`, `mob_cogumelao` | Projeto Unity do usuário | Do usuário | aprovado |
| Seis criaturas da floresta, seus drops e ícones | Geometria e desenho em código (`src/entities/forest-bodies.ts`, `item-models.ts`, `src/ui/canvas-art.ts`) | Do projeto | provisório; falta a prancha aprovada |
| `lobo_marrom`, `lobo_cinza`, `lobo_branco` | Projeto Unity do usuário | Do usuário | aprovado |
| `tharok` | Projeto Unity do usuário (Guardian) | Do usuário | aprovado; usa os clipes originais |
| `espada_espadachim` | Blockbench do usuário | Do usuário | aprovado |
| Árvores, arbustos, flores, pedras, cogumelos | Quaternius (`Art/MegaNature`) | CC0 1.0 | aprovado |
| `leaves_cerejeira` | Folhas do Quaternius recoloridas | CC0 1.0 | esboço |
| Casas, cercas, ferraria, carroça, cristal, acampamento, armas dos moradores | Geometria em código (`src/world`, `src/entities/hero.ts`) | Do projeto | provisório |
| Ícones das habilidades, sons | Código (SVG, WebAudio) | Do projeto | provisório |
| Alegreya Sans e Alegreya SC | `@fontsource` | OFL 1.1 | aprovado |

Não foram usados: ExplosiveLLC e SineVFX (pacotes comerciais do projeto antigo).

## Editar um personagem no Blockbench

1. Abra `arte/personagens/<nome>.bbmodel` (16 unidades = 1 m, frente para o norte). Mantenha o nome e a posição do corpo.
2. Edite e salve.
3. `node tools/personagens/index.mjs montar <nome>` recalcula os pesos dos ossos e grava o GLB e a paleta.

`esboco <nome>` cria o arquivo do zero e se recusa a sobrescrever o que já existe; `--refazer` força e **apaga as edições**.

## Reimportar do Unity

`node tools/importar-unity.mjs "D:/Nova pasta/My project (1)"` (só lê o projeto antigo; demora).
