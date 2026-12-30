/** Meio lado, em metros, do quadrado em volta do jogador que recebe sombra. */
export const SHADOW_REACH = 38

export const ACTIONS = {
  forward: ['Avançar', 'KeyW'], back: ['Recuar', 'KeyS'], left: ['Esquerda', 'KeyA'], right: ['Direita', 'KeyD'],
  sprint: ['Correr', 'ShiftLeft'], walk: ['Andar (alternar)', 'KeyC'], dodge: ['Esquivar', 'Space'],
  attack: ['Ataque leve', 'Mouse0'], heavy: ['Ataque pesado', 'KeyQ'], block: ['Defender', 'Mouse2'],
  essence: ['Skill de Essência', 'KeyF'],
  skill: ['Técnica de Classe', 'KeyR'],
  ult: ['Despertar', 'KeyV'],
  interact: ['Interagir', 'KeyE'], menu: ['Menu', 'Tab'],
} as const
export type Action = keyof typeof ACTIONS

const defaults = {
  keys: Object.fromEntries(Object.entries(ACTIONS).map(([id, [, code]]) => [id, code])) as Record<Action, string>,
  sensitivity: 1, sfx: 0.7, ambience: 0.5, text: 1, quality: 1.5, calm: false,
}
export type Settings = typeof defaults
const KEY = 'ecos-do-despertar-ajustes'

function read(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    // Quem guardou o antigo modo de 240 linhas, que saiu do jogo, volta para o padrão.
    return { ...defaults, ...saved, quality: saved.quality && saved.quality <= 2 ? saved.quality : defaults.quality, keys: { ...defaults.keys, ...saved.keys } }
  } catch {
    return { ...defaults, keys: { ...defaults.keys } }
  }
}
export const settings = read()
export function storeSettings(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Ajustes não gravados valem só nesta sessão; o progresso tem aviso próprio.
  }
}
export const resetKeys = () => Object.assign(settings.keys, defaults.keys)

const NAMES: Record<string, string> = { Mouse0: 'Botão esq.', Mouse1: 'Botão meio', Mouse2: 'Botão dir.', Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', ControlLeft: 'Ctrl', AltLeft: 'Alt', Tab: 'Tab' }
export const keyName = (action: Action) => NAMES[settings.keys[action]] ?? settings.keys[action].replace(/^Key|^Digit|^Arrow/, '')
