import * as THREE from 'three'
import type { Project } from '../data/projects'

// Tout ce qui est imprimé, dessiné ou affiché dans la pièce est peint ici, en canvas.
// Pas d'image externe : les posters sont des créations originales dans l'esprit de la vraie pièce.

type Ctx = CanvasRenderingContext2D

export function canvas(w: number, h: number, draw: (g: Ctx, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const rand = mulberry(126)
function mulberry(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function wrap(g: Ctx, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ')
  let line = ''
  for (const w of words) {
    const test = line ? line + ' ' + w : w
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y)
      line = w
      y += lh
    } else line = test
  }
  g.fillText(line, x, y)
  return y
}

function grain(g: Ctx, w: number, h: number, alpha = 0.06) {
  const img = g.getImageData(0, 0, w, h)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 255 * alpha
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  g.putImageData(img, 0, 0)
}

// ---------- Pochettes ----------
export function coverTexture(p: Project) {
  return canvas(512, 512, (g, w, h) => {
    const draw = COVERS[p.slug] ?? COVERS.blank
    draw(g, w, h, p)
    grain(g, w, h, 0.05)
    // usure des coins
    g.strokeStyle = 'rgba(255,255,255,.12)'
    g.lineWidth = 3
    g.strokeRect(1.5, 1.5, w - 3, h - 3)
  })
}

export function blankCoverTexture() {
  return canvas(512, 512, (g, w, h) => {
    COVERS.blank(g, w, h, null)
    grain(g, w, h, 0.04)
  })
}

const COVERS: Record<string, (g: Ctx, w: number, h: number, p: Project | null) => void> = {
  daphne(g, w, h) {
    const grd = g.createRadialGradient(w * 0.45, h * 0.4, 20, w / 2, h / 2, w * 0.75)
    grd.addColorStop(0, '#a3262d')
    grd.addColorStop(1, '#4a070c')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#c9a24a'
    g.lineWidth = 4
    g.strokeRect(28, 28, w - 56, h - 56)
    g.lineWidth = 1.5
    g.strokeRect(40, 40, w - 80, h - 80)
    // sceau de cire
    g.fillStyle = '#7a0f16'
    g.beginPath()
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const r = 62 + (i % 2 ? 6 : 0) + rand() * 4
      g.lineTo(w / 2 + Math.cos(a) * r, h * 0.56 + Math.sin(a) * r)
    }
    g.fill()
    g.fillStyle = '#9e1a22'
    g.beginPath()
    g.arc(w / 2, h * 0.56, 46, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#e3c27a'
    g.font = 'italic 64px "Instrument Serif"'
    g.textAlign = 'center'
    g.fillText('D', w / 2, h * 0.56 + 22)
    g.fillStyle = '#f4ead6'
    g.font = 'italic 44px "Instrument Serif"'
    g.fillText('Les Chroniques', w / 2, 118)
    g.font = '36px "Instrument Serif"'
    g.fillText('de Daphné', w / 2, 160)
    g.font = '15px "IBM Plex Mono"'
    g.fillStyle = '#c9a24a'
    g.fillText('— VOL. I —', w / 2, h - 70)
  },
  'olivier-ometz'(g, w, h) {
    g.fillStyle = '#f6f0e6'
    g.fillRect(0, 0, w, h)
    // lignes de niveau
    g.strokeStyle = '#e07a35'
    for (let k = 0; k < 14; k++) {
      g.lineWidth = k % 4 === 0 ? 2.2 : 1
      g.beginPath()
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2
        const r = 20 + k * 17 + Math.sin(a * 3 + k * 0.4) * 9 + Math.cos(a * 5 - k) * 5
        g.lineTo(w * 0.62 + Math.cos(a) * r, h * 0.62 + Math.sin(a) * r * 0.8)
      }
      g.closePath()
      g.stroke()
    }
    // boussole
    g.save()
    g.translate(96, 110)
    g.strokeStyle = '#2b211a'
    g.lineWidth = 2
    g.beginPath()
    g.arc(0, 0, 40, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = '#e07a35'
    g.beginPath()
    g.moveTo(0, -34)
    g.lineTo(8, 0)
    g.lineTo(-8, 0)
    g.fill()
    g.fillStyle = '#2b211a'
    g.beginPath()
    g.moveTo(0, 34)
    g.lineTo(8, 0)
    g.lineTo(-8, 0)
    g.fill()
    g.restore()
    g.fillStyle = '#2b211a'
    g.font = '58px "Instrument Serif"'
    g.fillText('Olivier', 40, h - 112)
    g.font = 'italic 58px "Instrument Serif"'
    g.fillStyle = '#e07a35'
    g.fillText('Ometz', 40, h - 62)
    g.font = '14px "IBM Plex Mono"'
    g.fillStyle = '#74604f'
    g.fillText('EXPÉDITIONS · 69°N', 42, h - 32)
  },
  'back-to-black'(g, w, h) {
    g.fillStyle = '#fffaf1'
    g.fillRect(0, 0, w, h)
    // trame BD
    g.fillStyle = '#e9b949'
    for (let y = 0; y < h; y += 14)
      for (let x = (y / 14) % 2 ? 7 : 0; x < w; x += 14) {
        const r = 2 + 4.5 * (1 - y / h)
        g.beginPath()
        g.arc(x, y, r, 0, Math.PI * 2)
        g.fill()
      }
    // vinyle qui sort
    g.fillStyle = '#1a1614'
    g.beginPath()
    g.arc(w * 0.66, h * 0.5, 150, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#3a322e'
    for (let r = 60; r < 148; r += 8) {
      g.beginPath()
      g.arc(w * 0.66, h * 0.5, r, 0, Math.PI * 2)
      g.stroke()
    }
    g.fillStyle = '#e2763a'
    g.beginPath()
    g.arc(w * 0.66, h * 0.5, 44, 0, Math.PI * 2)
    g.fill()
    // pochette (contour BD épais)
    g.fillStyle = '#2f7f7a'
    g.fillRect(30, 90, 250, 330)
    g.strokeStyle = '#2a2420'
    g.lineWidth = 8
    g.strokeRect(30, 90, 250, 330)
    g.fillStyle = '#fffaf1'
    g.font = '46px Shrikhand'
    g.fillText('Back To', 46, 180)
    g.fillText('Black', 46, 236)
    g.font = '15px "IBM Plex Mono"'
    g.fillText('SHOP · OBI · RARE', 48, 396)
  },
  'lucie-krausch'(g, w, h) {
    g.fillStyle = '#f3f3f0'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(17,23,112,.15)'
    g.lineWidth = 1
    for (let x = 0; x < w; x += 16) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, h)
      g.stroke()
    }
    for (let y = 0; y < h; y += 16) {
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(w, y)
      g.stroke()
    }
    // plan
    g.strokeStyle = '#111770'
    g.lineWidth = 5
    g.strokeRect(70, 90, 370, 250)
    g.beginPath()
    g.moveTo(250, 90)
    g.lineTo(250, 230)
    g.moveTo(70, 230)
    g.lineTo(190, 230)
    g.moveTo(320, 230)
    g.lineTo(440, 230)
    g.stroke()
    g.lineWidth = 1.5
    g.beginPath()
    g.arc(190, 230, 60, -Math.PI / 2, 0)
    g.stroke()
    g.fillStyle = '#111770'
    g.font = '13px "IBM Plex Mono"'
    g.fillText('SÉJOUR · 32 m²', 280, 170)
    g.fillText('CHAMBRE', 100, 290)
    g.font = '44px "Instrument Serif"'
    g.fillText('Lucie Krausch', 70, 420)
    g.font = '13px "IBM Plex Mono"'
    g.fillText('ARCHITECTURE D’INTÉRIEUR · SCÉNO', 72, 450)
  },
  millie(g, w, h) {
    const grd = g.createLinearGradient(0, 0, 0, h)
    grd.addColorStop(0, '#2c1535')
    grd.addColorStop(1, '#090113')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(${200 + rand() * 55},${160 + rand() * 80},255,${0.3 + rand() * 0.7})`
      const s = rand() * 2.4
      g.fillRect(rand() * w, rand() * h, s, s)
    }
    // étoile
    g.save()
    g.translate(w / 2, h * 0.42)
    g.fillStyle = '#c28de2'
    g.shadowColor = '#c28de2'
    g.shadowBlur = 30
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 26 : 78
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    g.fill()
    g.restore()
    g.fillStyle = '#fbf4ff'
    g.textAlign = 'center'
    g.font = 'italic 50px "Instrument Serif"'
    g.fillText('Millie’s', w / 2, h * 0.72)
    g.font = '30px "Instrument Serif"'
    g.fillText('Magic World', w / 2, h * 0.8)
  },
  blank(g, w, h) {
    g.fillStyle = '#f1e8f7'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(36,26,46,.25)'
    g.setLineDash([10, 10])
    g.lineWidth = 3
    g.strokeRect(40, 40, w - 80, h - 80)
    g.setLineDash([])
    g.fillStyle = '#2a2130'
    g.textAlign = 'center'
    g.font = '64px Caveat'
    g.fillText('ta pochette', w / 2, h * 0.45)
    g.fillText('ici ?', w / 2, h * 0.58)
    g.fillStyle = '#e07a35'
    g.font = '40px Caveat'
    g.fillText('→ écris-moi', w / 2, h * 0.74)
  },
}

/** Les projets qui ont une pochette dessinée (les autres reçoivent la pochette vide). */
export const COVER_SLUGS = Object.keys(COVERS).filter((k) => k !== 'blank')

// ---------- Posters ----------
export function posterUfo() {
  return canvas(360, 520, (g, w, h) => {
    g.fillStyle = '#4f7f80'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#e8dcc0'
    g.fillRect(14, 14, w - 28, h - 28)
    g.fillStyle = '#4f7f80'
    g.fillRect(24, 24, w - 48, h - 48)
    g.fillStyle = '#e8dcc0'
    g.textAlign = 'center'
    g.font = 'bold 64px Shrikhand'
    g.fillText('OVNI', w / 2, 104)
    g.font = '700 13px Montserrat'
    g.fillText('SPACE · TRAVEL', w / 2, 132)
    // soucoupe + faisceau
    g.fillStyle = 'rgba(232,220,192,.25)'
    g.beginPath()
    g.moveTo(w / 2 - 24, 218)
    g.lineTo(w / 2 + 24, 218)
    g.lineTo(w / 2 + 90, 390)
    g.lineTo(w / 2 - 90, 390)
    g.fill()
    g.fillStyle = '#e8dcc0'
    g.beginPath()
    g.ellipse(w / 2, 205, 96, 20, 0, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.ellipse(w / 2, 190, 40, 30, 0, Math.PI, 0)
    g.fill()
    // ville
    g.fillStyle = '#2d4a4b'
    for (let x = 30; x < w - 30; x += 22) g.fillRect(x, 390 - rand() * 50, 18, 60)
    g.fillStyle = '#e8dcc0'
    g.font = 'bold 52px Shrikhand'
    g.fillText('126', w / 2, h - 50)
  })
}

export function posterMartians() {
  return canvas(360, 520, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h)
    grd.addColorStop(0, '#f2a05a')
    grd.addColorStop(1, '#b83a22')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#5c1a10'
    g.textAlign = 'center'
    g.font = 'bold 46px Shrikhand'
    g.fillText('MARTIENS', w / 2, 70)
    // montagnes
    g.beginPath()
    g.moveTo(0, h - 120)
    for (let x = 0; x <= w; x += 30) g.lineTo(x, h - 150 - rand() * 90)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.fill()
    g.fillStyle = '#ffe2b8'
    g.beginPath()
    g.ellipse(w / 2, 200, 110, 24, 0, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.ellipse(w / 2, 184, 46, 34, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = 'rgba(255,226,184,.3)'
    g.beginPath()
    g.moveTo(w / 2 - 30, 220)
    g.lineTo(w / 2 + 30, 220)
    g.lineTo(w / 2 + 110, h - 130)
    g.lineTo(w / 2 - 110, h - 130)
    g.fill()
    g.fillStyle = '#ffe2b8'
    g.font = 'bold 38px Shrikhand'
    g.fillText('ATTAQUENT', w / 2, h - 34)
  })
}

export function posterCodes() {
  return canvas(380, 520, (g, w, h) => {
    g.fillStyle = '#f08a1c'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#1a120c'
    g.fillRect(16, 16, w - 32, h - 32)
    g.fillStyle = '#f08a1c'
    g.fillRect(28, 28, w - 56, h - 56)
    // silhouette d'écran + clavier
    g.fillStyle = '#1a120c'
    g.fillRect(90, 80, 200, 130)
    g.fillRect(170, 210, 40, 30)
    g.fillRect(110, 240, 160, 14)
    g.fillStyle = '#f08a1c'
    g.font = '22px "IBM Plex Mono"'
    g.fillText('> _', 110, 150)
    g.fillStyle = '#1a120c'
    g.textAlign = 'center'
    g.font = 'bold 52px "IBM Plex Mono"'
    g.fillText('I AM', w / 2, 320)
    g.fillText('THE ONE', w / 2, 376)
    g.fillText('WHO CODES', w / 2, 432)
  })
}

export function posterDrums() {
  return canvas(340, 470, (g, w, h) => {
    g.fillStyle = '#1e3f8a'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffffff'
    g.textAlign = 'center'
    g.font = '900 44px Montserrat'
    g.fillText('FILL', w / 2, 70)
    g.font = '700 14px Montserrat'
    g.fillText('LIVE · 2 BATTEURS · 0 PARTITION', w / 2, 98)
    for (const [x, y, r] of [
      [110, 260, 60],
      [230, 260, 60],
      [170, 340, 74],
    ] as const) {
      g.fillStyle = '#f1e8f7'
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#e2763a'
      g.lineWidth = 6
      g.stroke()
    }
    g.fillStyle = '#e2763a'
    g.font = 'italic 800 30px Montserrat'
    g.fillText('un bijou de rythme', w / 2, h - 30)
  })
}

export function posterJungle() {
  return canvas(340, 470, (g, w, h) => {
    g.fillStyle = '#17301f'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `hsl(${120 + rand() * 40}, 45%, ${18 + rand() * 22}%)`
      g.beginPath()
      g.ellipse(rand() * w, rand() * h, 20 + rand() * 40, 8 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2)
      g.fill()
    }
    // yeux de félin
    for (const x of [130, 210]) {
      g.fillStyle = '#ffcf5a'
      g.shadowColor = '#ffcf5a'
      g.shadowBlur = 16
      g.beginPath()
      g.ellipse(x, 210, 20, 13, 0, 0, Math.PI * 2)
      g.fill()
      g.shadowBlur = 0
      g.fillStyle = '#120a04'
      g.beginPath()
      g.ellipse(x, 210, 4, 12, 0, 0, Math.PI * 2)
      g.fill()
    }
  })
}

export function posterConcert() {
  return canvas(340, 470, (g, w, h) => {
    g.fillStyle = '#18121f'
    g.fillRect(0, 0, w, h)
    const grd = g.createRadialGradient(w / 2, 240, 10, w / 2, 240, 180)
    grd.addColorStop(0, '#ff3d8b')
    grd.addColorStop(1, 'rgba(255,61,139,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.font = '900 64px Montserrat'
    g.fillText('LIVE', w / 2, 90)
    g.font = 'italic 800 28px Montserrat'
    g.fillText('ce soir, toute la ville', w / 2, 400)
    g.font = '700 14px Montserrat'
    g.fillText('OLYMPIA · 21H', w / 2, 430)
  })
}

export function tapestryTexture() {
  return canvas(512, 600, (g, w, h) => {
    g.fillStyle = '#16131c'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#e9e4f2'
    g.fillStyle = '#e9e4f2'
    g.lineWidth = 3
    g.setLineDash([12, 8])
    g.strokeRect(14, 14, w - 28, h - 28)
    g.setLineDash([])
    const cx = w / 2
    const cy = h / 2
    g.lineWidth = 1.5
    for (const r of [80, 150, 205, 230]) {
      g.beginPath()
      g.arc(cx, cy, r, 0, Math.PI * 2)
      g.stroke()
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      g.beginPath()
      g.moveTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150)
      g.lineTo(cx + Math.cos(a) * 230, cy + Math.sin(a) * 230)
      g.stroke()
      // phases de lune
      const mx = cx + Math.cos(a + 0.26) * 128
      const my = cy + Math.sin(a + 0.26) * 128
      g.beginPath()
      g.arc(mx, my, 9, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#16131c'
      g.beginPath()
      g.arc(mx + 9 * Math.cos(a), my, 9, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#e9e4f2'
      // constellation
      const sx = cx + Math.cos(a + 0.26) * 190
      const sy = cy + Math.sin(a + 0.26) * 190
      g.beginPath()
      for (let k = 0; k < 4; k++) {
        const px = sx + (rand() - 0.5) * 34
        const py = sy + (rand() - 0.5) * 34
        g.lineTo(px, py)
        g.fillRect(px - 2, py - 2, 4, 4)
      }
      g.stroke()
    }
    // soleil au centre
    g.beginPath()
    g.arc(cx, cy, 34, 0, Math.PI * 2)
    g.fill()
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      g.beginPath()
      g.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40)
      g.lineTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66)
      g.stroke()
    }
  })
}

export function pegboardTexture() {
  return canvas(512, 384, (g, w, h) => {
    g.fillStyle = '#f4eef7'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#b7a9c2'
    for (let y = 16; y < h; y += 26)
      for (let x = (y / 26) % 2 ? 26 : 13; x < w; x += 26) {
        g.beginPath()
        g.roundRect(x - 3, y - 7, 6, 14, 3)
        g.fill()
      }
  })
}

export function whiteboardTexture() {
  return canvas(640, 400, (g, w, h) => {
    g.fillStyle = '#c7a37a'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#f7f4f8'
    g.fillRect(14, 14, w - 28, h - 28)
    g.fillStyle = 'rgba(200,190,210,.35)'
    g.fillRect(90, 120, 300, 60)
    g.fillStyle = '#1f3d8a'
    g.font = '58px Caveat'
    g.fillText('un projet ?', 60, 110)
    g.fillStyle = '#c23a2a'
    g.font = '50px Caveat'
    g.fillText('écris-moi →', 120, 196)
    g.fillStyle = '#1b1b1b'
    g.font = '34px Caveat'
    g.fillText('todo : finir le jeu Game Boy', 60, 280)
    g.fillText('todo : dormir (?)', 60, 324)
    g.strokeStyle = '#c23a2a'
    g.lineWidth = 3
    // petit cœur
    g.beginPath()
    g.moveTo(520, 300)
    g.bezierCurveTo(480, 270, 500, 230, 520, 256)
    g.bezierCurveTo(540, 230, 560, 270, 520, 300)
    g.stroke()
  })
}

export function crossingSignTexture() {
  return canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#f4f4f4'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#2156b8'
    g.beginPath()
    g.roundRect(12, 12, w - 24, h - 24, 18)
    g.fill()
    g.fillStyle = '#fff'
    g.beginPath()
    g.moveTo(w / 2, 40)
    g.lineTo(w - 40, h - 46)
    g.lineTo(40, h - 46)
    g.fill()
    g.fillStyle = '#111'
    for (let i = 0; i < 5; i++) g.fillRect(70 + i * 24, h - 82, 14, 30)
    g.beginPath()
    g.arc(w / 2 + 6, 104, 10, 0, Math.PI * 2)
    g.fill()
    g.fillRect(w / 2 - 2, 114, 12, 40)
  })
}

export function photoTexture(hue: number) {
  return canvas(128, 96, (g, w, h) => {
    g.fillStyle = '#f7f2f8'
    g.fillRect(0, 0, w, h)
    const grd = g.createLinearGradient(0, 0, w, h)
    grd.addColorStop(0, `hsl(${hue},60%,55%)`)
    grd.addColorStop(1, `hsl(${hue + 50},55%,30%)`)
    g.fillStyle = grd
    g.fillRect(6, 6, w - 12, h - 20)
    g.fillStyle = 'rgba(255,255,255,.5)'
    g.beginPath()
    g.arc(w * 0.3 + rand() * 40, 30 + rand() * 20, 10, 0, Math.PI * 2)
    g.fill()
  })
}

export function rugTexture() {
  return canvas(512, 512, (g, w, h) => {
    const cx = w / 2
    const cy = h / 2
    g.fillStyle = '#efe4d6'
    g.fillRect(0, 0, w, h)
    // anneaux tissés : crème, terracotta, violet
    const rings: [number, string, number][] = [
      [246, '#d9c8b4', 10],
      [222, '#e07a35', 9],
      [204, '#efe4d6', 4],
      [190, '#7b3fbf', 7],
      [120, '#e07a35', 5],
      [70, '#7b3fbf', 4],
    ]
    for (const [r, c, lw] of rings) {
      g.strokeStyle = c
      g.lineWidth = lw
      g.beginPath()
      g.arc(cx, cy, r, 0, Math.PI * 2)
      g.stroke()
    }
    // losanges berbères entre les anneaux
    g.fillStyle = '#c9a3e6'
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2
      const x = cx + Math.cos(a) * 155
      const y = cy + Math.sin(a) * 155
      g.save()
      g.translate(x, y)
      g.rotate(a)
      g.beginPath()
      g.moveTo(0, -12)
      g.lineTo(9, 0)
      g.lineTo(0, 12)
      g.lineTo(-9, 0)
      g.fill()
      g.restore()
    }
    // poils : un bruit doux pour l'effet moelleux
    for (let i = 0; i < 9000; i++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 250
      g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(90,60,40,.08)'
      g.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 3)
    }
  })
}

export function sisalTexture() {
  const t = canvas(64, 128, (g, w, h) => {
    g.fillStyle = '#cdb28a'
    g.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 6) {
      g.fillStyle = y % 12 ? '#b39468' : '#dcc39b'
      g.fillRect(0, y, w, 3)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 6)
  return t
}

/** Gwenn-ha-Du : 9 bandes (5 noires, 4 blanches) et un franc-canton d'hermine à 11 mouchetures. */
export function breizhFlagTexture() {
  return canvas(600, 400, (g, w, h) => {
    const band = h / 9
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 2 === 0 ? '#16131a' : '#f4f1ea'
      g.fillRect(0, i * band, w, band + 1)
    }
    // franc-canton : 5 bandes de haut, en haut à gauche
    const cw = w * 0.42
    const ch = band * 5
    g.fillStyle = '#f4f1ea'
    g.fillRect(0, 0, cw, ch)
    const ermine = (x: number, y: number, s: number) => {
      g.fillStyle = '#16131a'
      // trois points en haut
      for (const dx of [-1, 0, 1]) {
        g.beginPath()
        g.arc(x + dx * s * 0.42, y - s * (dx === 0 ? 0.62 : 0.45), s * 0.17, 0, Math.PI * 2)
        g.fill()
      }
      // la queue d'hermine, évasée vers le bas
      g.beginPath()
      g.moveTo(x - s * 0.12, y - s * 0.3)
      g.lineTo(x + s * 0.12, y - s * 0.3)
      g.quadraticCurveTo(x + s * 0.2, y + s * 0.2, x + s * 0.5, y + s * 0.65)
      g.lineTo(x + s * 0.15, y + s * 0.45)
      g.lineTo(x, y + s * 0.8)
      g.lineTo(x - s * 0.15, y + s * 0.45)
      g.lineTo(x - s * 0.5, y + s * 0.65)
      g.quadraticCurveTo(x - s * 0.2, y + s * 0.2, x - s * 0.12, y - s * 0.3)
      g.fill()
    }
    // 11 mouchetures, en rangées de 4, 3, 4
    const rows = [4, 3, 4]
    const s = ch / 6.2
    rows.forEach((n, r) => {
      for (let i = 0; i < n; i++) ermine(cw * ((i + (n === 3 ? 1 : 0.5)) / 4), ch * (0.2 + r * 0.31), s)
    })
    // un peu de tissu
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.05)`
      g.fillRect(Math.random() * w, Math.random() * h, 1, 2)
    }
  })
}

