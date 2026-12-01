# Studio 126

Portfolio du studio **Studio 126** : la vraie pièce du studio, la nuit, en 3D (three.js), qu'on fait tourner comme un cube.
Les projets sont les vinyles accrochés au mur. La pièce se joue : batterie, guitares, clavier MIDI, néon, lampe, ovni.

La DA est décrite dans le skill `directeur-artistique` (palette, typos, voix, la pièce mur par mur).

## Lancer

```bash
npm install
npm run dev
```

`npm run build` vérifie les types puis construit dans `dist/`. Site statique, prêt pour Vercel (`vercel.json` gère les liens `/piste/<projet>`).

## Ajouter un projet

1. Une entrée dans `src/data/projects.ts` (titre, concept, stack, lien, couleurs, jingle).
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
| `src/main.ts` | Intro, interactions, fiche projet, contact, tracklist, mobile |

## Raccourcis

Batterie : `Espace` grosse caisse · `F` caisse claire · `J` charleston · `D` `K` toms · `S` tom basse · `L` crash · `G` ride.
`Échap` remet le disque dans sa pochette. `?debug` dans l'URL expose la scène pour les tests.
