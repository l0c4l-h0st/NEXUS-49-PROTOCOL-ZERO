# 07 — Direction artistique et design sonore

> Ce document fixe l'identité visuelle et sonore. Le prototype utilise des **placeholders
> procéduraux** (formes vectorielles Pixi, sons synthétisés en Web Audio) qui respectent déjà
> la palette, la lisibilité et les timings décrits ici. Les illustrations et sons définitifs
> sont spécifiés fichier par fichier dans `ASSET_MANIFEST.md` et remplacent les placeholders
> sans changer de nom.

## 1. Intention

**NEXUS CITY, 2189.** Le joueur ne regarde pas une machine à sous : il pirate un réseau. Le
plateau est un terminal de piratage et chaque symbole est un fragment de données. Plus on
descend vers le noyau, plus l'image se dégrade : d'abord le néon propre de la surface, puis
la chaleur, puis l'effondrement, puis le vide de PROTOCOL ZERO.

Trois principes :

1. **Lisibilité d'abord.** Chaque symbole se reconnaît à sa **silhouette** et à sa
   **couleur**, même réduit à 40 px sur une grille 10×10 et même pour un joueur daltonien
   (les familles ne se distinguent jamais par la seule teinte).
2. **Un seul langage graphique.** Traits fins lumineux, angles à 45°, coins coupés,
   balayage de lignes discret. Pas de dégradés « génériques », pas d'emoji, pas de bordures
   brillantes plaquées : ce sont des motifs de refus cités par les relecteurs.
3. **L'effet suit l'événement.** Toute animation correspond à un événement du tour
   (cluster, cascade, multiplicateur, collecte). Rien ne bouge « pour faire joli » pendant
   qu'un résultat est attendu.

## 2. Palette

| Rôle | Couleur | Usage |
|---|---|---|
| Nuit | `#080B14` | fond, panneaux (avec transparence) |
| Cyan | `#00C8FF` | accent principal, texte actif, symboles L1 / SW |
| Violet | `#8B35FF` | accent secondaire, L2, MULTIPLIER CORE |
| Magenta | `#FF168F` | wilds, alertes, L5 |
| Lime | `#B9FF35` | scatter, EXPANDING WILD, confirmations positives |
| Orange | `#FF7A18` | énergie, DRONE WILD, chaleur d'OVERCLOCK |
| Blanc froid | `#E8F4FF` | texte, chiffres de gain |
| Écarlate | `#FF1F3D` | réservé à PROTOCOL ZERO |
| Noir | `#000000` | réservé à PROTOCOL ZERO |

Source unique dans le code : `frontend/src/render/palette.ts`.

## 3. Environnements

| Niveau | Fond | Accents | Grille | Ambiance visuelle |
|---|---|---|---|---|
| NEXUS CITY (base) | `#080B14` | cyan / violet | 7×7 | skyline lointaine, pluie fine, réseau de lignes |
| BREACH | `#070D1C` | cyan / magenta | 7×7 | pare-feu fissuré, glitchs horizontaux brefs |
| OVERCLOCK | `#120A06` | orange / lime | 8×8 | processeurs incandescents, distorsion de chaleur |
| SYSTEM COLLAPSE | `#14050C` | magenta / orange | 9×9 | débris de code, plateau qui tremble légèrement |
| PROTOCOL ZERO | `#000000` | écarlate / blanc | 10×10 | noir et blanc, rouge écarlate, distorsion, silence |

Transitions : chaque entrée de niveau est un « lavage » plein écran à la couleur d'accent
(`wash` dans `render/renderer.ts`), suivi du titre du niveau, et la musique change de
tonalité. Cible pour la version finale : PROTOCOL ZERO coupe la musique une seconde avant
d'entrer ; le silence sert d'annonce.

## 4. Symboles