/** Écran de téléphone : fond d'écran, heure, et l'app en test. */
export function phoneScreenTexture(hue: number, i: number) {
  return canvas(100, 210, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h)
    grd.addColorStop(0, `hsl(${hue}, 70%, 55%)`)
    grd.addColorStop(1, `hsl(${hue + 60}, 60%, 25%)`)
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.font = '700 28px Montserrat'
    g.fillText(['01:26', '02:47', '01:26'][i], w / 2, 56)
    g.font = '600 9px Montserrat'
    g.fillText(['mardi', 'build ✓', 'mercredi'][i], w / 2, 72)
    // la pochette d'un projet en test
    g.fillStyle = 'rgba(255,255,255,.85)'
    g.beginPath()
    g.roundRect(18, 110, w - 36, 64, 8)
    g.fill()
    g.fillStyle = `hsl(${hue}, 50%, 30%)`
    g.fillRect(26, 118, 24, 24)
    g.fillRect(56, 120, 26, 4)
    g.fillRect(56, 130, 18, 4)
  })
}

/** L'écran du Mac : le terminal qui lance les tests. */
export function macScreenTexture() {
  return canvas(560, 360, (g, w, h) => {
    g.fillStyle = '#16121d'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#211a2b'
    g.fillRect(0, 0, w, 26)
    g.fillStyle = '#9d8fae'
    g.font = '13px "IBM Plex Mono"'
    g.fillText('studio-126 — zsh', 200, 18)
    const lines: [string, string][] = [
      ['> npm run check', '#f1e8f7'],
      ['', ''],
      [' ✓ tests/unit/state.test.ts (24)', '#8be28b'],
      [' ✓ tests/unit/projects.test.ts (9)', '#8be28b'],
      [' ✓ tests/unit/tracklist.test.ts (5)', '#8be28b'],
      [' ✓ tests/unit/walls.test.ts (5)', '#8be28b'],
      ['', ''],
      [' Tests  43 passed', '#f1e8f7'],
      [' ✓ built in 2.21s', '#8be28b'],
      [' 27 passed (playwright)', '#8be28b'],
      ['> _', '#3ee6e0'],
    ]
    g.font = '15px "IBM Plex Mono"'
    lines.forEach(([t, c], i) => {
      g.fillStyle = c || '#fff'
      g.fillText(t, 18, 54 + i * 26)
    })
  })
}

