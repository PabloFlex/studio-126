import { LETTERS, TOP, insert, qualifies, type Entry } from './scores'

// Route 126 : la course de nuit de la Game Boy. Toute la règle du jeu, sans dessin ni clavier :
// on la fait tourner telle quelle dans les tests.
//
// La route est une suite de segments ; chacun a une courbure. La voiture avance (position),
// se déplace en travers (playerX : -1 et 1 = les bords de la route) et la courbe la pousse vers l'extérieur.

export const W = 160
export const H = 144
export const SEG = 200 // longueur d'un segment
export const DRAW = 56 // segments visibles devant
export const MAX_SPEED = 10000 // unités par seconde (50 segments/s)
export const START_TIME = 30
export const CHECK_EVERY = 420 // segments entre deux contrôles
export const PLAYER_Z = 840 // la voiture est un peu devant la caméra
export const CAR_HIT = 0.5 // écart (en largeur de route) en dessous duquel deux voitures se touchent

const ACCEL = MAX_SPEED / 3.2
const BRAKE = MAX_SPEED * 1.1
const COAST = MAX_SPEED / 6
const OFFROAD_MAX = MAX_SPEED / 4
const CENTRIFUGAL = 0.13

export type Phase = 'title' | 'play' | 'over' | 'name' | 'board'
export type GameEvent = 'start' | 'crash' | 'check' | 'over' | 'hi' | 'letter' | 'submit' | 'pause'

export interface Input {
  left: boolean
  right: boolean
  /** A maintenu : accélérer */
  a: boolean
  /** B maintenu : freiner */
  b: boolean
  /** appuis (un par appui) */
  pressA?: boolean
  pressB?: boolean
  pressStart?: boolean
}

export interface Car {
  z: number
  x: number
  speed: number
  kind: 0 | 1 // 0 : citadine, 1 : camionnette
}

