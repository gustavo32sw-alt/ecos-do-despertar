import { settings, type Action } from './settings.ts'

/** Traduz teclado e mouse em intenções. Com `enabled` falso, nada chega ao jogo (menu, diálogo, título). */
export function createInput(canvas: HTMLCanvasElement) {
  const down = new Set<string>()
  const fresh = new Set<string>()
  const look = { x: 0, y: 0, zoom: 0 }
  let enabled = false
  let dragging = false
  /** Alguns ambientes recusam travar o ponteiro; aí a câmera gira arrastando. */
  let lockRefused = false

  const press = (code: string) => {
    if (!enabled) return
    down.add(code)
    fresh.add(code)
  }
  const locked = () => document.pointerLockElement === canvas
  async function lock(): Promise<void> {
    if (locked() || lockRefused) return
    try {
      await canvas.requestPointerLock()
    } catch {
      lockRefused = true
    }
  }

  addEventListener('keydown', (event) => {
    if (!enabled) return
    if (Object.values(settings.keys).includes(event.code)) event.preventDefault()
    if (!event.repeat) press(event.code)
  })
  addEventListener('keyup', (event) => down.delete(event.code))
  canvas.addEventListener('mousedown', (event) => {
    if (!enabled) return
    dragging = true
    if (!locked() && !lockRefused) return void lock()
    press(`Mouse${event.button}`)
  })
  addEventListener('mouseup', (event) => {
    dragging = false
    down.delete(`Mouse${event.button}`)
  })
  addEventListener('mousemove', (event) => {
    if (!enabled || !(locked() || (lockRefused && dragging))) return
    look.x += event.movementX
    look.y += event.movementY
  })
  canvas.addEventListener('wheel', (event) => {
    if (enabled) look.zoom += Math.sign(event.deltaY)
  }, { passive: true })
  canvas.addEventListener('contextmenu', (event) => event.preventDefault())
  addEventListener('blur', () => down.clear())

  return {
    lock, locked, look,
    set enabled(value: boolean) {
      enabled = value
      down.clear()
      fresh.clear()
    },
    get enabled() {
      return enabled
    },
    held: (action: Action) => down.has(settings.keys[action]),
    pressed: (action: Action) => fresh.has(settings.keys[action]),
    endFrame() {
      fresh.clear()
      look.x = look.y = look.zoom = 0
    },
  }
}
export type Input = ReturnType<typeof createInput>
