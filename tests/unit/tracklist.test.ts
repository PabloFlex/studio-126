import { describe, expect, it } from 'vitest'
import { PROJECTS, type Project } from '../../src/data/projects'
import { esc, tracklistHtml } from '../../src/data/tracklist'

describe('la tracklist (version sans 3D)', () => {
  const html = tracklistHtml(PROJECTS, 'bonjour@exemple.fr')

  it('liste chaque projet avec son ancre, son lien et son année', () => {
    expect(html.match(/<li class="track"/g)).toHaveLength(PROJECTS.length)
    for (const p of PROJECTS) {
      expect(html).toContain(`id="piste-${p.slug}"`)
      expect(html).toContain(`href="${p.url}"`)
      expect(html).toContain(String(p.year))
    }
  })

  it('garde l’ordre du mur', () => {
    const positions = PROJECTS.map((p) => html.indexOf(`piste-${p.slug}`))
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('met le mail de contact', () => {
    expect(html).toContain('href="mailto:bonjour@exemple.fr"')
  })

  it('échappe le texte (pas d’injection HTML depuis les données)', () => {
    const evil = { ...PROJECTS[0], title: '<img src=x onerror=alert(1)>', pitch: 'Tom & "Jerry"' } satisfies Project
    const out = tracklistHtml([evil], 'a@b.fr')
    expect(out).not.toContain('<img')
    expect(out).toContain('&lt;img')
    expect(out).toContain('Tom &amp; &quot;Jerry&quot;')
  })
})

it('esc échappe les caractères spéciaux', () => {
  expect(esc(`<a href="x">&</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
})
