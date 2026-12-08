# NEXUS 49 — PROTOCOL ZERO

Machine à sous originale à **clusters** (grille 7×7 qui s'agrandit jusqu'à 10×10) dans un
univers cyberpunk : NEXUS CITY, 2189. Conçue pour la plateforme **Stake Engine** :
mathématique produite avec le Math SDK officiel, front-end TypeScript / Svelte / PixiJS
qui ne fait que rejouer les événements choisis par le RGS.

> **Statut : prototype fonctionnel, non publié.** Aucun argent réel : la démo locale
> utilise des **crédits fictifs**. Rien n'est considéré comme approuvé avant la revue
> officielle de Stake Engine (voir `documentation/06_CONFORMITE.md`). Les illustrations du
> pack d'assets sont intégrées ; leur contrôle qualité reste à faire. Le pack ne contenant
> aucun son, les sons restent synthétisés (voir `ASSET_MANIFEST.md` § 15).

## Chiffres clés (issus des simulations publiées)

| | |
|---|---|
| Modes | 11 : `stable`, `dynamic`, `chaos` (1×) · `stable_boost`, `dynamic_boost`, `chaos_boost` (3×) · bonus achetables `breach` (100×), `overclock` (300×), `collapse` (1 000×) · tours spéciaux `override` (50×), `surge` (500×) |
| Signature | les **cœurs multiplicateurs** : leurs valeurs s'additionnent dans le MULTIPLICATEUR DU TOUR, qui multiplie le gain du tour |
| RTP | **96,699 %** dans chaque mode (fraction exacte des poids publiés, jamais au-dessus de 96,70 %) |
| Gain maximal | **100 000×** la mise de base, plafonné sur le tour entier |
| Simulations | 100 000 livres par mode, 1 100 000 livres rejoués et vérifiés |
| Contrôles Stake Engine | tests critiques OK, contrôles de risque 6/6, mise de base max 500 $ |

Détails, distributions et limites : `documentation/04_RAPPORT_MATHEMATIQUE.md` (généré).

## Structure du dépôt

```
math/nexus49/        moteur de règles (n49/) + intégration Math SDK, pondération, vérification, rapport
math/tests/          tests Python
frontend/            client Svelte 5 + PixiJS 8 + TypeScript (Vite), tests Vitest et Playwright
                     (illustrations optimisées : frontend/src/assets/art/)
shared/              game-data.json : données de règles exportées de la math pour le front
simulations/         résumés des simulations (statistiques, contrôles, empreintes SHA-256)
documentation/       analyse des docs officielles, game design, spécifications, rapports, étude de marché
marketing/           vignette de lobby 3:4, visuel 16:9 et bande-annonce (scripts dans frontend/scripts/)
assets/              notes par famille d'assets (masters dans le Drive du projet ; voir ASSET_MANIFEST.md § 15)
scripts/             installation du Math SDK, chaîne mathématique, import des assets, contrôles
tests/               index des suites de tests (elles vivent à côté du code)
```

## Démarrage rapide

Prérequis : Node.js 22, Python 3.12 ou plus récent, git.

### Jouer la démo locale (crédits fictifs)

```bash
cd frontend && npm ci && npm run dev
```

Ouvrir l'adresse affichée par Vite. Sans `rgs_url`, le build de développement utilise le
RGS local de démonstration, qui tire dans de **vrais livres publiés** (échantillon : son
retour n'est pas le RTP du jeu). Build statique de la démo : `npm run build:demo` puis
`npx vite preview --outDir dist-demo`.

### Build de production

```bash
cd frontend && npm run build
```

`frontend/dist/` ne contient ni démo ni panneau de développement. Le jeu se lance avec les
paramètres Stake Engine : `?sessionID=…&rgs_url=…&lang=en&currency=USD[&device=…&social=true]`.
Sans `lang`, le jeu prend la langue du navigateur (anglais ou français, repli anglais).
Replay : `?replay=true&game=…&version=…&mode=…&event=…&rgs_url=…[&currency=…&amount=…]`.

### Mathématique

```bash
scripts/setup_math.sh
```

Installe le Math SDK officiel à un commit fixé dans `math/.sdk/` et un environnement
Python dans `math/.venv/`.

```bash
scripts/run_math.sh
```

Simule, pondère, vérifie chaque livre, exporte les données du front et régénère le rapport.
Les fichiers à publier sont dans `math/nexus49/library/publish_files/` (non versionnés,
empreintes dans `simulations/publish_sha256.json`). Options : `--sims 1000000` pour une
version candidate, `--skip-sims` pour repondérer des livres existants.

### Illustrations

Les masters (PNG pleine résolution) restent dans le dossier Drive du projet. Les fichiers du
jeu, déjà optimisés et versionnés, sont dans `frontend/src/assets/art/`. Pour les régénérer
après une retouche des masters (Pillow requis) :

```bash
python3 scripts/import_assets.py <dossier_du_pack>
```

Correspondances, éléments non utilisés et défauts relevés : `ASSET_MANIFEST.md` § 15.

### Vitrine (vignette, visuel, bande-annonce)

```bash
cd frontend && node scripts/make_showcase.mjs
```

```bash
cd frontend && npm run build:demo && node scripts/make_trailer.mjs
```

Le premier script compose `marketing/lobby_tile_3x4.png` et `marketing/key_visual_16x9.png` à
partir du pack ; le second enregistre la démo et monte `marketing/trailer.mp4` (ffmpeg requis).

### Tous les contrôles

```bash
scripts/check_all.sh
```

Tests Python, `svelte-check`, Vitest, les deux builds, absence d'URL externe dans le bundle
de production, puis Playwright (desktop et mobile).

## Documentation

| Document | Contenu |
|---|---|
| `documentation/01_ANALYSE_DOCUMENTATION_STAKE_ENGINE.md` | lecture des docs officielles, écarts avec le cahier des charges et décisions |
| `documentation/02_GAME_DESIGN.md` | règles, symboles, paytable, fonctions, bonus, modes, jeu responsable |
| `documentation/03_SPECIFICATION_MATHEMATIQUE.md` | algorithme des clusters, ordre des multiplicateurs, protocole d'événements |
| `documentation/04_RAPPORT_MATHEMATIQUE.md` | rapport généré à partir des fichiers publiés |
| `documentation/05_ARCHITECTURE_TECHNIQUE.md` | architecture, cycle de session RGS, replay, démo, tests |
| `documentation/06_CONFORMITE.md` | checklist de conformité avec preuves et statuts |
| `documentation/07_DIRECTION_ARTISTIQUE.md` | palette, environnements, mouvement, design sonore |
| `documentation/08_PLAN_ET_LIMITES.md` | limites connues et plan de route |
| `documentation/09_ETUDE_DE_MARCHE.md` | ce qui fait marcher les slots les plus joués, sources, et ce que le jeu en a tiré |
| `ASSET_MANIFEST.md` | **bible de direction artistique** : planche de référence, méthode anti-« rendu IA », prompts détaillés de chaque asset (symboles, décors, interface, effets), briefs musique et effets sonores, contrôle qualité ; § 15 : intégration du pack |

## Jeu responsable

Pas de progression entre les tours, autoplay uniquement après confirmation, confirmation de
tout mode coûtant plus de 2× la mise, options de réduction des animations et des flashs,
respect des drapeaux de juridiction (minuteur de session, position nette, RTP, désactivation
de l'autoplay, du turbo ou de l'accès aux fonctions). Le jeu ne présente aucun « quasi-gain »
fabriqué : il n'affiche que les événements du tour tirés par le RGS.
