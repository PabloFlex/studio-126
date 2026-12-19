import { BugHunt, CAT_H, CAT_W, GROUND, H, LIVES, W, multiplier } from './bughunt'

// L'écran de la console : 160 × 144 pixels, quatre tons de vert, rien d'autre.

export const PALETTE = ['#e0f8d0', '#88c070', '#346856', '#081820'] as const
const RGB = PALETTE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))

// Les sprites : un caractère par pixel, '.' = transparent, 0 à 3 = ton de la palette.
const SPRITES = {
  // Moustache, de face, blanc et noir
  cat: [
    '..3..........3..',
    '.303........303.',
    '.30033333333003.',
    '3000000000000003',
    '3003300000033003',
    '3003300000033003',
    '3000000220000003',
    '3010000330000103',
    '.30001333310003.',
    '.33000000000033.',
    '.30330000003303.',
    '..333333333333..',
  ],
  bug: ['..3..3..', '...33...', '.322223.', '32222223', '.323323.', '32222223', '.322223.', '..3..3..'],
  coffee: ['.1.1....', '..1.1...', '3333333.', '30000033', '30000003', '30000033', '3333333.', '.33333..'],
  err: ['33333333', '30333303', '33033033', '33300333', '33300333', '33033033', '30333303', '33333333'],
  heart: ['.3.3.', '33333', '33333', '.333.', '..3..'],
} as const

type Ctx = CanvasRenderingContext2D

function sprite(g: Ctx, rows: readonly string[], x: number, y: number) {
  x = Math.round(x)
  y = Math.round(y)
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const c = rows[j][i]
      if (c === '.') continue
      g.fillStyle = PALETTE[+c]
      g.fillRect(x + i, y + j, 1, 1)
    }
}

function text(g: Ctx, s: string, x: number, y: number, tone = 3, size = 8, align: CanvasTextAlign = 'left') {
  g.font = `${size}px "Press Start 2P", monospace`
  g.textAlign = align
  g.textBaseline = 'top'
  g.fillStyle = PALETTE[tone]
  g.fillText(s, Math.round(x), Math.round(y))
}

const pad = (n: number, w = 6) => String(Math.floor(n)).padStart(w, '0')

// les lignes de code d'où tombent les bugs (fixes, comme un éditeur la nuit)
const CODE = [
  [6, 18, 22], [32, 18, 40], [10, 26, 30], [44, 26, 18], [66, 26, 34], [10, 34, 52], [70, 34, 20],
  [100, 18, 30], [96, 26, 44], [112, 34, 36], [6, 42, 26], [36, 42, 48], [90, 42, 26],
] as const

function backdrop(g: Ctx, t: number) {
  g.fillStyle = PALETTE[0]
  g.fillRect(0, 0, W, H)
  for (const [x, y, w] of CODE) {
    g.fillStyle = PALETTE[1]
    g.fillRect(x, y, w, 2)
  }
  // le curseur clignote au bout de la dernière ligne
  if (Math.floor(t * 2) % 2 === 0) {
    g.fillStyle = PALETTE[2]
    g.fillRect(118, 41, 2, 4)
  }
  // le bureau
  g.fillStyle = PALETTE[2]
  g.fillRect(0, GROUND, W, H - GROUND)
  g.fillStyle = PALETTE[3]
  g.fillRect(0, GROUND, W, 1)
}

function hud(g: Ctx, game: BugHunt) {
  g.fillStyle = PALETTE[3]
  g.fillRect(0, 0, W, 12)
  text(g, pad(game.score), 3, 2, 0)
  for (let i = 0; i < LIVES; i++) {
    const rows = SPRITES.heart.map((r) => (i < game.lives ? r : r.replace(/3/g, '2')))
    // les cœurs, en clair sur la barre
    sprite(g, rows.map((r) => r.replace(/3/g, '0')), 64 + i * 7, 3)
  }
  const t = Math.ceil(game.time)
  if (t > 10 || Math.floor(game.clock * 4) % 2 === 0) text(g, String(t).padStart(2, '0'), W - 3, 2, 0, 8, 'right')
  const m = multiplier(game.combo)
  if (m > 1) text(g, `x${m}`, 108, 2, 1)
}