/** Générateur pseudo-aléatoire à graine : la même graine donne la même route. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ease = (a: number, b: number, t: number) => a + (b - a) * (0.5 - Math.cos(t * Math.PI) / 2)

export class Route {
  phase: Phase = 'title'
  paused = false
  /** temps passé dans la phase en cours */
  clock = 0
  position = 0
  speed = 0
  playerX = 0
  time = START_TIME
  /** durée de la course (envoyée avec le score) */
  elapsed = 0
  score = 0
  hi: number
  newHi = false
  /** dernier contrôle passé : sert à afficher le bonus quelques instants */
  checkFlash = 0
  lastBonus = 0
  checks = 0
  /** après un choc, la voiture clignote */
  flash = 0
  cars: Car[] = []
  /** courbure de chaque segment (la route s'allonge au fur et à mesure) */
  curves: number[] = []
  /** le tableau des scores (fourni par la console) */
  board: Entry[] = []
  online = false
  /** place de la dernière course enregistrée dans le tableau */
  myIndex = -1
  /** les initiales en cours de saisie */
  letters = [0, 0, 0]
  cursor = 0
  /** décalage du ciel dans les virages (dessin) */
  skyDrift = 0

  private rand: () => number
  private steer = 0 // direction pressée à l'image précédente (saisie des initiales)
  private repeat = 0

  constructor(opts: { seed?: number; hi?: number; name?: string } = {}) {
    this.rand = rng(opts.seed ?? Date.now())
    this.hi = opts.hi ?? 0
    if (opts.name && /^[A-Z]{3}$/.test(opts.name)) this.letters = [...opts.name].map((c) => LETTERS.indexOf(c))
    this.extend(DRAW * 2)
  }

  get name() {
    return this.letters.map((i) => LETTERS[i]).join('')
  }
  get speedRatio() {
    return this.speed / MAX_SPEED
  }
  get offroad() {
    return Math.abs(this.playerX) > 1
  }
  /** la vitesse affichée au compteur */
  get kmh() {
    return Math.round(this.speedRatio * 260)
  }
  segment(n: number) {
    return Math.max(0, Math.floor(n))
  }
  curve(n: number) {
    this.extend(n + 1)
    return this.curves[n]
  }

  /** Ajoute des lignes droites et des virages jusqu'à avoir n segments. */
  private extend(n: number) {
    while (this.curves.length < n) {
      const r = this.rand
      const straight = 20 + Math.floor(r() * 50)
      for (let i = 0; i < straight; i++) this.curves.push(0)
      // le virage se resserre petit à petit avec la distance
      const hard = Math.min(1, this.curves.length / 4000)
      const c = (2 + r() * (2.5 + 3 * hard)) * (r() < 0.5 ? -1 : 1)
      const enter = 12 + Math.floor(r() * 10)
      const hold = 18 + Math.floor(r() * 40)
      for (let i = 0; i < enter; i++) this.curves.push(ease(0, c, i / enter))
      for (let i = 0; i < hold; i++) this.curves.push(c)
      for (let i = 0; i < enter; i++) this.curves.push(ease(c, 0, i / enter))
    }
  }

  /** Les initiales entrent-elles au tableau ? */
  get qualifies() {
    return qualifies(this.score, this.board)
  }

  setBoard(board: Entry[], online: boolean) {
    this.board = board.slice(0, TOP)
    this.online = online
  }

  private reset() {
    this.position = 0
    this.speed = 0
    this.playerX = 0
    this.time = START_TIME
    this.elapsed = 0
    this.score = 0
    this.newHi = false
    this.checks = 0
    this.checkFlash = 0
    this.flash = 0
    this.cars = []
    this.myIndex = -1
    this.paused = false
  }

  private go(phase: Phase) {
    this.phase = phase
    this.clock = 0
  }

  update(dt: number, input: Input): GameEvent[] {
    dt = Math.min(dt, 0.1) // un onglet resté en arrière-plan ne fait pas sauter la route
    this.clock += dt
    const ev: GameEvent[] = []
    const a = !!input.pressA || !!input.pressStart
    switch (this.phase) {
      case 'title':
        if (a) {
          this.reset()
          this.go('play')
          ev.push('start')
        } else if (input.pressB) this.go('board')
        // la route défile doucement derrière le titre
        this.position += MAX_SPEED * 0.25 * dt
        break
      case 'board':
        if (a) {
          this.reset()
          this.go('play')
          ev.push('start')
        } else if (input.pressB) this.go('title')
        this.position += MAX_SPEED * 0.25 * dt
        break
      case 'over':
        // un court délai : on ne saute pas l'écran en tenant A
        if (this.clock > 1 && (a || input.pressB)) this.go(this.qualifies ? 'name' : 'board')
        break
      case 'name':
        this.typeName(dt, input, ev)
        break
      case 'play':
        if (input.pressStart || (this.paused && input.pressA)) {
          this.paused = !this.paused
          ev.push('pause')
        }
        if (!this.paused) this.drive(dt, input, ev)
        break
    }
    return ev
  }

  private typeName(dt: number, input: Input, ev: GameEvent[]) {
    const dir = input.left ? -1 : input.right ? 1 : 0
    // une flèche maintenue fait défiler les lettres
    if (dir && (dir !== this.steer || (this.repeat -= dt) <= 0)) {
      this.letters[this.cursor] = (this.letters[this.cursor] + dir + 26) % 26
      this.repeat = dir !== this.steer ? 0.35 : 0.09
      ev.push('letter')
    }
    this.steer = dir
    if (input.pressA || input.pressStart) {
      if (this.cursor < 2) {
        this.cursor++
        ev.push('letter')
      } else {
        const r = insert(this.board, { name: this.name, score: this.score, at: Date.now() })
        this.board = r.board
        this.myIndex = r.index
        this.cursor = 0
        this.go('board')
        ev.push('submit')
      }
    } else if (input.pressB && this.cursor > 0) this.cursor--
  }

  private drive(dt: number, input: Input, ev: GameEvent[]) {
    const n = this.segment(this.position / SEG)
    const ratio = this.speedRatio
    // direction : plus on va vite, plus on tourne vite ; la courbe pousse vers l'extérieur
    const dx = dt * 2.2 * Math.max(ratio, 0.15)
    if (input.left) this.playerX -= dx
    if (input.right) this.playerX += dx
    this.playerX -= dx * ratio * this.curve(n + 4) * CENTRIFUGAL
    this.playerX = Math.max(-2.2, Math.min(2.2, this.playerX))

    if (input.b) this.speed -= BRAKE * dt
    else if (input.a) this.speed += ACCEL * dt * (1 - ratio * 0.35)
    else this.speed -= COAST * dt
    if (this.offroad && this.speed > OFFROAD_MAX) this.speed -= MAX_SPEED * 0.9 * dt
    this.speed = Math.max(0, Math.min(MAX_SPEED, this.speed))

    const before = this.segment(this.position / SEG)
    this.position += this.speed * dt
    this.extend(this.segment(this.position / SEG) + DRAW * 2)
    this.score = Math.floor(this.position / 100)
    this.elapsed += dt
    this.flash = Math.max(0, this.flash - dt)
    this.checkFlash = Math.max(0, this.checkFlash - dt)

    // contrôle passé : du temps en plus (un peu moins à chaque fois)
    const after = this.segment(this.position / SEG)
    if (Math.floor(after / CHECK_EVERY) > Math.floor(before / CHECK_EVERY)) {
      this.checks++
      this.lastBonus = Math.max(8, 18 - this.checks * 2)
      this.time += this.lastBonus
      this.checkFlash = 2
      ev.push('check')
    }

    this.traffic(dt, ev)

    this.time -= dt
    if (this.time <= 0) {
      this.time = 0
      this.paused = false
      if (this.score > this.hi) {
        this.hi = this.score
        this.newHi = true
      }
      this.go('over')
      ev.push('over')
      if (this.newHi) ev.push('hi')
    }
  }

  private traffic(dt: number, ev: GameEvent[]) {
    const r = this.rand
    // de plus en plus de monde sur la route au fil de la nuit
    const want = Math.min(9, 3 + Math.floor(this.position / SEG / 500))
    while (this.cars.length < want) {
      const z = this.position + SEG * (DRAW * (0.6 + r() * 0.4))
      // jamais deux voitures collées l'une à l'autre
      if (this.cars.some((c) => Math.abs(c.z - z) < SEG * 4)) break
      this.cars.push({
        z,
        x: [-0.55, 0, 0.55][Math.floor(r() * 3)],
        speed: MAX_SPEED * (0.22 + r() * 0.25),
        kind: r() < 0.3 ? 1 : 0,
      })
    }
    const me = this.position + PLAYER_Z
    for (const c of this.cars) {
      c.z += c.speed * dt
      if (this.flash <= 0 && Math.abs(c.z - me) < SEG * 0.7 && Math.abs(c.x - this.playerX) < CAR_HIT && this.speed > c.speed) {
        // choc par l'arrière : on repart derrière elle, beaucoup moins vite
        this.speed = c.speed * 0.5
        this.position = c.z - PLAYER_Z - SEG
        this.flash = 1.2
        ev.push('crash')
      }
    }
    // les voitures doublées sortent de la route, celles trop loin aussi
    this.cars = this.cars.filter((c) => c.z > this.position - SEG && c.z < this.position + SEG * DRAW * 1.2)
  }
}
