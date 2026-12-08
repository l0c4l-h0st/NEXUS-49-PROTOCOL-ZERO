# 08 — Plan de route et limites connues

> Ce prototype est **fonctionnel de bout en bout** (mathématique publiable, client RGS,
> démo locale, replay, tests), mais il n'est ni soumis ni approuvé. Ce document dit
> honnêtement ce qui manque et dans quel ordre le faire.

## 1. Ce qui est fait

| Domaine | État |
|---|---|
| Moteur mathématique | clusters déterministes, cascades, 5 wilds, cœurs multiplicateurs (la signature), jeu de base simplifié ; énergie, événements système et caisses chiffrées dans les 4 niveaux de bonus ; 2 tours spéciaux ; plafond de 100 000× sur le tour |
| Publication | 11 modes générés par le Math SDK officiel (100 000 livres chacun), RTP exact de 96,699 %, prix d'achat fixes et ronds, tests RGS du SDK 6/6, 1 100 000 livres rejoués par un vérificateur indépendant |
| Front-end | Svelte 5 + PixiJS 8, client RGS complet (authenticate, play, event, end-round, replay), reprise, juridictions, mode social, devises, anglais et français, accessibilité |
| Illustrations | pack d'assets intégré : 91 fichiers WebP optimisés (3,3 Mo) dans `frontend/src/assets/art/`, régénérables par `scripts/import_assets.py` (`ASSET_MANIFEST.md` § 15) |
| Démo locale | build séparé, crédits fictifs, tirages dans des livres réellement publiés, panneau DEV absent de la production |
| Tests | 60 tests Python, 73 tests Vitest, 36 tests Playwright (démo, production contre un RGS simulé, mobile, 8 tailles d'écran, popout, accueil, tours spéciaux) |
| Vitrine | vignette de lobby 3:4, visuel 16:9 et bande-annonce de 22 s dans `marketing/`, régénérables par `frontend/scripts/make_showcase.mjs` et `make_trailer.mjs` |
| Documentation | analyse des docs officielles, game design, spécification mathématique, rapport mathématique généré, architecture, conformité, direction artistique, étude de marché |

## 2. Limites connues

### Graphismes et son
* **Les illustrations du pack sont intégrées**, mais leur **contrôle qualité humain** n'est
  pas fait (`ASSET_MANIFEST.md` § 13) : non-ressemblance, reprise manuelle, traçabilité.
  Les relecteurs refusent souvent les visuels génériques ; c'est à juger avant soumission.
* **Défauts du pack** (`ASSET_MANIFEST.md` § 15.4) :
  - l'objectif du DRONE WILD est posé sur un carré blanc (corrigé à l'import, le master reste
    à reprendre) ;
  - L1 n'a que 5 broches par côté au lieu de 6 ;
  - certains décors ont une zone réservée en rectangle à bords francs (adoucie à l'import) ;
  - les plaques de fin de bonus sont presque invisibles.
* **Le pack ne contient aucun son** : musique et effets restent synthétisés (Web Audio),
  maquette de timing et non bande-son finale. C'est désormais le chantier n° 1.
* Des éléments du pack ne sont pas encore branchés : parallaxe des décors, balayages,
  distorsions, pluie (`ASSET_MANIFEST.md` § 15.3).
* Les polices (Orbitron, Share Tech Mono) sont des polices libres répandues ; une police
  d'affichage propre au jeu est recommandée.

### Mathématique
* **100 000 livres par mode** : c'est le bas de la fourchette recommandée. Une version
  candidate gagnerait à passer à 1 000 000 (`scripts/run_math.sh --sims 1000000`), au prix de
  fichiers plus lourds et d'un calcul plus long.
* Les gains maximaux des modes 1× et BOOST viennent **tous** de PROTOCOL ZERO, qui est rare
  (1 sur 98 361 à 1 sur 195 652 tours selon le profil). C'est voulu, mais un joueur ne
  verra presque jamais ce niveau : la promesse doit être présentée sans exagération.
* Le gain maximal de `stable` (1 sur 8,46 millions) est proche de la limite attendue de
  1 sur 10 millions : toute retouche de la paytable doit revérifier ce point.
* Mise de base maximale de **500 $** imposée par l'exposition à 100 000× : à reporter dans le
  profil de niveaux de mise de l'opérateur. Le repli à 50 000× reste possible (mise max
  1 000 $) mais demanderait de régénérer et de rééquilibrer les livres.