/** Écran de code du bureau de dev : un éditeur, l'arbre des fichiers, un composant d'app mobile. */
export function devCodeTexture() {
  return canvas(640, 380, (g, w, h) => {
    g.fillStyle = '#16121d'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#1e1828'
    g.fillRect(0, 0, 150, h)
    g.fillStyle = '#211a2b'
    g.fillRect(150, 0, w - 150, 28)
    g.fillStyle = '#2b2238'
    g.fillRect(150, 0, 170, 28)
    g.font = '13px "IBM Plex Mono"'
    g.fillStyle = '#f1e8f7'
    g.fillText('TrackList.tsx', 166, 19)
    g.fillStyle = '#6b5a78'
    g.fillText('Player.tsx', 340, 19)
    const tree = ['▾ app', '  ▾ screens', '    Home.tsx', '    TrackList.tsx', '    Player.tsx', '  ▾ components', '    Vinyl.tsx', '    Cover.tsx', '  store.ts', '▸ ios', '▸ android', '  package.json']
    tree.forEach((t, i) => {
      g.fillStyle = t.includes('TrackList') ? '#e07a35' : '#9d8fae'
      g.fillText(t, 10, 26 + i * 22)
    })
    const L: [string, string][][] = [
      [['import ', '#c792ea'], ['{ FlatList } ', '#f1e8f7'], ['from ', '#c792ea'], ["'react-native'", '#c3e88d']],
      [['import ', '#c792ea'], ['{ useStudio } ', '#f1e8f7'], ['from ', '#c792ea'], ["'../store'", '#c3e88d']],
      [['', '']],
      [['export function ', '#c792ea'], ['TrackList', '#ffcb6b'], ['() {', '#89ddff']],
      [['  const ', '#c792ea'], ['tracks', '#f1e8f7'], [' = ', '#89ddff'], ['useStudio', '#82aaff'], ['(s => s.tracks)', '#f1e8f7']],
      [['  return ', '#c792ea'], ['(', '#89ddff']],
      [['    <', '#89ddff'], ['FlatList', '#ffcb6b']],
      [['      data', '#c792ea'], ['={tracks}', '#f1e8f7']],
      [['      renderItem', '#c792ea'], ['={({ item }) =>', '#f1e8f7']],
      [['        <', '#89ddff'], ['Vinyl ', '#ffcb6b'], ['track', '#c792ea'], ['={item} />', '#f1e8f7']],
      [['      }', '#f1e8f7']],
      [['    />', '#89ddff']],
      [['  )', '#89ddff']],
      [['}', '#89ddff']],
    ]
    g.font = '14px "IBM Plex Mono"'
    L.forEach((line, i) => {
      const y = 54 + i * 22
      g.fillStyle = '#4b3f5a'
      g.fillText(String(i + 1).padStart(2, ' '), 160, y)
      let x = 192
      for (const [t, c] of line) {
        g.fillStyle = c || '#fff'
        g.fillText(t, x, y)
        x += g.measureText(t).width
      }
    })
    g.fillStyle = '#3ee6e0'
    g.fillRect(192 + 9 * 8.4, 54 + 13 * 22 - 14, 8, 17)
  })
}

