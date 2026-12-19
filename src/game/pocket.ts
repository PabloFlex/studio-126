import { draw } from './render'
import { Route, type GameEvent } from './route'
import { rank, type Entry } from './scores'

// La console à l'écran : la boucle du jeu, les boutons (clavier et tactile), le record,
// et le tableau des scores partagé (/api/scores). Sans connexion, le tableau reste dans le navigateur.

const RECORD_KEY = '126-route-record'
const NAME_KEY = '126-route-initiales'
const LOCAL_BOARD = '126-route-top'
const API = '/api/scores'

const load = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {}
}

type Key = 'left' | 'right' | 'a' | 'b' | 'start'
const KEYS: Record<string, Key> = {
  ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'a', Space: 'a', KeyX: 'a', KeyK: 'a',
  ArrowDown: 'b', KeyZ: 'b', KeyW: 'b', KeyJ: 'b', KeyS: 'b',
  Enter: 'start', KeyP: 'start',
}
type Held = Record<'left' | 'right' | 'a' | 'b', boolean>
const none = (): Held => ({ left: false, right: false, a: false, b: false })

export class Pocket {
  game: Route
  isOpen = false
  private g: CanvasRenderingContext2D
  private held = none()
  /** appuyé depuis la dernière image : un appui très bref compte quand même, même sur un appareil lent */
  private tapped = none()
  /** appuis en attente : deux appuis rapides dans la même image comptent pour deux (un par image) */
  private press = { a: 0, b: 0, start: 0 }
  private raf = 0
  private last = 0
  private loaded = 0

  constructor(
    public root: HTMLElement,
    private opts: { onEvent(e: GameEvent, game: Route): void; onClose(): void; onFrame?(game: Route): void },
  ) {
    this.game = new Route({ hi: Number(load(RECORD_KEY)) || 0, name: load(NAME_KEY) ?? undefined })
    this.game.setBoard(this.localBoard(), false)
    const canvas = root.querySelector('canvas')!
    this.g = canvas.getContext('2d', { willReadFrequently: true })!
    // boutons tactiles et souris
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-k]')) {
      const k = b.dataset.k as Key
      const down = (e: PointerEvent) => {
        e.preventDefault()
        try {
          b.setPointerCapture(e.pointerId) // le doigt peut glisser, le bouton reste appuyé
        } catch {}
        b.classList.add('down')
        this.key(k, true, false)
        if ('vibrate' in navigator && matchMedia('(pointer: coarse)').matches) navigator.vibrate(8)
      }
      const up = () => {
        b.classList.remove('down')
        this.key(k, false, false)
      }
      b.addEventListener('pointerdown', down)
      b.addEventListener('pointerup', up)
      b.addEventListener('pointercancel', up)
      b.addEventListener('lostpointercapture', up)
      b.addEventListener('contextmenu', (e) => e.preventDefault())
    }
  }

  private key(k: Key, down: boolean, repeat: boolean) {
    if (k === 'start') {
      if (down && !repeat) this.press.start++
      return
    }
    this.held[k] = down
    if (down) this.tapped[k] = true
    if (down && !repeat && (k === 'a' || k === 'b')) this.press[k]++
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
    this.key(k, e.type === 'keydown', e.repeat)
  }

  private loop = (now: number) => {
    const dt = this.last ? (now - this.last) / 1000 : 0
    this.last = now
    const h = this.held
    const t = this.tapped
    const events = this.game.update(dt, {
      left: h.left || t.left,
      right: h.right || t.right,
      a: h.a || t.a,
      b: h.b || t.b,
      pressA: this.press.a > 0,
      pressB: this.press.b > 0,
      pressStart: this.press.start > 0,
    })
    const p = this.press
    p.a = Math.max(0, p.a - 1)
    p.b = Math.max(0, p.b - 1)
    p.start = Math.max(0, p.start - 1)
    this.tapped = none()
    for (const e of events) {
      if (e === 'hi') save(RECORD_KEY, String(this.game.hi))
      if (e === 'over') this.refresh() // le tableau à jour pour savoir si on y entre
      if (e === 'submit') this.submit()
      this.opts.onEvent(e, this.game)
    }
    this.opts.onFrame?.(this.game)
    draw(this.g, this.game)
    this.raf = requestAnimationFrame(this.loop)
  }

  // ——— le tableau des scores ———

  private localBoard(): Entry[] {
    try {
      const v = JSON.parse(load(LOCAL_BOARD) ?? '[]')
      return Array.isArray(v) ? rank(v.filter((e) => e && typeof e.score === 'number' && /^[A-Z]{3}$/.test(e.name))) : []
    } catch {
      return []
    }
  }

  /** Récupère le tableau partagé ; sans réseau, on garde celui du navigateur. */
  async refresh() {
    try {
      const r = await fetch(API, { headers: { accept: 'application/json' } })
      if (!r.ok) throw new Error(String(r.status))
      const data = (await r.json()) as { scores: Entry[] }
      // pendant la saisie des initiales, on ne bouscule pas le tableau
      if (this.game.phase !== 'board' || this.game.myIndex < 0) this.game.setBoard(data.scores, true)
      this.loaded = Date.now()
    } catch {
      this.game.setBoard(this.localBoard(), false)
    }
  }

  private async submit() {
    const game = this.game
    const entry = game.board[game.myIndex]
    if (!entry) return
    save(NAME_KEY, game.name)
    save(LOCAL_BOARD, JSON.stringify(rank([...this.localBoard(), entry])))
    if (!game.online) return
    try {
      const r = await fetch(API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: entry.name, score: entry.score, duration: Math.ceil(game.elapsed) }),
      })
      const data = (await r.json()) as { scores?: Entry[]; error?: string }
      if (!r.ok || !data.scores) throw new Error(data.error ?? String(r.status))
      // le tableau du serveur fait foi ; on y retrouve notre course
      const mine = data.scores.findIndex((e) => e.name === entry.name && e.score === entry.score)
      game.setBoard(data.scores, true)
      game.myIndex = mine
    } catch {
      game.online = false
    }
  }

  open() {
    if (this.isOpen) return
    this.isOpen = true
    if (this.game.phase !== 'play') {
      this.game.phase = 'title'
      this.game.myIndex = -1
    }
    this.game.clock = 0
    this.last = 0
    if (Date.now() - this.loaded > 30_000) this.refresh()
    addEventListener('keydown', this.onKey, true)
    addEventListener('keyup', this.onKey, true)
    this.raf = requestAnimationFrame(this.loop)
  }

  close() {
    if (!this.isOpen) return
    this.isOpen = false
    // une course en cours se met en pause, on la retrouve en revenant
    if (this.game.phase === 'play') this.game.paused = true
    this.held = none()
    this.press = { a: 0, b: 0, start: 0 }
    removeEventListener('keydown', this.onKey, true)
    removeEventListener('keyup', this.onKey, true)
    cancelAnimationFrame(this.raf)
  }
}
