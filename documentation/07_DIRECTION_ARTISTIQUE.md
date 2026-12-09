# 07 — Direction artistique et design sonore

> Ce document résume l'identité visuelle et sonore voulue par le cahier des charges (§ 3, § 4,
> § 21, § 22). La **bible de production** (planche de référence, prompts détaillés de chaque
> asset, méthode anti-« rendu IA », briefs audio, contrôle qualité) est `ASSET_MANIFEST.md`.
> **Illustrations :** le pack produit d'après la bible est intégré (symboles, décors, cadres,
> interface, effets, logo), après optimisation par `scripts/import_assets.py` ; voir
> `ASSET_MANIFEST.md` § 15. Les dessins procéduraux Pixi restent en secours si une image ne
> se charge pas. **Son :** le pack n'en contient pas ; les sons restent synthétisés en Web Audio.

## 1. Intention

**NEXUS CITY, 2189.** La ville est contrôlée par NEXUS, une intelligence artificielle
centrale. Un groupe de hackers s'infiltre dans son réseau, niveau de sécurité après niveau,
jusqu'à la zone secrète PROTOCOL ZERO. Univers adulte, futuriste, technologique, distinctif ;
aucun personnage, logo ou élément emprunté à une franchise existante.

**Style imposé par le cahier des charges :** rendu 3D stylisé, cel-shading, bande dessinée
futuriste, contours graphiques marqués, illustrations cyberpunk semi-réalistes, interfaces
holographiques, éclairages néon contrôlés. Une direction artistique **homogène**, pas une
accumulation d'images générées indépendamment.

Principes :

1. **Lisibilité d'abord.** Chaque symbole se reconnaît à sa **silhouette** et à sa
   **couleur**, même réduit à 40 px sur une grille 10×10 et même pour un joueur daltonien
   (les familles ne se distinguent jamais par la seule teinte).
2. **Un seul langage graphique.** Même caméra trois-quarts, même éclairage (lumière clé
   froide en haut à gauche, liserés bleu électrique et violet), cel-shading à 3 tons,
   contour sombre d'épaisseur constante, coins coupés à 45° pour l'interface. Pas de dégradés
   génériques, pas d'emoji, pas de halos baveux, aucun texte dans les images.
3. **L'effet suit l'événement.** Toute animation correspond à un événement du tour
   (cluster, cascade, multiplicateur, collecte). Rien ne bouge « pour faire joli » pendant
   qu'un résultat est attendu.
4. **Le décor reste discret** pour préserver la lisibilité de la grille (cahier § 4).

## 2. Palette

| Rôle | Couleur | Usage |
|---|---|---|
| Nuit | `#080B14` | fond, panneaux (avec transparence) |
| Bleu électrique | `#00C8FF` | éléments technologiques, accent principal, L1, SW |
| Violet néon | `#8B35FF` | bonus et interface, multiplicateurs (MW, MC), L3 |
| Rose magenta | `#FF168F` | MULTIPLICATEUR DU TOUR (compteur, pastilles « ×v »), effets énergétiques, ENERGY CORE, H3 |
| Vert acide | `#B9FF35` | données et circuits, L2, EXPANDING WILD |
| Orange électrique | `#FF7A18` | alertes et éléments spéciaux, L5, DRONE WILD, chaleur d'OVERCLOCK |
| Blanc froid | `#E8F4FF` | texte et informations, WILD, AI OVERLORD |
| Écarlate | `#FF1F3D` | réservé à PROTOCOL ZERO |
| Noir | `#000000` | réservé à PROTOCOL ZERO |

Source unique dans le code : `frontend/src/render/palette.ts`.

## 3. Environnements

| Niveau | Fond | Accents | Grille | Ambiance visuelle |
|---|---|---|---|---|
| NEXUS CITY (base) | `#080B14` | bleu électrique / violet | 7×7 | centre de contrôle au-dessus de la mégalopole nocturne : serveurs, câbles lumineux, pluie légère, panneaux holographiques, drones lointains |
| BREACH | `#070D1C` | cyan / magenta | 7×7 | pare-feu fissuré, glitchs horizontaux brefs |
| OVERCLOCK | `#120A06` | orange / lime | 8×8 | processeurs incandescents, distorsion de chaleur |
| SYSTEM COLLAPSE | `#14050C` | magenta / orange | 9×9 | trois phases : Network Failure, Core Destruction, Total Shutdown (décor différent) |
| PROTOCOL ZERO | `#000000` | écarlate / blanc | 10×10 | la ville disparaît : architecture impossible, circuits blancs, failles rouges, IA sous une nouvelle forme |