| Famille | Codes | Silhouette | Notes |
|---|---|---|---|
| Bas | L1–L5 | glyphes géométriques simples (éclat, nœud, onde, chiffre, rune) | plats, une couleur chacun, petits volumes |
| Hauts | H1–H5 | objets reconnaissables : puce, œil de drone, cœur synthétique, masque, couronne | plus grands, détails internes, couronne H5 la plus brillante |
| Wilds | W, MW, EW, SW, DW | cadre hexagonal commun + pictogramme propre | MW affiche sa valeur, SW son compteur, DW une hélice |
| Spéciaux | SC, EC, MC, CR | formes uniques (losange « 0 », noyau, anneau, caisse) | MC affiche sa valeur, CR reste « ENCRYPTED » tant qu'elle n'est pas révélée |

Règles de dessin : même cadre de 128 px de référence, marge de sécurité de 8 %, trait
principal lisible à 40 px, aucune information portée par la seule couleur.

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

Durées de référence du prototype (`render/renderer.ts`), à vitesse normale. Le mode
turbo les divise par 2, le super turbo par 4 ; avec **animations réduites**, aucune ne
dépasse 120 ms et les secousses sont supprimées ; SKIP les ramène à 0.

| Moment | Durée | Effet |
|---|---|---|
| Arrivée de la grille | 150 ms + (420 + 40 × colonnes) ms | fondu puis chute colonne par colonne |
| Mise en évidence d'un cluster | 650 ms | contour qui monte puis redescend une fois, montant flottant |
| Cascade | 260 ms + 380 ms | disparition des gagnants puis chute « gravité » |
| Transformation (wild qui s'étend, caisse) | 220 ms + 260 ms | éclat puis nouveau symbole |
| Impulsion (collecte, multiplicateur) | 600 ms | anneau qui s'allume puis s'éteint une fois |
| Secousse (gros événement) | 300 ms | supprimée en animations réduites |
| Changement de niveau | 260 ms + 420 ms | lavage plein écran à la couleur du niveau |
| Annonce de gros gain | 2,6 s | interruptible |

Photosensibilité : chaque mise en évidence est **une seule montée et descente**, quelle que
soit la vitesse : aucun clignotement répété, même en super turbo. Les lavages plein écran
n'ont lieu qu'aux changements de niveau. Avec **flashs réduits**, les contours restent
fixes et les lavages plafonnent à 35 % d'opacité au lieu de 85 %. Les deux options sont
activées d'office si le système demande `prefers-reduced-motion`. Les animations
définitives devront respecter la même règle : au plus 3 flashs par seconde (WCAG 2.3.1).

## 7. Design sonore

| Couche | Intention | Prototype (`lib/audio.ts`) |
|---|---|---|
| Musique | nappe électronique sombre, une tonalité par niveau, intensité qui monte avec le niveau | pad synthétisé, fondamentale par niveau |
| Grille | sons secs et courts (verrouillage de données) | `spin`, `land`, `tumble` |
| Gains | arpèges montants, plus riches pour les gros gains | `win`, `bigwin`, `maxwin` |
| Fonctions | scatter cristallin, collecte d'énergie, multiplicateur métallique | `scatter`, `energy`, `mult`, `surge` |
| Bonus | alarme de brèche, montée de niveau, glitch | `trigger`, `levelup`, `glitch` |
| Caisses | serrure numérique qui se déchiffre | `crate` |
| Interface | clics discrets | `click` |

Règles : le son est coupé ou réglable à tout moment (musique et effets séparés), aucun son ne
démarre avant une action du joueur (politique des navigateurs), aucun son de « quasi-gain »,
volume de crête des annonces de gain limité pour ne pas surprendre.

## 8. Ce qui reste à produire

Voir `ASSET_MANIFEST.md` : illustrations des 19 symboles, 5 fonds, éléments d'interface,
effets, tuiles de présentation (3:4 et 16:9), musique par niveau et effets sonores
masterisés. Le prototype tourne sans aucun de ces fichiers.
