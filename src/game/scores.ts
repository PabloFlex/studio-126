// Le tableau des scores de Route 126 : partagé entre le jeu (navigateur) et l'API (/api/scores).
// Rien ici ne dépend du navigateur ni de Node : la même règle s'applique des deux côtés.

export interface Entry {
  name: string
  score: number
  /** date de la course (ms) : à score égal, le premier arrivé reste devant */
  at: number
}

export const TOP = 10
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
/** Points par seconde au maximum (vitesse maximale tout le long), avec une marge. */
export const MAX_RATE = 110
/** Une course ne dure pas plus d'une heure. */
export const MAX_DURATION = 3600
export const PREFIX = 'scores/'

// Trois lettres, ça suffit pour écrire des bêtises : on refuse les plus évidentes.
const BLOCKED = new Set([
  'ASS', 'CUL', 'CON', 'FAG', 'FCK', 'FUK', 'FUC', 'KKK', 'NAZ', 'NIG', 'NIK', 'NIQ', 'NTM', 'PDE', 'PUT', 'SEX', 'SS', 'TIT', 'WTF', 'ZOB',
])

export const cleanName = (s: unknown) => (typeof s === 'string' ? s.toUpperCase() : '')

export type Check = { ok: true; name: string; score: number } | { ok: false; error: string }

/** Contrôle une course envoyée au tableau : trois lettres, un score possible pour la durée annoncée. */
export function check(body: unknown): Check {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Requête vide' }
  const b = body as Record<string, unknown>
  const name = cleanName(b.name)
  if (!/^[A-Z]{3}$/.test(name)) return { ok: false, error: 'Trois lettres, de A à Z' }
  if (BLOCKED.has(name)) return { ok: false, error: 'Ces initiales ne passent pas' }
  const score = b.score
  const duration = b.duration
  if (typeof score !== 'number' || !Number.isInteger(score) || score <= 0) return { ok: false, error: 'Score invalide' }
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0 || duration > MAX_DURATION)
    return { ok: false, error: 'Durée invalide' }
  if (score > duration * MAX_RATE + 50) return { ok: false, error: 'Score impossible pour cette durée' }
  return { ok: true, name, score }
}

/** Une course = un fichier : son nom porte tout (initiales, score, date), pas besoin de l'ouvrir. */
export const pathFor = (e: Entry, id: string) => `${PREFIX}${e.name}-${e.score}-${e.at}-${id}`

export function parsePath(p: string): Entry | null {
  const m = /^scores\/([A-Z]{3})-(\d{1,9})-(\d{10,15})-[a-z0-9]+$/.exec(p)
  return m ? { name: m[1], score: +m[2], at: +m[3] } : null
}

const byRank = (a: Entry, b: Entry) => b.score - a.score || a.at - b.at

/** Les meilleures courses, de la première à la dixième. */
export const rank = (entries: Entry[], top = TOP) => [...entries].sort(byRank).slice(0, top)

/** Ce score entre-t-il dans le tableau ? */
export const qualifies = (score: number, board: Entry[]) =>
  score > 0 && (board.length < TOP || byRank({ name: '', score, at: Infinity }, board[TOP - 1]) < 0)

/** Place une course dans le tableau ; index = sa place (ou -1 si elle n'y entre pas). */
export function insert(board: Entry[], e: Entry) {
  const next = rank([...board, e])
  return { board: next, index: next.indexOf(e) }
}
