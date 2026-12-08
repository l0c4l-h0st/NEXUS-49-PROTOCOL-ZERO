# 09 — Étude de marché : ce qui fait marcher un slot, et ce que NEXUS 49 en a tiré

> Recherche faite en décembre 2026 sur les slots les plus joués (Stake Engine et grands
> studios), puis appliquée au jeu. Les chiffres de NEXUS 49 cités ici viennent des fichiers
> publiés ; le détail est dans [04_RAPPORT_MATHEMATIQUE.md](04_RAPPORT_MATHEMATIQUE.md).

## 1. Ce que font les jeux qui marchent

1. **La visibilité dépend du studio, pas seulement du jeu.**
   - Chaque semaine, Stake classe les nouveautés selon le rang du studio sur les 30 derniers jours.
   - La grande majorité des jeux restent à presque zéro joueur.
   - Les studios en tête sortent beaucoup de jeux (74 pour Paperclip Gaming, 25 pour Valkyrie).
2. **Un seul « crochet », compris en 10 secondes.**
   - Sugar Rush 1000 : la case où un symbole explose devient un multiplicateur qui double à chaque nouvelle explosion.
   - Gates of Olympus : des orbes multiplicateurs qui s'additionnent sur le tour.
   - Super Scatter : un scatter doré qui paie jusqu'à 50 000×.
   - La vignette du lobby et les premières secondes de jeu décident si le joueur reste.
3. **Un menu d'achat à paliers, avec des prix ronds.**
   - Ganja Snail, n° 2 de Stake Engine : chance de bonus à 3×, bonus à 100×, super bonus à 300×, tours spéciaux à 500× et 2 000×.
   - Wanted Dead or a Wild : 80×, 200×, 400×.
4. **Un gain max énorme qui tombe vraiment.** Waylanders Forge, n° 1 de Stake Engine, a un gain
   max de 80 085×. Un joueur l'a touché pour 80 M CA$, et la nouvelle a fait le tour des sites.
5. **Les règles se durcissent.**
   - Le RTP des nouveaux jeux est plafonné à 96,70 %.
   - Stake refuse les jeux trop proches de ceux d'un autre studio.
   - Les procédés qui trompent le joueur (fausses quasi-victoires, probabilités cachées) font refuser un jeu.

## 2. NEXUS 49 avant la refonte

| Point | NEXUS 49 | Leaders |
|---|---|---|
| RTP | 96,699 % | plafond 96,70 % |
| Gain max | 100 000× | 50 000× à 80 085× |
| Tours gagnants | 29 à 34 % | 28 % (Gates of Olympus) à 34 % (Sugar Rush 1000) |
| Fréquence du bonus | 1 sur 200 à 300 | 1 sur 310 (Sugar Rush Super Scatter) |
| Crochet | aucun : jauge d'énergie, deux sortes de multiplicateurs, événements, caisses, 19 symboles | un seul, visible tout de suite |
| Prix d'achat | 75×, 261×, 780× (calculés) | ronds, en paliers |
| Tours spéciaux achetables | aucun | courants (Ganja Snail, Hacksaw) |
| Vitrine | ni vignette, ni accueil, ni vidéo | soignée |

## 3. Décisions prises (validées par le porteur du projet)

| Question | Choix |
|---|---|
| Jeu de base | **simplifié** : clusters, wilds, wilds multiplicateurs et cœurs multiplicateurs. La jauge d'énergie, les événements système et les caisses ne vivent plus que dans les bonus. |
| Signature | **les CŒURS MULTIPLICATEURS** : un grand compteur « MULTIPLICATEUR DU TOUR » qui monte pendant le tour. Les cœurs volent vers le compteur, puis le total vole vers le gain. |
| Achats | **prix ronds + tours spéciaux** : BREACH 100×, OVERCLOCK 300×, SYSTEM COLLAPSE 1 000×, OVERRIDE SPIN 50×, SURGE SPIN 500×. |
| Profils de volatilité | **gardés, mais discrets** : DYNAMIC par défaut, STABLE et CHAOS dans un menu replié. |

## 4. Ce qui a changé dans le jeu

### Mathématique
- **Jeu de base :** plus de jauge, d'événements ni de caisses. Le RTP reste à 96,699 % : l'échelle des scatters est recalculée exactement.
- **BREACH :** 12 tours gratuits. Les ÉVÉNEMENTS SYSTÈME (DATA CORRUPTION 3×3, SIGNAL OVERRIDE) y sont déplacés.
- **OVERCLOCK :** 16 tours. **SYSTEM COLLAPSE :** 22 tours, nombre réglé pour tenir le prix rond de 1 000×.
- **Prix fixes :** on ne calcule plus le prix d'après le contenu.
  - Le contenu est réglé pour que le retour naturel tombe juste sous le prix × 96,699 %.
  - La part du gain max complète exactement le RTP.
  - Elle doit rester entre 1 sur 10 millions et 1 sur 5 000, sinon la génération s'arrête et demande un nouveau réglage.
- **Tours spéciaux :** un tour de base qui commence toujours par une DATA CORRUPTION, puis un SIGNAL OVERRIDE hors de la zone corrompue.
  - OVERRIDE : zone d'un symbole quelconque, 3 cœurs.
  - SURGE : zone d'un symbole haut, 5 cœurs de ×10 à ×100.
  - Ils peuvent déclencher BREACH, OVERCLOCK ou SYSTEM COLLAPSE, **jamais PROTOCOL ZERO** : 6 ZERO KEYS y sont impossibles par construction. Un test et le vérificateur de livres le contrôlent.

