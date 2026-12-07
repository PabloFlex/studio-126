import { describe, expect, it } from 'vitest'
import { CONTACT, PROJECTS } from '../../src/data/projects'
import { COVER_SLUGS } from '../../src/scene/textures'

// Le mur aux vinyles a 6 emplacements (2 rangées de 3).
const WALL_SLOTS = 6

describe('les pistes', () => {
  it('tiennent sur le mur', () => {
    expect(PROJECTS.length).toBeGreaterThan(0)
    expect(PROJECTS.length).toBeLessThanOrEqual(WALL_SLOTS)
  })

  it('ont des slugs et des faces uniques', () => {
    const slugs = PROJECTS.map((p) => p.slug)
    const sides = PROJECTS.map((p) => p.side)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(new Set(sides).size).toBe(sides.length)
  })

  it.each(PROJECTS.map((p) => [p.slug, p] as const))('%s est complète', (_, p) => {
    expect(p.slug).toMatch(/^[a-z0-9-]+$/)
    expect(p.side).toMatch(/^[AB]\d$/)
    expect(p.title.trim()).not.toBe('')
    expect(p.pitch.length).toBeGreaterThan(20)
    expect(p.highlights.length).toBeGreaterThan(0)
    expect(p.stack.length).toBeGreaterThan(0)
    expect(p.year).toBeGreaterThanOrEqual(2020)
    expect(new URL(p.url).protocol).toBe('https:')
    for (const c of Object.values(p.colors)) expect(c).toMatch(/^#[0-9a-f]{6}$/i)
    expect(['sine', 'square', 'sawtooth', 'triangle']).toContain(p.jingle.wave)
    expect(p.jingle.notes.length).toBeGreaterThan(0)
  })

  it.each(PROJECTS.map((p) => [p.slug, p] as const))('%s a une fiche technique complète', (_, p) => {
    const { stack, content, hosting, tests, choices } = p.specs
    expect(stack.length).toBeGreaterThan(0)
    for (const g of stack) {
      expect(g.label.trim()).not.toBe('')
      expect(g.items.length).toBeGreaterThan(0)
    }
    for (const part of [content, hosting, tests, choices]) {
      expect(part.length).toBeGreaterThan(0)
      for (const line of part) expect(line.trim().length).toBeGreaterThan(3)
    }
    // l'hébergement est nommé, et la ligne tests ne reste jamais vide de sens
    expect(hosting.join(' ')).toMatch(/Vercel/)
  })

  it('ont chacune une pochette dessinée', () => {
    for (const p of PROJECTS) expect(COVER_SLUGS).toContain(p.slug)
  })
})

it('le contact a une adresse mail valide', () => {
  expect(CONTACT.email).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i)
  expect(new URL(CONTACT.github).hostname).toBe('github.com')
})