* Les contrôles non critiques sont tous au vert, mais la marge est faible sur l'écart-type de
  `chaos` (55,5 pour une limite de 60).

### Front-end
* **Démo locale** : son retour **n'est pas** le RTP du jeu. Elle tire dans un échantillon de
  1 500 livres par mode de base (60 par achat) ; une session de démo courte peut être très
  au-dessus ou au-dessous de 96,7 %.
* Les drapeaux `disabledTurbo`, `disabledSuperTurbo`, `disabledSpacebar`,
  `disabledSlamstop`, `disabledFullscreen` et `minimumRoundDuration` sont appliqués mais
  **sans test automatisé dédié**.
* Testé uniquement dans Chromium (desktop et émulation Pixel 7). **Aucun test sur
  appareil réel** (iOS Safari, Android, tablettes), ni sous Firefox ou WebKit.
* Deux langues seulement (anglais, français). Le mode social force l'anglais, comme le
  demande la documentation. Dans les règles, la partie illustrée est traduite ; les
  règles détaillées restent en anglais (texte de référence).
* La tension avant un bonus (colonnes ralenties) est un choix de présentation courant mais
  sensible : à faire valider par les relecteurs Stake Engine avant la soumission.
* Les animations ont été vérifiées sur des captures image par image (Chromium) ; leur
  fluidité sur un téléphone d'entrée de gamme reste à mesurer (dissolution : 64 éclats
  par symbole retiré).
* Poids : la production fait ≈ 4,1 Mo (dont 3,1 Mo d'illustrations), sans ressource
  externe. Au démarrage, ≈ 1,7 Mo sont chargés en paysage ; les décors des bonus suivent en
  tâche de fond. Les décors de PROTOCOL ZERO et son atlas ne sont chargés qu'à l'entrée dans
  ce niveau. Le build de démo (≈ 6 Mo) ajoute les paquets de livres.

### Intégration Stake Engine
* Le client a été testé contre un **RGS simulé** construit d'après la documentation, pas
  contre le vrai RGS : un premier essai sur l'environnement Stake Engine est indispensable.
* Les dimensions exactes des fenêtres *popout* et des « quatre tailles » des relecteurs ne
  sont pas documentées ; nous testons un éventail large (voir `01_…` § 10).
* Le prompt « AI review » officiel n'a pas encore été exécuté.

## 3. Plan de route

### Phase 1 — Version candidate technique (courte)
1. Déployer math et front sur un compte Stake Engine de test ; jouer chaque mode contre le
   vrai RGS (tour gagnant, perdant, bonus, reprise après fermeture d'onglet, replay).
2. Corriger les écarts de format éventuels entre le RGS réel et le RGS simulé.
3. Ajouter les tests manquants (drapeaux de juridiction restants), lancer Playwright sous
   Firefox et WebKit, tester sur 2 téléphones et 1 tablette réels.
4. Exécuter le prompt « AI review » et traiter ses retours.

### Phase 2 — Finition artistique
1. Contrôle qualité humain du pack intégré (`ASSET_MANIFEST.md` § 13).
2. Reprise des masters défectueux (§ 15.4), puis `scripts/import_assets.py` pour régénérer.
3. Composer la musique par niveau et masteriser les effets sonores ; les brancher dans
   `frontend/src/lib/audio.ts`.
4. Brancher, si voulu, les effets restants du pack (§ 15.3).
5. Déposer la tuile 3:4 et le visuel 16:9 dans l'éditeur Studio.
6. Revue de cohérence graphique sur appareils réels.

### Phase 3 — Soumission
1. Régénérer les livres à 1 000 000 par mode si retenu, régénérer le rapport
   (`scripts/run_math.sh`), vérifier les empreintes.
2. Relire la checklist `06_CONFORMITE.md` : toutes les lignes en TESTÉ ou VÉRIFIÉ, les
   lignes HUMAIN validées par la personne responsable.
3. Soumettre ; ne communiquer aucune date de sortie avant l'approbation.

## 4. Ce qui ne doit pas changer après publication

La documentation Stake Engine fige la mathématique et les modes d'une version publiée.
Toute modification de paytable, de poids, de coût ou de liste de modes impose une
nouvelle version mathématique et une nouvelle revue.
