import { describe, expect, it } from 'vitest'
import { CHECK_EVERY, MAX_SPEED, PLAYER_Z, Route, SEG, START_TIME, type Input } from '../../src/game/route'

const idle: Input = { left: false, right: false, a: false, b: false }
const gas: Input = { ...idle, a: true }

/** Une course lancée, sans trafic. */
function racing() {
  const g = new Route({ seed: 7 })
  g.update(0.016, { ...idle, pressA: true })
  g.curves.fill(0) // une route toute droite pour les tests
  return g
}
const run = (g: Route, s: number, input: Input) => {
  const ev = []
  for (let t = 0; t < s; t += 0.05) ev.push(...g.update(0.05, input))
  return ev
}

describe('Route 126', () => {
  it('commence sur le titre ; A lance la course, B montre le top 10', () => {
    const g = new Route({ seed: 1 })
    expect(g.phase).toBe('title')
    g.update(0.016, { ...idle, pressB: true })
    expect(g.phase).toBe('board')
    g.update(0.016, { ...idle, pressB: true })
    expect(g.phase).toBe('title')
    expect(g.update(0.016, { ...idle, pressA: true })).toEqual(['start'])
    expect(g.phase).toBe('play')
    expect(g.time).toBe(START_TIME)
    expect(g.speed).toBe(0)
  })

  it('A accélère jusqu’à la vitesse maximale, B freine, sans rien la voiture ralentit', () => {
    const g = racing()
    run(g, 6, gas)
    expect(g.speed).toBeCloseTo(MAX_SPEED, -2)
    expect(g.kmh).toBeGreaterThan(250)
    const v = g.speed
    run(g, 0.5, idle)
    expect(g.speed).toBeLessThan(v)
    run(g, 2, { ...idle, b: true })
    expect(g.speed).toBe(0)
    expect(g.score).toBe(Math.floor(g.position / 100))
  })

  it('on tourne ; hors de la route, on ralentit fort', () => {
    const g = racing()
    run(g, 4, gas)
    run(g, 1.5, { ...gas, left: true })
    expect(g.playerX).toBeLessThan(-1)
    expect(g.offroad).toBe(true)
    run(g, 2, gas)
    expect(g.speed).toBeLessThan(MAX_SPEED / 3)
  })

  it('dans un virage, la route pousse la voiture vers l’extérieur', () => {
    const g = racing()
    g.speed = MAX_SPEED
    g.curves.fill(5)
    run(g, 0.5, gas)
    expect(g.playerX).toBeLessThan(-0.2)
  })

  it('un contrôle passé redonne du temps', () => {
    const g = racing()
    g.position = (CHECK_EVERY - 1) * SEG
    g.speed = MAX_SPEED
    const t = g.time
    const ev = g.update(0.05, gas)
    expect(ev).toContain('check')
    expect(g.time).toBeGreaterThan(t + 5)
  })

  it('percuter une voiture par l’arrière fait perdre la vitesse', () => {
    const g = racing()
    g.speed = MAX_SPEED
    g.cars = [{ z: g.position + PLAYER_Z + SEG * 0.3, x: 0, speed: MAX_SPEED * 0.3, kind: 0 }]
    ;(g as any).traffic = function (this: Route, dt: number, ev: string[]) {
      // sans nouvelle voiture : on ne teste que le choc
      const me = this.position + PLAYER_Z
      for (const c of this.cars) {
        c.z += c.speed * dt
        if (this.flash <= 0 && Math.abs(c.z - me) < SEG * 0.7 && Math.abs(c.x - this.playerX) < 0.5 && this.speed > c.speed) {
          this.speed = c.speed * 0.5
          this.flash = 1.2
          ev.push('crash')
        }
      }
    }
    const ev = g.update(0.016, gas)
    expect(ev).toContain('crash')
    expect(g.speed).toBeLessThan(MAX_SPEED * 0.3)
  })

  it('le vrai trafic finit par provoquer un choc, et la voiture repart derrière', () => {
    const g = racing()
    g.speed = MAX_SPEED
    g.cars = [{ z: g.position + PLAYER_Z + SEG * 0.2, x: 0, speed: MAX_SPEED * 0.3, kind: 1 }]
    expect(g.update(0.016, gas)).toContain('crash')
    expect(g.position + PLAYER_Z).toBeLessThan(g.cars[0].z)
    expect(g.flash).toBeGreaterThan(0)
  })

  it('le chrono à zéro termine la course et garde le record', () => {
    const g = racing()
    run(g, 3, gas)
    g.time = 0.01
    const ev = g.update(0.05, gas)
    expect(ev).toEqual(expect.arrayContaining(['over', 'hi']))
    expect(g.phase).toBe('over')
    expect(g.hi).toBe(g.score)
    expect(g.elapsed).toBeGreaterThan(2.9)
  })

  it('un score au top 10 : on tape ses initiales, la course entre au tableau', () => {
    const g = racing()
    g.setBoard([{ name: 'AAA', score: 5, at: 1 }], true)
    run(g, 3, gas)
    g.time = 0.01
    g.update(0.05, gas)
    run(g, 1.1, idle)
    g.update(0.016, { ...idle, pressA: true })
    expect(g.phase).toBe('name')
    // P (15 crans à droite), A, B (1 cran)
    for (let i = 0; i < 15; i++) {
      g.update(0.016, { ...idle, right: true })
      g.update(0.016, idle)
    }
    g.update(0.016, { ...idle, pressA: true })
    g.update(0.016, { ...idle, pressA: true })
    g.update(0.016, { ...idle, right: true })
    expect(g.name).toBe('PAB')
    expect(g.update(0.016, { ...idle, pressA: true })).toContain('submit')
    expect(g.phase).toBe('board')
    expect(g.board[0].name).toBe('PAB')
    expect(g.myIndex).toBe(0)
  })

  it('B revient à la lettre précédente ; une flèche maintenue fait défiler', () => {
    const g = new Route({ seed: 2 })
    g.phase = 'name'
    g.update(0.016, { ...idle, pressA: true })
    expect(g.cursor).toBe(1)
    g.update(0.016, { ...idle, pressB: true })
    expect(g.cursor).toBe(0)
    for (let i = 0; i < 30; i++) g.update(0.05, { ...idle, left: true })
    expect(g.letters[0]).toBeLessThan(24) // A → Z → Y → … plusieurs crans
  })

  it('hors du top 10, A mène au tableau sans demander les initiales', () => {
    const g = racing()
    g.setBoard(Array.from({ length: 10 }, (_, i) => ({ name: 'BOB', score: 99999 - i, at: i })), true)
    g.position = 1000
    g.time = 0.01
    g.update(0.05, idle)
    run(g, 1.1, idle)
    g.update(0.016, { ...idle, pressA: true })
    expect(g.phase).toBe('board')
  })

  it('la route est la même pour la même graine, et elle tourne', () => {
    const a = new Route({ seed: 42 })
    const b = new Route({ seed: 42 })
    for (let n = 0; n < 2000; n += 97) expect(a.curve(n)).toBe(b.curve(n))
    expect(a.curves.slice(0, 2000).some((c) => Math.abs(c) > 2)).toBe(true)
  })
})