### Interface
- **Compteur « MULTIPLICATEUR DU TOUR »** dans le HUD, à côté du gain. Il est recalculé après chaque événement à partir de la grille et plafonné comme le moteur.
- **Animation de multiplication :**
  1. les cœurs pulsent ;
  2. des pastilles « ×v » volent vers le compteur, qui rebondit ;
  3. une pastille « ×total » vole vers le gain.
- **Panneau de gauche :**
  - le bouton ACCÈS FONCTION passe en premier et affiche « Bonus dès 100× · tours dès 50× » ;
  - BOOST vient ensuite ;
  - la volatilité est dans un menu replié.
- **Menu d'achat en deux groupes**, NIVEAUX BONUS et TOURS SPÉCIAUX. Chaque description vient des données exportées.
- **Écran d'accueil :** trois cartes (cœurs multiplicateurs, 4 niveaux bonus, gain max) et un bouton JOUER. On peut le désactiver (« Ne plus afficher »). Il ne s'ouvre jamais pendant un replay ni une reprise de partie.
- **Règles illustrées :**
  - le cœur multiplicateur est la première tuile ;
  - l'énergie est décrite comme une mécanique de bonus ;
  - les tours spéciaux et les événements de BREACH ont leur section.

### Vitrine (`marketing/`)
- `lobby_tile_3x4.png` (1200×1600) et `key_visual_16x9.png` (1920×1080).
  - Composés à partir du pack d'illustrations par `frontend/scripts/make_showcase.mjs`.
  - Les chiffres viennent de `shared/game-data.json`.
- `trailer.mp4` : 22 s, enregistrées depuis la démo par `frontend/scripts/make_trailer.mjs`.
  - Ce sont de vrais livres du pack de démo : l’écran d’accueil, un tour de base multiplié par un cœur ×100, un OVERCLOCK accéléré au montage, puis le visuel.
  - Pas de son : le son du jeu est synthétisé en direct et l'enregistreur ne le capte pas.

### Résultat (fichiers publiés, 100 000 livres par mode)

| | STABLE | DYNAMIC (défaut) | CHAOS |
|---|---|---|---|
| RTP | 96,699 % | 96,699 % | 96,699 % |
| Tours gagnants | 33,9 % | 32,2 % | 28,4 % |
| Un bonus tous les | 224 tours | 292 tours | 330 tours |
| Écart-type | 40,6 | 47,4 | 57,6 |

| Achat | Prix | RTP | Gain max (100 000×) |
|---|---|---|---|
| OVERRIDE SPIN | 50× | 96,699 % | 1 sur 47 270 |
| BREACH | 100× | 96,699 % | 1 sur 107 349 |
| OVERCLOCK | 300× | 96,699 % | 1 sur 53 609 |
| SURGE SPIN | 500× | 96,699 % | 1 sur 19 314 |
| SYSTEM COLLAPSE | 1 000× | 96,699 % | 1 sur 7 170 |

Un tour spécial déclenche aussi BREACH environ une fois sur 240. Le BOOST (3×) donne un
bonus tous les 48 à 72 tours, sans jamais augmenter la chance de PROTOCOL ZERO.

## 5. Ce qui n'a pas été fait, volontairement

- **Aucune copie d'un hit** : ni mécanique reprise à l'identique, ni nom, ni visuel. Stake refuse désormais ces jeux.
- **Aucun procédé trompeur** : pas de fausse quasi-victoire, pas de probabilité cachée, pas de prix présenté comme une remise. Les fréquences restent affichées dans les règles.

## 6. Limites

- **Aucun code ne garantit le succès.** Le placement se fait par studio : le plus gros levier hors code est de sortir d'autres jeux avec ce moteur et ce pipeline.
- **Le son reste synthétisé.** Il est prévu pour plus tard (briefs dans `ASSET_MANIFEST.md` § 12).
- **Le logotype du pack se lit « PROTOCOL ZER∆ » :** le O final est un triangle. À confirmer ou à reprendre avec le graphiste.

## Sources

- [Ventilation par jeu Stake Engine (stakeanalyzer)](https://stakeanalyzer.live/blog/stake-engine-slots-tested), [classement en direct (stakecruncher)](https://stakecruncher.com/slots-tracker)
- [Waylanders Forge](https://slotrover.com/slots/waylanders-forge/), [gain record de 80 M CA$](https://www.hugestakes.com/en/big-wins/stake-record-cad-80m-waylanders-forge-win-20261125-0047/)
- [Achats de Ganja Snail (Breakout Lobby)](https://breakoutlobby.com/studios/donut-gaming/ganja-snail), [Ganja Snail (Donut Gaming)](https://donut-gaming.com/games/ganja-snail/)
- [Plafond de RTP à 96,70 % et règle anti-copie](https://www.ltccasino.io/blog/pragmatic-play-pushes-stake-to-cap-rtp-on-indie-games)
- [Sorties et placement hebdomadaire (Stake Engine docs)](https://stake-engine.com/docs/operators/stake), [vignette et premières secondes (ArtHouse Labs)](https://arthouselabs.com/blog/prepare-game-for-stake-lobby-thumbnail-loading-first-session-ux)
- [Sugar Rush 1000](https://adventuregamers.com/online-slots/sugar-rush-1000), [Gates of Olympus Super Scatter](https://www.gameshub.com/online-casino/slots/gates-of-olympus-super-scatter/)
- [Spincharts Stake, 2025](https://www.freetips.com/casino/cryptocasinos/revealed-the-most-popular-online-slots-at-stake-20250515-0006/), [Paperclip Gaming](https://paperclip-gaming.com/games), [jeux à plusieurs paliers d'achat (Hacksaw)](https://www.freeslots99.com/blog/best-hacksaw-gaming-slots/)
