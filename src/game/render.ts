import { CHECK_EVERY, DRAW, H, Route, SEG, W } from './route'
import { LETTERS, TOP } from './scores'

// L'écran de la console : 160 × 144 pixels, quatre tons de vert, rien d'autre.
// La route est dessinée segment par segment, du plus proche au plus lointain (pseudo-3D).

export const PALETTE = ['#e0f8d0', '#88c070', '#346856', '#081820'] as const
const RGB = PALETTE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))

// Les sprites : un caractère par pixel, '.' = transparent, 0 à 3 = ton de la palette.
const SPRITES = {
  // la voiture du joueur, vue de derrière : feux allumés, plaque 126
  player: [
    '.....33333333333333.....',
    '....3222222222222223....',
    '...322111111111111223...',
    '...321133333333331123...',
    '..33213333333333331233..',
    '.3222222222222222222223.',
    '322222222222222222222223',
    '300022222222222222220003',
    '300022233333333332220003',
    '322222230303330332222223',
    '322222233333333332222223',
    '333333333333333333333333',
    '.333................333.',
  ],
  // une citadine devant nous (feux arrière allumés)
  car: [
    '...333333333...',
    '..32222222223..',
    '..31111111113..',
    '.3333333333333.',
    '322222222222223',
    '300222222222003',
    '322222222222223',
    '333333333333333',
    '.33.........33.',
  ],
  // une camionnette, plus haute
  van: [
    '.3333333333333.',
    '.3222222222223.',
    '.3222222222223.',
    '.3211111111123.',
    '.3222222222223.',
    '322222222222223',
    '300222222222003',
    '322222222222223',
    '333333333333333',
    '.33.........33.',
  ],
  // un lampadaire, penché vers la route (à gauche de la route)
  lamp: ['.0333333', '.3.....3', '.......3', '.......3', '.......3', '.......3', '.......3', '.......3', '.......3', '.......3', '.......3', '.......3', '......333'],
  // l'enseigne « 126 » au néon, au bord de la route
  sign: [
    '33333333333333333',
    '32222222222222223',
    '32002020002000223',
    '32202022202022223',
    '32202020002000223',
    '32202020222020223',
    '32000020002000223',
    '32222222222222223',
    '33333333333333333',
    '........3........',
    '........3........',
    '........3........',
    '........3........',
  ],
} as const

type Ctx = CanvasRenderingContext2D
type Rows = readonly string[]

const mirror = (rows: Rows) => rows.map((r) => [...r.padEnd(rows[0].length, '.')].reverse().join(''))
const LAMP_R = mirror(SPRITES.lamp)

// chaque sprite est préparé une fois sur un petit canvas, puis agrandi sans lissage
const cache = new Map<Rows, HTMLCanvasElement>()
function bitmap(rows: Rows) {
  let c = cache.get(rows)
  if (!c) {
    c = document.createElement('canvas')
    c.width = Math.max(...rows.map((r) => r.length))
    c.height = rows.length
    paint(c.getContext('2d')!, rows, 0, 0)
    cache.set(rows, c)
  }
  return c
}

function paint(g: Ctx, rows: Rows, x: number, y: number) {
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const c = rows[j][i]
      if (c === '.') continue
      g.fillStyle = PALETTE[+c]
      g.fillRect(x + i, y + j, 1, 1)
    }
}

/** Un sprite posé au sol : (x, y) = le milieu de sa base ; scale = pixels d'écran par pixel de sprite. */
function standing(g: Ctx, rows: Rows, x: number, y: number, scale: number, clipY = H) {
  const src = bitmap(rows)
  const w = src.width * scale
  const h = src.height * scale
  if (w < 1 || h < 1) return
  const top = y - h
  const visible = Math.min(h, clipY - top)
  if (visible <= 0) return
  g.drawImage(src, 0, 0, src.width, src.height * (visible / h), Math.round(x - w / 2), Math.round(top), Math.round(w), Math.round(visible))
}

function text(g: Ctx, s: string, x: number, y: number, tone = 3, size = 8, align: CanvasTextAlign = 'left') {
  g.font = `${size}px "Press Start 2P", monospace`
  g.textAlign = align
  g.textBaseline = 'top'
  g.fillStyle = PALETTE[tone]
  g.fillText(s, Math.round(x), Math.round(y))
}

