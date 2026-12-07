import type { Project } from './projects'

// La tracklist est écrite en dur dans le HTML au build (voir vite.config.ts) :
// lisible sans JS, sans WebGL, et indexée par les moteurs de recherche.

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const list = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`

/** La fiche technique, en HTML échappé : sert à la pochette ouverte et à la tracklist. */
export function specsHtml(p: Project) {
  const { stack, content, hosting, tests, choices } = p.specs
  const rows = stack
    .map((g) => `<div class="spec-row"><dt>${esc(g.label)}</dt><dd>${g.items.map(esc).join(' · ')}</dd></div>`)
    .join('')
  return `<section class="spec"><h4>La stack</h4><dl>${rows}</dl></section>
        <section class="spec"><h4>Contenus &amp; back-office</h4>${list(content)}</section>
        <section class="spec"><h4>Hébergement</h4>${list(hosting)}</section>
        <section class="spec"><h4>Tests &amp; qualité</h4>${list(tests)}</section>
        <section class="spec"><h4>Les choix</h4>${list(choices)}</section>`
}

export function tracklistHtml(projects: Project[], email: string) {
  const rows = projects
    .map(
      (p) => `
      <li class="track" id="piste-${esc(p.slug)}">
        <span class="track-side">${esc(p.side)}</span>
        <div class="track-main">
          <h3 class="track-title">${esc(p.title)}</h3>
          <p class="track-pitch">${esc(p.pitch)}</p>
          <p class="track-meta">${esc(p.kind)} · ${esc(p.concept)} · ${esc(p.stack.join(' · '))}</p>
          <details class="track-specs">
            <summary>fiche technique</summary>
            <div class="specs">${specsHtml(p)}</div>
          </details>
        </div>
        <span class="track-year">${p.year}</span>
        <a class="track-link" href="${esc(p.url)}" target="_blank" rel="noopener">écouter ↗</a>
      </li>`,
    )
    .join('')
  return `<ol class="tracks">${rows}</ol>
      <p class="tracklist-contact">Un projet qui mérite un concept ? <a href="mailto:${esc(email)}">${esc(email)}</a></p>`
}