/** Écran des simulateurs : deux téléphones côte à côte qui font tourner l'app. */
export function simulatorTexture() {
  return canvas(640, 380, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h)
    grd.addColorStop(0, '#2a1f3a')
    grd.addColorStop(1, '#14101c')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    const phone = (x: number, label: string, screen: (sx: number, sy: number, sw: number, sh: number) => void) => {
      const pw = 150
      const ph = 310
      const py = 40
      g.fillStyle = '#9d8fae'
      g.font = '11px "IBM Plex Mono"'
      g.textAlign = 'center'
      g.fillText(label, x + pw / 2, 26)
      g.textAlign = 'left'
      g.fillStyle = '#0d0b10'
      g.beginPath()
      g.roundRect(x, py, pw, ph, 26)
      g.fill()
      const sx = x + 7
      const sy = py + 7
      const sw = pw - 14
      const sh = ph - 14
      g.save()
      g.beginPath()
      g.roundRect(sx, sy, sw, sh, 20)
      g.clip()
      screen(sx, sy, sw, sh)
      g.restore()
      g.fillStyle = '#0d0b10'
      g.beginPath()
      g.roundRect(x + pw / 2 - 22, py + 12, 44, 12, 6)
      g.fill()
    }
    // 1. la tracklist de l'app
    phone(110, 'iPhone 16 Pro — iOS 18', (sx, sy, sw, sh) => {
      g.fillStyle = '#17111f'
      g.fillRect(sx, sy, sw, sh)
      g.fillStyle = '#f1e8f7'
      g.font = 'italic 800 19px Montserrat'
      g.fillText('Studio 126', sx + 12, sy + 52)
      const cols = ['#8a1c22', '#e07a35', '#e9b949', '#111770', '#c28de2']
      cols.forEach((c, i) => {
        const y = sy + 70 + i * 42
        g.fillStyle = c
        g.fillRect(sx + 12, y, 30, 30)
        g.fillStyle = '#f1e8f7'
        g.fillRect(sx + 50, y + 6, 60, 5)
        g.fillStyle = '#6b5a78'
        g.fillRect(sx + 50, y + 18, 40, 4)
      })
    })
    // 2. une fiche projet, le disque qui tourne
    phone(380, 'iPhone 16 — iOS 18', (sx, sy, sw, sh) => {
      g.fillStyle = '#f6f0e6'
      g.fillRect(sx, sy, sw, sh)
      g.fillStyle = '#1a1614'
      g.beginPath()
      g.arc(sx + sw / 2, sy + 110, 50, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#e07a35'
      g.beginPath()
      g.arc(sx + sw / 2, sy + 110, 16, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#2b211a'
      g.font = '800 14px Montserrat'
      g.fillText('Olivier Ometz', sx + 18, sy + 196)
      g.fillStyle = '#74604f'
      g.fillRect(sx + 18, sy + 208, 90, 4)
      g.fillRect(sx + 18, sy + 218, 70, 4)
      g.fillStyle = '#e07a35'
      g.beginPath()
      g.roundRect(sx + 18, sy + 240, sw - 36, 26, 13)
      g.fill()
    })
  })
}

