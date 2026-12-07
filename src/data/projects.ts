// Les pistes du Studio 126. Chaque projet devient une pochette sur le mur aux vinyles.
// Pour en ajouter un : une entrée ici + un dessin de pochette dans src/scene/covers.ts.

/** La fiche technique, façon crédits au dos d'une pochette. Rien d'inventé : tout vient du repo. */
export interface Specs {
  stack: { label: string; items: string[] }[] // regroupée par rôle
  content: string[] // contenus, back-office, admin
  hosting: string[]
  tests: string[] // honnête : s'il n'y en a pas, on le dit
  choices: string[] // les choix techniques et pourquoi
}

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
  specs: Specs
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
    specs: {
      stack: [
        { label: 'Front', items: ['HTML, CSS et JavaScript vanilla, sans framework ni build'] },
        { label: '3D', items: ['CSS 3D (perspective, preserve-3d) pour la page qui tourne'] },
        { label: 'Typo', items: ['IM Fell English', 'Pinyon Script'] },
        { label: 'API du navigateur', items: ['Vibration', 'DeviceOrientation', 'pointer coarse / fine', 'prefers-reduced-motion'] },
      ],
      content: ['Pas de back-office : les textes sont écrits dans le HTML et mis à jour à la demande'],
      hosting: [
        'Vercel, site statique servi par le CDN, aucune étape de build',
        'Images en cache 1 jour + stale-while-revalidate 7 jours (vercel.json)',
        'Déploiement automatique à chaque push sur main',
      ],
      tests: ['Pas de tests automatisés : un site de ~2 000 lignes sans logique métier, vérifié à la main sur ordinateur et téléphone'],
      choices: [
        'Zéro dépendance : ~660 Ko en tout, rien à mettre à jour dans deux ans',
        'CSS 3D plutôt que WebGL : la page se tourne avec le GPU, sans charger de moteur',
        'Deux expériences selon le pointeur : un livre à la souris, un carnet à spirale au doigt',
        'Les animations se coupent si le système demande moins de mouvement',
      ],
    },
    colors: { bg: '#8a1c22', ink: '#f4ead6', accent: '#c9a24a' },
    jingle: { wave: 'triangle', notes: [0, 3, 7, 12, 15] },
  },
  {
    slug: 'olivier-ometz',
    side: 'A2',
    title: 'Olivier Ometz',
    client: 'Olivier Ometz, explorateur',
    concept: 'un carnet d’expéditions',
    kind: 'site & boutique',
    year: 2026,
    stack: ['Next.js', 'Sanity', 'three.js', 'globe.gl', 'Stripe'],
    url: 'https://olivierometz.com',
    pitch: 'On traverse les nuages en suivant une boussole, on fait tourner le globe de ses expéditions, puis on repart avec un tirage.',
    highlights: [
      'Intro three.js : boussole et traversée des nuages découpés dans ses photos',
      'Globe interactif et lignes de niveau dessinées en d3',
      'Boutique Stripe (tirages, précommandes, dons) et espace sponsors avec dossiers PDF',
      'Studio Sanity et admin maison pour qu’Olivier gère tout seul',
    ],
    specs: {
      stack: [
        { label: 'Front', items: ['Next.js 16.4 (App Router, Cache Components)', 'React 19.3', 'TypeScript', 'styled-components 6'] },
        { label: '3D & carto', items: ['three.js 0.186', 'globe.gl', 'd3-contour', 'topojson + world-atlas', 'Lenis'] },
        { label: 'Paiement', items: ['Stripe Checkout + webhooks'] },
        { label: 'Services', items: ['Resend (mails)', 'Vercel Blob', 'puppeteer-core + @sparticuz/chromium (PDF)', 'connecteur MCP pour Claude'] },
      ],
      content: [
        'Sanity 6 : studio intégré sur /studio, revalidation des pages à chaque publication (webhook)',
        'Admin maison protégé par mot de passe : commandes, stock, newsletter, dossiers sponsors',
        'Connecteur MCP : Olivier gère ses propositions aux marques depuis Claude',
      ],
      hosting: [
        'Vercel, fonctions serverless sur Node 24',
        'Domaine propre olivierometz.com',
        'Redirections 301 depuis l’ancien site WordPress',
        'Devise CHF ou EUR selon le pays du visiteur (en-tête géo de Vercel)',
      ],
      tests: ['Pas de suite de tests automatisés', 'TypeScript + ESLint (config Next) à chaque build'],
      choices: [
        'Pages mises en cache (« use cache ») et rafraîchies seulement quand Sanity publie',
        'Prix et stock relus côté serveur dans Sanity avant chaque paiement : le panier ne fait pas foi',
        'Dossiers sponsors en PDF générés à la volée, un par marque, par un Chrome sans tête',
        'Newsletter en double opt-in ; session admin signée, comparaison à temps constant',
      ],
    },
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
    specs: {
      stack: [
        { label: 'Front', items: ['React 19.2', 'TypeScript 5.9 strict', 'React Router 7'] },
        { label: 'Build', items: ['Vite 7'] },
        { label: 'Données', items: ['Modèle Shopify Storefront API (catalogue de démo)', 'État de démo en localStorage'] },
      ],
      content: ['Espace disquaire qui simule l’admin Shopify : fiches, stock, commandes, numéro de suivi'],
      hosting: [
        'Vercel, SPA statique (toutes les routes réécrites vers index.html)',
        'Deux domaines : backtoblackshop et backinblack.vercel.app',
        'Déploiement automatique à chaque push sur main',
      ],
      tests: [
        'Vitest : 25 tests unitaires sur les règles métier (pièces uniques, stock, PayPal, frais de port, champs perso)',
        'Playwright : 8 smoke tests × 3 appareils (ordinateur, Pixel 7, iPhone SE)',
        'GitHub Actions : typecheck, unitaires, build et smoke à chaque push, captures en cas d’échec',
      ],
      choices: [
        'Données au format Storefront : on branche Shopify Hydrogen sans réécrire le front',
        'Que des pièces uniques : stock à 1, un disque vendu disparaît du bac',
        'PayPal seul, envoi en France (6,90 €) ou dans l’UE (14,90 €), expédié à la main avec suivi',
      ],
    },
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
    specs: {
      stack: [
        { label: 'Front', items: ['Next.js 15.5 (App Router)', 'React 19.1', 'TypeScript', 'Tailwind 4 + styled-components'] },
        { label: '3D', items: ['React Three Fiber 9', 'drei 10', 'three.js 0.186'] },
        { label: 'Images', items: ['Panoramas 360° rendus sous Enscape (2:1, 4096 × 2048)'] },
        { label: 'Outils', items: ['glTF-Transform 4', 'meshoptimizer', 'tsx'] },
      ],
      content: [
        'Sanity 3 : studio en français sur /studio, avec Vision pour les requêtes',
        'Script d’import pour remplir le studio au lancement',
      ],
      hosting: [
        'Vercel, Node 24',
        'ISR : chaque page est régénérée au plus toutes les 60 s après une publication',
        'Maquettes 3D servies compressées',
      ],
      tests: ['Pas de tests automatisés', 'TypeScript + ESLint (config Next)'],
      choices: [
        'Un pipeline « npm run model » : géométrie meshopt, textures KTX2 (UASTC) ou WebP en repli',
        'Visite à pied avec collisions et marches, point de départ trouvé automatiquement',
        'ZQSD au clavier, joystick au doigt ; coupe horizontale pour voir le plan',
      ],
    },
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
    specs: {
      stack: [
        { label: 'Front', items: ['Next.js 16 (App Router)', 'React 19.2', 'TypeScript', 'Tailwind 4'] },
      ],
      content: ['Pas encore de back-office : catalogue et collections typés dans le code'],
      hosting: ['Vercel, Node 24'],
      tests: ['Pas de tests automatisés', 'ESLint (config Next)'],
      choices: [
        'Page /drop avec compte à rebours qui garde la boutique fermée jusqu’à la sortie',
        'Fiches produit avec choix de taille, popup newsletter',
        'Curseur en orbe lumineux qui suit la souris',
        'Maquette de boutique : produits de démo, pas encore de paiement',
      ],
    },
    colors: { bg: '#2c1535', ink: '#fbf4ff', accent: '#c28de2' },
    jingle: { wave: 'triangle', notes: [12, 16, 19, 24, 28] },
  },
]

export const CONTACT = {
  // À REMPLACER par la vraie adresse avant la mise en ligne.
  email: 'bonjour@studio126.fr',
  github: 'https://github.com/PabloFlex',
}
