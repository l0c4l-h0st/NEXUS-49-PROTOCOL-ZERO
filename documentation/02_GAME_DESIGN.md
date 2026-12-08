# 02 — Game design : NEXUS 49 — PROTOCOL ZERO

> Spécification fonctionnelle. Les valeurs chiffrées proviennent du code
> (`math/nexus49/n49/config.py`, `paytable.py`, `engine.py`) : en cas de différence, le
> code et le rapport mathématique font foi.

## 1. Concept

2189, NEXUS CITY. Une mégapole gouvernée par le réseau NEXUS-49. Le joueur est un
*runner* qui s'infiltre dans le cœur du système, couche après couche :

| Niveau | Environnement | Grille | Ambiance |
|---|---|---|---|
| Jeu de base | Le réseau de surface de NEXUS CITY | 7×7 | néon cyan/violet sur nuit bleue (#080B14) |
| BREACH | brèche dans le pare-feu | 7×7 | cyan / magenta, glitchs |
| OVERCLOCK | les processeurs s'emballent | 8×8 | orange / lime, chaleur |
| SYSTEM COLLAPSE | le réseau s'effondre | 9×9 | magenta / orange, débris |
| PROTOCOL ZERO (caché) | le noyau, en dehors du temps | 10×10 | noir, blanc, écarlate, distorsion |

Palette et ambiances détaillées : `07_DIRECTION_ARTISTIQUE.md`.

Promesse de jeu : un jeu à clusters lisible au premier tour, avec **une signature** : les
**CŒURS MULTIPLICATEURS**. Leurs valeurs s'additionnent dans un grand compteur,
« MULTIPLICATEUR DU TOUR », qui multiplie le gain du tour. Le jeu de base s'en tient aux
clusters, aux wilds et aux multiplicateurs. La profondeur (énergie, événements système,
caisses, phases) vit dans les quatre bonus progressifs. Les trois profils de volatilité
restent disponibles dans un menu replié (DYNAMIC par défaut). Choix et sources :
`09_ETUDE_DE_MARCHE.md`.

## 2. Règles de base

* Grille 7×7 en jeu de base. Gains par **clusters** : au moins **5** symboles identiques
  reliés **orthogonalement** (pas en diagonale).
* Après chaque gain, les symboles gagnants disparaissent, ceux du dessus tombent, de
  nouveaux symboles arrivent par le haut (**cascade**). Les cascades continuent tant qu'un
  cluster paie (100 étapes au maximum par tour de rouleaux, règle de sécurité documentée).
* Les gains sont exprimés en multiples de la mise de base et payés une fois le tour terminé.
* Gain maximal : **100 000× la mise de base**, appliqué au tour entier (jeu de base + bonus).
  Quand il est atteint, le tour s'arrête immédiatement.

## 3. Symboles

Noms et objets du cahier des charges (§ 7). Apparence détaillée et prompts de production :
`ASSET_MANIFEST.md` § 5.

| Code | Nom | Rôle |
|---|---|---|
| L1 | DATA CHIP | bas : puce électronique bleue |
| L2 | ENERGY CELL | bas : batterie énergétique verte |
| L3 | NEON CIRCUIT | bas : circuit imprimé violet |
| L4 | ACCESS KEY | bas : clé d'accès holographique (carte rectangulaire) |
| L5 | SIGNAL MODULE | bas : module de communication orange |
| H1 | CYBER DRONE | haut : drone militaire futuriste |
| H2 | QUANTUM CORE | haut : réacteur quantique |
| H3 | CYBER MASK | haut : masque technologique |
| H4 | NEXUS CRYSTAL | haut : cristal énergétique |
| H5 | AI OVERLORD | haut (meilleur) : visage stylisé de l'intelligence artificielle NEXUS |
| W | WILD | remplace tous les symboles payants |
| MW | MULTIPLIER WILD | wild portant ×2, ×3 ou ×5 |
| EW | EXPANDING WILD | en apparaissant, transforme ses 4 voisins payants (ou wilds simples) en W |
| SW | STICKY WILD | bonus : reste en place pendant N tours (3 ; 2 dans PROTOCOL ZERO) |
| DW | DRONE WILD | bonus : se déplace aléatoirement à chaque tour |
| SC | ZERO KEY (scatter) | clé d'accès holographique triangulaire ; déclenche les bonus |
| EC | ENERGY CORE | bonus seulement : collecté quand un gain le touche orthogonalement |
| MC | MULTIPLIER CORE | **la signature** : multiplie les gains du tour (valeurs ×2 à ×100 ; ×250 et ×500 dans PROTOCOL ZERO) |
| CR | ENCRYPTED CRATE | SYSTEM COLLAPSE et PROTOCOL ZERO seulement : caisse chiffrée (voir § 8) |

### Table de paiement (× mise de base, par taille de cluster)

| Symbole | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15+ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| L1 | 0.1 | 0.1 | 0.2 | 0.2 | 0.3 | 0.4 | 0.5 | 0.7 | 1 | 1.5 | 2.5 |
| L2 | 0.1 | 0.2 | 0.2 | 0.3 | 0.4 | 0.5 | 0.7 | 1 | 1.5 | 2 | 3 |
| L3 | 0.2 | 0.2 | 0.3 | 0.4 | 0.5 | 0.7 | 1 | 1.5 | 2 | 3 | 4 |
| L4 | 0.2 | 0.3 | 0.4 | 0.5 | 0.7 | 1 | 1.5 | 2 | 3 | 4 | 5 |
| L5 | 0.3 | 0.4 | 0.5 | 0.7 | 1 | 1.5 | 2 | 3 | 4 | 5 | 7.5 |
| H1 | 0.4 | 0.5 | 0.7 | 1 | 1.5 | 2 | 3 | 4 | 6 | 8 | 10 |
| H2 | 0.5 | 0.7 | 1 | 1.5 | 2 | 3 | 4 | 6 | 8 | 10 | 15 |
| H3 | 0.7 | 1 | 1.5 | 2 | 3 | 4 | 6 | 8 | 10 | 15 | 20 |
| H4 | 1 | 1.5 | 2 | 3 | 4 | 6 | 8 | 10 | 15 | 20 | 30 |
| H5 | 1.5 | 2 | 3 | 4 | 6 | 8 | 10 | 15 | 20 | 30 | 50 |

## 4. Règles des wilds dans les clusters (déterministes)

1. Un cluster part toujours d'un symbole payant : un groupe composé uniquement de wilds ne
   paie pas.
2. Deux groupes du même symbole reliés par un wild forment **un seul** cluster ; une case
   n'est jamais comptée deux fois dans un même paiement.
3. Un wild peut appartenir à plusieurs clusters de symboles différents en même temps ; il
   compte alors dans chacun.
4. La valeur d'un MULTIPLIER WILD n'est appliquée qu'à **un seul** cluster : celui qui le
   contient avec le plus gros gain de base (à égalité, le symbole le plus élevé). Les autres
   clusters le traitent comme un wild simple. Plusieurs MW dans un même cluster
   s'additionnent (plafond ×50 par cluster).
5. Un STICKY WILD ou un DRONE WILD qui a participé à un gain est « déchargé » jusqu'au tour
   suivant : il ne relie plus rien et ne remplace plus rien pendant le reste des cascades de
   ce tour. Cela garantit que les cascades se terminent.
6. Ordre de recherche fixe (colonne par colonne, de haut en bas ; voisins dans l'ordre haut,
   droite, bas, gauche) : le résultat est identique entre Python et TypeScript.

## 5. Multiplicateurs : ordre d'application

Chaque multiplicateur est appliqué **une seule fois**, en arithmétique entière :

1. **Multiplicateur de cluster** = somme des MW attribués au cluster (minimum 1, plafond 50).
2. **Multiplicateur de cascade** du niveau en cours (échelle BREACH, multiplicateur
   persistant OVERCLOCK / PROTOCOL ZERO ; 1 ailleurs).
3. **Multiplicateur de tour** = somme des MULTIPLIER CORES présents sur la grille finale du
   tour (minimum 1, plafond 1 000), appliqué une fois à la somme des gains du tour, **×
   multiplicateur global** (phases et caisses de SYSTEM COLLAPSE, REALITY REWRITE ; plafond 50).
   Les cores ne comptent que si le tour a gagné.
4. **Plafond du tour** : 100 000× ; le tour s'arrête dès qu'il est atteint.

## 6. Jeu de base et tours spéciaux

* **Le jeu de base ne contient que** les symboles payants, les WILDS, les MULTIPLIER WILDS
  (×2/×3/×5), les MULTIPLIER CORES (×2 à ×100) et les ZERO KEYS. Il n'a ni jauge, ni
  événement aléatoire, ni caisse : la grille affichée est celle qui est évaluée.
* **MULTIPLICATEUR DU TOUR** : le HUD affiche en permanence la somme des cœurs présents sur la
  grille (plafonnée comme dans le moteur). Quand le tour gagne, les cœurs pulsent, leurs
  valeurs volent vers le compteur, puis le total vole vers le gain.
* **Tours spéciaux** (achetables, voir § 9) : un tour de base qui commence toujours par
  * **DATA CORRUPTION** : une zone 3×3 devient un même symbole (n'importe quel symbole payant
    pour OVERRIDE SPIN, un symbole haut pour SURGE SPIN) ;
  * puis **SIGNAL OVERRIDE** : des symboles payants hors de la zone deviennent des MULTIPLIER
    CORES (3 pour OVERRIDE SPIN avec les valeurs du profil ; 5 de ×10 à ×100 pour SURGE SPIN).

  Le reste du tour suit les règles du jeu de base. Il peut déclencher BREACH, OVERCLOCK ou
  SYSTEM COLLAPSE ; il ne contient jamais 6 ZERO KEYS, donc **jamais PROTOCOL ZERO**.

## 7. Déclenchement des bonus

Seul le révélé initial du jeu de base compte (les scatters arrivés en cascade ne
déclenchent rien) :

| Scatters | Bonus |
|---|---|
| 3 | BREACH |
| 4 | OVERCLOCK |
| 5 | SYSTEM COLLAPSE |
| 6 ou plus | PROTOCOL ZERO |

## 8. Niveaux bonus

| | BREACH | OVERCLOCK | SYSTEM COLLAPSE | PROTOCOL ZERO |
|---|---|---|---|---|
| Grille | 7×7 | 8×8 | 9×9 | 10×10 |
| Tours gratuits | 12 | 16 | 22 | 10 |
| Multiplicateur | échelle de cascade ×1 → ×2 → ×3 → ×5 → ×10 → ×25 (remise à ×1 à chaque tour) | persistant : +1 après chaque tour gagnant, plafond ×30 | phases : ×1 (tours 1–7, NETWORK FAILURE), ×2 (8–14, CORE DESTRUCTION), ×3 (15+, TOTAL SHUTDOWN) + bonus des caisses | persistant +1 par tour gagnant, plafond ×50 |
| Wilds spéciaux | STICKY WILDS (3 tours, 8 max) | EXPANDING WILDS, MW | STICKY (6 max), 1 DRONE WILD, MW | STICKY (2 tours), 2 DRONE WILDS, EW, MW |
| Énergie | 4 cores → +1 tour | 5 cores → multiplicateur persistant +1 | 6 cores → +1 tour | 4 cores → multiplicateur persistant +1 |
| Événements système | à chaque révélé, rares : DATA CORRUPTION (zone 3×3 → un symbole) ou SIGNAL OVERRIDE (1 à 3 symboles → MULTIPLIER CORES) | — | — | — |
| Redéclenchement | 2 scatters → +2 tours, 3+ → +4 | idem | idem | 2 → +2, 3+ → +3 |
| Montée de niveau | 3+ scatters → OVERCLOCK (+5 tours) | 3+ scatters → SYSTEM COLLAPSE (+5 tours) | — | — |
| Spécial | — | — | ENCRYPTED CRATES | ENCRYPTED CRATES, REALITY REWRITE, MC ×250/×500 |

Règles communes : 60 tours gratuits au maximum ; les tours ajoutés au-delà sont perdus, et le
jeu affiche toujours le nombre réellement ajouté. **PROTOCOL ZERO n'est accessible qu'avec 6
scatters ou plus dans le jeu de base** : jamais par montée de niveau, jamais depuis un bonus
acheté, jamais à l'achat.

### ENCRYPTED CRATES (SYSTEM COLLAPSE et PROTOCOL ZERO)

Quand une caisse apparaît, le joueur choisit une des 3 caisses à l'écran. **Le contenu est
déjà déterminé par le résultat du tour** : le choix ne fait que le révéler, les autres
caisses ne sont pas ouvertes et restent affichées « ENCRYPTED » (aucun lot fictif n'est
montré). En autoplay, en mode rapide, en replay ou si le joueur appuie sur SKIP, la caisse
s'ouvre seule. Contenus possibles : multiplicateur (+1/+2/+3 au global ou au persistant),
tours gratuits (+1/+2/+3), wilds (2/3/5 ; 3/5/8 dans PROTOCOL ZERO), transformation d'un
symbole bas en symbole haut sur toute la grille.

### REALITY REWRITE (PROTOCOL ZERO)

À chaque tour, une séquence peut se produire après le révélé : **LOCKDOWN** (bloc 2×2 ou
3×3 de STICKY WILDS pour ce tour), **ROW SHIFT** (une ligne pivote), **ZONE TRANSFORM**
(zone 3×3 transformée en un même symbole), **ZERO SURGE** (+2 au multiplicateur persistant).

## 9. Profils de volatilité et modes

| Mode | Coût | Description |
|---|---|---|
| `stable` | 1× | gains plus fréquents, multiplicateurs modérés |
| `dynamic` | 1× | équilibre (profil par défaut) |
| `chaos` | 1× | bonus plus rares, multiplicateurs plus forts |
| `stable_boost`, `dynamic_boost`, `chaos_boost` | 3× | plus de déclenchements BREACH/OVERCLOCK/SYSTEM COLLAPSE ; **la probabilité de PROTOCOL ZERO n'augmente pas** ; confirmation obligatoire |
| `override` | 50× | OVERRIDE SPIN : un tour spécial (§ 6) ; confirmation obligatoire |
| `breach` | 100× | démarre BREACH (profil dynamic) ; confirmation obligatoire |
| `overclock` | 300× | démarre OVERCLOCK ; confirmation obligatoire |
| `surge` | 500× | SURGE SPIN : un tour spécial (§ 6) ; confirmation obligatoire |
| `collapse` | 1 000× | démarre SYSTEM COLLAPSE ; confirmation obligatoire |

Les prix sont **fixes et ronds** (`BUY_COSTS` et `SPIN_COSTS` dans `config.py`). Le contenu
de chaque fonction est réglé pour que son retour naturel tombe juste sous prix × 0,96699 ; la
probabilité du gain maximal complète exactement le RTP de 96,699 %
(`math/nexus49/balance.py`). Elle doit rester entre 1 sur 10 millions et 1 sur 5 000, sinon
la génération s'arrête. Les prix sont affichés dans le menu ACCÈS FONCTION (« Bonus dès
100× · tours dès 50× »), dans les règles et dans la fenêtre de confirmation. Un test vérifie
qu'ils sont identiques dans la configuration et dans `index.json`. Un bonus acheté peut monter de niveau
(BREACH → OVERCLOCK → SYSTEM COLLAPSE) mais **jamais vers PROTOCOL ZERO**.

