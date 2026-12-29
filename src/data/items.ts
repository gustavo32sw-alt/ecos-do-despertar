export const ITEMS = {
  herb: { name: 'Erva do Vale', icon: '🌿', kind: 'Recurso', text: 'Folhas perfumadas das hortas e clareiras. Mira usa em caldos e bálsamos.' },
  wood: { name: 'Lenha', icon: '🪵', kind: 'Recurso', text: 'Galho seco e firme. Alimenta o forno da ferraria.' },
  sling_part: { name: 'Peça de Atiradeira', icon: '🏹', kind: 'Material', text: 'Encaixe de madeira entalhada, solto por um Goblin Batedor.' },
  moss_shard: { name: 'Lasca de Musgo', icon: '🪨', kind: 'Material', text: 'Pedra musgosa com um veio azul que ainda pulsa.' },
  thorn_antler: { name: 'Galhada Espinhosa', icon: '🦌', kind: 'Material', text: 'Ponta de galhada, afiada como espinho.' },
  vine_fiber: { name: 'Fibra de Vinha', icon: '🪢', kind: 'Material', text: 'Vinha trançada, flexível e resistente.' },
  bark_plate: { name: 'Placa de Casca', icon: '🛡️', kind: 'Material', text: 'Casca grossa de um Rastejante Oco.' },
  sap_drop: { name: 'Gota de Seiva', icon: '💧', kind: 'Material', text: 'Seiva dourada, morna ao toque.' },
  spore_flask: { name: 'Frasco de Esporos', icon: '🧪', kind: 'Material', text: 'Esporos claros que flutuam sozinhos dentro do vidro.' },
  wolf_pelt: { name: 'Pele de Lobo', icon: '🐺', kind: 'Material', text: 'Pele grossa da matilha que ronda o acampamento.' },
  white_pelt: { name: 'Pele do Lobo Branco', icon: '❄️', kind: 'Troféu', text: 'Branca demais para esta floresta. Fria mesmo ao sol.' },
  pulse_crystal: { name: 'Cristal Pulsante', icon: '💎', kind: 'História', text: 'Responde quando você se aproxima. Eldric precisa ver isto.' },
} as const
export type ItemId = keyof typeof ITEMS
