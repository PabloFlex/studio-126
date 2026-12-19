# Studio 126

Portfolio du studio **Studio 126** : la vraie pièce du studio, la nuit, en 3D (three.js), qu'on fait tourner comme un cube.
Les projets sont les vinyles accrochés au mur. La pièce se joue : batterie, guitares, clavier MIDI, néon, lampe, ovni.

La DA est décrite dans le skill `directeur-artistique` (palette, typos, voix, la pièce mur par mur).

## Lancer

```bash
npm install
npm run dev
```

`npm run build` vérifie les types puis construit dans `dist/`. Site statique, déployé sur Vercel à chaque push sur `main` (`vercel.json` gère les liens `/piste/<projet>`).

## Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | serveur de développement |
| `npm run typecheck` | vérification des types (TypeScript strict) |
| `npm test` | tests unitaires (Vitest) : store, projets, tracklist, murs |
| `npm run build` | types + build de production |
| `npm run e2e` | smoke tests et parcours end to end (Playwright, ordinateur + mobile) |
| `npm run check` | tout ce qui précède, comme la CI |

La CI GitHub Actions (`.github/workflows/ci.yml`) lance `check` à chaque push et pull request.

## Tests

- **Unitaires** (`tests/unit`) : les transitions du store (jouer, changer, ranger un vinyle, contact, lumière, son, ambiances, Moustache), la validité des projets (slugs, liens, couleurs, pochettes), la tracklist générée (ordre, liens, échappement HTML), les murs qui se baissent selon l'angle.
- **Smoke** (`tests/e2e/smoke.spec.ts`) : la page charge sans erreur, la tracklist est dans le HTML, marche sans JavaScript et s'affiche d'office en animations réduites.
- **End to end** (`tests/e2e/parcours.spec.ts`) : vinyle → platine → la pochette s'ouvre (aperçu chargé, description, bouton) → retour, lien direct, bouton retour du navigateur, pochette vide → contact, lumière, Moustache, Échap, batterie au clavier, pochette ouverte de haut en bas sur mobile, cordes qui ne saturent pas, et aucune pochette cachée depuis la vue d'accueil.

La 3D tourne en WebGL logiciel dans les tests : c'est lent, mais ça marche sans carte graphique (CI comprise).

## Ajouter un projet

1. Une entrée dans `src/data/projects.ts` (titre, concept, stack, lien, couleurs, jingle) et sa **fiche technique** (`specs` : stack par rôle avec les versions, contenus & back-office, hébergement, tests, choix techniques). Tout vient du repo du projet ; s'il n'y a pas de tests, on l'écrit. Un test unitaire refuse une fiche incomplète.
2. Un dessin de pochette dans `src/scene/textures.ts` (objet `COVERS`, clé = `slug`). Sans dessin, la pochette « ta pochette ici ? » s'affiche.

Le mur a 6 emplacements (2 rangées de 3). La tracklist (`Allumer la lumière`) est générée au build depuis la même liste.

## Organisation

| Fichier | Rôle |
| --- | --- |
| `src/data/projects.ts` | Les pistes, et l'adresse de contact (**à remplacer**) |
| `src/scene/room.ts` | La pièce, mur par mur, et ses lumières |
| `src/scene/textures.ts` | Tout ce qui est peint : pochettes, posters, tableau blanc, écrans |
| `src/scene/stage.ts` | Rendu, caméra isométrique, rotation, murs qui se baissent, sélection |
| `src/audio.ts` | Le son, 100 % Web Audio : boucle synthwave à 90 BPM, batterie, cordes, jingles |
| `src/state.ts` | L'état du site (store `zustand/vanilla`) : disque en cours, fiche, son, lumière, ambiance |
| `src/data/tracklist.ts` | La tracklist HTML générée au build |
| `src/scene/walls.ts` | Quels murs se baissent selon l'angle de la caméra |
| `src/main.ts` | Intro, interactions, fiche projet, contact, mobile ; l'interface suit le store |

## Raccourcis

Batterie : `Espace` grosse caisse · `F` caisse claire · `J` charleston · `D` `K` toms · `S` tom basse · `L` crash · `G` ride.
`Échap` remet le disque dans sa pochette. `?debug` dans l'URL expose la scène pour les tests.

## Statistiques

Vercel Web Analytics (onglet **Analytics** du projet sur vercel.com) : visiteurs, pages vues (chaque `/piste/<projet>` compte), pays, appareils, navigateurs et sites d'origine. Sans cookie ni donnée personnelle, donc pas de bandeau de consentement. Le script ne se charge que sur le site en ligne (`src/analytics.ts`).

Événements suivis : `Pochette ouverte`, `Visite d’un site` (depuis le bouton, l'aperçu ou la tracklist), `Contact`, `Son`, `Lumière`, `Moustache caressé`. Les événements personnalisés ne s'affichent que sur un plan Vercel Pro.

## La Game Boy : Bug Hunt

Un clic sur l'étagère aux Game Boy ouvre la console. Moustache attrape les bugs qui tombent du code : café = +5 s, ERR = un cœur en moins, 45 s par partie, record gardé dans le navigateur.

| Fichier | Rôle |
| --- | --- |
| `src/game/bughunt.ts` | La logique du jeu, sans DOM (testée dans `tests/unit/bughunt.test.ts`) |
| `src/game/render.ts` | L'écran 160 × 144 en quatre verts, les sprites |
| `src/game/pocket.ts` | La console : boucle, boutons (clavier et tactile), record |

Clavier : ← → (ou Q/A et D) pour bouger, Espace ou Entrée pour A, Z pour B (pause), Échap pour reposer la console.
