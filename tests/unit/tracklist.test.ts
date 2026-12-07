import { describe, expect, it } from 'vitest'
import { PROJECTS, type Project } from '../../src/data/projects'
import { esc, specsHtml, tracklistHtml } from '../../src/data/tracklist'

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

  it('donne la fiche technique de chaque projet, repliée', () => {
    expect(html.match(/<details class="track-specs">/g)).toHaveLength(PROJECTS.length)
    for (const p of PROJECTS) expect(html).toContain(esc(p.specs.tests[0]))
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

describe('la fiche technique', () => {
  it('a ses cinq rubriques et toute la stack', () => {
    const p = PROJECTS[0]
    const out = specsHtml(p)
    for (const h of ['La stack', 'Contenus &amp; back-office', 'Hébergement', 'Tests &amp; qualité', 'Les choix'])
      expect(out).toContain(`<h4>${h}</h4>`)
    expect(out.match(/<div class="spec-row">/g)).toHaveLength(p.specs.stack.length)
  })

  it('échappe les données', () => {
    const p = PROJECTS[0]
    const evil = { ...p, specs: { ...p.specs, choices: ['<script>x</script>'] } } satisfies Project
    expect(specsHtml(evil)).not.toContain('<script>')
  })
})

it('esc échappe les caractères spéciaux', () => {
  expect(esc(`<a href="x">&</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
})