/** Le coucher de soleil derrière la fenêtre : ciel orange puis violet, soleil bas, toits de la ville. */
export function sunsetTexture() {
  return canvas(512, 384, (g, w, h) => {
    const horizon = h * 0.74
    const sky = g.createLinearGradient(0, 0, 0, horizon)
    sky.addColorStop(0, '#2b1a55')
    sky.addColorStop(0.35, '#8a3a8f')
    sky.addColorStop(0.68, '#ff6b5a')
    sky.addColorStop(1, '#ffc46b')
    g.fillStyle = sky
    g.fillRect(0, 0, w, horizon)
    // quelques nuages étirés, éclairés par en dessous
    for (const [y, x0, len, a] of [
      [0.22, 40, 220, 0.35],
      [0.3, 260, 200, 0.3],
      [0.46, 90, 300, 0.25],
    ] as const) {
      g.fillStyle = `rgba(255, 150, 140, ${a})`
      g.beginPath()
      g.ellipse(x0 + len / 2, h * y, len / 2, 7, 0, 0, Math.PI * 2)
      g.fill()
    }
    // le soleil, à moitié couché, avec un halo
    const cx = w * 0.58
    const halo = g.createRadialGradient(cx, horizon, 10, cx, horizon, 190)
    halo.addColorStop(0, 'rgba(255, 220, 150, .85)')
    halo.addColorStop(1, 'rgba(255, 120, 90, 0)')
    g.fillStyle = halo
    g.fillRect(0, 0, w, horizon)
    const sun = g.createLinearGradient(0, horizon - 80, 0, horizon)
    sun.addColorStop(0, '#ffe59a')
    sun.addColorStop(1, '#ff8a4c')
    g.fillStyle = sun
    g.beginPath()
    g.arc(cx, horizon, 70, Math.PI, 0)
    g.fill()
    // les toits, à contre-jour
    g.fillStyle = '#2a1636'
    g.fillRect(0, horizon, w, h - horizon)
    let x = 0
    while (x < w) {
      const bw = 26 + rand() * 34
      const bh = 18 + rand() * 70
      g.fillRect(x, horizon - bh, bw, bh + 2)
      if (rand() < 0.4) g.fillRect(x + bw * 0.3, horizon - bh - 14, 6, 14) // cheminée
      for (let k = 0; k < 4; k++)
        if (rand() < 0.45) {
          g.fillStyle = '#ffcf7a'
          g.fillRect(x + 5 + rand() * (bw - 12), horizon - bh + 8 + rand() * Math.max(4, bh - 14), 3, 4)
          g.fillStyle = '#2a1636'
        }
      x += bw + 2
    }
  })
}

