import { describe, expect, it } from 'vitest'
import { BugHunt, CAT_H, GROUND, ITEM, LIVES, ROUND, multiplier, rng, type Input } from '../../src/game/bughunt'

const idle: Input = { left: false, right: false, start: false }
const press: Input = { ...idle, start: true }

/** Une partie lancée, sans rien qui tombe pendant le test. */
function playing() {
  const g = new BugHunt({ seed: 1 })
  g.update(0.016, press)
  ;(g as any).spawnIn = 999
  return g
}
/** Pose un objet juste au-dessus de Moustache. */
function drop(g: BugHunt, kind: 'bug' | 'coffee' | 'err') {
  g.items.push({ kind, x: g.catX + 4, y: GROUND - CAT_H - ITEM + 3, vy: 60 })
}

describe('Bug Hunt', () => {
  it('commence sur l’écran titre, A lance la partie', () => {
    const g = new BugHunt({ seed: 1 })
    expect(g.phase).toBe('title')
    expect(g.update(0.016, idle)).toEqual([])
    expect(g.update(0.016, press)).toEqual(['start'])
    expect(g.phase).toBe('play')
    expect(g.lives).toBe(LIVES)
    expect(g.time).toBeCloseTo(ROUND, 0)
  })

  it('Moustache bouge et reste dans l’écran', () => {
    const g = playing()
    const x0 = g.catX
    g.update(0.1, { ...idle, right: true })
    expect(g.catX).toBeGreaterThan(x0)
    for (let i = 0; i < 100; i++) g.update(0.1, { ...idle, left: true })
    expect(g.catX).toBe(0)
  })

  it('un bug attrapé rapporte des points, et le combo les multiplie', () => {
    const g = playing()
    drop(g, 'bug')
    expect(g.update(0.016, idle)).toContain('catch')
    expect(g.score).toBe(10)
    for (let i = 0; i < 4; i++) {
      drop(g, 'bug')
      g.update(0.016, idle)
    }
    expect(g.combo).toBe(5)
    expect(multiplier(5)).toBe(2)
    expect(multiplier(100)).toBe(4)
    expect(g.score).toBe(10 * 4 + 20)
  })

  it('une erreur coûte un cœur et casse le combo ; plus de cœurs, game over', () => {
    const g = playing()
    drop(g, 'bug')
    g.update(0.016, idle)
    drop(g, 'err')
    expect(g.update(0.016, idle)).toContain('hurt')
    expect(g.lives).toBe(LIVES - 1)
    expect(g.combo).toBe(0)
    for (let i = 1; i < LIVES; i++) {
      drop(g, 'err')
      g.update(0.016, idle)
    }
    expect(g.phase).toBe('over')
  })

  it('le café redonne 5 secondes, sans dépasser la durée d’une partie', () => {
    const g = playing()
    g.time = 20
    drop(g, 'coffee')
    expect(g.update(0.016, idle)).toContain('coffee')
    expect(g.time).toBeCloseTo(25, 1)
    g.time = ROUND
    drop(g, 'coffee')
    g.update(0.016, idle)
    expect(g.time).toBeLessThanOrEqual(ROUND)
  })

  it('un bug raté casse le combo', () => {
    const g = playing()
    g.combo = 3
    g.items.push({ kind: 'bug', x: g.catX + 60 > 150 ? 0 : g.catX + 60, y: GROUND - 1, vy: 60 })
    expect(g.update(0.05, idle)).toContain('miss')
    expect(g.combo).toBe(0)
  })

  it('la nuit finit au bout du temps, et le record est gardé', () => {
    const g = new BugHunt({ seed: 2, hi: 5 })
    g.update(0.016, press)
    g.score = 120
    const events: string[] = []
    for (let i = 0; i < ROUND * 12 && g.phase === 'play'; i++) events.push(...g.update(0.1, idle))
    expect(g.phase).toBe('over')
    expect(events).toContain('over')
    expect(g.hi).toBeGreaterThanOrEqual(120)
    expect(g.newHi).toBe(true)
  })

  it('après un game over, on attend un peu avant de pouvoir relancer', () => {
    const g = playing()
    g.lives = 1
    drop(g, 'err')
    g.update(0.016, idle)
    expect(g.phase).toBe('over')
    expect(g.update(0.016, press)).toEqual([])
    for (let i = 0; i < 10; i++) g.update(0.1, idle)
    expect(g.update(0.016, press)).toEqual(['start'])
  })

  it('B met en pause : le temps ne passe plus', () => {
    const g = playing()
    g.update(0.016, { ...idle, pause: true })
    expect(g.paused).toBe(true)
    const t = g.time
    g.update(0.1, idle)
    expect(g.time).toBe(t)
    g.update(0.016, press)
    expect(g.paused).toBe(false)
  })

  it('les bugs tombent de plus en plus, et la partie est reproductible', () => {
    const run = () => {
      const g = new BugHunt({ seed: 42 })
      g.update(0.016, press)
      let spawned = 0
      for (let i = 0; i < 200; i++) {
        const before = g.items.length
        g.update(0.05, idle)
        if (g.items.length > before) spawned++
      }
      return spawned
    }
    expect(run()).toBeGreaterThan(5)
    expect(run()).toBe(run())
    const r = rng(7)
    expect(r()).toBe(rng(7)())
  })
})
