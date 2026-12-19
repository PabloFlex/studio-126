import { del, list, put } from '@vercel/blob'
import { PREFIX, check, parsePath, pathFor, rank, type Entry } from '../src/game/scores.js' // l'extension est obligatoire pour Node (ESM)

// Le tableau des scores de Route 126, partagé par tous les visiteurs.
// GET  /api/scores → { scores: les 10 meilleures courses }
// POST /api/scores { name: 'ABC', score, duration } → { scores, rank }
//
// Stockage : Vercel Blob (BLOB_READ_WRITE_TOKEN, posée en branchant le store au projet).
// Une course = un fichier vide dont le nom porte tout (initiales, score, date) : on lit le tableau
// en listant les noms, sans ouvrir un seul fichier, et deux courses en même temps ne s'écrasent jamais.

const TOKEN = process.env.BLOB_READ_WRITE_TOKEN
/** au-delà, on supprime les courses qui ne sont plus dans les 100 premières */
const KEEP = 100
const PRUNE_AT = 300

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

async function all() {
  const out: { entry: Entry; url: string }[] = []
  let cursor: string | undefined
  do {
    const r = await list({ prefix: PREFIX, token: TOKEN, limit: 1000, cursor })
    for (const b of r.blobs) {
      const entry = parsePath(b.pathname)
      if (entry) out.push({ entry, url: b.url })
    }
    cursor = r.hasMore ? r.cursor : undefined
  } while (cursor)
  return out
}

// garde-fou simple : une même adresse ne poste pas plus de 6 courses par minute (par instance)
const recent = new Map<string, number[]>()
function tooFast(ip: string) {
  const now = Date.now()
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 60_000)
  hits.push(now)
  recent.set(ip, hits)
  if (recent.size > 5000) recent.clear()
  return hits.length > 6
}

export async function GET() {
  if (!TOKEN) return json({ error: 'Tableau indisponible' }, 503)
  try {
    return json({ scores: rank((await all()).map((b) => b.entry)) })
  } catch {
    return json({ error: 'Tableau indisponible' }, 503)
  }
}

export async function POST(request: Request) {
  if (!TOKEN) return json({ error: 'Tableau indisponible' }, 503)
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'inconnu'
  if (tooFast(ip)) return json({ error: 'Doucement' }, 429)
  const raw = await request.text()
  if (raw.length > 500) return json({ error: 'Requête trop longue' }, 413)
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'JSON invalide' }, 400)
  }
  const c = check(body)
  if (!c.ok) return json({ error: c.error }, 400)

  const entry: Entry = { name: c.name, score: c.score, at: Date.now() }
  const id = Math.random().toString(36).slice(2, 8)
  try {
    await put(pathFor(entry, id), '1', { access: 'public', addRandomSuffix: false, contentType: 'text/plain', token: TOKEN })
    const blobs = await all()
    const scores = rank(blobs.map((b) => b.entry))
    // le ménage : seules les 100 meilleures courses sont gardées
    if (blobs.length > PRUNE_AT) {
      const kept = new Set(rank(blobs.map((b) => b.entry), KEEP))
      const old = blobs.filter((b) => !kept.has(b.entry)).map((b) => b.url)
      if (old.length) await del(old, { token: TOKEN })
    }
    return json({ scores, rank: scores.findIndex((e) => e.at === entry.at && e.name === entry.name) }, 201)
  } catch {
    return json({ error: 'Tableau indisponible' }, 503)
  }
}