Chaque niveau a son décor illustré, en paysage (16:9) et en portrait (9:19), et son cadre de
grille. SYSTEM COLLAPSE change de décor à chaque phase.

Transitions : à chaque entrée de niveau, un flash à la couleur d'accent recouvre le plateau
(`wash` dans `render/renderer.ts`) pendant que le portail du niveau s'ouvre (`portal`). Le
décor change ensuite, puis le titre du niveau s'affiche et la musique change de tonalité. Cible pour la version finale : PROTOCOL ZERO coupe la musique une seconde avant
d'entrer ; le silence sert d'annonce.

## 4. Symboles

Objets du cahier des charges (§ 7) ; prompts détaillés dans `ASSET_MANIFEST.md` § 5.

| Famille | Codes | Objets | Silhouette commune |
|---|---|---|---|
| Bas | L1–L5 | DATA CHIP (puce bleue), ENERGY CELL (batterie verte), NEON CIRCUIT (circuit violet), ACCESS KEY (carte holographique), SIGNAL MODULE (module orange à antenne) | composants simples et compacts, 78 % de la case |
| Hauts | H1–H5 | CYBER DRONE, QUANTUM CORE, CYBER MASK, NEXUS CRYSTAL, AI OVERLORD | objets en métal premium, plus grands et plus détaillés ; AI OVERLORD est le plus prestigieux |
| Wilds | W, MW, EW, SW, DW | même badge hexagonal, couleur et élément propres (sigil, fenêtre de valeur, chevrons, pinces, rotors) | le mot WILD, la valeur et le compteur sont écrits par l'interface |
| Spéciaux | SC, EC, MC, CR | ZERO KEY (clé d'accès **triangulaire**, seul triangle du jeu), ENERGY CORE (gélule magenta), MULTIPLIER CORE (anneau violet de face), ENCRYPTED CRATE (caisse scellée) | formes uniques ; la caisse ne montre jamais de faux lot |

Code fonctionnel des couleurs : violet = multiplicateur, magenta = énergie, orange = alerte
ou élément spécial, vert acide = données et extension, bleu électrique = technologie et
verrouillage, blanc holographique = wild et accès. PROTOCOL ZERO a des variantes de chaque
symbole en noir, blanc et écarlate.

Règles de dessin : marge de sécurité de 8 %, trait principal lisible à 40 px, aucune
information portée par la seule couleur.

## 5. Typographie et interface

* Titres et montants : police d'affichage géométrique (prototype : Orbitron, embarquée).
  Texte courant et terminal : police monospace (prototype : Share Tech Mono, embarquée).
  **Recommandation pour la version finale :** une police d'affichage dessinée ou licenciée
  pour le jeu, car les polices standard figurent parmi les motifs de refus.
* Interface de type terminal : panneaux sombres translucides, filets cyan de 1 px, étiquettes
  en capitales, chiffres tabulaires.
* Icônes : jeu d'icônes SVG dessiné pour le jeu (`components/Icon.svelte`), même épaisseur
  de trait que l'interface.
* Contrastes sur le fond nuit : texte principal `#E8F4FF` ≈ 17:1, étiquettes `#7D8BA6` ≈ 5,7:1
  (au-dessus du seuil WCAG AA de 4,5:1).

## 6. Mouvement

Principe : un rythme **posé et lisible**. Chaque étape d'un tour (arrivée, gain, cascade,
fonction) se termine avant la suivante, avec une courte pause pour lire. Le turbo reste
disponible pour qui veut aller vite.

Durées de référence (`render/renderer.ts`, `lib/presenter.ts`), à vitesse normale. Le turbo
les divise par 2, le super turbo par 4 ; avec **animations réduites**, aucune ne dépasse
120 ms ; SKIP les ramène à 0.

