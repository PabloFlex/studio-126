// Les pistes du Studio 126. Chaque projet devient une pochette sur le mur aux vinyles.
// Pour en ajouter un : une entrée ici + un dessin de pochette dans src/scene/covers.ts.

export interface Project {
  slug: string
  side: string // A1, A2… (ordre du mur)
  title: string
  client: string
  concept: string // en trois mots
  kind: string
  year: number
  stack: string[]
  url: string
  pitch: string
  highlights: string[]
  colors: { bg: string; ink: string; accent: string }
  jingle: { wave: OscillatorType; notes: number[] } // notes en demi-tons au-dessus de La 220 Hz
}

export const PROJECTS: Project[] = [
  {
    slug: 'daphne',
    side: 'A1',
    title: 'Les Chroniques de Daphné',
    client: 'Daphné, chargée de com',
    concept: 'un livre ancien',
    kind: 'portfolio',
    year: 2026,
    stack: ['HTML', 'CSS', 'JS'],
    url: 'https://daphne-portfolio.vercel.app',
    pitch: 'Un portfolio qu’on ouvre en brisant un sceau de cire, puis qu’on feuillette comme un vieux livre anglais.',
    highlights: [
      'Double page qui se tourne en 3D, signets d’index, plume en guise de curseur',
      'Sur mobile : un carnet à spirale, un sceau à maintenir, des vibrations',
      'Zéro build : du HTML, du CSS et du JS à la main',
    ],
    colors: { bg: '#8a1c22', ink: '#f4ead6', accent: '#c9a24a' },
    jingle: { wave: 'triangle', notes: [0, 3, 7, 12, 15] },
  },
  {
    slug: 'olivier-ometz',
    side: 'A2',
    title: 'Olivier Ometz',
    client: 'Olivier Ometz, explorateur',
    concept: 'un carnet d’expéditions',
    kind: 'site vitrine',
    year: 2026,
    stack: ['Next.js', 'Sanity', 'three.js', 'globe.gl', 'Stripe'],
    url: 'https://olivierometz.com',
    pitch: 'On traverse les nuages en suivant une boussole, puis on fait tourner le globe de ses expéditions.',
    highlights: [
      'Intro three.js : boussole et traversée des nuages découpés dans ses photos',
      'Globe interactif et lignes de niveau dessinées en d3',
      'Studio Sanity pour qu’Olivier publie seul ses voyages',
    ],
    colors: { bg: '#f6f0e6', ink: '#2b211a', accent: '#e07a35' },
    jingle: { wave: 'sine', notes: [0, 7, 12, 14, 19] },
  },
  {
    slug: 'back-to-black',
    side: 'A3',
    title: 'Back To Black Shop',
    client: 'Back To Black, disquaire',
    concept: 'un disquaire en BD',
    kind: 'e-commerce',
    year: 2026,
    stack: ['React', 'TypeScript', 'Vite', 'Vitest', 'Playwright'],
    url: 'https://backtoblackshop.vercel.app',
    pitch: 'La boutique d’un disquaire de quartier dessinée en BD, pour les pressages japonais et les vinyles de collection.',
    highlights: [
      'Le vinyle sort de sa pochette sur chaque fiche produit',
      'Un espace disquaire qui simule l’admin Shopify',
      'Données au format Shopify Storefront, prêtes pour Hydrogen',
    ],
    colors: { bg: '#fffaf1', ink: '#2a2420', accent: '#e9b949' },
    jingle: { wave: 'square', notes: [0, 0, 10, 12, 7] },
  },
  {
    slug: 'lucie-krausch',
    side: 'B1',
    title: 'Lucie Krausch',
    client: 'Lucie Krausch, architecte d’intérieur',
    concept: 'une visite pièce par pièce',
    kind: 'portfolio',
    year: 2026,
    stack: ['Next.js', 'Sanity', 'React Three Fiber'],
    url: 'https://lucie-krausch-portfolio.vercel.app',
    pitch: 'On visite ses projets pièce par pièce, du rendu au panorama 360°, puis on se balade dans la maquette 3D.',
    highlights: [
      'Panoramas 360° et visualiseur de maquettes (vue, coupe, visite à pied)',
      'Mise en page fidèle à la maquette validée par Lucie',
      'Studio Sanity en français pour publier un projet en cinq minutes',
    ],
    colors: { bg: '#f3f3f0', ink: '#111770', accent: '#111770' },
    jingle: { wave: 'sine', notes: [12, 7, 3, 0] },
  },
  {
    slug: 'millie',
    side: 'B2',
    title: 'Millie’s Magic World',
    client: 'Millie’s Magic World',
    concept: 'une boutique féerique',
    kind: 'boutique',
    year: 2025,
    stack: ['Next.js', 'Tailwind'],
    url: 'https://milliemagicworld.vercel.app',
    pitch: 'Une boutique inclusive qui ressemble à un livre de contes : violet profond, paillettes et lettrines.',
    highlights: ['Univers féerique de bout en bout', 'Boutique pensée pour tout le monde'],
    colors: { bg: '#2c1535', ink: '#fbf4ff', accent: '#c28de2' },
    jingle: { wave: 'triangle', notes: [12, 16, 19, 24, 28] },
  },
]

export const CONTACT = {
  // À REMPLACER par la vraie adresse avant la mise en ligne.
  email: 'bonjour@studio126.fr',
  github: 'https://github.com/PabloFlex',
}
