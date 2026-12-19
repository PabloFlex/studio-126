import { describe, expect, it } from 'vitest'
import { MAX_RATE, TOP, check, insert, parsePath, pathFor, qualifies, rank } from '../../src/game/scores'

describe('tableau des scores', () => {
  it('accepte trois lettres et un score possible', () => {
    expect(check({ name: 'pab', score: 1200, duration: 40 })).toEqual({ ok: true, name: 'PAB', score: 1200 })
  })

  it('refuse le reste', () => {
    const bad = [
      null,
      'x',
      { name: 'AB', score: 10, duration: 10 },
      { name: 'A1C', score: 10, duration: 10 },
      { name: 'ABCD', score: 10, duration: 10 },
      { name: 'ABC', score: -1, duration: 10 },
      { name: 'ABC', score: 1.5, duration: 10 },
      { name: 'ABC', score: '10', duration: 10 },
      { name: 'ABC', score: 10 },
      { name: 'ABC', score: 10, duration: 0 },
      { name: 'ABC', score: 10, duration: 99999 },
      { name: 'ABC', score: 30 * MAX_RATE + 51, duration: 30 }, // trop rapide pour être vrai
      { name: 'NTM', score: 10, duration: 10 },
    ]
    for (const b of bad) expect(check(b).ok, JSON.stringify(b)).toBe(false)
  })

  it('le nom du fichier porte la course, et se relit', () => {
    const e = { name: 'PAB', score: 4321, at: 1797713242459 }
    const p = pathFor(e, 'k3x9a')
    expect(p).toBe('scores/PAB-4321-1797713242459-k3x9a')
    expect(parsePath(p)).toEqual(e)
    expect(parsePath('scores/../etc')).toBeNull()
    expect(parsePath('scores/pab-1-1797713242459-a')).toBeNull()
  })

  it('classe du meilleur au moins bon ; à égalité, le premier arrivé devant', () => {
    const r = rank([
      { name: 'BBB', score: 10, at: 2 },
      { name: 'AAA', score: 10, at: 1 },
      { name: 'CCC', score: 30, at: 3 },
    ])
    expect(r.map((e) => e.name)).toEqual(['CCC', 'AAA', 'BBB'])
    expect(rank(Array.from({ length: 30 }, (_, i) => ({ name: 'AAA', score: i, at: i }))).length).toBe(TOP)
  })

  it('sait si un score entre au tableau, et à quelle place', () => {
    const full = Array.from({ length: TOP }, (_, i) => ({ name: 'AAA', score: 100 - i, at: i }))
    expect(qualifies(50, full)).toBe(false)
    expect(qualifies(91, full)).toBe(false) // égalité avec le 10e : il était là avant
    expect(qualifies(92, full)).toBe(true)
    expect(qualifies(1, [])).toBe(true)
    expect(qualifies(0, [])).toBe(false)
    const r = insert(full, { name: 'NEW', score: 99.5, at: 99 })
    expect(r.index).toBe(1)
    expect(r.board.length).toBe(TOP)
  })
})