| Moment | Durée | Effet |
|---|---|---|
| Arrivée de la grille | ≈ 0,3 s + (70 ms × colonnes + 360 ms + 150 ms) | l'ancienne grille tombe par le bas, la nouvelle arrive colonne par colonne et chaque colonne atterrit avec un petit rebond (léger écrasement) |
| Tension avant un bonus | + 300 ms d'attente et 640 ms de chute par colonne restante | au premier plateau d'un tour de base, dès que 2 ZERO KEY sont posées, les colonnes restantes ralentissent, un faisceau vert les éclaire et les clés posées brillent |
| Gain d'un cluster | 360 ms de tracé + 180 ms + 420 ms de lecture + 440 ms de vol | le reste de la grille s'assombrit, les gagnants s'allument à leur couleur, **un contour épouse la forme du cluster** (pas de carré par case) ; le montant apparaît sur le cluster puis s'envole vers le compteur GAIN, qui grimpe (≈ 0,5 s) |
| Cascade | 480 ms de dissolution + chute | **dissolution numérique** : glitch avec séparation rouge/cyan, puis le symbole se brise en pixels qui s'évaporent ; les survivants tombent (durée selon la hauteur) et rebondissent |
| Transformation (wild, caisse, fonction) | 220 ms + 300 ms | éclat puis le nouveau symbole apparaît avec un léger rebond |
| Impulsion (collecte, multiplicateur) | 600 ms | anneau qui s'allume puis s'éteint une fois |
| Annonce | 1,7 s (1 s sans phrase) | bannière : un titre court + **une phrase avec l'effet concret** (« SIGNAL OVERRIDE — 3 symboles deviennent des cœurs multiplicateurs ») |
| Changement de niveau | 260 ms + 420 ms (portail : 680 ms) | flash du plateau à la couleur du niveau, portail illustré qui s'ouvre en tournant |
| Entrée en bonus, niveau supérieur | jusqu'au clic (30 s au plus) | fiche du niveau : nom, tours gratuits, grille, règles en 4-5 lignes avec les vrais symboles, bouton **COMMENCER** ; en turbo, autoplay et replay elle continue seule après 2,8 s (÷ vitesse) |
| Fin de bonus | jusqu'au clic (9 s au plus) | récapitulatif : gain du bonus, tours joués, meilleur multiplicateur, niveaux atteints |
| Gros gain (≥ 20× le coût réel du tour, ou plafond atteint avec un résultat net positif) | Jusqu’à 1,5 s par palier + 2,6 s de pause | le compteur part du seuil de présentation. Les paliers intermédiaires sont calculés sur le coût réel du tour et MAX correspond au plafond du jeu. Un tap affiche le total, un second ferme. |

Photosensibilité : chaque mise en évidence est **une seule montée et descente**, quelle que
soit la vitesse : aucun clignotement répété, même en super turbo. Les flashs du plateau
n'ont lieu qu'aux changements de niveau. Avec **flashs réduits**, les arcs électriques
disparaissent, la séparation rouge/cyan est atténuée, les flashs plafonnent à 35 %
d'opacité (55 % sinon avec les illustrations, 85 % avec les dessins de secours) et le
portail à 50 %. Avec **animations réduites**, la grille apparaît en fondu, les symboles
gagnants s'effacent sans se briser, le portail ne tourne pas, le gros gain ne compte pas
et n'émet pas de particules. Les deux options sont activées d'office si le système demande
`prefers-reduced-motion`. Les animations définitives devront respecter la même règle :
au plus 3 flashs par seconde (WCAG 2.3.1). Aucune secousse d'écran.

## 7. Design sonore

| Couche | Intention | Prototype (`lib/audio.ts`) |
|---|---|---|
| Musique | nappe électronique sombre, une tonalité par niveau, intensité qui monte avec le niveau | pad synthétisé, fondamentale par niveau |
| Grille | sons secs et courts (verrouillage de données) ; nappe montante pendant la tension avant un bonus | `spin`, `land` (une fois par colonne), `tumble`, `tension` |
| Gains | arpèges montants, plus riches pour les gros gains | `win`, `bigwin`, `maxwin` |
| Fonctions | scatter cristallin, collecte d'énergie, multiplicateur métallique | `scatter`, `energy`, `mult`, `surge` |
| Bonus | alarme de brèche, montée de niveau, glitch | `trigger`, `levelup`, `glitch` |
| Caisses | serrure numérique qui se déchiffre | `crate` |
| Interface | clics discrets | `click` |

Règles : le son est coupé ou réglable à tout moment (musique et effets séparés), aucun son ne
démarre avant une action du joueur (politique des navigateurs), aucun son de « quasi-gain »,
volume de crête des annonces de gain limité pour ne pas surprendre.

## 8. Ce qui reste à produire

* **Son :** musique par niveau et effets sonores masterisés (`ASSET_MANIFEST.md` § 12).
* **Reprises des illustrations** listées dans `ASSET_MANIFEST.md` § 15.4 : carré de
  l'objectif du DRONE WILD, broches de L1, zones réservées à bords francs de certains décors.
* **Contrôle qualité humain** du § 13 de la bible : non-ressemblance, reprise manuelle,
  traçabilité.
* **Effets non branchés** (§ 15.3) : parallaxe, balayages, distorsions, pluie.
* **Tuile 3:4 et visuel 16:9** à déposer dans l'éditeur Studio.
