# Globe Expert

Quiz de géographie très difficile : drapeaux et capitales des 194 pays (ONU + Vatican), avec chronomètre, score, séries, records et profils.

## Lancer le projet

```bash
npm install
npm run dev      # serveur de dev sur http://localhost:5173
npm run build    # vérifie les types puis génère dist/
npm run preview  # sert le build
```

Stack : Vite + TypeScript, sans framework ni dépendance d'exécution.

## Structure

```
index.html            Markup des 5 écrans (connexion, menu, partie, fin, classement)
src/
  main.ts             UI : rendu des écrans, événements, chrono
  game.ts             Logique de jeu : paquet, questions, fausses réponses, calcul des points
  match.ts            Validation des réponses saisies (accents, articles, fautes de frappe)
  config.ts           Options, difficultés, groupes de drapeaux ressemblants, pays rares
  storage.ts          Profils, records et réglages (localStorage)
  countries.ts        Les 194 pays : code ISO, nom, capitale, région, alias acceptés
  types.ts            Types partagés
  style.css           Styles (thème clair/sombre automatique)
public/flags/         Drapeaux SVG (code ISO.svg)
```

## Règles de score

- Base 100 pts + bonus de vitesse (jusqu'à +100)
- Saisie ×1,5 par rapport au QCM
- Difficulté : Normal ×1 · Difficile ×1,5 · Extrême ×2,2
- Série : +10 % par bonne réponse d'affilée (max ×2)
- Réponse avec une petite faute : ×0,7

## Modifier

- **Ajouter ou corriger un pays** : `src/countries.ts` (+ le SVG dans `public/flags/`). Les alias permettent d'accepter d'autres orthographes.
- **Changer les temps ou les multiplicateurs** : `DIFFICULTY` dans `src/config.ts`.
- **Ajouter des pièges en Extrême** : `LOOKALIKES` dans `src/config.ts`.

## Vers une vraie app avec comptes

Aujourd'hui les profils et le classement sont stockés dans le navigateur (`src/storage.ts`) et le PIN n'est qu'un hash simple, pas une vraie sécurité. Pour des comptes partagés entre appareils, remplace `loadStore`, `saveStore` et `login` par des appels à une API :

- `POST /auth/register`, `POST /auth/login` → token (JWT ou session)
- `POST /games` → enregistre une partie (config, score, série) ; le serveur met à jour points et records
- `GET /leaderboard?config=...` → classement global

Pour limiter la triche, le serveur devrait idéalement générer les questions et valider les réponses.

## Crédits

Drapeaux : [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons) (licence MIT, voir `public/flags/LICENSE`).
