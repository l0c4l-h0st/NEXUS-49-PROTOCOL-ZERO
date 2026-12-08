# 05 — Architecture technique

## 1. Vue d'ensemble

```
math/nexus49/n49 (règles, Python pur)          shared/game-data.json
        │  engine.play() → événements                    ▲ (paytable, modes, coûts, RTP)
        ▼                                                │
math/nexus49 (intégration Math SDK)  ──export_frontend.py┘
  run.py → livres + tables + index.json ──► publication Stake Engine (math)
  balance.py → poids (RTP exact)
  verify_books.py / report.py → contrôles et rapport
                                                     RGS Stake Engine
frontend/ (Svelte 5 + PixiJS 8 + TypeScript)   ◄────── /wallet/play → round.state = événements
  lib/rgs      client RGS (bigint, erreurs)
  lib/game     modèle de grille + lecteur d'événements (aucune décision)
  render/      rendu Pixi (illustrations du pack, dessins procéduraux en secours)
  components/  interface (Svelte)
```

Principe : **le front n'invente jamais un résultat**. Il reçoit la liste d'événements du tour
choisie par le RGS et la rejoue ; tout montant affiché provient des événements ou des
réponses du RGS.

## 2. Mathématique

| Fichier | Rôle |
|---|---|
| `n49/symbols.py`, `grid.py`, `paytable.py`, `tables.py` | symboles, grille avec gravité respectant les cases fixes, table de paiement, tables de poids |
| `n49/clusters.py` | détection et évaluation déterministes des clusters |
| `n49/engine.py` | moteur d'un tour complet (base, fonctions, bonus, plafond) |
| `n49/config.py` | profils, niveaux, modes, coûts d'achat, tables de génération biaisées |
| `n49/replay.py` | rejoue des événements et recalcule chaque gain (vérification) |
| `game_config.py`, `gamestate.py` | adaptation au Math SDK (critères, acceptation, enregistrements de forces) |
| `run.py` | génération complète : livres → pondération → configs → tests du SDK |
| `balance.py` | pondération exacte (fractions) des tables, parité PROTOCOL ZERO des modes BOOST |
| `verify_books.py` | vérification indépendante de chaque livre publié (multi-processus) |
| `export_frontend.py` | `shared/game-data.json` + paquets de démo (échantillons de livres publiés) |
| `make_fixtures.py` | tours de référence pour les tests croisés Python ↔ TypeScript |
| `report.py` | rapport mathématique et résumés `simulations/*.json` |

Commandes : voir `README.md` (`scripts/setup_math.sh`, `scripts/run_math.sh`).

## 3. Front-end

### Builds

| Commande | Sortie | Contenu |
|---|---|---|
| `npm run build` | `dist/` (≈ 840 Ko, polices incluses) | **production** : client RGS uniquement ; `__DEMO__` et `__DEV_PANEL__` valent `false`, le code de démo et le panneau de développement sont éliminés du bundle (vérifié par un test e2e et par recherche dans le bundle) |
| `npm run build:demo` | `dist-demo/` | démo locale : transport RGS simulé, paquets de livres réels, panneau DEV |
| `npm run dev` | serveur Vite | développement (démo locale si pas de `rgs_url`) |

Le build ne contient que des fichiers statiques (chemins relatifs `./`), sans aucune
requête externe : les polices (Orbitron, Share Tech Mono, licence OFL) sont embarquées.

### Cycle de vie d'une session (`lib/controller.svelte.ts`)

1. Lecture des paramètres (`lib/params.ts`) : `sessionID`, `rgs_url`, `lang`, `currency`,
   `device`, `social`, `demo`, paramètres de replay.
2. `authenticate` → solde, devise, niveaux de mise (jamais codés en dur), modes et coûts
   (le coût du RGS prime sur celui de la math), drapeaux de juridiction, tour actif.
3. Tour actif → **reprise** : la mise du tour est restaurée, les événements sont rejoués à
   partir de l'index sauvegardé (`round.event`), puis `end-round`.