function box(g: Ctx, x: number, y: number, w: number, h: number) {
  g.fillStyle = PALETTE[0]
  g.fillRect(x, y, w, h)
  g.fillStyle = PALETTE[3]
  g.fillRect(x, y, w, 1)
  g.fillRect(x, y + h - 1, w, 1)
}

const pad = (n: number, w = 6) => String(Math.floor(n)).padStart(w, '0')
const blink = (t: number, hz = 2) => Math.floor(t * hz) % 2 === 0

// ——— la scène ———

export const HORIZON = 62
const CAM_H = 1000
const DEPTH = 0.84 // 1 / tan(fov / 2), fov ≈ 100°
const ROAD_W = 950 // demi-largeur de la route

// la ville au loin : hauteur des immeubles (fixe), quelques fenêtres allumées
const SKYLINE = Array.from({ length: 48 }, (_, i) => 5 + ((i * 37) % 13) + (i % 7 === 0 ? 8 : 0))
const STARS = Array.from({ length: 22 }, (_, i) => [(i * 53) % W, 15 + ((i * 29) % 30)] as const)
const wrap = (v: number, m: number) => ((v % m) + m) % m

function sky(g: Ctx, drift: number) {
  g.fillStyle = PALETTE[3]
  g.fillRect(0, 0, W, HORIZON)
  g.fillStyle = PALETTE[1]
  for (const [x, y] of STARS) g.fillRect(Math.round(wrap(x - drift * 0.2, W)), y, 1, 1)
  // la lune, en croissant
  const mx = Math.round(wrap(120 - drift * 0.3, W + 40)) - 20
  g.fillStyle = PALETTE[0]
  g.fillRect(mx - 3, 20, 7, 9)
  g.fillRect(mx - 4, 22, 9, 5)
  g.fillStyle = PALETTE[3]
  g.fillRect(mx + 1, 20, 4, 6)
  // les immeubles en silhouette
  const span = SKYLINE.length * 6
  for (let i = 0; i < SKYLINE.length; i++) {
    const x = Math.round(wrap(i * 6 - drift * 0.6, span)) - (span - W) / 2
    if (x < -6 || x > W) continue
    const h = SKYLINE[i]
    g.fillStyle = PALETTE[2]
    g.fillRect(x, HORIZON - h, 6, h)
    g.fillStyle = PALETTE[1]
    if (i % 3 === 0) g.fillRect(x + 1, HORIZON - h + 3, 1, 1)
    if (i % 4 === 1) g.fillRect(x + 4, HORIZON - h + 6, 1, 1)
  }
}

interface Proj {
  x: number
  y: number
  w: number
}

