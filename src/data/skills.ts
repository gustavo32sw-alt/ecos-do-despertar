import type { ClassId, EssenceId } from './creation.ts'
import type { ArtId } from '../ui/canvas-art.ts'

export type BuffKind = 'antes_que_saquem' | 'muralha_ferro' | 'mushin' | 'sem_segundo_tiro'

export type SkillDef = {
  id: string
  name: string
  slot: 'skill' | 'ult'
  costType: 'stamina' | 'essence'
  cost: number
  /** Exigência mínima de ESS antes de disparar (usado nas ultimates). */
  minEssence?: number
  cooldown: number
  windup?: number
  /** Multiplicador sobre `attack` base (0 quando é buff/pulso puro). */
  damageMult: number
  reach: number
  arc: number
  /** Avanço (+m) ou recuo (-m). */
  dash?: number
  /** Se verdadeiro, projeta disparo/cone à distância. */
  range?: number
  markSec?: number
  roots?: number
  stagger?: boolean
  ignoreGuard?: boolean
  wardSec?: number
  /** Zona no chão com pulsos (`guardiao`, `paladino`). */
  haven?: { radius: number; sec: number; healPctPerSec?: number; pulseDmgMult?: number }
  /** Sequência de impactos temporizados (`vanguarda`, `arcano`). */
  sequence?: 'quake3' | 'inscription'
  buff?: { kind: BuffKind; sec: number; charges?: number }
  color: number
  art: ArtId
  text: string
  essenceBonus: Record<EssenceId, string>
}

export const ESSENCE_MOD_LABEL: Record<EssenceId, string> = {
  flame: 'Chama: queima os alvos atingidos (5 dano/s por 3 s).',
  life: 'Vida: recupera 8% da vida máxima ao acertar (ou ao conjurar buffs).',
  stone: 'Terra: atordoa pesado e prende alvos leves por 1,5 s.',
}