4. Mise : contrôle du solde (pas d'appel `/play` si insuffisant) → `play(amount, mode)` →
   lecture des événements, sauvegarde de progression (`/bet/event` avec l'index de
   l'événement `freeSpin` au début de chaque tour gratuit) → `end-round` **uniquement si le tour est actif** (gain > 0) → solde.
5. Erreurs : message clair par code (`ERR_IPB`, `ERR_GLE`, pause, cadence, réseau,
   authentification, replay introuvable) ; une `rgs_url` absente ou invalide affiche une
   erreur (jamais la démo en production).

### Lecteur d'événements (`lib/game/player.svelte.ts`)

Applique chaque événement au modèle de grille (`board.ts`, miroir de `replay.py`), met à jour
l'état affiché (gains incrémentaux, multiplicateurs, énergie, tours restants, niveau) et
délègue l'animation au *presenter* (`lib/presenter.ts` → `render/renderer.ts`). Le saut
(SKIP) accélère les animations sans jamais sauter d'événement.

Le lecteur compose aussi les textes des annonces (titre + effet concret, `ev.*` dans
`i18n.ts`) et tient les statistiques du bonus pour le récapitulatif (tours joués, meilleur
multiplicateur appliqué à un gain). Trois écrans attendent le joueur, toujours bornés dans
le temps et automatiques en turbo, autoplay et replay (`ui.autoCrate`) :
- la caisse chiffrée (`CrateOverlay.svelte`) ;
- la fiche du niveau à l'entrée en bonus et au niveau supérieur, puis le récapitulatif de
  fin (`BonusCard.svelte`, règles par niveau dans `lib/levelRules.ts`) ;
- le gros gain (≥ 20×, `BigWin.svelte`), dont le compteur traverse les paliers.

Les montants des clusters sont des éléments de page (`.fx-layer`) : ils apparaissent au
centre du cluster (`render/outline.ts` → `anchorCell`) puis volent vers le compteur GAIN
visible (`[data-win-target]`), qui grimpe (`CountUp.svelte`). Le compteur affiche toujours
la valeur exacte dès que le tour est terminé.

**Signature : le MULTIPLICATEUR DU TOUR.** Après chaque événement, le lecteur recalcule la
somme des cœurs sur la grille (`coreSum` dans `board.ts`, plafonnée par `GAME.caps.coreMult`)
et l'expose dans `view.cores`, affichée dans le HUD (`[data-core-target]`). Sur un `spinWin`
multiplié, `presenter.multiply()` fait pulser les cœurs, envoie des pastilles « ×v » vers le
compteur, qui rebondit, puis une pastille « ×total » vers le gain. Un test Vitest vérifie que
chaque tour multiplié passe par cette étape et que le compteur montre bien `coreMult`.

**Accueil et achats.** `Welcome.svelte` s'ouvre au premier chargement (préférence `welcome`
dans les réglages locaux ; jamais en replay ni pendant une reprise). `FeatureMenu.svelte`
présente deux groupes, NIVEAUX BONUS et TOURS SPÉCIAUX, dont tous les textes viennent de
`shared/game-data.json` (`levels`, `modes[].featureSpin`). `ProfilePanel.svelte` met l'accès
aux fonctions en premier ; la volatilité est dans un `<details>` replié.

### Rendu (`render/`)

PixiJS 8 (WebGL). Le canevas est transparent ; le décor du niveau est une image CSS
derrière lui (`--bg-art`), choisie selon le niveau, l'orientation et la phase.

`art.ts` charge les illustrations embarquées (`src/assets/art/`, produites par
`scripts/import_assets.py`) :
- avant le premier plateau : l'atlas des symboles, son masque de lueur, les cadres de grille
  et la case ;
- ensuite : les effets ;
- à la première entrée dans PROTOCOL ZERO : l'atlas de ce niveau.

`symbols.ts` découpe une texture par symbole. Il compose les wilds et le MULTIPLIER CORE
avec leur texte (valeur, tours, mot WILD), et revient au dessin procédural si une image
manque.

Le moteur gère aussi les thèmes par niveau, la découpe des symboles à la grille et les
animations :
- révélé : l'ancienne grille tombe, la nouvelle arrive colonne par colonne avec rebond, et
  la tension avant un bonus (premier plateau d'un tour de base, dès 2 ZERO KEY) ;
- gains : grille assombrie, lueur teintée, contour qui épouse la forme du cluster
  (`render/outline.ts` : boucles autour des cases, retrait, coins arrondis, tracé progressif) ;
- cascades : dissolution numérique (chaque symbole retiré est découpé en 8 × 8 éclats de sa
  propre texture), puis chute avec rebond ;
- morphing, arcs électriques, portail de niveau, passage du drone ;
- flashs désactivables, aucune secousse d'écran.

Le canevas suit la taille de sa zone (`ResizeObserver`).

### Replay

`?replay=true&game&version&mode&event&rgs_url[&currency&amount&lang&social]` :
`GET /bet/replay/...` sans session, interface réduite (pas de solde ni de mise), bouton
PLAY puis PLAY AGAIN, affichage du coût du mode, du coût réel, du gain ; erreur claire si
introuvable.

### Démo locale (`lib/demo/`, build de démo uniquement)

`LocalDemoRgs` implémente la même interface que le client HTTP : 10 000 crédits fictifs
(`DEMO`), tirages pondérés dans des **échantillons de livres publiés** (paquets gzip
exportés par `export_frontend.py`), reprise après rechargement (localStorage), replay des
livres du paquet. Le panneau DEV force un critère (k3…k6, gain max, bonus) pour tester.
Le retour de la démo n'est **pas** le RTP du jeu (échantillon de 1 500 tirages par mode).

## 4. Internationalisation, devises, social

* Langue : le paramètre `lang` de l'URL de lancement prime ; sans lui, la langue du
  navigateur (`navigator.languages`).
* `lib/i18n.ts` : anglais (référence) et français ; repli anglais pour toute autre langue ;
  mode social = dictionnaire anglais sans termes interdits (testé automatiquement).
* `lib/money.ts`, `lib/currencies.ts` : montants `bigint`, symbole/décimales/position par
  devise, affichage exact des gains inférieurs au centime ; XSC/XGC sans « $ ».

## 5. Accessibilité et confort

Navigation clavier et focus des fenêtres, libellés ARIA, annonces `aria-live` des gains et
niveaux, réduction des animations et des flashs (suit `prefers-reduced-motion`), contrastes
élevés, barre d'espace configurable, son coupé possible partout, mise en page sans
défilement (desktop, mobile portrait/paysage, popout).

## 6. Tests

| Suite | Commande | Contenu |
|---|---|---|
| Python | `math/.venv/bin/python -m pytest math/tests` | clusters, grille, paytable, moteur (règles, plafonds, biais à support identique), fichiers publiés (RTP exact, coûts, noms de modes, parité PROTOCOL ZERO) |
| Vitest | `npm test` (frontend) | JSON bigint, devises, i18n et termes sociaux, reconstruction des grilles contre Python, client HTTP, démo locale, caisses, paquets |
| Playwright | `npm run e2e` (après les deux builds) | démo (tour, achat, reprise, replay, social, BOOST, 8 tailles d'écran, popout), production contre un RGS simulé (tour complet, `end-round` seulement pour les gains, `/bet/event`, modes absents, RGS injoignable, juridiction sociale, session/RTP, solde insuffisant, barre d'espace, autoplay confirmé, drapeaux `disabledAutoplay`/`disabledBuyFeature`, niveaux de mise lus dans `authenticate`, replay via `/bet/replay` et replay introuvable) |
| Vérification | `math/nexus49/verify_books.py` | rejoue chaque livre publié |
| Tout | `scripts/check_all.sh` | enchaîne les suites ci-dessus (voir `06_CONFORMITE.md`) |
