// Bug Hunt : le mini-jeu de la Game Boy du Studio 126.
// Il est tard, des bugs tombent du code. Moustache les attrape au vol.
// Le café redonne du temps, les erreurs (ERR) coûtent un cœur.
// Logique pure ici (aucun DOM) : l'affichage est dans render.ts, les tests dans tests/unit.

export const W = 160
export const H = 144
export const GROUND = 128 // haut du bureau, là où Moustache est assis
export const CAT_W = 16
export const CAT_H = 12
export const ITEM = 8
export const ROUND = 45 // secondes par partie
export const LIVES = 3
const CAT_SPEED = 96 // px/s

export type ItemKind = 'bug' | 'coffee' | 'err'
export interface Item {
  kind: ItemKind
  x: number
  y: number
  vy: number
}
export interface Input {
  left: boolean
  right: boolean
  /** A ou Start : vrai seulement au moment de l'appui. */
  start: boolean
  /** B : met en pause ou reprend (vrai au moment de l'appui). */
  pause?: boolean
}
export type GameEvent = 'start' | 'catch' | 'combo' | 'coffee' | 'hurt' | 'miss' | 'over' | 'hi'
export type Phase = 'title' | 'play' | 'over'

/** Un petit générateur pseudo-aléatoire reproductible (mulberry32). */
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

/** Le multiplicateur : ×1, puis +1 tous les 5 bugs attrapés d'affilée, jusqu'à ×4. */
export const multiplier = (combo: number) => Math.min(4, 1 + Math.floor(combo / 5))

export class BugHunt {
  phase: Phase = 'title'
  score = 0
  hi: number
  lives = LIVES
  time = ROUND
  combo = 0
  catX = (W - CAT_W) / 2
  items: Item[] = []
  /** Temps écoulé dans la partie (sert à la difficulté). */
  elapsed = 0
  /** Temps passé dans la phase en cours (animations, délai avant de rejouer). */
  clock = 0
  /** Clignotement après un coup ou une prise. */
  flash = 0
  newHi = false
  paused = false
  private spawnIn = 0.6
  private random: () => number

  constructor(opts: { hi?: number; seed?: number } = {}) {
    this.hi = opts.hi ?? 0
    this.random = rng(opts.seed ?? Date.now())
  }

  /** Difficulté de 0 à 1 au fil de la partie. */
  get level() {
    return Math.min(1, this.elapsed / ROUND)
  }

  begin() {
    this.phase = 'play'
    this.score = 0
    this.lives = LIVES
    this.time = ROUND
    this.combo = 0
    this.items = []
    this.elapsed = 0
    this.clock = 0
    this.flash = 0
    this.newHi = false
    this.paused = false
    this.catX = (W - CAT_W) / 2
    this.spawnIn = 0.6
  }

  private end(events: GameEvent[]) {
    this.phase = 'over'
    this.clock = 0
    this.items = []
    events.push('over')
    if (this.score > this.hi) {
      this.hi = this.score
      this.newHi = true
      events.push('hi')
    }
  }

  private spawn() {
    const r = this.random()
    // plus la partie avance, plus il y a d'erreurs ; le café reste rare
    const errChance = 0.12 + this.level * 0.18
    const kind: ItemKind = r < 0.08 ? 'coffee' : r < 0.08 + errChance ? 'err' : 'bug'
    const x = 4 + Math.floor(this.random() * (W - ITEM - 8))
    const vy = 34 + this.level * 52 + this.random() * 14
    this.items.push({ kind, x, y: 14, vy })
  }

  /** Avance le jeu de dt secondes. Renvoie ce qui s'est passé (pour les sons). */
  update(dt: number, input: Input): GameEvent[] {
    const events: GameEvent[] = []
    dt = Math.min(dt, 0.1) // un onglet qui revient ne fait pas sauter la partie
    if (this.phase === 'play' && (input.pause || (this.paused && input.start))) {
      this.paused = !this.paused
      return events
    }
    if (this.paused) return events
    this.clock += dt
    this.flash = Math.max(0, this.flash - dt)

    if (this.phase !== 'play') {
      // après un game over, on laisse lire le score avant de pouvoir relancer
      if (input.start && (this.phase === 'title' || this.clock > 0.8)) {
        this.begin()
        events.push('start')
      }
      return events
    }

    this.elapsed += dt
    this.time = Math.max(0, this.time - dt)

    // Moustache
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    this.catX = Math.max(0, Math.min(W - CAT_W, this.catX + dir * CAT_SPEED * dt))

    // les bugs tombent du code
    this.spawnIn -= dt
    if (this.spawnIn <= 0) {
      this.spawn()
      this.spawnIn = 0.95 - this.level * 0.55 + this.random() * 0.25
    }

    const catTop = GROUND - CAT_H
    const kept: Item[] = []
    for (const it of this.items) {
      it.y += it.vy * dt
      const touches = it.y + ITEM >= catTop + 2 && it.y <= catTop + 6 && it.x + ITEM > this.catX + 1 && it.x < this.catX + CAT_W - 1
      if (touches) {
        if (it.kind === 'bug') {
          this.combo += 1
          this.score += 10 * multiplier(this.combo)
          events.push(this.combo % 5 === 0 && multiplier(this.combo) <= 4 ? 'combo' : 'catch')
        } else if (it.kind === 'coffee') {
          this.time = Math.min(ROUND, this.time + 5)
          events.push('coffee')
        } else {
          this.lives -= 1
          this.combo = 0
          this.flash = 0.5
          events.push('hurt')
        }
        continue
      }
      if (it.y > GROUND) {
        if (it.kind === 'bug') {
          this.combo = 0
          events.push('miss')
        }
        continue
      }
      kept.push(it)
    }
    this.items = kept

    if (this.lives <= 0 || this.time <= 0) this.end(events)
    return events
  }
}