export const CLASS_SKILLS: Record<ClassId, { skill: SkillDef; ult: SkillDef }> = {
  espadachim: {
    skill: {
      id: 'estocada_estrada', name: 'Estocada de Estrada', slot: 'skill',
      costType: 'stamina', cost: 18, cooldown: 7, damageMult: 1.75, reach: 3.1, arc: 0.65, dash: 4.4, stagger: true,
      color: 0xffc864, art: 'espadachim_skill',
      text: 'Avanço linear rápido que interrompe ataques em preparação.',
      essenceBonus: { flame: 'Aplica queimadura por 3 s.', life: 'Recupera 8% da vida ao acertar.', stone: 'Prende o alvo por 1,5 s.' },
    },
    ult: {
      id: 'antes_que_saquem', name: 'Antes que Saquem', slot: 'ult',
      costType: 'essence', cost: 60, minEssence: 60, cooldown: 45, damageMult: 0, reach: 0, arc: 0,
      buff: { kind: 'antes_que_saquem', sec: 6 }, color: 0xffe08a, art: 'espadachim_ult',
      text: 'Por 6 s, o 1º golpe em cada inimigo diferente acerta crítico (1,8×).',
      essenceBonus: { flame: 'Queima o alvo no 1º golpe.', life: 'Cura 8% da vida ao ativar.', stone: 'Prende no 1º golpe.' },
    },
  },
  guardiao: {
    skill: {
      id: 'travar_passo', name: 'Travar o Passo', slot: 'skill',
      costType: 'stamina', cost: 20, cooldown: 10, damageMult: 0.85, reach: 5.5, arc: Math.PI, stagger: true, wardSec: 3,
      color: 0x9fd0ff, art: 'guardiao_skill',
      text: 'Onda curta de provocação que atordoa e ergue guarda firme (-40% dano por 3 s).',
      essenceBonus: { flame: 'Queima quem foi atingido.', life: 'Cura 8% da vida ao erguer.', stone: 'Prende por 1,5 s.' },
    },
    ult: {
      id: 'ninguem_passa', name: 'Ninguém Passa', slot: 'ult',
      costType: 'essence', cost: 60, minEssence: 60, cooldown: 50, damageMult: 1.2, reach: 4.5, arc: Math.PI, stagger: true,
      haven: { radius: 4.5, sec: 6, pulseDmgMult: 0.4 }, color: 0x7dffb0, art: 'guardiao_ult',
      text: 'Crava o escudo por 6 s: área firme com -40% dano e empurrão nos inimigos.',
      essenceBonus: { flame: 'Pulsos queimam inimigos.', life: 'Recupera 8% da vida ao ativar.', stone: 'Pulsos prendem inimigos.' },
    },
  },
  paladino: {
    skill: {
      id: 'egide_da_fe', name: 'Égide da Fé', slot: 'skill',
      costType: 'essence', cost: 20, cooldown: 9, damageMult: 1.2, reach: 4.0, arc: Math.PI, stagger: true, wardSec: 4,
      color: 0xffe88a, art: 'paladino_skill',
      text: 'Pulso dourado que atordoa ameaças próximas e reduz o dano recebido por 4 s.',
      essenceBonus: { flame: 'Queima por 3 s.', life: 'Cura 8% da vida ao pulsar.', stone: 'Prende por 1,5 s.' },
    },
    ult: {
      id: 'voto_amanhecer', name: 'Voto do Amanhecer', slot: 'ult',
      costType: 'essence', cost: 60, minEssence: 60, cooldown: 55, damageMult: 1.3, reach: 5.0, arc: Math.PI,
      haven: { radius: 5.0, sec: 6, healPctPerSec: 0.04, pulseDmgMult: 0.45 }, color: 0xfff0a0, art: 'paladino_ult',
      text: 'Coluna de luz por 6 s: cura 4% HP/s lá dentro e pune inimigos no raio.',
      essenceBonus: { flame: 'Luz queima inimigos.', life: 'Cura inicial extra (+8%).', stone: 'Prende quem entra.' },
    },
  },
  vanguarda: {
    skill: {
      id: 'cunha_pedraluz', name: 'Cunha de Pedraluz', slot: 'skill',
      costType: 'stamina', cost: 24, cooldown: 9, damageMult: 1.9, reach: 3.4, arc: 1.2, roots: 2, stagger: true, ignoreGuard: true,
      color: 0xb48bff, art: 'vanguarda_skill',
      text: 'Impacto no chão que ignora casca, atordoa e prende os inimigos por 2 s.',
      essenceBonus: { flame: 'Fissura queima por 3 s.', life: 'Cura 8% da vida ao acertar.', stone: 'Prisão mais longa (+1,5 s).' },
    },
    ult: {
      id: 'ruptura_galeria', name: 'Ruptura de Galeria', slot: 'ult',
      costType: 'essence', cost: 60, minEssence: 60, cooldown: 50, damageMult: 1.45, reach: 2.8, arc: Math.PI,
      stagger: true, ignoreGuard: true, sequence: 'quake3', color: 0xc292ff, art: 'vanguarda_ult',
      text: 'Três ondas sísmicas em linha à frente que quebram guarda em área.',
      essenceBonus: { flame: 'Cada onda queima.', life: 'Cura 8% ao iniciar.', stone: 'Cada onda prende.' },
    },
  },
  samurai: {
    skill: {
      id: 'silencio_antes_do_corte', name: 'Silêncio Antes do Corte', slot: 'skill',
      costType: 'stamina', cost: 20, cooldown: 10, damageMult: 2.35, reach: 3.5, arc: 0.75, dash: 3.4, ignoreGuard: true, stagger: true,
      color: 0xffd76a, art: 'samurai_skill',
      text: 'Avanço rápido com corte longo que ignora casca, atordoa e aproveita o Contra-corte.',
      essenceBonus: { flame: 'Fio incendiado (3 s).', life: 'Cura 8% da vida ao acertar.', stone: 'Prende o alvo por 1,5 s.' },
    },
    ult: {
      id: 'mente_vazia', name: 'Mente Vazia', slot: 'ult',
      costType: 'essence', cost: 60, minEssence: 60, cooldown: 50, damageMult: 0, reach: 0, arc: 0,
      buff: { kind: 'mushin', sec: 7 }, color: 0xffefaa, art: 'samurai_ult',
      text: 'Por 7 s, esquiva custa metade e todo acerto renova o Contra-corte.',
      essenceBonus: { flame: 'Cortes saem em chamas.', life: 'Cura 8% da vida ao ativar.', stone: 'Prende ao esquivar perto.' },
    },
  },
  arqueiro: {
    skill: {
      id: 'salto_marca', name: 'Salto & Marca', slot: 'skill',
      costType: 'stamina', cost: 18, cooldown: 8, damageMult: 1.4, reach: 0.6, arc: 0, dash: -4.0, range: 15, markSec: 6,
      color: 0x8ef5c8, art: 'arqueiro_skill',
      text: 'Recua 4 m disparando flecha que marca o alvo (+25% dano recebido por 6 s).',
      essenceBonus: { flame: 'Queima o alvo marcado.', life: 'Cura 8% da vida ao acertar.', stone: 'Prende o alvo por 1,5 s.' },
    },
    ult: {
      id: 'sem_segundo_tiro', name: 'Sem Segundo Tiro', slot: 'ult',
      costType: 'essence', cost: 60, minEssence: 60, cooldown: 45, damageMult: 0, reach: 0, arc: 0,
      buff: { kind: 'sem_segundo_tiro', sec: 8, charges: 3 }, color: 0x9fe8ff, art: 'arqueiro_ult',
      text: 'Próximos 3 disparos saem mais rápidos, perfuram e batem +70% em alvos marcados.',
      essenceBonus: { flame: 'Flechas queimam.', life: 'Cura 8% da vida ao ativar.', stone: 'Flechas prendem por 1,5 s.' },
    },
  },
  arcano: {
    skill: {
      id: 'selo_contencao', name: 'Selo de Contenção', slot: 'skill',
      costType: 'essence', cost: 22, cooldown: 8, damageMult: 1.7, reach: 3.5, arc: Math.PI, range: 12, roots: 1.8, stagger: true,
      color: 0xb48bff, art: 'arcano_skill',
      text: 'Abre selo sob o alvo à distância, prendendo e atordoando em raio de 3,5 m.',
      essenceBonus: { flame: 'Queima por 3 s.', life: 'Cura 8% da vida ao acertar.', stone: 'Prisão estendida (+1,5 s).' },
    },
    ult: {
      id: 'inscricao_completa', name: 'Inscrição Completa', slot: 'ult',
      costType: 'essence', cost: 60, minEssence: 60, cooldown: 55, damageMult: 1.6, reach: 4.2, arc: Math.PI,
      range: 12, sequence: 'inscription', color: 0x59c4ff, art: 'arcano_ult',
      text: 'Traça os sinais de Kael’Thar em sequência: Raiz (prende), Chama (queima) e Estrela (impacto).',
      essenceBonus: { flame: 'Fase Chama mais longa.', life: 'Cura 8% ao conjurar.', stone: 'Fase Raiz mais longa.' },
    },
  },
}