/** Dégradé RGB pour le rétroéclairage des claviers (cyan → violet → magenta → orange). */
export function rgbStripTexture() {
  return canvas(256, 16, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0)
    grd.addColorStop(0, '#3ee6e0')
    grd.addColorStop(0.35, '#7b3fbf')
    grd.addColorStop(0.65, '#ff3d8b')
    grd.addColorStop(1, '#ffae42')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
  })
}

/** Photos de concert façon Bring Me The Horizon : scène, contre-jours, fumée, foule. Illustrations originales. */
export function bmthTexture(variant: number) {
  return canvas(360, 460, (g, w, h) => {
    const hues = [[12, 290], [200, 320], [350, 30]][variant % 3]
    const bg = g.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, `hsl(${hues[1]}, 55%, 18%)`)
    bg.addColorStop(1, `hsl(${hues[0]}, 70%, 32%)`)
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    // faisceaux de lumière
    for (let i = 0; i < 6; i++) {
      const x = 30 + i * 60
      const grd = g.createLinearGradient(x, 0, w / 2, h * 0.7)
      grd.addColorStop(0, `hsla(${i % 2 ? hues[0] : hues[1]}, 95%, 72%, .9)`)
      grd.addColorStop(1, 'hsla(0,0%,100%,0)')
      g.fillStyle = grd
      g.beginPath()
      g.moveTo(x - 6, 0)
      g.lineTo(x + 6, 0)
      g.lineTo(w / 2 + (i - 2.5) * 40, h * 0.72)
      g.lineTo(w / 2 + (i - 2.5) * 24, h * 0.72)
      g.fill()
    }
    // contre-jour derrière le chanteur
    const back = g.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, 200)
    back.addColorStop(0, 'rgba(255, 240, 220, .95)')
    back.addColorStop(0.4, `hsla(${hues[0]}, 90%, 60%, .6)`)
    back.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = back
    g.fillRect(0, 0, w, h)
    // fumée éclairée
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(255,235,240,${0.08 + rand() * 0.1})`
      g.beginPath()
      g.ellipse(rand() * w, h * 0.45 + rand() * h * 0.3, 40 + rand() * 60, 14 + rand() * 20, 0, 0, Math.PI * 2)
      g.fill()
    }
    // le chanteur et le groupe en contre-jour
    g.fillStyle = '#050307'
    const fig = (x: number, y: number, s: number, arm: number) => {
      g.beginPath()
      g.arc(x, y - 70 * s, 13 * s, 0, Math.PI * 2)
      g.fill()
      g.fillRect(x - 14 * s, y - 58 * s, 28 * s, 62 * s)
      g.save()
      g.translate(x, y - 50 * s)
      g.rotate(arm)
      g.fillRect(0, -4 * s, 46 * s, 8 * s)
      g.restore()
      g.fillRect(x - 12 * s, y, 9 * s, 40 * s)
      g.fillRect(x + 3 * s, y, 9 * s, 40 * s)
    }
    fig(w * 0.5, h * 0.66, 1.25, -1.1 - variant * 0.3)
    fig(w * 0.18, h * 0.68, 0.85, 0.4)
    fig(w * 0.82, h * 0.68, 0.85, 2.6)
    // la scène et la foule, mains levées
    g.fillRect(0, h * 0.78, w, h)
    for (let x = -10; x < w + 10; x += 14) {
      const y = h * 0.8 + rand() * 18
      g.beginPath()
      g.arc(x, y, 10, 0, Math.PI * 2)
      g.fill()
      if (rand() < 0.35) g.fillRect(x - 2, y - 40 - rand() * 20, 5, 40)
    }
    g.fillStyle = 'rgba(255,255,255,.85)'
    g.font = '800 15px Montserrat'
    g.textAlign = 'center'
    g.fillText('BRING ME THE HORIZON', w / 2, 34)
    g.font = '600 11px Montserrat'
    g.fillStyle = 'rgba(255,255,255,.55)'
    g.fillText(['ACCOR ARENA · PARIS', 'POST HUMAN TOUR', 'LIVE · FOSSE'][variant % 3], w / 2, 52)
  })
}

/** Plaque d'immatriculation d'un taxi new-yorkais. */
export function taxiPlateTexture() {
  return canvas(400, 200, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h)
    grd.addColorStop(0, '#fbfaf3')
    grd.addColorStop(1, '#e9dcb0')
    g.fillStyle = grd
    g.beginPath()
    g.roundRect(4, 4, w - 8, h - 8, 16)
    g.fill()
    g.strokeStyle = '#1d3c8f'
    g.lineWidth = 5
    g.stroke()
    g.fillStyle = '#1d3c8f'
    g.textAlign = 'center'
    g.font = '800 26px Montserrat'
    g.fillText('NEW YORK', w / 2, 44)
    g.fillStyle = '#16131a'
    g.font = '900 72px Montserrat'
    g.fillText('T126 9C', w / 2, 128)
    g.fillStyle = '#c9a114'
    g.fillRect(40, 148, w - 80, 30)
    g.fillStyle = '#16131a'
    g.font = '800 20px Montserrat'
    g.fillText('T A X I', w / 2, 170)
    for (const x of [26, w - 26]) {
      g.fillStyle = '#9d9aa3'
      g.beginPath()
      g.arc(x, 26, 7, 0, Math.PI * 2)
      g.fill()
    }
  })
}

/** Affiche de bière parisienne (Gallia), réinterprétée : bouteille, ruban, Paris. */
export function galliaTexture() {
  return canvas(300, 420, (g, w, h) => {
    g.fillStyle = '#f2e6cf'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#1f3a5f'
    g.fillRect(14, 14, w - 28, h - 28)
    // rayons
    g.save()
    g.translate(w / 2, h * 0.52)
    for (let i = 0; i < 24; i++) {
      g.rotate(Math.PI / 12)
      g.fillStyle = i % 2 ? 'rgba(242,230,207,.08)' : 'rgba(242,230,207,0)'
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(-30, -260)
      g.lineTo(30, -260)
      g.fill()
    }
    g.restore()
    // bouteille
    g.fillStyle = '#d9a33b'
    g.beginPath()
    g.roundRect(w / 2 - 34, h * 0.38, 68, 150, 14)
    g.fill()
    g.fillRect(w / 2 - 12, h * 0.28, 24, 50)
    g.fillStyle = '#c0392b'
    g.fillRect(w / 2 - 14, h * 0.26, 28, 12)
    g.fillStyle = '#f2e6cf'
    g.fillRect(w / 2 - 30, h * 0.5, 60, 46)
    g.fillStyle = '#1f3a5f'
    g.font = '800 13px Montserrat'
    g.textAlign = 'center'
    g.fillText('IPA', w / 2, h * 0.5 + 28)
    // titre
    g.fillStyle = '#f2e6cf'
    g.font = 'bold 50px Shrikhand'
    g.fillText('Gallia', w / 2, 76)
    g.font = '700 13px Montserrat'
    g.fillText('BIÈRE DE PARIS', w / 2, 100)
    g.fillStyle = '#c0392b'
    g.fillRect(14, h - 70, w - 28, 34)
    g.fillStyle = '#f2e6cf'
    g.font = 'italic 700 21px Montserrat'
    g.fillText('brassée à Paris', w / 2, h - 46)
  })
}

/** Une place de concert punaisée. */
export function ticketTexture(i: number) {
  const t = [
    { band: 'BRING ME THE HORIZON', venue: 'ACCOR ARENA', date: '12.03', col: '#c23a2a' },
    { band: 'THÉA', venue: 'OLYMPIA', date: '04.04', col: '#ff3d8b' },
    { band: 'FILL', venue: 'LA CIGALE', date: '21.06', col: '#1e3f8a' },
  ][i % 3]
  return canvas(320, 140, (g, w, h) => {
    g.fillStyle = '#f6f1e6'
    g.fillRect(0, 0, w, h)
    g.fillStyle = t.col
    g.fillRect(0, 0, 70, h)
    g.setLineDash([5, 5])
    g.strokeStyle = 'rgba(0,0,0,.35)'
    g.beginPath()
    g.moveTo(w - 70, 8)
    g.lineTo(w - 70, h - 8)
    g.stroke()
    g.setLineDash([])
    g.save()
    g.translate(42, h / 2)
    g.rotate(-Math.PI / 2)
    g.fillStyle = '#fff'
    g.font = '800 16px Montserrat'
    g.textAlign = 'center'
    g.fillText('ADMIT ONE', 0, 0)
    g.restore()
    g.fillStyle = '#16131a'
    g.font = '800 18px Montserrat'
    g.fillText(t.band.length > 14 ? 'BMTH' : t.band, 84, 46)
    g.font = '600 13px Montserrat'
    g.fillText(t.venue, 84, 72)
    g.fillText(t.date + ' · FOSSE', 84, 94)
    g.font = '800 20px Montserrat'
    g.fillText('N°', w - 52, 60)
    g.fillText(String(126 + i), w - 56, 90)
  })
}

/** Le « NY » brodé de la casquette (lettres blanches, sans logo copié). */
export function nyLogoTexture() {
  return canvas(160, 140, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    g.fillStyle = '#f4f1ea'
    g.textAlign = 'center'
    g.font = 'italic bold 96px "Instrument Serif"'
    g.fillText('N', w / 2 - 14, h * 0.74)
    g.fillText('Y', w / 2 + 18, h * 0.86)
  })
}

export function bookSpineColors() {
  return ['#2a3f6b', '#e9e4dc', '#c23a2a', '#1f1f24', '#e3b13c', '#3a6b4c', '#f1e8f7', '#6b3a7a', '#2c2c38', '#d4cfc6']
}

// ---------- Écrans (redessinés en direct) ----------
export class Screen {
  canvas = document.createElement('canvas')
  g: Ctx
  texture: THREE.CanvasTexture
  constructor(w = 512, h = 320) {
    this.canvas.width = w
    this.canvas.height = h
    this.g = this.canvas.getContext('2d')!
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
  }
  commit() {
    this.texture.needsUpdate = true
  }
}

const CODE_LINES = [
  [['const ', '#c792ea'], ['room', '#f1e8f7'], [' = ', '#89ddff'], ['new ', '#c792ea'], ['Room', '#ffcb6b'], ['(126)', '#f1e8f7']],
  [['room', '#f1e8f7'], ['.light', '#82aaff'], ['(', '#89ddff'], ["'violet'", '#c3e88d'], [')', '#89ddff']],
  [['room', '#f1e8f7'], ['.neon', '#82aaff'], ['(', '#89ddff'], ["'#ff4a2e'", '#c3e88d'], [')', '#89ddff']],
  [['', '']],
  [['// ', '#6b5a78'], ['il est tard, le build est vert', '#6b5a78']],
  [['for ', '#c792ea'], ['(', '#89ddff'], ['const ', '#c792ea'], ['vinyl ', '#f1e8f7'], ['of ', '#c792ea'], ['wall', '#f1e8f7'], [') {', '#89ddff']],
  [['  vinyl', '#f1e8f7'], ['.onClick', '#82aaff'], ['(', '#89ddff'], ['play', '#ffcb6b'], [')', '#89ddff']],
  [['}', '#89ddff']],
  [['', '']],
  [['drums', '#f1e8f7'], ['.bind', '#82aaff'], ['(', '#89ddff'], ["'Space'", '#c3e88d'], [', ', '#89ddff'], ['kick', '#ffcb6b'], [')', '#89ddff']],
  [['await ', '#c792ea'], ['coffee', '#f1e8f7'], ['.refill', '#82aaff'], ['()', '#89ddff']],
  [['export default ', '#c792ea'], ['room', '#f1e8f7']],
] as const

export function drawCodeScreen(s: Screen, t: number) {
  const g = s.g
  const { width: w, height: h } = s.canvas
  g.fillStyle = '#16121d'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#211a2b'
  g.fillRect(0, 0, w, 24)
  g.fillStyle = '#ff5f57'
  g.beginPath()
  g.arc(14, 12, 5, 0, 7)
  g.fill()
  g.fillStyle = '#febc2e'
  g.beginPath()
  g.arc(30, 12, 5, 0, 7)
  g.fill()
  g.fillStyle = '#28c840'
  g.beginPath()
  g.arc(46, 12, 5, 0, 7)
  g.fill()
  g.fillStyle = '#9d8fae'
  g.font = '12px "IBM Plex Mono"'
  g.fillText('room.ts — le-126', 70, 16)
  g.font = '15px "IBM Plex Mono"'
  const visible = Math.min(CODE_LINES.length, Math.floor(t * 1.2) % (CODE_LINES.length + 6))
  let y = 50
  for (let i = 0; i < visible; i++) {
    g.fillStyle = '#4b3f5a'
    g.fillText(String(i + 1).padStart(2, ' '), 10, y)
    let x = 44
    for (const [txt, col] of CODE_LINES[i]) {
      g.fillStyle = col || '#fff'
      g.fillText(txt, x, y)
      x += g.measureText(txt).width
    }
    y += 22
  }
  if (Math.floor(t * 1.9) % 2 === 0) {
    g.fillStyle = '#3ee6e0'
    g.fillRect(44, y - 15, 9, 18)
  }
  s.commit()
}

/**
 * L'écran de gauche du PC gamer : sa photo en fond d'écran (floutée derrière, nette
 * au centre), et en bas une barre de lecture qui bat encore au rythme de la boucle.
 */
export function drawPhotoScreen(s: Screen, photo: HTMLImageElement, t: number, playing: boolean, beat: number) {
  const g = s.g
  const { width: w, height: h } = s.canvas
  const bar = 44
  const ready = photo.complete && photo.naturalWidth > 0
  if (ready) {
    // le fond : la même photo, en grand, floutée et assombrie
    const k = Math.max(w / photo.naturalWidth, h / photo.naturalHeight)
    g.filter = 'blur(18px) saturate(1.2) brightness(.55)'
    g.drawImage(photo, (w - photo.naturalWidth * k) / 2, (h - photo.naturalHeight * k) / 2, photo.naturalWidth * k, photo.naturalHeight * k)
    g.filter = 'none'
    // la photo, nette, dans un cadre aux coins arrondis
    const ph = h - bar - 34
    const pw = ph * 0.75
    const px = (w - pw) / 2
    const py = 16
    const sk = Math.max(pw / photo.naturalWidth, ph / photo.naturalHeight)
    const sw = pw / sk
    const sh = ph / sk
    g.save()
    g.shadowColor = 'rgba(0,0,0,.55)'
    g.shadowBlur = 24
    g.beginPath()
    g.roundRect(px, py, pw, ph, 12)
    g.fillStyle = '#000'
    g.fill()
    g.shadowBlur = 0
    g.clip()
    // cadrage : centré, un peu haut pour garder le visage
    g.drawImage(photo, (photo.naturalWidth - sw) / 2, (photo.naturalHeight - sh) * 0.32, sw, sh, px, py, pw, ph)
    g.restore()
  } else {
    const grd = g.createLinearGradient(0, 0, w, h)
    grd.addColorStop(0, '#2a1840')
    grd.addColorStop(1, '#120c1a')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
  }
  // la barre de lecture
  g.fillStyle = 'rgba(18,12,26,.82)'
  g.fillRect(0, h - bar, w, bar)
  g.fillStyle = '#ff4a2e'
  g.font = '700 15px Montserrat'
  g.fillText(playing ? '▶' : '❚❚', 18, h - bar / 2 + 5)
  g.fillStyle = '#f1e6fb'
  g.fillText('Studio 126', 46, h - bar / 2 + 5)
  g.fillStyle = '#c9a3e6'
  g.font = '12px "IBM Plex Mono"'
  g.fillText(playing ? `90 BPM · mesure ${Math.floor(beat / 4) + 1}` : '90 BPM · en pause', 150, h - bar / 2 + 4)
  // petits vumètres
  for (let i = 0; i < 10; i++) {
    const lvl = playing ? 0.25 + 0.75 * Math.abs(Math.sin(beat * Math.PI * 0.5 + i * 1.7)) * (1 - (beat % 1) * 0.6) : 0.12 + 0.05 * Math.sin(t + i)
    const bh = Math.max(3, lvl * (bar - 16))
    g.fillStyle = i < 7 ? '#3ee6e0' : i < 9 ? '#ffae42' : '#ff4a2e'
    g.fillRect(w - 18 - (10 - i) * 9, h - 8 - bh, 6, bh)
  }
  s.commit()
}

export function drawProjectScreen(s: Screen, p: Project, cover: THREE.Texture, t: number) {
  const g = s.g
  const { width: w, height: h } = s.canvas
  g.fillStyle = p.colors.bg
  g.fillRect(0, 0, w, h)
  const img = cover.image as HTMLCanvasElement
  g.drawImage(img, 20, 20, h - 40, h - 40)
  g.fillStyle = p.colors.ink
  g.font = 'italic 800 28px Montserrat'
  wrap(g, p.title, h, 70, w - h - 16, 32)
  g.font = '12px "IBM Plex Mono"'
  g.fillStyle = p.colors.accent
  g.fillText(`${p.side} · ${p.year}`, h, 40)
  g.fillStyle = p.colors.ink
  wrap(g, p.concept.toUpperCase(), h, 170, w - h - 16, 18)
  // barre de lecture
  g.fillStyle = 'rgba(128,128,128,.35)'
  g.fillRect(h, h - 44, w - h - 20, 4)
  g.fillStyle = p.colors.accent
  g.fillRect(h, h - 44, ((t * 0.08) % 1) * (w - h - 20), 4)
  s.commit()
}