function catSprite(g: Ctx, game: BugHunt) {
  // après une erreur, Moustache clignote
  if (game.flash > 0 && Math.floor(game.flash * 16) % 2 === 0) return
  sprite(g, SPRITES.cat, game.catX, GROUND - CAT_H)
}

function title(g: Ctx, game: BugHunt) {
  backdrop(g, game.clock)
  g.fillStyle = PALETTE[0]
  g.fillRect(14, 24, W - 28, 70)
  g.fillStyle = PALETTE[3]
  g.fillRect(14, 24, W - 28, 1)
  g.fillRect(14, 93, W - 28, 1)
  text(g, 'BUG HUNT', W / 2, 33, 3, 16, 'center')
  text(g, 'STUDIO 126', W / 2, 56, 2, 8, 'center')
  if (Math.floor(game.clock * 2) % 2 === 0) text(g, 'APPUIE SUR A', W / 2, 70, 3, 8, 'center')
  text(g, `RECORD ${pad(game.hi)}`, W / 2, 81, 2, 8, 'center')
  // un bug qui se balade au-dessus de Moustache
  sprite(g, SPRITES.bug, W / 2 - 4 + Math.sin(game.clock * 2) * 34, 100 + Math.sin(game.clock * 5) * 2)
  sprite(g, SPRITES.cat, (W - CAT_W) / 2, GROUND - CAT_H)
}

function over(g: Ctx, game: BugHunt) {
  backdrop(g, game.clock)
  sprite(g, SPRITES.cat, (W - CAT_W) / 2, GROUND - CAT_H)
  g.fillStyle = PALETTE[0]
  g.fillRect(10, 30, W - 20, 78)
  g.fillStyle = PALETTE[3]
  g.fillRect(10, 30, W - 20, 1)
  g.fillRect(10, 107, W - 20, 1)
  text(g, game.lives <= 0 ? 'GAME OVER' : 'FIN DE NUIT', W / 2, 38, 3, 8, 'center')
  text(g, 'SCORE', W / 2, 54, 2, 8, 'center')
  text(g, pad(game.score), W / 2, 64, 3, 16, 'center')
  if (game.newHi) {
    if (Math.floor(game.clock * 3) % 2 === 0) text(g, 'NOUVEAU RECORD', W / 2, 86, 3, 8, 'center')
  } else text(g, `RECORD ${pad(game.hi)}`, W / 2, 86, 2, 8, 'center')
  if (game.clock > 0.8) text(g, 'A : REJOUER', W / 2, 96, 2, 8, 'center')
}

/** Ramène chaque pixel au ton de la palette le plus proche : le texte lissé redevient du vrai pixel. */
function quantize(g: Ctx) {
  const img = g.getImageData(0, 0, W, H)
  const d = img.data
  for (let p = 0; p < d.length; p += 4) {
    let best = 0
    let bd = Infinity
    for (let k = 0; k < 4; k++) {
      const c = RGB[k]
      const dist = (d[p] - c[0]) ** 2 + (d[p + 1] - c[1]) ** 2 + (d[p + 2] - c[2]) ** 2
      if (dist < bd) {
        bd = dist
        best = k
      }
    }
    d[p] = RGB[best][0]
    d[p + 1] = RGB[best][1]
    d[p + 2] = RGB[best][2]
    d[p + 3] = 255
  }
  g.putImageData(img, 0, 0)
}

export function draw(g: Ctx, game: BugHunt) {
  g.imageSmoothingEnabled = false
  if (game.phase === 'title') title(g, game)
  else if (game.phase === 'over') over(g, game)
  else {
    backdrop(g, game.clock)
    for (const it of game.items) sprite(g, SPRITES[it.kind], it.x, it.y)
    catSprite(g, game)
    hud(g, game)
    if (game.paused) {
      g.fillStyle = PALETTE[0]
      g.fillRect(40, 62, 80, 20)
      g.fillStyle = PALETTE[3]
      g.fillRect(40, 62, 80, 1)
      g.fillRect(40, 81, 80, 1)
      text(g, 'PAUSE', W / 2, 68, 3, 8, 'center')
    }
  }
  quantize(g)
}