/** Dessine la route, le décor, le trafic et la voiture. */
function scene(g: Ctx, game: Route) {
  const base = Math.floor(game.position / SEG)
  const pct = (game.position % SEG) / SEG
  const camX = game.playerX * ROAD_W
  // le ciel glisse dans le sens du virage qui arrive
  let ahead = 0
  for (let i = 0; i < 12; i++) ahead += game.curve(base + i)
  game.skyDrift += ahead * 0.0025 * game.speedRatio
  sky(g, game.skyDrift * 40)

  g.fillStyle = PALETTE[3]
  g.fillRect(0, HORIZON, W, H - HORIZON)

  // projection du bord de chaque segment
  const pts: Proj[] = []
  let x = 0
  let dx = -game.curve(base) * pct
  for (let i = 0; i <= DRAW; i++) {
    const zc = Math.max(1, i * SEG - pct * SEG + 40)
    const s = (DEPTH * CAM_H) / zc
    pts.push({
      x: W / 2 + (s * (x - camX) * W) / 2 / CAM_H,
      y: HORIZON + (s * H) / 2,
      w: (s * ROAD_W * W) / 2 / CAM_H,
    })
    x += dx
    dx += game.curve(base + i)
  }

  // du plus proche au plus lointain : on ne dessine que ce qui dépasse au-dessus
  const clip: number[] = []
  let maxY = H
  for (let i = 0; i < DRAW; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    clip[i] = maxY
    if (b.y >= maxY) continue
    const n = base + i
    const stripe = Math.floor(n / 3) % 2 === 0
    const y1 = Math.min(a.y, maxY)
    for (let y = Math.max(HORIZON, Math.floor(b.y)); y < Math.ceil(y1); y++) {
      const t = (y - b.y) / Math.max(0.01, a.y - b.y)
      const cx = b.x + (a.x - b.x) * t
      const w = b.w + (a.w - b.w) * t
      const rumble = Math.max(1, w * 0.1)
      g.fillStyle = PALETTE[3]
      g.fillRect(0, y, W, 1) // bas-côté, dans le noir
      g.fillStyle = PALETTE[2]
      g.fillRect(Math.round(cx - w), y, Math.round(2 * w), 1) // route
      g.fillStyle = PALETTE[stripe ? 0 : 3]
      g.fillRect(Math.round(cx - w - rumble), y, Math.round(rumble), 1) // bordures
      g.fillRect(Math.round(cx + w), y, Math.round(rumble), 1)
      if (stripe) {
        // les deux lignes pointillées
        g.fillStyle = PALETTE[1]
        const lw = Math.max(1, Math.round(w * 0.035))
        g.fillRect(Math.round(cx - w / 3 - lw / 2), y, lw, 1)
        g.fillRect(Math.round(cx + w / 3 - lw / 2), y, lw, 1)
      }
      // le damier du prochain contrôle
      if (n % CHECK_EVERY === 0 && n > 0) {
        const sq = Math.max(1, Math.round(w / 6))
        for (let k = 0; k < 12; k++) {
          g.fillStyle = PALETTE[(k + y) % 2 ? 0 : 3]
          g.fillRect(Math.round(cx - w + k * sq), y, sq, 1)
        }
      }
    }
    maxY = b.y
  }

  // décor et voitures, du plus lointain au plus proche
  for (let i = DRAW - 1; i >= 1; i--) {
    const p = pts[i]
    const n = base + i
    const sc = p.w / 38 // un pixel de sprite à cette distance
    if (sc < 0.06) continue
    // lampadaires des deux côtés, et l'enseigne 126 de temps en temps
    if (n % 8 === 0) {
      const side = n % 16 === 0 ? -1 : 1
      const lx = p.x + side * p.w * 1.3
      standing(g, side < 0 ? SPRITES.lamp : LAMP_R, lx, p.y, sc * 2.4, clip[i])
    }
    if (n % 100 === 50) standing(g, SPRITES.sign, p.x - p.w * 1.8, p.y, sc * 2.2, clip[i])
    for (const c of game.cars) {
      if (Math.floor(c.z / SEG) !== n) continue
      const f = (c.z % SEG) / SEG
      const q = pts[i + 1]
      const cx = p.x + (q.x - p.x) * f + c.x * (p.w + (q.w - p.w) * f)
      const cy = p.y + (q.y - p.y) * f
      standing(g, c.kind ? SPRITES.van : SPRITES.car, cx, cy, sc * 1.7, clip[i])
    }
  }

  // la voiture du joueur : un petit rebond, et elle clignote après un choc
  if (!(game.flash > 0 && blink(game.flash, 10))) {
    const bounce = game.speed > 0 && blink(game.clock, game.offroad ? 16 : 5) ? 1 : 0
    standing(g, SPRITES.player, W / 2, H - 3 - bounce, 1)
  }
}

function hud(g: Ctx, game: Route) {
  g.fillStyle = PALETTE[3]
  g.fillRect(0, 0, W, 12)
  text(g, pad(game.score), 3, 2, 0)
  const t = Math.ceil(game.time)
  if (t > 5 || blink(game.clock, 4)) text(g, String(t).padStart(2, '0'), W / 2 + 6, 2, 0, 8, 'center')
  text(g, String(game.kmh).padStart(3, ' '), W - 3, 2, 1, 8, 'right')
  g.fillStyle = PALETTE[2]
  g.fillRect(0, 12, W, 1)
  if (game.checkFlash > 0 && blink(game.checkFlash, 4)) {
    box(g, 36, 22, 88, 14)
    text(g, `+${game.lastBonus} S`, W / 2, 25, 3, 8, 'center')
  }
}

