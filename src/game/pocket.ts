import { BugHunt, type GameEvent, type Input } from './bughunt'
import { draw } from './render'

// La console à l'écran : la boucle du jeu, les boutons (clavier et tactile), le record.

const RECORD_KEY = '126-bughunt-record'
const readRecord = () => {
  try {
    return Number(localStorage.getItem(RECORD_KEY)) || 0
  } catch {
    return 0
  }
}

const KEYS: Record<string, keyof Held | 'a' | 'b'> = {
  ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'a', Enter: 'a', KeyX: 'a', KeyK: 'a',
  KeyZ: 'b', KeyW: 'b', KeyP: 'b', KeyJ: 'b',
}
interface Held {
  left: boolean
  right: boolean
}

export class Pocket {
  game = new BugHunt({ hi: readRecord() })
  isOpen = false
  private g: CanvasRenderingContext2D
  private held: Held = { left: false, right: false }
  /** Appuyé depuis la dernière image : un appui très bref compte quand même, même sur un appareil lent. */
  private tapped: Held = { left: false, right: false }
  private pressA = false
  private pressB = false
  private raf = 0
  private last = 0

  constructor(
    root: HTMLElement,
    private opts: { onEvent(e: GameEvent, game: BugHunt): void; onClose(): void },
  ) {
    const canvas = root.querySelector('canvas')!
    this.g = canvas.getContext('2d', { willReadFrequently: true })!
    // boutons tactiles et souris
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-k]')) {
      const k = b.dataset.k!
      const down = (e: PointerEvent) => {
        e.preventDefault()
        try {
          b.setPointerCapture(e.pointerId) // le doigt peut glisser, le bouton reste appuyé
        } catch {}
        b.classList.add('down')
        if (k === 'left' || k === 'right') this.held[k] = this.tapped[k] = true
        else if (k === 'a' || k === 'start') this.pressA = true
        else this.pressB = true
        if ('vibrate' in navigator && matchMedia('(pointer: coarse)').matches) navigator.vibrate(8)
      }
      const up = () => {
        b.classList.remove('down')
        if (k === 'left' || k === 'right') this.held[k] = false
      }
      b.addEventListener('pointerdown', down)
      b.addEventListener('pointerup', up)
      b.addEventListener('pointercancel', up)
      b.addEventListener('lostpointercapture', up)
      b.addEventListener('contextmenu', (e) => e.preventDefault())
    }
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.code === 'Escape') {
      e.preventDefault()
      return this.opts.onClose()
    }
    const k = KEYS[e.code]
    if (!k) return
    e.preventDefault()
    e.stopPropagation()
    const down = e.type === 'keydown'
    if (k === 'left' || k === 'right') {
      this.held[k] = down
      if (down) this.tapped[k] = true
    } else if (down && !e.repeat) {
      if (k === 'a') this.pressA = true
      else this.pressB = true
    }
  }

  private loop = (now: number) => {
    const dt = this.last ? (now - this.last) / 1000 : 0
    this.last = now
    const input: Input = {
      left: this.held.left || this.tapped.left,
      right: this.held.right || this.tapped.right,
      start: this.pressA,
      pause: this.pressB,
    }
    this.pressA = this.pressB = false
    this.tapped = { left: false, right: false }
    for (const e of this.game.update(dt, input)) {
      if (e === 'hi') {
        try {
          localStorage.setItem(RECORD_KEY, String(this.game.hi))
        } catch {}
      }
      this.opts.onEvent(e, this.game)
    }
    draw(this.g, this.game)
    this.raf = requestAnimationFrame(this.loop)
  }

  open() {
    if (this.isOpen) return
    this.isOpen = true
    this.game.phase = this.game.phase === 'play' ? 'play' : 'title'
    this.game.clock = 0
    this.last = 0
    addEventListener('keydown', this.onKey, true)
    addEventListener('keyup', this.onKey, true)
    this.raf = requestAnimationFrame(this.loop)
  }

  close() {
    if (!this.isOpen) return
    this.isOpen = false
    // une partie en cours se met en pause, on la retrouve en revenant
    if (this.game.phase === 'play') this.game.paused = true
    this.held = { left: false, right: false }
    removeEventListener('keydown', this.onKey, true)
    removeEventListener('keyup', this.onKey, true)
    cancelAnimationFrame(this.raf)
  }
}
