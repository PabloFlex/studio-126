import { defineConfig } from 'vite'
import { PROJECTS, CONTACT } from './src/data/projects'

// La tracklist est écrite en dur dans le HTML au build :
// lisible sans JS, sans WebGL, et indexée par les moteurs de recherche.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function tracklistHtml() {
  const rows = PROJECTS.map(
    (p) => `
      <li class="track" id="piste-${p.slug}">
        <span class="track-side">${p.side}</span>
        <div class="track-main">
          <h3 class="track-title">${esc(p.title)}</h3>
          <p class="track-pitch">${esc(p.pitch)}</p>
          <p class="track-meta">${esc(p.kind)} · ${esc(p.concept)} · ${esc(p.stack.join(' · '))}</p>
        </div>
        <span class="track-year">${p.year}</span>
        <a class="track-link" href="${p.url}" target="_blank" rel="noopener">écouter ↗</a>
      </li>`,
  ).join('')
  return `<ol class="tracks">${rows}</ol>
      <p class="tracklist-contact">Un projet qui mérite un concept ? <a href="mailto:${CONTACT.email}">${CONTACT.email}</a></p>`
}

export default defineConfig({
  plugins: [
    {
      name: 'tracklist',
      transformIndexHtml: (html) => html.replace('<!--TRACKLIST-->', tracklistHtml()),
    },
  ],
})