## 10. Expérience joueur

* Écran d'accueil à l'ouverture : trois cartes (cœurs multiplicateurs, 4 niveaux bonus, gain
  max) et un bouton JOUER ; « Ne plus afficher » est mémorisé. Jamais pendant un replay ni une
  reprise de partie.
* Grandes annonces de gain : BIG (20×), MEGA (100×), EPIC (500×), LEGENDARY (2 000×), MAX WIN.
* Compteur de gain mis à jour à chaque étape (cluster, cascade, multiplicateur de tour).
* Mode rapide (turbo / super turbo), SKIP (si la juridiction l'autorise), autoplay confirmé
  et arrêtable, barre d'espace, réglages son/musique/effets, réduction des animations et des
  flashs (respecte `prefers-reduced-motion`).
* Reprise automatique d'un tour interrompu (rechargement de page).
* Replay complet (voir `05_ARCHITECTURE_TECHNIQUE.md`).

## 11. Jeu responsable

* Aucun mécanisme de récompense de la mise continue, aucune jauge entre les tours.
* Pas de « quasi-gain » fabriqué : le front n'affiche que les événements du tour.
* L'autoplay exige une confirmation, s'arrête sur erreur ou solde insuffisant et peut être
  interrompu à tout moment.
* Les drapeaux de juridiction (`disabledAutoplay`, `disabledTurbo`, `disabledSlamstop`,
  `minimumRoundDuration`, `disabledBuyFeature`…) sont respectés.
