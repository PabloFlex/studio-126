import type { Project } from './projects'

// La tracklist est écrite en dur dans le HTML au build (voir vite.config.ts) :
// lisible sans JS, sans WebGL, et indexée par les moteurs de recherche.

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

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
        </div>
        <span class="track-year">${p.year}</span>
        <a class="track-link" href="${esc(p.url)}" target="_blank" rel="noopener">écouter ↗</a>
      </li>`,
    )
    .join('')
  return `<ol class="tracks">${rows}</ol>
      <p class="tracklist-contact">Un projet qui mérite un concept ? <a href="mailto:${esc(email)}">${esc(email)}</a></p>`
}
