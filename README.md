# Globe Expert

Quiz de géographie exigeant : drapeaux, capitales, continents, populations et superficies des 194 pays
(ONU + Vatican). Quatre modes de jeu, défi quotidien partageable, atlas de progression, badges et jokers.

## Lancer le projet

```bash
npm install
npm run dev      # serveur de dev sur http://localhost:5173
npm run build    # vérifie les types puis génère dist/
npm run preview  # sert le build
npm test         # tests de la logique de jeu (sans navigateur)
```

Stack : Vite + TypeScript, sans framework ni dépendance d'exécution.

## Les quatre modes

| Mode | Ce que c'est |
| --- | --- |
| **Défi du jour** | 20 questions tirées de la date : tout le monde a exactement la même partie. Une tentative par jour, un résultat à copier-coller (grille 🟩🟨🟥⬛), une série de jours à tenir. |
| **Partie libre** | Le quiz complet et réglable : type de question, saisie ou QCM, difficulté, série de 20 / survie / tour du monde (194 pays), continent. |
| **Entraînement ciblé** | 15 pays tirés au sort parmi ceux que tu rates le plus, sans chrono ni points. Met à jour ta progression. |
| **Duel** | Deux pays, une mesure (population ou superficie) : lequel gagne ? 10 s par manche, 20 manches. |

## Ce que le jeu retient de toi

- **Atlas personnel** : chaque pays est classé *jamais vu · fragile · en progrès · maîtrisé*
  (maîtrisé = 3 bonnes réponses et 75 % de réussite). Carte de drapeaux filtrable, barres de progression
  par continent, fiche détaillée de chaque pays (capitale, population, superficie, densité, ton historique).
- **19 badges** avec barre de progression, du premier cap jusqu'aux 194 pays maîtrisés.
- **Statistiques à vie** : précision, meilleure série, capitales trouvées, réponses éclair, temps de jeu.
- **Export / import de profil** en JSON, pour passer d'un navigateur à un autre.

## Règles de score

- Base 100 pts + bonus de vitesse (jusqu'à +100)
- Saisie ×1,5 par rapport au QCM
- Difficulté : Normal ×1 · Difficile ×1,5 · Extrême ×2,2
- Série : +10 % par bonne réponse d'affilée (max ×2)
- Réponse avec une petite faute : ×0,7 · question « continent » : ×0,6 · duel : ×1,2
- Joker utilisé : ×0,6

Deux jokers par partie : **50/50** (élimine la moitié des mauvaises réponses, ou révèle l'initiale et le
gabarit du mot en saisie) et **+ Temps** (rallonge le chrono de 60 %).

## Structure

```
index.html            Markup des 7 écrans (connexion, accueil, réglages, partie, fin, atlas, profil)
src/
  main.ts             UI : rendu des écrans, événements, chrono, jokers
  game.ts             Logique de jeu : paquets, questions, duels, fausses réponses, points
  daily.ts            Défi du jour : générateur à graine, série de jours, grille de partage
  badges.ts           Les 19 badges et leurs conditions
  match.ts            Validation des réponses saisies (accents, articles, fautes de frappe)
  config.ts           Options, difficultés, groupes de drapeaux ressemblants, pays rares
  storage.ts          Profils, maîtrise, réglages, export/import (localStorage)
  countries.ts        Les 194 pays : code ISO, nom, capitale, région, alias acceptés
  facts.ts            Population et superficie par pays (+ formatage)
  sound.ts            Petits sons générés en WebAudio, aucun fichier à charger
  types.ts            Types partagés
  style.css           Styles (thème clair/sombre/auto)
tests/game.test.ts    Tests de la logique : parties complètes, duels, jokers, badges, migration
public/flags/         Drapeaux SVG (code ISO.svg)
```

## Modifier

- **Ajouter ou corriger un pays** : `src/countries.ts` (+ le SVG dans `public/flags/` et les chiffres dans
  `src/facts.ts`). Les alias permettent d'accepter d'autres orthographes.
- **Changer les temps ou les multiplicateurs** : `DIFFICULTY` dans `src/config.ts`.
- **Ajouter des pièges en Extrême** : `LOOKALIKES` dans `src/config.ts`.
- **Ajouter un badge** : une entrée dans `BADGES` (`src/badges.ts`), avec `test` et, si c'est chiffré,
  `progress` pour la barre.
- **Changer le rythme du défi du jour** : `dailySeed` / `dailyNumber` dans `src/daily.ts`.

Les données de population et de superficie sont des ordres de grandeur (~2023), suffisants pour les duels
— qui écartent d'office les écarts inférieurs à 15 % — et pour les fiches, pas pour un annuaire statistique.

## Vers un classement partagé entre joueurs

Aujourd'hui tout vit dans le navigateur (`src/storage.ts`) et le PIN n'est qu'un hash simple, pas une vraie
sécurité. Le défi du jour est la façon de se comparer sans serveur : même partie pour tous, résultat
copiable. Pour un vrai classement commun, il faut une API et une base en ligne :

- `POST /auth/register`, `POST /auth/login` → token (JWT ou session)
- `POST /games` → enregistre une partie (config, score, série) ; le serveur met à jour points et records
- `GET /leaderboard?config=...` → classement global
- `GET /daily/:date` → la graine du jour, et `POST /daily/:date` pour le score (une fois par joueur)

Pour limiter la triche, le serveur devrait idéalement générer les questions et valider les réponses.

## Crédits

Drapeaux : [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons) (licence MIT, voir `public/flags/LICENSE`).