function boardScreen(g: Ctx, game: Route) {
  g.fillStyle = PALETTE[0]
  g.fillRect(0, 0, W, H)
  g.fillStyle = PALETTE[3]
  g.fillRect(0, 0, W, 16)
  text(g, 'TOP 10', W / 2, 4, 0, 8, 'center')
  for (let i = 0; i < TOP; i++) {
    const e = game.board[i]
    const mine = i === game.myIndex
    if (mine && !blink(game.clock, 3)) continue
    const y = 20 + i * 10
    const tone = mine || i < 3 ? 3 : 2
    text(g, String(i + 1).padStart(2, ' '), 6, y, tone)
    text(g, e ? e.name : '---', 34, y, tone)
    text(g, e ? pad(e.score) : '------', W - 6, y, tone, 8, 'right')
  }
  g.fillStyle = PALETTE[3]
  g.fillRect(0, H - 14, W, 14)
  if (game.online || blink(game.clock, 0.5)) text(g, game.online ? 'A:COURIR B:MENU' : 'HORS LIGNE', W / 2, H - 11, game.online ? 0 : 1, 8, 'center')
  else text(g, 'A:COURIR B:MENU', W / 2, H - 11, 0, 8, 'center')
}

function nameScreen(g: Ctx, game: Route) {
  scene(g, game)
  box(g, 8, 24, W - 16, 94)
  text(g, 'TOP 10 !', W / 2, 31, 3, 8, 'center')
  text(g, pad(game.score), W / 2, 43, 2, 8, 'center')
  text(g, 'TES INITIALES', W / 2, 57, 3, 8, 'center')
  for (let i = 0; i < 3; i++) {
    const x = W / 2 - 30 + i * 30
    if (i === game.cursor) {
      g.fillStyle = PALETTE[3]
      g.fillRect(x - 10, 70, 20, 22)
      text(g, LETTERS[game.letters[i]], x + 1, 73, 0, 16, 'center')
      if (blink(game.clock)) {
        text(g, '<', x - 19, 77, 2)
        text(g, '>', x + 12, 77, 2)
      }
    } else text(g, LETTERS[game.letters[i]], x + 1, 73, i < game.cursor ? 3 : 1, 16, 'center')
  }
  text(g, 'A:OK  B:RETOUR', W / 2, 101, 2, 8, 'center')
}

function title(g: Ctx, game: Route) {
  scene(g, game)
  box(g, 10, 20, W - 20, 80)
  text(g, 'ROUTE', W / 2, 27, 3, 16, 'center')
  text(g, '126', W / 2, 45, 2, 16, 'center')
  if (blink(game.clock)) text(g, 'APPUIE SUR A', W / 2, 66, 3, 8, 'center')
  const best = game.board[0]
  text(g, best ? `N1 ${best.name} ${pad(best.score)}` : `RECORD ${pad(game.hi)}`, W / 2, 77, 2, 8, 'center')
  text(g, 'B : TOP 10', W / 2, 87, 2, 8, 'center')
}

function over(g: Ctx, game: Route) {
  scene(g, game)
  box(g, 10, 24, W - 20, 80)
  text(g, 'FIN DE COURSE', W / 2, 31, 3, 8, 'center')
  text(g, 'SCORE', W / 2, 46, 2, 8, 'center')
  text(g, pad(game.score), W / 2, 56, 3, 16, 'center')
  if (game.newHi) {
    if (blink(game.clock, 3)) text(g, 'NOUVEAU RECORD', W / 2, 78, 3, 8, 'center')
  } else text(g, `RECORD ${pad(game.hi)}`, W / 2, 78, 2, 8, 'center')
  if (game.clock > 1) text(g, game.qualifies ? 'A : TOP 10 !' : 'A : SUITE', W / 2, 90, 2, 8, 'center')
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

export function draw(g: Ctx, game: Route) {
  g.imageSmoothingEnabled = false
  if (game.phase === 'title') title(g, game)
  else if (game.phase === 'over') over(g, game)
  else if (game.phase === 'name') nameScreen(g, game)
  else if (game.phase === 'board') boardScreen(g, game)
  else {
    scene(g, game)
    hud(g, game)
    if (game.paused) {
      box(g, 40, 62, 80, 20)
      text(g, 'PAUSE', W / 2, 68, 3, 8, 'center')
    }
  }
  quantize(g)
}
