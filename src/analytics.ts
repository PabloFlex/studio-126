import { inject, track as vercelTrack } from '@vercel/analytics'

// Vercel Web Analytics : visites, pages (/piste/<projet> compris), pays, appareils,
// sites d'origine. Sans cookie et sans donnée personnelle, donc pas de bandeau.
// Rien en local ni pendant les tests : seulement sur le site en ligne.
const live = typeof location !== 'undefined' && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname)

if (live) inject({ mode: 'production' })

/** Un moment qui compte (pochette ouverte, clic vers un site, contact…). */
export function track(name: string, data?: Record<string, string | number | boolean>) {
  if (live) vercelTrack(name, data)
}
