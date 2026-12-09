# ASSET_MANIFEST — Bible de direction artistique et prompts de production

**NEXUS 49 — PROTOCOL ZERO**

Ce fichier contient tout ce qu'il faut pour produire les assets définitifs du jeu.
- **Règles de style :** une seule direction artistique, verrouillée par une planche de référence.
- **Méthode anti-« rendu IA ».**
- **Fiche par asset :** nom de fichier, dimensions, format, usage, prompt détaillé, prompt négatif, consignes de reprise manuelle.
- **Briefs musique et effets sonores.**

Il reprend le cahier des charges initial : univers (§3), direction artistique (§4), symboles
(§7), scatter (§11), bonus (§12 à §16), interface (§20), animations (§21), son (§22), liste
d'assets (§23) et prompts de référence (§24). En cas de doute, le cahier des charges prime.

> **État actuel (décembre 2026) :** le pack d'illustrations produit d'après ce document
> (masters PNG dans le dossier Drive du projet) est **intégré au jeu** : symboles et
> variantes PROTOCOL ZERO, décors, cadres de grille, interface, effets, logo et écran de
> chargement. Le détail (ce qui est utilisé, où, ce qui ne l'est pas et pourquoi, défauts
> relevés) est au [§ 15](#15-intégration-du-pack-dillustrations). Le pack **ne contient aucun
> son** : la musique et les effets sonores restent synthétisés (`frontend/src/lib/audio.ts`).
> Les placeholders procéduraux (`frontend/src/render/symbols.ts`) restent en secours si une
> image ne se charge pas.

Les prompts sont en **anglais** : c'est la langue que les générateurs d'images et de sons
comprennent le mieux. Les consignes sont en français.

---

## Sommaire

1. [Les règles qui empêchent le rendu IA](#1-les-règles-qui-empêchent-le-rendu-ia)
2. [Pipeline de production](#2-pipeline-de-production)
3. [Blocs de prompts communs](#3-blocs-de-prompts-communs)
4. [Étape 0 : planche de référence artistique](#4-étape-0--planche-de-référence-artistique)
5. [Symboles](#5-symboles--assetssymbols)
6. [Variantes PROTOCOL ZERO](#6-variantes-protocol-zero--assetssymbolspz)
7. [Environnements](#7-environnements--assetsbackgrounds)
8. [Identité visuelle et présentation](#8-identité-visuelle-et-présentation--assetsui-et-assetsbranding)
9. [Interface](#9-interface--assetsui)
10. [Effets visuels](#10-effets-visuels--assetseffects)
11. [Animations : spécifications](#11-animations--spécifications)
12. [Son : musique et effets](#12-son--assetsaudio)
13. [Contrôle qualité et livraison](#13-contrôle-qualité-et-livraison)
14. [Récapitulatif des fichiers](#14-récapitulatif-des-fichiers)
15. [Intégration du pack d'illustrations](#15-intégration-du-pack-dillustrations)

---

## 1. Les règles qui empêchent le rendu IA

Le cahier des charges est explicite : *« Le résultat ne doit pas ressembler à un prototype
générique réalisé par intelligence artificielle »* et *« une direction artistique homogène,
et non une accumulation d'images générées indépendamment »*. Les relecteurs Stake Engine
refusent les visuels génériques générés par IA. Ce qui trahit une image générée est connu.
On l'interdit donc **par construction**.

| Ce qui trahit l'IA | Règle NEXUS 49 |
|---|---|
| Chaque image a sa propre lumière et sa propre perspective | **Une caméra et un éclairage fixes pour toute une famille** (§ 3.2). Idéalement : maquette 3D simple, puis contrôle de la composition (pipeline A). |
| Dégradés mous partout, « airbrush », plastique brillant | **Cel-shading strict : 3 tons + 1 reflet dur** par matériau. Ombres franches, hachures encrées dans les ombres profondes seulement. |
| Halo flou qui déborde de l'objet, bloom, lens flare | **Aucune lueur hors de la silhouette** dans l'image. Les halos sont ajoutés par le moteur, réglables et désactivables. |
| Pseudo-texte illisible, faux chiffres, faux logos | **Aucun texte dans les images** (cahier § 24). Tout texte, chiffre ou multiplicateur est écrit par l'interface. Toute trace de pseudo-lettre est effacée à la reprise. |
| Pièces mécaniques fondues, asymétries absurdes, détails « bruit » | **Budget de détails** : 1 forme primaire, au plus 6 lignes de panneaux majeures, micro-détails seulement au centre. Symétrie forcée par miroir quand l'objet est symétrique. |
| Couleurs arc-en-ciel, saturation au maximum | **Palette fermée** (§ 3.1), vérifiée à la pipette. Toute teinte hors palette est corrigée par une gradient map. |
| Câbles et tuyaux aléatoires partout | Chaque élément a une raison d'être et une place. Les câbles du décor suivent des trajets dessinés (pipeline A) ou sont repeints. |
| Contours irréguliers, d'épaisseur variable | **Encrage repris à la main** (ou vectorisé) : contour extérieur d'épaisseur constante, couleur `#05070D`. |
| Style différent d'un asset à l'autre | **Planche de référence validée d'abord** (§ 4), puis chaque génération utilise les images de référence de la planche (référence de style ou image-à-image). |
| Ressemblance avec des œuvres existantes | Aucun nom d'artiste, de studio, de film ou de jeu dans les prompts. Contrôle de non-ressemblance à la livraison (§ 13). |

**Règle d'or :** une image générée n'est **jamais** un asset final. C'est un brouillon qui
passe par la reprise manuelle (§ 2.3), puis par le contrôle qualité (§ 13).

---

## 2. Pipeline de production

### 2.1 Pipeline A — recommandé : maquette 3D puis rendu ou génération guidée

C'est le seul moyen fiable d'obtenir une perspective, des proportions et une lumière
identiques sur 20 symboles et leurs variantes.

1. **Concept** : 4 à 8 explorations générées par symbole avec les prompts ci-dessous ; le
   directeur artistique choisit une silhouette.
2. **Maquette 3D** (Blender ou équivalent) : formes simples, sans détails, à l'échelle
   commune (§ 3.2). Une seule scène, **même caméra et même éclairage** pour tous les
   symboles.
3. **Rendu toon** : shader cel-shading à 3 paliers, contours « line art » de la scène
   (épaisseur fixe), matériaux de la bibliothèque (§ 3.1).
   **ou** rendu de la maquette en carte de profondeur et en line art, puis génération guidée
   par ces cartes (contrôle de composition) avec le prompt du symbole.
4. **Reprise 2D** (§ 2.3).

### 2.2 Pipeline B — génération guidée par références

Pour les décors, les explorations et les textures, ou si le pipeline A n'est pas
disponible.

1. Générer avec le prompt complet (blocs communs + sujet).
2. Ajouter comme **images de référence** les assets validés de la planche de
   référence (fonction de référence de style ou image-à-image de l'outil).
3. **Noter seed, modèle, version et paramètres** de chaque image retenue (§ 13.3).
4. Variantes : partir de l'image retenue en image-à-image à faible intensité plutôt que
   relancer de zéro.
5. Reprise 2D (§ 2.3).

Réglages conseillés, selon l'outil : mode « raw » ou stylisation faible pour réduire l'esthétique
par défaut du modèle, format imposé (`1:1` symboles, `16:9` et `9:19.5` décors). Si l'outil
n'accepte pas de prompt négatif, ajouter les interdits à la fin du prompt sous la forme
`without …`.

### 2.3 Reprise manuelle (obligatoire pour chaque asset)

1. **Détourage** : fond gris uni `#808080` supprimé, bords nets sans liseré clair ni sombre.
2. **Encrage** : contour extérieur repris ou vectorisé, épaisseur constante (§ 3.2), couleur
   `#05070D`. Traits intérieurs à 40 % de cette épaisseur.
3. **Couleurs** : gradient map ou LUT vers la palette ; vérifier chaque couleur dominante à la
   pipette (tolérance ΔE ≤ 5).
4. **Symétrie** : miroir pour tout objet symétrique (masques, visages, cristaux, badges).
5. **Nettoyage** : supprimer toute pseudo-lettre, tout motif « bruit », toute pièce
   incohérente. Remplacer par des formes dessinées.
6. **Lumière** : passe d'éclairage de bord (rim) bleu électrique à droite et violet à gauche, si
   l'image ne la respecte pas exactement.
7. **Masques** : exporter un **masque émissif** séparé (zones lumineuses), pour que le moteur
   puisse faire pulser les lumières sans faire clignoter tout le symbole.

---

## 3. Blocs de prompts communs

Chaque prompt d'image = `[BASE]` + bloc de famille + `[SUJET]` + bloc d'isolement. On ne
change **que** le bloc `[SUJET]` d'un asset à l'autre.

### 3.1 Palette et matériaux

| Rôle (cahier § 4) | Couleur | Usage |
|---|---|---|
| Noir profond | `#080B14` | fond principal |
| Bleu électrique | `#00C8FF` | éléments technologiques |
| Violet néon | `#8B35FF` | bonus, interface, **multiplicateurs** |
| Rose magenta | `#FF168F` | effets énergétiques, **énergie** |
| Vert acide | `#B9FF35` | données et circuits |
| Orange électrique | `#FF7A18` | alertes et éléments spéciaux |
| Blanc froid | `#E8F4FF` | texte et informations |
| PROTOCOL ZERO uniquement | `#000000`, `#FFFFFF`, écarlate `#FF1F3D` | bonus caché |
| Encrage | `#05070D` | contours (hors PROTOCOL ZERO) |

**Code fonctionnel des couleurs** (aide le joueur, reste cohérent dans tout le jeu) : violet =
multiplicateur, magenta = énergie, orange = alerte ou élément spécial, vert acide = données
et extension, bleu électrique = technologie et verrouillage, blanc holographique = wild et
accès.

Bibliothèque de matériaux, en 3 tons cel + 1 reflet dur :

| Code | Matériau | Clair / moyen / ombre | Reflet |
|---|---|---|---|
| M1 | métal gunmetal anodisé | `#4A566E` / `#2A3142` / `#161B27` | `#E8F4FF` dur, en biseau |
| M2 | polymère noir mat | `#2B303C` / `#181C25` / `#0C0F15` | aucun |
| M3 | verre holographique | `#E8F4FF` à 60 % / teinte du symbole à 40 % / `#0E1630` | lignes de balayage fines |
| M4 | plasma, lumière émissive | teinte pure / teinte éclaircie / cœur `#FFFFFF` | aucun, bords nets |
| M5 | titane brossé, chrome froid | `#C9D6E8` / `#7D8BA6` / `#3A4458` | `#FFFFFF` |
| M6 | circuit imprimé | `#1A2347` / `#0E1630` / `#070B1C` | pistes émissives |

### 3.2 Blocs de prompts

**`[BASE]`** — prompt artistique de référence du cahier des charges (§ 24), **inchangé** :

```
Premium stylized 3D cyberpunk game asset, mature futuristic comic-book art direction, clean cel-shaded materials, bold controlled outlines, handcrafted metallic geometry, electric blue and violet rim lighting, precise industrial design, readable silhouette, consistent isometric perspective, professional video game production quality, visually coherent art direction, no text, no watermark, no photographic realism.
```

**`[SYMBOL_RIG]`** — caméra, lumière et rendu communs à tous les symboles. « Isometric » du
bloc de base est interprété comme une vue trois-quarts plongeante quasi isométrique, sans
déformation :

```
Camera: three-quarter view, camera elevated 30 degrees above the object, object turned 35 degrees to the left, long lens with almost no perspective distortion, object perfectly centered on its optical center.
Lighting: cool white key light from the upper left front at 45 degrees, thin electric blue #00C8FF rim light on the right edges, thin violet #8B35FF rim light on the left edges, no ground shadow, emissive parts lit by their own color only.
Rendering: strict cel shading with exactly three flat tone steps per material plus one hard white specular accent, bold uniform dark navy #05070D outer contour line about 1.4 percent of the image width, thinner interior lines for panel seams, sparse hand-inked hatching only inside the deepest shadows, crisp edges everywhere, no soft gradients except inside emissive cores.
Detail budget: one strong primary shape, at most six major panel lines, small details only near the center, chunky proportions that stay readable at 40 pixels.
```

**`[ISOLATED]`** — fin de prompt pour tout objet à détourer :

```
Single object only, isolated on a plain flat medium gray #808080 background, no floor, no cast shadow, no reflection, no glow or light spilling outside the object silhouette, full object visible with a 6 percent empty margin on every side, square format.
```

**`[NEG_COMMON]`** — prompt négatif commun :

```
text, letters, numbers, digits, typography, logo, brand, watermark, signature, UI, frame, border, photorealistic, photograph, realistic skin, plastic toy look, clay render, soft airbrushed gradients, blurry, depth of field, bokeh, lens flare, bloom haze, outer glow, glow spilling outside the silhouette, rainbow colors, oversaturated neon everywhere, random cables, random pipes, greeble noise, melted or warped geometry, asymmetric mistakes, extra parts, duplicated objects, cropped object, floor, cast shadow, reflection on the ground, gradient background, vignette, film grain, muddy low contrast colors, generic sci-fi stock look, childish cartoon, chibi, anime character, human hands
```

**`[ENV]`** — bloc des décors :

```
Wide cinematic environment for a premium video slot game, stylized 3D mixed with mature comic-book illustration, cel-shaded surfaces with three flat tone steps, bold controlled outlines on foreground and midground shapes, thinner lines in the distance, depth expressed with flat value steps instead of fog or blur, restrained lighting, sophisticated industrial architecture, calm low-detail dark area in the center of the image reserved for a large game board, all strong details and light sources pushed to the left third, right third and top edge, no characters, no text, holographic signs show abstract geometric glyphs only, no watermark.
```

**`[NEG_ENV]`** — prompt négatif des décors :

```
text, letters, readable signs, logos, brands, watermark, characters, people, faces, photorealistic, photo, depth of field blur, bokeh, lens flare, heavy fog, bloom haze, busy center, bright center, symmetrical boring composition, fisheye, tilted horizon, oversaturated rainbow, generic sci-fi city stock image, mushy details, warped buildings, melted structures
```

**`[UI]`** — bloc des éléments d'interface (exploration et textures ; les éléments finaux sont
dessinés en vectoriel, § 9) :

```
Futuristic holographic control-terminal interface element for a premium cyberpunk video slot, flat front view, orthographic, crisp vector-like edges, corners cut at 45 degrees, thin 2 pixel electric blue #00C8FF lines, dark translucent navy #080B14 glass panels at 85 percent opacity, subtle horizontal scanlines, gunmetal structural frame, consistent with a cel-shaded comic-book 3D game, no text, no numbers, no icons unless requested, plain flat medium gray #808080 background.
```

---

## 4. Étape 0 : planche de référence artistique

Le cahier des charges (§ 24) l'impose : **créer une planche de référence avant de produire les
assets définitifs**. Aucun asset définitif n'est lancé avant sa validation par le
propriétaire du projet.

Fichier : `assets/reference/style_board.png` (5120×2880, PNG) + source éditable.

| Zone | Contenu | Comment la produire |
|---|---|---|
| A. Palette | les 7 couleurs + PROTOCOL ZERO + encrage, avec leurs codes | vectoriel |
| B. Matériaux | 6 sphères M1 à M6 sous l'éclairage `[SYMBOL_RIG]` | prompt B ci-dessous ou rendu 3D |
| C. Éclairage | schéma caméra + lumières (vue de dessus) | vectoriel |
| D. Symboles héros | L1, H2 et W finalisés (reprise comprise) | §§ 5.1, 5.2, 5.3 |
| E. Alignement | les 3 symboles héros à 256, 128, 80 et 40 px, en couleur, en niveaux de gris et en silhouette noire | montage |
| F. Encrage | échantillons d'épaisseur de contour à 1024 et 256 px | vectoriel |
| G. Décor | une vignette 16:9 du décor de base avec la grille posée dessus | § 7.1 |
| H. Interface | un bouton, un panneau, le cadre de grille, un exemple de typographie | § 9 |
| I. Effet | une image clé d'explosion de cluster | § 10 |
| J. PROTOCOL ZERO | H2 en variante `_pz` + vignette du décor PROTOCOL ZERO | §§ 6 et 7.6 |

**Prompt B — sphères de matériaux :**

```
[BASE] Material study sheet for a cel-shaded cyberpunk game: six identical spheres in a single horizontal row, evenly spaced, same size, same three-quarter lighting. Sphere 1 anodized gunmetal metal with three flat tones from #4A566E to #161B27 and one hard white bevel highlight. Sphere 2 matte black polymer, three flat dark tones, no highlight. Sphere 3 translucent holographic glass, cold white #E8F4FF with a faint electric blue tint and thin horizontal scanlines. Sphere 4 emissive violet #8B35FF plasma with a white-hot core, crisp stepped bands, no blur. Sphere 5 brushed titanium chrome, cool light tones, sharp white specular. Sphere 6 dark navy printed circuit board surface with thin glowing acid green #B9FF35 traces. [SYMBOL_RIG] Plain flat medium gray #808080 background, no floor, no shadow, no text, no labels.
```

Négatif : `[NEG_COMMON]`.

**Critères de validation de la planche :**
- les trois symboles héros se reconnaissent à 40 px en silhouette noire ;
- même direction de lumière sur les trois ;
- même épaisseur de contour ;
- aucune couleur hors palette ;
- la grille reste lisible sur le décor ;
- le jeu ne ressemble à aucun titre existant.

---

## 5. Symboles — `assets/symbols/`

### Spécifications communes

| Élément | Valeur |
|---|---|
| Fichiers par symbole | `<ID>.png` (repos), `<ID>_win.png` (état gagnant), `<ID>_emissive.png` (masque des zones lumineuses), `<ID>_pz.png` (§ 6) |
| Master | 1024×1024 PNG 32 bits, sRGB, alpha net |
| Exports jeu | 512×512 et 256×256 (atlas WebP générés au build) |
| Zone de sécurité | symboles bas : 78 % de la largeur ; hauts, wilds et spéciaux : 90 à 92 % |
| Valeurs affichées | jamais dessinées : le jeu écrit `×2`, `×100` et les compteurs dans les fenêtres vides prévues |
| État `_win` | même image, matériaux émissifs éclaircis d'un palier, reflet de bord plus large ; **même silhouette** |
| Lisibilité | chaque symbole se distingue des autres en silhouette noire **et** en niveaux de gris (daltonisme, cahier § 20) |

### Distinction des symboles proches

Le cahier des charges exige qu'aucun symbole ne puisse être confondu avec un autre. Les
paires à risque sont tranchées ainsi :

| Paire à risque | Différence imposée |
|---|---|
| L4 ACCESS KEY ↔ SC scatter (clé d'accès triangulaire) | L4 = **carte rectangulaire** plate ; SC = **prisme triangulaire** épais, pointe en haut. Aucun autre triangle dans le jeu. |
| H2 QUANTUM CORE ↔ EC ENERGY CORE ↔ MC MULTIPLIER CORE | H2 = **sphère dans des anneaux gyroscopiques** ; EC = **capsule verticale** (gélule) ; MC = **anneau plat de face** avec fenêtre centrale. |
| L2 ENERGY CELL ↔ EC ENERGY CORE | L2 = pile cylindrique **vert acide** avec fenêtre de jauge ; EC = gélule de verre **magenta** dans une cage. |
| H1 CYBER DRONE ↔ DW DRONE WILD | H1 = **drone complet**, silhouette large ; DW = **badge hexagonal** de la famille des wilds, avec 4 micro-rotors. |
| MW ↔ MC (multiplicateurs) | même couleur violette (même fonction), mais MW = **badge hexagonal**, MC = **anneau circulaire**. |
| Couleurs partagées entre bas et hauts (bleu, vert, violet) | les hauts sont en **métal premium** (M1, M5), plus grands et plus détaillés ; les bas sont des composants simples et compacts. |

### 5.1 Symboles de faible valeur (cahier § 7)

#### L1 — DATA CHIP · puce électronique bleue · `L1.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single square microchip component, low profile (thickness 22 percent of its width). Body: deep navy printed circuit board package (#1A2347 to #070B1C). On top, a raised anodized gunmetal heat-spreader plate with beveled 45 degree edges, engraved with two concentric square grooves. In the exact center of the plate, a square window revealing the glowing electric blue #00C8FF silicon die, with a lighter #7FE3FF center and three flat cel bands. Six short chunky gunmetal pins on each of the four sides (24 pins), all identical, evenly spaced, bent downward. A single small triangular orientation notch cut into the front-left corner of the plate. The blue light stays strictly inside the die window. Simple, chunky, instantly readable as a computer chip.
[ISOLATED]
```

Négatif : `[NEG_COMMON], letters on the chip, serial numbers, gold pins, motherboard, many chips`.

Reprise : vérifier que les 24 broches sont identiques et régulières (l'IA les déforme
souvent) ; les redessiner si besoin.

#### L2 — ENERGY CELL · batterie énergétique verte · `L2.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single upright cylindrical energy battery cell, proportions 1 wide to 1.8 tall. Sleeve in matte black polymer. Two anodized gunmetal end caps with chamfered rims; the top cap carries a raised round positive terminal nub; the bottom cap shows one hexagonal bolt head. A vertical rectangular window on the front of the sleeve shows three stacked acid green #B9FF35 emissive charge bars, all three lit, each bar a flat bright shape with a lighter top edge, separated by thin dark gaps. Two thin gunmetal ribs wrap the sleeve near the top and near the bottom. Green light only inside the window. Reads instantly as a battery.
[ISOLATED]
```

Négatif : `[NEG_COMMON], brand battery, AA battery label, plus and minus signs, text on the battery`.

#### L3 — NEON CIRCUIT · circuit imprimé violet · `L3.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single thick printed circuit board tile cut as an octagon with 45 degree corners, proportions 1 to 1, thickness 9 percent of its width, the board edge showing three thin stacked layers. Board surface in dark violet-navy (#1F1440 to #0B0720). Three raised violet #8B35FF neon traces start at three different edges and run with clean 45 and 90 degree turns toward the center, each ending on a round solder pad. In the center, a round glowing violet node with a white-hot core. Four round mounting holes, one in each diagonal corner, with gunmetal rings. Traces are flat emissive shapes with crisp edges, no blur. Clean graphic layout, not a random maze.
[ISOLATED]
```

Négatif : `[NEG_COMMON], dense random circuit maze, many components, resistors with color bands, text labels`.

#### L4 — ACCESS KEY · clé d'accès holographique · `L4.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single holographic access keycard, flat rectangular card with proportions 1.6 to 1 and rounded 45 degree cut corners, floating and slightly tilted. Made of translucent holographic glass: cold white #E8F4FF body with an electric blue #00C8FF tint at the edges and thin horizontal scanlines. A bright thin cyan rim follows the whole card outline. A three-step key-bit notch is cut into the right edge, like the teeth of a physical key. An anodized gunmetal ring clip passes through a round hole in the upper-left corner. Inside the glass, a faint pattern of concentric rounded rectangles evoking a fingerprint made of circuit lines. No letters, no numbers, no photo, no chip contacts.
[ISOLATED]
```

Négatif : `[NEG_COMMON], credit card, bank card, magnetic stripe, contact chip, triangle shape, text, numbers`.

Attention : cette carte **ne doit pas** être triangulaire (le triangle est réservé au
scatter).

#### L5 — SIGNAL MODULE · module de communication orange · `L5.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single compact rugged communication module, a rectangular box with proportions 1.3 wide to 1 tall and beveled edges. Casing in anodized gunmetal with electric orange #FF7A18 side panels. One telescopic antenna rises vertically from the top-right corner, 60 percent of the box height, in three segments, topped by a small orange emissive bead. On the front face: a round speaker grille made of seven holes on the left half, three horizontal vent slots on the right half, and two small round orange status lights. The antenna gives a strong vertical silhouette.
[ISOLATED]
```

Négatif : `[NEG_COMMON], walkie talkie brand, phone screen, buttons with numbers, keypad`.

### 5.2 Symboles de forte valeur (cahier § 7)

Ces symboles sont plus grands (90 % de la zone), plus détaillés, et en métal premium (M1, M5).
H5 est le plus prestigieux.

#### H1 — CYBER DRONE · drone militaire futuriste · `H1.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single compact futuristic military reconnaissance drone, wide horizontal silhouette, proportions 2 wide to 1 tall. Angular armored fuselage in anodized gunmetal with matte black polymer inserts. Four short swept arms, each ending in a ducted rotor: a gunmetal ring with three crisp blades, blades drawn as sharp shapes with no motion blur. A single forward-facing round sensor eye at the front: an electric blue #00C8FF lens with a darker iris ring and a white highlight dot. A small sensor pod under the body (not a gun). Two thin electric blue running lights on the rear arms. At most six major armor seams. Menacing but clean industrial design.
[ISOLATED]
```

Négatif : `[NEG_COMMON], weapons pointing at the viewer, missiles, consumer quadcopter, camera gimbal brand, propeller motion blur, hexagon frame`.

#### H2 — QUANTUM CORE · réacteur quantique · `H2.png`

Variation directe du prompt type « symbole » du cahier des charges (§ 24) :

```
[BASE] [SYMBOL_RIG]
Create a single isolated futuristic quantum energy core for a premium cyberpunk video game. Compact geometric silhouette, stylized 3D cel-shaded rendering, dark metallic structure, luminous violet center, sharp controlled outlines, consistent three-quarter perspective, perfectly centered, isolated object, strong readability at small sizes, no text, no watermark.
Details: a sphere of violet #8B35FF plasma with a white-hot #E8F4FF center, the plasma drawn as three crisp concentric cel bands (no blur), held inside two interlocking anodized gunmetal gyroscope rings crossing at 60 degrees, each ring carrying four small rectangular clamps that face the sphere. The rings stand on a short hexagonal pedestal of matte black polymer with three thin violet light slits. Overall silhouette: a sphere in rings on a small base.
[ISOLATED]
```

Négatif : `[NEG_COMMON], capsule shape, flat ring, multiple spheres, galaxy, planet with rings`.

#### H3 — CYBER MASK · masque technologique · `H3.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single technological face mask floating alone, seen slightly from the front-left, vertical oval silhouette, proportions 1 wide to 1.3 tall, perfectly symmetrical left and right. Hard-surface design: smooth magenta #FF168F lacquered upper plates over the forehead and cheeks, anodized gunmetal lower jaw plates, deep panel lines separating each plate. Two narrow angled eye slits glowing cold white #E8F4FF with a thin magenta inner edge. A vertical ridge down the center of the forehead. Six thin horizontal vents on the mouth area. Two small gunmetal hinges at the temples. No skin, no hair, no head behind the mask, no visor, no expression: an object, not a character.
[ISOLATED]
```

Négatif : `[NEG_COMMON], human face, skin, hair, helmet, visor, famous mask, smiling mask, theatre mask, skull`.

Reprise : symétrie stricte par miroir ; contrôle de non-ressemblance avec des masques et
casques connus du cinéma, de la musique et du jeu vidéo.

#### H4 — NEXUS CRYSTAL · cristal énergétique · `H4.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single tall energy crystal standing upright, elongated hexagonal bipyramid with proportions 1 wide to 2.2 tall. Smoky dark glass facets (#1A2A1F to #0A120C) with an inner acid green #B9FF35 energy core visible through the glass as sharp stepped bands. Hard cel-shaded facets: one bright white facet on the upper left, mid tones on the front, deep shadow facets on the right. An anodized gunmetal collar holds the crystal at its waist, with three small clamps and a ring of six tiny green lights. Two small satellite shards float close to each side at mid-height.
[ISOLATED]
```

Négatif : `[NEG_COMMON], triangle, pyramid, gemstone jewelry, diamond ring, cluster of many crystals, cave`.

#### H5 — AI OVERLORD · visage stylisé de l'intelligence artificielle · `H5.png`

```
[BASE] [SYMBOL_RIG] (exception: front view, camera elevated 10 degrees, no rotation, for perfect symmetry)
Subject: the stylized face of NEXUS, the central artificial intelligence of the city, an abstract hard-surface head. A smooth black-chrome faceplate (#0D1018 to #2A3142, with white hard reflections) shaped like an inverted shield with a sharp chin, perfectly symmetrical. One continuous horizontal visor slit across the eye line, glowing cold white #E8F4FF with a thin electric blue #00C8FF core line. Behind the head, a crown-like halo of seven thin vertical light blades fanning upward, colored in order from left to right: electric blue #00C8FF, violet #8B35FF, magenta #FF168F, cold white #E8F4FF, magenta #FF168F, violet #8B35FF, electric blue #00C8FF. Fine circuit engravings on the temples, three lines per side. No mouth, no nose, no hair, no human features beyond the face silhouette. Calm, imposing, the most premium symbol of the set, slightly larger visual mass than the other high symbols.
[ISOLATED]
```

Négatif : `[NEG_COMMON], human face, eyes with pupils, red eye, robot from a famous film, skull, mouth, teeth, hair, crown jewels`.

Reprise : symétrie stricte ; contrôle de non-ressemblance avec les IA connues des films et des
jeux vidéo (aucun œil rouge unique, aucun visage humain).

### 5.3 Wilds (cahier § 9) : une famille, cinq variantes

Les cinq wilds partagent le **même châssis**, pour qu'on comprenne au premier coup d'œil
« c'est un wild ». Chacun a sa couleur et un élément qui **casse la silhouette** différemment.
Le mot WILD n'est **pas** dans l'image : le jeu l'écrit par-dessus, avec la typographie de
l'interface.

**`[WILD_CHASSIS]`** :

```
A flat hexagonal badge (flat-top hexagon, proportions 1 to 1) seen from the standard three-quarter camera: a thick anodized gunmetal bezel with a small 45 degree notch at each of the six vertices and one small bolt head on each side, surrounding a slightly recessed holographic glass face with thin horizontal scanlines.
```

#### W — WILD · wild classique · `W.png`

```
[BASE] [SYMBOL_RIG] [WILD_CHASSIS]
Face: prismatic holographic glass in cold white #E8F4FF. Center emblem: a bold abstract override sigil made of two interlocking chevrons forming a stylized X, drawn as thick flat emissive shapes (not a letter). Controlled glitch: a thin electric blue #00C8FF copy of the emblem offset to the left and a thin magenta #FF168F copy offset to the right, both crisp, like a precise chromatic split. One horizontal glitch slice displaces a thin band of the face by 4 percent.
[ISOLATED]
```

#### MW — MULTIPLIER WILD · wild multiplicateur · `MW.png`

```
[BASE] [SYMBOL_RIG] [WILD_CHASSIS]
Face: violet #8B35FF holographic glass. Center: an empty round recessed window, 40 percent of the badge width, filled with dark smoky glass (#0B0720), facing the camera, kept completely empty because the game writes the multiplier value inside it. Around the window, a ring of twelve small violet light ticks.
[ISOLATED]
```

Négatif additionnel : `numbers, x2, x3, symbols inside the window`.

#### EW — EXPANDING WILD · wild extensible · `EW.png`

```
[BASE] [SYMBOL_RIG] [WILD_CHASSIS]
Face: acid green #B9FF35 holographic glass. Four thick flat emissive chevrons point outward (up, down, left, right) and extend 12 percent beyond the bezel, breaking the hexagon silhouette. In the center, a small square data node with a white-hot core.
[ISOLATED]
```

#### SW — STICKY WILD · wild persistant · `SW.png`

```
[BASE] [SYMBOL_RIG] [WILD_CHASSIS]
Face: electric blue #00C8FF holographic glass. Four heavy anodized gunmetal clamps grip the bezel at the upper-left, upper-right, lower-left and lower-right vertices, each clamp with a visible piston. Center emblem: a vertical magnetic lock bar between two square brackets, flat emissive. At the bottom of the face, a small empty rectangular counter window with dark glass, kept empty because the game writes the remaining spins inside it.
[ISOLATED]
```

#### DW — DRONE WILD · wild mobile · `DW.png`

```
[BASE] [SYMBOL_RIG] [WILD_CHASSIS]
Face: electric orange #FF7A18 holographic glass. Four compact ducted micro-rotors are mounted on the upper-left, upper-right, lower-left and lower-right vertices and protrude outside the bezel; blades drawn crisp, no motion blur. Center: a small round orange sensor eye with a white highlight.
[ISOLATED]
```

### 5.4 Symboles spéciaux

#### SC — ZERO KEY · scatter, clé d'accès holographique triangulaire (cahier § 11) · `SC.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single holographic access key shaped like an equilateral triangle pointing up, a thick prism with visible depth. Body of translucent holographic glass going from electric blue #00C8FF at the edges to cold white #E8F4FF in the middle, with thin etched concentric triangular circuit lines inside the glass. In the center, a smaller inverted triangle of violet #8B35FF energy with a white-hot core. The bottom edge carries three short square key teeth, like the bit of a physical key. Anodized gunmetal brackets wrap the three corners only. One sharp white highlight along the upper-left edge. The triangular silhouette must be unique among all symbols of the game.
[ISOLATED]
```

Négatif : `[NEG_COMMON], card, rectangle, pyramid with steps, warning sign, road sign, triforce-like stacked triangles`.

#### SC_sixth — le sixième scatter (identité de déclenchement de PROTOCOL ZERO) · `SC_sixth.png`

Utilisé **uniquement** dans l'animation de déclenchement avec 6 scatters. Son rôle est
expliqué dans les règles (cahier § 11).

```
[BASE] [SYMBOL_RIG]
Subject: the exact same triangular holographic access key as the reference image, same shape and camera, but corrupted: the glass turns cold white #FFFFFF on black, the inner inverted triangle becomes scarlet #FF1F3D, a single hairline white fracture crosses the prism from top to bottom, two thin horizontal slices of the key are displaced sideways by 5 percent, the gunmetal brackets turn black chrome. Ominous, clean, controlled.
[ISOLATED]
```

Image de référence : `SC.png` validé.

#### EC — ENERGY CORE · `EC.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single small vertical energy capsule shaped like a pill, proportions 1 wide to 1.6 tall. A transparent armored glass tube filled with magenta #FF168F plasma drawn as crisp swirling cel bands with a pale pink #FF9AD0 center. Anodized gunmetal end caps, each with three short radial fins. A thin cage of four vertical gunmetal bars around the glass. Magenta light strictly inside the glass.
[ISOLATED]
```

Négatif : `[NEG_COMMON], sphere, ring, battery label, medicine pill`.

#### MC — MULTIPLIER CORE · `MC.png`

Exception à la caméra : **de face** (inclinaison de 10° au plus) pour que la valeur écrite au
centre reste lisible.

```
[BASE] [SYMBOL_RIG] (exception: front view, camera elevated 10 degrees)
Subject: a single circular multiplier core: a thick flat torus ring of anodized gunmetal, outer diameter 92 percent of the image, inner opening 46 percent. Eight evenly spaced violet #8B35FF emissive segments are set into the front face of the ring, each a flat bright arc with a white-hot center line. The central opening is filled with a dark smoky glass disc (#0B0720), kept completely empty because the game writes the multiplier value in it. Four small gunmetal bolts between the segments.
[ISOLATED]
```

Négatif additionnel : `numbers, x2, symbols in the center, sphere, gyroscope rings`.

#### CR — MYSTERY CRATE · `CR.png`, `CR_open.png`

```
[BASE] [SYMBOL_RIG]
Subject: a single compact futuristic data crate, almost a cube (1 wide, 0.85 tall), armored anodized gunmetal shell with beveled 45 degree edges and small rivets. Two diagonal electric orange #FF7A18 hazard stripes on the front-left corner. In the center of the front face, a round seal of electric blue #00C8FF holographic light made of three concentric rings with abstract cipher marks (short dashes and dots only, no letters, no numbers). One folding handle on each side. Closed and sealed.
[ISOLATED]
```

`CR_open.png` : même prompt, en remplaçant la dernière phrase par :

```
The lid is lifted open by 30 degrees, a few flat beams of cold white light escape upward, the inside is not visible.
```

Négatif additionnel : `treasure chest, gold, coins, gems, visible loot, wooden chest`.

Règle importante : l'intérieur **ne montre jamais de lot**. Le contenu réel est affiché par
l'interface à partir du résultat déjà déterminé (cahier § 16).

---

## 6. Variantes PROTOCOL ZERO — `assets/symbols/pz/`

Le cahier des charges (§ 15) demande des symboles spécifiques à ce bonus. Chaque symbole a
une variante `_pz`, **même modèle et même caméra**, transformée selon des règles fixes :

| Règle | Valeur |
|---|---|
| Métaux et polymères | chrome noir : `#000000` / `#141414` / `#2B2B2B`, reflets `#FFFFFF` |
| Couleurs émissives | toutes converties en écarlate `#FF1F3D` ou en blanc `#FFFFFF` (blanc pour les wilds, écarlate pour le reste) |
| Encrage | **inversé** : contour blanc `#FFFFFF`, même épaisseur (le fond est noir) |
| Distorsion | 1 ou 2 tranches horizontales décalées de 3 à 6 % de la largeur, une fine fissure blanche |
| Interdit | toute autre couleur, tout flou, tout bruit RVB |

Prompt générique (en image-à-image depuis le symbole validé, intensité moyenne) :

```
[BASE] Same object, same shape, same camera and same proportions as the reference image, converted to an exclusive monochrome identity: black chrome materials with three flat tones from #000000 to #2B2B2B and hard pure white #FFFFFF highlights, every light-emitting part turned scarlet #FF1F3D (or pure white for wild badges), inverted pure white outer contour line of the same thickness, one thin white digital fracture line across the object, one or two thin horizontal slices displaced sideways by 3 to 6 percent like a precise digital distortion, high contrast, unsettling and minimal.
[ISOLATED]
```

Négatif : `[NEG_COMMON], any color other than black white and scarlet, rgb split, blue, violet, green, orange, soft glow`.

Fichiers : `L1_pz.png` … `H5_pz.png`, `W_pz.png` … `DW_pz.png`, `SC_pz.png`, `EC_pz.png`,
`MC_pz.png`, `CR_pz.png`, `CR_open_pz.png` (20 fichiers).

**Superpositions de cases** de la mécanique Reality Rewrite (cahier § 15), en PNG 512×512
transparent, avec le même encrage blanc :

| Fichier | Usage | Prompt (avec `[BASE]` et le bloc PZ ci-dessus) |
|---|---|---|
| `pz_lock.png` | case verrouillée | `a square cell overlay: four thick white corner brackets with small scarlet #FF1F3D lock teeth pointing inward, transparent center, front view` |
| `pz_shift.png` | case déplacée | `a square cell overlay: a bold white arrow made of three stacked chevrons with a scarlet trailing edge, transparent center, front view` |
| `pz_rewrite.png` | case transformée | `a square cell overlay: a white geometric glyph ring made of short dashes rotating around an empty center, one scarlet segment, front view, no letters` |

---

## 7. Environnements — `assets/backgrounds/`

### Spécifications communes

| Élément | Valeur |
|---|---|
| Formats | **paysage** `_16x9.png` 2560×1440 · **portrait** `_9x19.png` 1440×3120 (composés séparément, pas recadrés) |
| Zone de la grille | paysage : rectangle central de 48 % × 80 % ; portrait : 92 % × 50 %, centré à 52 % de la hauteur. Zone sombre, peu détaillée, sans source lumineuse |
| Couches de parallaxe | `_far` (ciel, lointain), `_mid` (bâtiments, structures), `_near` (premier plan sur les bords), PNG transparents de même taille. Le moteur les déplace de 0,5 à 2 % au plus |
| Animation légère | éléments séparés à fournir en PNG : pluie (§ 10), drones lointains, panneaux holographiques |
| Répartition des valeurs | 70 % de tons sombres (`#080B14` et voisins), 20 % de lumières de la palette du niveau, 10 % d'accents |
| Lisibilité | la grille et les chiffres restent lisibles pendant toutes les animations (cahier § 20) : contraste de la zone centrale vérifié avec la grille posée dessus |

Pour chaque décor : générer le plan complet avec `[ENV]`, valider la composition, puis
séparer les couches à la main ou générer chaque couche isolée sur fond `#808080` avec le même
prompt, en ajoutant `only the <couche> layer`.

### 7.1 Jeu de base — NEXUS CITY, centre de contrôle · `bg_base`

Variation directe du prompt type « arrière-plan » du cahier des charges (§ 24) :

```
[ENV]
Wide cinematic futuristic cyberpunk control room overlooking a vast neon megacity at night, stylized 3D mixed with mature comic-book illustration, sophisticated industrial architecture, dark blue and purple color palette, atmospheric rain, subtle holographic panels, restrained lighting, clear central composition with negative space for a large game board, professional video game environment, no characters, no text, no watermark.
Details: the year is 2189. We stand inside a high control center above NEXUS CITY. Foreground on the left and right edges: dark anodized gunmetal server racks and control consoles, their edges caught by thin electric blue #00C8FF and violet #8B35FF rim light, bundles of glowing cables running along the floor in clean planned paths, small acid green #B9FF35 status lights on the racks, reflections of city lights on the metal surfaces. Midground: a huge panoramic window with fine rain streaks drawn as thin crisp diagonal lines. Background through the window: the megacity at night, tall angular towers with stepped silhouettes, floating holographic panels showing abstract geometric glyphs only, three to five tiny drones with navigation lights, sparse digital particles in the air. Color budget: 70 percent deep night navy #080B14, 20 percent electric blue and violet light, 10 percent tiny magenta #FF168F and orange #FF7A18 accents. The center of the window, behind the future game board, stays dark, calm and low in detail.
```

Négatif : `[NEG_ENV]`.

Version portrait : même prompt en remplaçant la composition par `vertical composition, the
window occupies the middle half of the image, consoles at the very bottom, city towers and
drones in the top quarter`.

### 7.2 BREACH — infiltration du réseau · `bg_breach`

Ambiance (cahier § 3 et § 12) : furtive, tendue, froide ; première pénétration du réseau.

```
[ENV]
Subject: the inside of NEXUS's outer firewall, a vast dark digital hall built from stacked hexagonal panels of dark holographic glass, edges outlined in thin electric blue #00C8FF lines. Behind the game board area, one huge jagged breach is torn through the hexagonal wall; its broken edges crackle with crisp electric blue and magenta #FF168F spark strokes drawn as clean comic-book lines. Thin horizontal data streams of light flow from the left and right edges toward the breach. A few sparse floating cubic data packets drift in the midground. Through the breach, very far and faint, the silhouette of the city. Dominant deep navy and dark blue, accents of electric blue and magenta only. Stealthy, tense, cold mood. The breach itself stays dark in its center so the board remains readable.
```

Négatif : `[NEG_ENV], fire, explosion, red alarms`.

### 7.3 OVERCLOCK — prise de contrôle, surchauffe · `bg_overclock`

Ambiance : plus intense, puissante ; le système surchauffe (cahier § 13).

```
[ENV]
Subject: a colossal processor chamber at the heart of the network, rows of tall vertical processor towers receding toward a vanishing point hidden behind the game board area. Heat sinks and cooling fins glow electric orange #FF7A18 with crisp stepped bands. Heat shimmer is drawn as stylized wavy comic-book line patterns, never as blur. Acid green #B9FF35 data lights run along the tower edges. Coolant pipes on the sides vent stylized cel-shaded white steam puffs with bold outlines. Diagonal hazard-stripe accents on the floor plates. Violet #8B35FF ambient fill in the shadows. Powerful, intense, overheating mood, the center stays dark enough for the board.
```

Négatif : `[NEG_ENV], fire flames, lava, smoke blur, red`.

### 7.4 SYSTEM COLLAPSE — effondrement des protections, trois phases (cahier § 14)

Même lieu, même caméra pour les trois phases : le décor **évolue**. Générer d'abord la phase 1,
puis les phases 2 et 3 **en image-à-image** depuis la phase 1 validée, pour garder la même
architecture.

#### Phase 1 — Network Failure · `bg_collapse_p1`

```
[ENV]
Subject: the main network hub of NEXUS with its protections going offline. Huge circular shield emitter rings frame the game board area; they are now dark and cracked. Hexagonal shield panels detach from the rings and dissolve into square pixel fragments drawn as crisp small shapes. Emergency lights in electric orange #FF7A18 shown half lit. Magenta #FF168F energy leaks through the cracks as sharp flat shapes. Loose cables hang from the ceiling structure on the sides. Deep crimson-navy shadows (#14050C). Alarming but controlled.
```

#### Phase 2 — Core Destruction · `bg_collapse_p2`

```
[ENV] Same place, same camera and same architecture as the reference image (phase 1).
Subject: the central reactor core of NEXUS, a large circular structure far behind the game board, is breaking apart: its concentric metal rings separate and drift outward, magenta #FF168F and orange #FF7A18 plasma bursts out in sharp comic-book shapes with bold outlines and no soft glow, floating debris chunks with clean silhouettes, sparks drawn as single clean line strokes. More energy and contrast than phase 1, the center of the board area remains darker than its surroundings.
```

#### Phase 3 — Total Shutdown · `bg_collapse_p3`

Le cahier exige un **environnement visuel différent** pour cette dernière phase.

```
[ENV] Same place and same camera as the reference image, after the collapse.
Subject: total shutdown. Power is cut: near-complete darkness, the silhouettes of dead servers and broken rings are only lit by three or four dim emergency lights in electric orange #FF7A18 and by faint violet #8B35FF reflections on metal edges. Small grey-blue square digital ash particles fall slowly. Large empty dark areas. Saturation strongly reduced, values compressed into dark tones except the few emergency accents. Cold, silent, heavy mood, visibly different from the two previous phases.
```

Négatif des trois phases : `[NEG_ENV], fire, explosion smoke clouds, nuclear mushroom cloud`.

### 7.5 Transition vers PROTOCOL ZERO · `bg_transition_pz`

Le cahier (§ 15) veut que la ville disparaisse progressivement. Plaque intermédiaire, composée
**exactement** comme le décor de base, utilisée par un fondu masqué dans le moteur :

```
[ENV] Same composition, same camera and same buildings as the reference image (NEXUS CITY control room).
Subject: the city is being erased by the system: about half of the image, starting from the center and spreading outward, is converted into thin pure white #FFFFFF wireframe outlines on pure black #000000, the remaining parts keep their dark navy colors, thin scarlet #FF1F3D fractures run along the boundary between the two worlds.
```

### 7.6 PROTOCOL ZERO — la zone secrète · `bg_protocol`, `bg_protocol_rewrite`

Variation directe du prompt type « Hidden Bonus » du cahier des charges (§ 24) :

```
Abstract futuristic artificial intelligence dimension, impossible black digital architecture, glowing white circuit structures, deep crimson energy fractures, geometric data tunnels, mature stylized 3D comic-book rendering, controlled high contrast, sophisticated technological atmosphere, central negative space for a large game board, professional environment concept art, no text, no watermark.
Details: pure black void #000000. Pure white #FFFFFF circuit structures build impossible architecture: staircases and corridors that fold into each other and connect upside down, drawn with crisp uniform white lines and flat white planes. Deep scarlet #FF1F3D energy fractures split space in a few long jagged lines. Geometric square data tunnels converge to a vanishing point hidden behind the board area. Far behind the board, the central artificial intelligence appears in a new form: a colossal abstract entity made of a ring of floating white triangular plates around a single narrow scarlet aperture, calm and immense. Holographic distortion shown only as a few horizontal slices shifted sideways. Only black, white and scarlet, nothing else.
```

Négatif : `[NEG_ENV], any blue, violet, green, orange or magenta, rgb glitch, color noise, face, eye with pupil`.

`bg_protocol_rewrite` (séquences Reality Rewrite) : image-à-image depuis `bg_protocol`, avec
l'ajout suivant :

```
the architecture rotates and inverts, more scarlet fractures, the ring of triangular plates closes around the aperture.
```

---

## 8. Identité visuelle et présentation — `assets/ui/` et `assets/branding/`

Règle du cahier (§ 24) : **les textes et logos sont ajoutés séparément**. Les lettres du logo
sont **dessinées par un typographe ou un graphiste**, jamais générées. L'IA ne sert qu'à
l'emblème et aux illustrations.

### 8.1 Logo principal et logo simplifié

**Brief du logotype (graphiste, vectoriel) :**
- « NEXUS 49 » en capitales dessinées pour le jeu : géométrie anguleuse, coupes à 45°, empattements
  absents, contre-formes carrées.
- Le « 4 » et le « 9 » partagent une diagonale.
- « PROTOCOL ZERO » en dessous, plus petit, espacé (approche +200), dont le « O » de ZERO est un
  **triangle ouvert** rappelant la clé du scatter.
- Versions : couleur (blanc froid `#E8F4FF` + filet bleu électrique `#00C8FF` + ombre portée
  violette `#8B35FF` décalée), monochrome blanc, monochrome noir.
- Livrables : `logo_main.svg` + PNG 2400×800, `logo_simple.svg` (emblème + « N49 ») + PNG
  800×800.

**Emblème (généré puis repris), `emblem.png`, 2048×2048 :**

```
[BASE] [SYMBOL_RIG] (exception: front view)
Subject: the emblem of NEXUS 49: a triangular holographic access key pointing up (same design language as the scatter key) set inside a broken hexagonal ring of anodized gunmetal; the ring is split on the lower right by a clean diagonal gap from which a thin scarlet #FF1F3D crack escapes. Electric blue #00C8FF and violet #8B35FF rim light. No letters, no numbers.
[ISOLATED]
```

### 8.2 Icône du jeu · `icon.png`

1024×1024 (et export 512, 256, 128). L'emblème validé, centré à 80 %, sur un fond `#080B14`
avec un léger dégradé radial vers `#0E1630`. Composé à la main à partir de `emblem.png`.

### 8.3 Tuile 3:4 · `tile_3x4.png` et visuel 16:9 · `cover_16x9.png`

Dimensions Stake Engine (voir `documentation/01_…` § 8) : **408×546** et **640×360**.
Masters à ×3 : 1224×1638 et 1920×1080. Le logo est posé **après**, à la main, dans la zone
réservée.

```
[BASE] Key art illustration, mature futuristic comic-book cel-shaded style.
Subject: the triangular holographic access key (scatter design) floats in the foreground, glowing electric blue #00C8FF with a violet #8B35FF core, its beam rising toward the immense stylized face of NEXUS (black-chrome shield-shaped face, horizontal white visor, halo of seven colored light blades) looming in the night sky above the rainy megacity skyline; a single thin scarlet #FF1F3D crack splits the sky behind the face, a hint of the hidden PROTOCOL ZERO. Strong central vertical composition for the 3:4 version (empty band in the top 22 percent for the logo), horizontal composition with the face on the right and an empty left 40 percent for the logo in the 16:9 version. Readable as a small thumbnail: three big shapes only, high contrast.
```

Négatif : `[NEG_ENV], text, title, logo`.

### 8.4 Écran de chargement · `loading_16x9.png`, `loading_9x19.png`

2560×1440 et 1440×3120. Même illustration que la tuile, recomposée. Zones réservées au logo
(tiers supérieur) et à la barre de progression (bas, dessinée par le jeu). Pas de logo Stake
Engine (cahier et directives Stake).

---

## 9. Interface — `assets/ui/`

L'interface doit « ressembler à un véritable terminal de contrôle futuriste » (cahier § 20).
Les éléments d'interface sont **dessinés en vectoriel** (Figma ou Illustrator), à partir de
la planche de référence. L'IA ne fournit que des explorations et des textures (verre
holographique, métal), avec le bloc `[UI]`. C'est ce qui évite le plus sûrement l'interface
« générée ».

### 9.1 Système graphique de l'interface

| Règle | Valeur |
|---|---|
| Coins | coupés à 45°, coupe = 12 px à l'échelle 1 |
| Traits | 1 px (filets), 2 px (contours actifs), bleu électrique `#00C8FF` |
| Panneaux | verre `#080B14` à 85 % d'opacité, lignes de balayage à 4 % |
| Cadres structurels | gunmetal M1, cel-shading à 3 tons, encrage `#05070D` |
| États | repos, survol (+1 palier de luminosité), pressé (−1 palier, décalage de 1 px), désactivé (40 % d'opacité, sans lumière), focus clavier (contour blanc froid de 2 px, **toujours visible**) |
| Typographie | police d'affichage dessinée ou licenciée pour le jeu (titres, montants, chiffres tabulaires) + monospace lisible (texte courant) ; jamais dans les images |
| Contraste | texte ≥ 4,5:1, montants ≥ 7:1 ; l'information n'est jamais portée par la seule couleur |
| Icônes | grille de 24 px, trait de 2 px, coupes à 45°, même famille que les icônes SVG actuelles (`frontend/src/components/Icon.svelte`) |

### 9.2 Liste des éléments (cahier § 23)

| Fichier | Dimensions | Usage | Spécification et prompt d'exploration |
|---|---|---|---|
| `grid_frame_<niveau>.png` (×5 : base, breach, overclock, collapse, protocol) | 9-slice, 1024×1024, marges 96 px | cadre de la grille | Cadre gunmetal à coins coupés, double filet intérieur dans la couleur du niveau, 4 équerres d'angle, intérieur transparent. Exploration : `[UI] a square game board frame, thick gunmetal structure with 45 degree cut corners, a double thin inner line in <couleur du niveau>, four corner brackets, transparent center`. PROTOCOL ZERO : noir et blanc, une équerre écarlate. |
| `cell_bg.png` | 256×256 | fond d'une case | Verre très sombre, filet de 1 px à 20 % d'opacité. Vectoriel. |
| `btn_spin_<état>.png` | 512×512 (×4 états) | bouton de lancement | Disque gunmetal, anneau de 12 segments bleu électrique, flèche circulaire faite de 3 segments de lumière au centre ; **sans texte**. Exploration : `[UI] a round launch button, gunmetal disc, ring of twelve electric blue light segments, central circular arrow made of three light segments, front view`. |
| `btn_primary_<état>.png`, `btn_secondary_<état>.png` | 9-slice, 384×128 | boutons | Primaire : verre violet `#8B35FF` à 70 %, filet blanc froid. Secondaire : verre sombre, filet bleu. Vectoriel. |
| `btn_icon_<état>.png` | 128×128 | boutons à icône | Hexagone plat gunmetal + icône SVG. Vectoriel. |
| `panel_holo.png` | 9-slice, 512×512, marges 64 px | panneaux holographiques (règles, réglages, achats) | Verre sombre, filet bleu, équerres d'angle, fine bande de titre. Texture de verre générée avec `[UI] a seamless dark holographic glass texture with very subtle horizontal scanlines and faint hexagonal pattern, tileable`. |
| `icons.svg` (sprite) | 24×24 | icônes de menu | Réglages, son, muet, plein écran, fermer (existantes, à reprendre), **règles**, **table des paiements**, **autoplay**, **turbo**, **mise −/+**, **accès aux fonctions**, **info**. Dessinées à la main. |
| `volatility_stable.png`, `volatility_dynamic.png`, `volatility_chaos.png` | 256×256 | sélecteur de volatilité | Trois emblèmes de la même famille (badge circulaire gunmetal) : STABLE = onde plate et régulière bleu électrique ; DYNAMIC = onde sinusoïdale violette d'amplitude moyenne ; CHAOS = onde brisée en dents de scie magenta. Prompt : `[BASE] [SYMBOL_RIG] (front view) a round gunmetal badge with a recessed dark glass face showing <onde> as a thick flat emissive line, no text [ISOLATED]`. |
| `feature_card_breach.png`, `feature_card_overclock.png`, `feature_card_collapse.png` | 600×840 | menu des bonus (accès aux fonctions) | Illustration de carte **sans texte**, reprenant chaque décor (§ 7.2 à 7.4) en plan serré avec la clé scatter au premier plan. **Aucune carte PROTOCOL ZERO** : ce bonus n'est jamais accessible à l'achat (cahier § 15). Prompt : `[ENV] tight vertical crop of <décor>, the triangular access key floating in the lower third, empty top band for a title, no text`. |
| `confirm_frame.png` | 9-slice, 512×512 | écrans de confirmation (modes coûtant plus de 2×, autoplay) | Variante de `panel_holo` avec un bandeau d'alerte orange `#FF7A18` à rayures diagonales. Vectoriel. |
| `info_frame.png` | 9-slice, 512×512 | fenêtres d'information, erreurs | Variante de `panel_holo`, bandeau blanc froid. Vectoriel. |
| `energy_meter_frame.png`, `energy_meter_fill.png`, `energy_meter_full.png` | 768×128 | indicateur Energy Collection | Cadre gunmetal en 10 segments, remplissage plasma magenta `#FF168F` (segments indépendants pour l'animation), état « plein » avec filet blanc. La jauge **se vide à chaque nouvelle partie** (cahier § 10) : aucun visuel ne doit suggérer une progression entre les mises. |
| `freespins_counter.png` | 9-slice, 384×160 | compteur de tours gratuits | Cadre avec fenêtre vide pour le nombre (écrit par le jeu), pastille de la couleur du niveau. |
| `multiplier_badge.png` | 256×256 | multiplicateur global, multiplicateur de cascade | Losange gunmetal, fenêtre violette vide pour la valeur. |
| `paytable_card.png` | 9-slice, 512×320 | table des paiements | Carte de verre où le jeu place l'image du symbole et les gains par taille de cluster. |
| `win_plate_<palier>.png` (big, mega, epic, legendary, max) | 1600×900 | présentation des gains | Plaques **sans texte** : éclat géométrique de rayons cel-shadés, intensité croissante (big = bleu, mega = violet, epic = magenta, legendary = orange et blanc, max = toutes les couleurs + éclat blanc). Le jeu écrit le palier et le montant. Prompt : `[BASE] a centered radial burst of flat geometric light shards and thin rays in <couleurs>, comic-book cel-shaded, transparent center for a number, no text [ISOLATED]`. |
| `win_plate_cap.png` | 1600×900 | plafond de gain atteint | Plaque blanc froid et bleu, motif de « verrou » géométrique, sans texte. |
| `fs_end_plate.png` | 1600×900 | fin des tours gratuits | Plaque sobre, couleur du niveau, sans texte. |

Rappel du cahier (§ 21) : **aucune célébration pour un gain inférieur à la mise**. Les plaques
de gain ne sont affichées qu'à partir du palier BIG (20× la mise), ce que fait déjà le jeu.

---

## 10. Effets visuels — `assets/effects/`

Les effets sont **construits dans le moteur** (particules PixiJS, shaders) à partir de petites
textures. Les séquences animées générées image par image par l'IA sont incohérentes d'une
image à l'autre : **à proscrire**. L'IA sert ici aux textures et aux images clés de référence.

| Fichier | Format | Usage (cahier § 21 et § 23) | Fabrication et prompt |
|---|---|---|---|
| `particles_atlas.png` | 2048×2048, 8×8 cases de 256 px, fond transparent | particules : étincelles, bits de données (petits carrés), éclats hexagonaux, gouttes de pluie, cendre numérique | **Vectoriel** recommandé (formes simples, cohérentes). Exploration : `[BASE] sprite sheet, 8 by 8 grid of small isolated particle shapes: thin spark strokes, small square data bits, hexagonal shards, thin rain streaks, every shape flat white with a crisp edge, uniform spacing, plain black background` (blanc = teinté par le moteur). |
| `lightning_01..04.png` | 1024×256, blanc sur noir (fusion additive) | éclairs : POWER SURGE, déclenchement des scatters | `[BASE] a single horizontal electric lightning bolt drawn as a crisp comic-book shape: a thick white core with one thinner branching side bolt, flat, hard edges, no glow, plain black background` |
| `explosion_key_01..03.png` | 1024×1024 | explosion numérique (destruction de cluster, références d'animation) | Images clés pour l'animateur : `[BASE] a digital explosion frozen in time: a symbol shattering into flat square voxels and thin light shards bursting outward in a circle, cel-shaded, bold outlines, electric blue and violet, plain flat gray background`. L'animation finale est faite dans un outil d'effets ou dans le moteur. |
| `shatter_mask.png` | 512×512 niveaux de gris | destruction des symboles | Carte de fracture de Voronoï (procédural) : le moteur découpe l'image du symbole lui-même en éclats. Pas d'IA. |
| `distortion_noise_01..02.png` | 1024×1024 niveaux de gris, raccordable | distorsions (SYSTEM GLITCH, DATA CORRUPTION, PROTOCOL ZERO) | Bruit procédural (bandes horizontales, blocs). Pas d'IA. |
| `glitch_slices.png` | 1024×1024 | décalages horizontaux | Bandes horizontales de largeurs variées (procédural). |
| `halo_radial.png` | 512×512 | halos lumineux | Dégradé radial procédural ; c'est le **seul** endroit où le flou est permis, ajouté par le moteur et réglé par l'option « flashs réduits ». |
| `circuit_tile.png` + `circuit_tile_emissive.png` | 1024×1024, raccordable | circuits animés (fond des panneaux, chemins d'énergie) | `[BASE] seamless tileable top-down printed circuit pattern: clean thin traces with 45 and 90 degree turns, round pads, sparse layout with large empty areas, dark navy #0E1630 board, traces in flat acid green #B9FF35, orthographic, no components, no text`. Le masque émissif sert à faire courir la lumière le long des pistes. |
| `portal_<niveau>.png` | 1024×1024 | portails : entrée en bonus | `[BASE] a front-facing circular portal made of concentric rings of flat geometric light segments in <couleurs du niveau>, crisp cel-shaded bands, dark empty center, no glow outside the rings, plain black background`. Un par niveau (BREACH bleu et magenta, OVERCLOCK orange et vert, COLLAPSE magenta et orange, PROTOCOL ZERO blanc et écarlate). |
| `wipe_hex.png`, `wipe_glitch.png` | 1024×1024 niveaux de gris | transitions holographiques entre niveaux | Masques de transition procéduraux (hexagones, tranches). |
| `rain_streak.png` | 64×512 | pluie légère du décor de base | Trait fin blanc à 60 % d'opacité, vectoriel. |
| `energy_trail.png` | 512×64 | collecte d'énergie (le cœur rejoint la jauge) | Traînée magenta à bords nets, vectoriel. |
| `drone_intervention.png` | 1024×512 | DRONE INTERVENTION | Version grand format du drone H1 vue de dessous, en vol, avec un faisceau de dépôt : `[BASE] [SYMBOL_RIG] the same military drone as the reference image seen from below, flying, projecting a narrow downward beam of electric blue light`. |

**Photosensibilité :** au plus 3 flashs par seconde, quelle que soit la vitesse de jeu. Chaque
effet lumineux a une version atténuée pour l'option « flashs réduits » (cahier § 21).

---

## 11. Animations : spécifications

Liste du cahier (§ 21). Les durées sont celles de référence du moteur actuel (voir
`documentation/07_DIRECTION_ARTISTIQUE.md` § 6) ; le turbo les divise par 2 ou 4.

| Animation | Éléments utilisés | Description |
|---|---|---|
| Apparition des symboles | symboles, `rain_streak` | chute colonne par colonne, léger écrasement de 6 % à l'impact, 1 étincelle |
| Descente des symboles | symboles | chute « gravité », écrasement de 4 % |
| Destruction des clusters | `_win`, `shatter_mask`, particules | les symboles s'allument une fois, puis éclatent en voxels |
| Activation des multiplicateurs | MC, MW, `multiplier_badge`, `energy_trail` violet | la valeur vole vers le compteur concerné ; le joueur voit **quelle valeur s'applique à quel gain** (cahier § 8) |
| Expansion des wilds | EW, `fx` chevrons | onde verte vers les 4 voisins, qui se transforment |
| Déplacement des wilds | DW, `drone_intervention` | le drone glisse de case en case selon le chemin du tour (jamais décidé par le front) |
| Wilds persistants | SW | pinces qui se ferment ; le compteur de tours restants est visible (cahier § 9) |
| Collecte d'énergie | EC, `energy_trail`, `energy_meter_*` | le cœur rejoint la jauge, un segment s'allume |
| Déclenchement des scatters | SC, `SC_sixth`, `lightning`, `portal` | chaque scatter s'allume ; au 6e, `SC_sixth` et fissure écarlate |
| Changement de grille | `grid_frame_<niveau>`, `wipe_hex` | la grille s'agrandit (7→8→9→10) avec un balayage hexagonal |
| Ouverture des coffres | CR, `CR_open`, coffres grand format | caisses **identiques** ; celle choisie s'ouvre et le résultat déjà déterminé s'affiche ; les autres restent scellées (« ENCRYPTED »), **aucun faux lot** (cahier § 16) |
| Transitions entre niveaux | `portal_<niveau>`, `bg_transition_pz`, `wipe_glitch` | portail, puis nouveau décor |
| Présentation des gains | `win_plate_<palier>` | à partir de 20× seulement, interruptible |
| Fin des tours gratuits | `fs_end_plate` | total du bonus, sobre |
| Plafond de gain | `win_plate_cap` | arrêt immédiat du tour, message clair |

Coffres grand format pour l'écran ENCRYPTED CRATES : `crate_big.png`, `crate_big_open.png`,
1024×1024, même prompt que CR avec `larger, more detailed, front three-quarter view`.

---

## 12. Son — `assets/audio/`

Identité sonore du cahier (§ 22) : électronique et cyberpunk ; synthétiseurs analogiques,
basses électroniques, atmosphère industrielle, sons de circuits, texture futuriste.

### 12.1 Règles

- Aucun nom d'artiste, de groupe ou de bande originale existante dans les prompts.
- Le son **reflète le résultat réel** : un gain inférieur à la mise reçoit un son neutre et court,
  **jamais** une fanfare (cahier §§ 21 et 22). Une perte n'a pas de son de « presque ».
- Livraison : WAV 48 kHz / 24 bits (source) + OGG et M4A (jeu). Musique à −16 LUFS intégrés,
  effets à −18 LUFS courts, crête ≤ −1 dBTP.
- Boucles musicales : points de boucle sur la mesure, sans clic, avec 2 couches (« calme » et
  « tension ») pour monter l'intensité pendant les cascades sans changer de morceau.
- Tout est coupable (bouton son) et réglable séparément (musique, effets), comme dans le jeu
  actuel.

### 12.2 Musique (brief compositeur, ou prompt pour un outil de génération musicale)

| Fichier | Durée | Prompt |
|---|---|---|
| `music_base` | boucle 96 s | `Dark cyberpunk electronic instrumental, 100 BPM, A minor, warm analog synthesizer pads, deep pulsing electronic bass, industrial atmosphere with distant metallic hits, soft circuit clicks and data chirps as percussion, futuristic texture, restrained and hypnotic, no vocals, seamless loop, mixed to leave room for sound effects` |
| `music_breach` | boucle 64 s | `Digital infiltration theme, stealthy electronic instrumental, 110 BPM, B minor, muted arpeggiated analog synth, ticking glitch percussion, sub bass pulses, tense and focused, sparse, no vocals, seamless loop` |
| `music_overclock` | boucle 64 s | `More intense electronic instrumental, 124 BPM, C minor, driving saturated bass, fast analog arpeggios, industrial drums with metallic snares, rising energy, powerful but not chaotic, no vocals, seamless loop` |
| `music_collapse_p1`, `_p2`, `_p3` | boucles 64 s | `Industrial cinematic electronic score, 90 BPM half-time, G minor, heavy industrial percussion, distorted low brass-like synths, alarms woven into the rhythm, dramatic and cinematic, no vocals, seamless loop`. Phase 2 : `more percussion, more distortion, rising tension`. Phase 3 : `stripped down, only a low drone, distant failing machinery and slow heartbeat-like sub hits`. |
| `music_protocol` | boucle 60 s | `Experimental dark abstract electronic composition, no steady beat, E minor drone, granular textures, reversed tones, sparse distorted pulses, deep sub bass swells, unsettling silence between events, minimal, no vocals, seamless loop` |
| `sting_trigger_<niveau>` | 3 à 5 s | courte signature musicale d'entrée de chaque bonus, dans la tonalité de sa boucle |

Avant PROTOCOL ZERO : **une seconde de silence** (coupure de la musique), puis
`sting_trigger_protocol`.

### 12.3 Effets sonores

Les noms correspondent aux sons déjà appelés par le jeu (`frontend/src/lib/audio.ts`).

| Fichier | Durée | Événement | Prompt |
|---|---|---|---|
| `sfx_click` | 0,05 s | interface | `short dry futuristic UI click, soft, no reverb` |
| `sfx_spin` | 0,3 s | lancement | `quick rising electronic sweep with a mechanical latch at the end` |
| `sfx_land` | 0,1 s | arrivée d'une colonne | `short tight digital thud with a tiny metallic tick` |
| `sfx_tumble` | 0,15 s | chute (cascade) | `short descending digital swoosh, light` |
| `sfx_win_small` | 0,25 s | gain **inférieur à la mise** | `neutral short soft data chime, single note, not celebratory` |
| `sfx_win` | 0,4 s | gain de cluster | `bright three-note rising synth arpeggio, clean, short` (3 variantes de hauteur) |
| `sfx_bigwin` | 1,5 s | BIG à LEGENDARY | `triumphant rising synth chord progression with sparkling digital particles, cinematic` |
| `sfx_maxwin` | 3 s | plafond de gain | `grand electronic finale, layered synth chords, deep impact, digital shimmer tail` |
| `sfx_scatter` | 0,3 s | scatter révélé | `crystalline holographic chime` (5 hauteurs montantes du 1er au 5e scatter) |
| `sfx_scatter_sixth` | 1 s | 6e scatter | `the crystalline chime breaks into a distorted reversed tone and sudden silence` |
| `sfx_trigger` | 1,5 s | déclenchement d'un bonus | `digital breach alarm, rising synth siren, glitchy, not too loud` |
| `sfx_levelup` | 1 s | montée de niveau de bonus | `powerful rising electronic surge ending on a metallic impact` |
| `sfx_crate` | 0,3 s | caisse sélectionnée | `digital lock decrypting: quick cascade of clicks and a hydraulic release` |
| `sfx_glitch` | 0,3 s | SYSTEM GLITCH, DATA CORRUPTION | `short digital crackle, bitcrushed stutter` |
| `sfx_surge` | 0,8 s | POWER SURGE | `heavy electrical surge with low hum and spark crackles` |
| `sfx_drone` | 1 s | DRONE INTERVENTION | `small drone flyby, whirring rotors, doppler, light` |
| `sfx_signal` | 0,6 s | SIGNAL OVERRIDE | `radio signal override: static burst then clean tone` |
| `sfx_energy` | 0,1 s | énergie collectée | `small bright electric zap, rising` |
| `sfx_mult` | 0,3 s | multiplicateur appliqué | `metallic impact with a resonant synth ping` |
| `sfx_expand` | 0,4 s | wild qui s'étend | `outward whoosh with digital sparkle` |
| `sfx_lock` | 0,3 s | wild persistant ou case verrouillée | `heavy magnetic clamp lock` |
| `sfx_fs_end` | 1 s | fin des tours gratuits | `calm descending synth resolve` |

---

## 13. Contrôle qualité et livraison

### 13.1 Contrôle de chaque asset

- [ ] Fichier, dimensions et format conformes à ce document ; nom exact.
- [ ] Aucune lettre, aucun chiffre, aucune pseudo-écriture dans l'image (sauf logotype vectoriel).
- [ ] Palette respectée à la pipette ; encrage `#05070D` (blanc pour PROTOCOL ZERO).
- [ ] Même direction de lumière et même caméra que la planche de référence.
- [ ] Aucune lueur hors de la silhouette ; alpha propre (test sur fond noir **et** blanc).
- [ ] Symboles : reconnaissables à 40 px, en niveaux de gris et en silhouette noire ; aucune
      confusion avec un autre symbole (tableau du § 5).
- [ ] Symétrie vérifiée pour les objets symétriques.
- [ ] Décors : grille posée dessus, montants lisibles, centre calme.
- [ ] Non-ressemblance : recherche d'image inversée ; aucune ressemblance avec un personnage, un
      logo, un masque ou une IA d'une œuvre existante (cahier § 3).
- [ ] Revue côte à côte avec la planche de référence : l'asset y a sa place.

### 13.2 Contrôle d'ensemble avant intégration

- Planche « line-up » des 20 symboles à 80 px, sur le décor de base : aucun ne domine à tort,
  H5 est le plus prestigieux, les bas restent simples.
- Captures automatiques des 8 tailles d'écran (suite Playwright `fits WxH without scrolling`)
  avec les nouveaux assets.
- Test avec l'option « animations réduites » et « flashs réduits ».

### 13.3 Traçabilité

Fichier `assets/_provenance.csv`, une ligne par asset livré :

```
fichier,outil,modele_version,prompt_id,seed,references,date,reprise_par,licence_verifiee
symbols/L1.png,<outil>,<version>,5.1-L1,<seed>,reference/style_board.png,2026-..-..,<nom>,oui
```

Vérifier que les conditions d'utilisation de chaque outil de génération autorisent l'usage
commercial, et conserver les sources (PSD, Blender, Figma).

### 13.4 Intégration

Les images passent par `scripts/import_assets.py`, qui écrit les fichiers du jeu dans
`frontend/src/assets/art/` (détail au § 15) :
- `frontend/src/render/art.ts` charge les atlas et les textures ;
- `frontend/src/render/symbols.ts` découpe une texture par identifiant (`L1` … `CR`) et garde
  le dessin procédural en secours ;
- `frontend/src/render/palette.ts` porte les couleurs et les thèmes de niveau ;
- `frontend/src/lib/audio.ts` porte les noms des sons.

Sons nouveaux à brancher dans `audio.ts` (petit changement de code, sans effet sur la
mathématique) : `sfx_win_small` (gain inférieur à la mise), `sfx_scatter_sixth`, `sfx_drone`,
`sfx_signal`, `sfx_expand`, `sfx_lock`, `sfx_fs_end`, les signatures d'entrée en bonus et les
boucles par phase de SYSTEM COLLAPSE.

L'intégration ne touche ni la mathématique ni les événements.

---

## 14. Récapitulatif des fichiers

| Catégorie | Fichiers | Nombre |
|---|---|---|
| Référence | `reference/style_board.png` | 1 |
| Symboles | 20 × (`.png`, `_win`, `_emissive`) + `SC_sixth` + `crate_big`, `crate_big_open` | 63 |
| Symboles PROTOCOL ZERO | 20 `_pz` + `pz_lock`, `pz_shift`, `pz_rewrite` | 23 |
| Décors | base, breach, overclock, collapse ×3, transition, protocol ×2 = 9 décors × 2 formats (+ couches de parallaxe) | 18 (+ 54) |
| Identité | logo principal, logo simplifié, emblème, icône, tuile 3:4, visuel 16:9, chargement ×2 | 8 |
| Interface | cadres ×5, case, boutons, panneaux, icônes, volatilité ×3, cartes de bonus ×3, confirmation, info, jauge ×3, compteur, badge, table des paiements, plaques de gain ×7 | ≈ 40 |
| Effets | particules, éclairs ×4, images clés ×3, fracture, bruits ×2, tranches, halo, circuits ×2, portails ×4, balayages ×2, pluie, traînée, drone | 24 |
| Musique | 7 boucles + 4 signatures d'entrée en bonus | 11 |
| Effets sonores | 22 | 22 |

Ordre de production conseillé :
1. Planche de référence (§ 4), à faire valider.
2. Symboles (§ 5), à faire valider en line-up.
3. Décor de base et interface (§§ 7.1, 9).
4. Décors des bonus (§ 7).
5. Variantes PROTOCOL ZERO (§§ 6, 7.6).
6. Effets et animations (§§ 10, 11).
7. Identité et présentation (§ 8).
8. Son (§ 12), en parallèle.

---

## 15. Intégration du pack d'illustrations

### 15.1 Chaîne de traitement

| Étape | Où |
|---|---|
| Masters (PNG pleine résolution, sources de vérité) | dossier Drive du projet, **non versionnés** dans le dépôt |
| Conversion | `scripts/import_assets.py <dossier_du_pack> [<sortie>]` (Pillow) |
| Fichiers du jeu | `frontend/src/assets/art/` : **91 fichiers WebP, 3,3 Mo** (+ favicon PNG) |
| Chargement | `frontend/src/render/art.ts` (textures Pixi), CSS des composants (interface) |

Le script :
- recopie **les pixels seulement**, sans aucune métadonnée (ICC, EXIF, XMP, C2PA) ;
- redimensionne chaque image à la taille réellement affichée ;
- assemble les symboles en atlas ;
- corrige les défauts listés au § 15.4.

Pour relancer après une retouche des masters :

```bash
python3 scripts/import_assets.py <dossier_du_pack>
```

Vite donne une empreinte à chaque fichier et l'embarque dans `dist/`. Aucune URL externe :
`scripts/check_all.sh` le vérifie.

Pour regénérer, le dossier du pack doit garder l'organisation du Drive : `backgrounds/`,
`branding/`, `effects/`, `ui/`, `symbols/`, `symbols/pz/`, `exports/symbols/256/` et
`exports/symbols/256/pz/`.

### 15.2 Ce qui est utilisé, et où

| Fichiers du jeu | Source dans le pack | Usage |
|---|---|---|
| `symbols/atlas_base.webp` (1280×1024, 20 cases de 256 px) | `exports/symbols/256/<ID>.png` | symboles de la grille, icônes de la table des paiements |
| `symbols/atlas_emissive.webp` | `<ID>_emissive.png` | lueur des symboles gagnants : additive, teintée à la couleur du symbole |
| `symbols/atlas_pz.webp` | `pz/<ID>_pz.png` | variantes PROTOCOL ZERO, chargées à la première entrée dans ce niveau |
| `symbols/sc_sixth.webp` | `symbols/SC_sixth.png` | sixième scatter (déclenchement de PROTOCOL ZERO) |
| `symbols/crate_big*.webp` | `symbols/crate_big*.png` | écran des caisses chiffrées |
| `symbols/pz_lock`, `pz_shift`, `pz_rewrite` | `symbols/pz/` | séquences REALITY REWRITE (LOCKDOWN, ROW SHIFT, ZONE TRANSFORM) |
| `backgrounds/bg_<niveau>_16x9` (1920×1080), `_9x19` (1080×2340) | `backgrounds/` | décor plein écran, choisi selon le niveau, l'orientation et la phase de SYSTEM COLLAPSE |
| `ui/grid_frame_<niveau>` (768 px), `ui/cell_bg` | `ui/` | cadre et cases de la grille |
| `ui/btn_*` | `ui/` | bouton SPIN rond, boutons principaux, secondaires et icônes (4 états) |
| `ui/panel_holo`, `ui/confirm_frame` | `ui/` | panneaux du HUD, des règles, du profil, confirmation d'achat |
| `ui/energy_meter_*`, `ui/freespins_counter_*`, `ui/multiplier_badge` | `ui/` | jauge d'énergie, compteur de tours gratuits par niveau, badge du multiplicateur |
| `ui/feature_card_*`, `ui/volatility_*` | `ui/` | menu d'achat des bonus, choix du profil de volatilité |
| `ui/win_plate_*`, `ui/fs_end_plate_*` | `ui/` | annonces de gros gain (5 paliers + plafond), fin des tours gratuits |
| `effects/portal_<niveau>` | `effects/` | ouverture du niveau au-dessus de la grille, à chaque changement de niveau |
| `effects/lightning_01..04`, `halo_radial`, `energy_trail`, `particles_atlas` | `effects/` | arcs électriques, impulsions, collecte d'énergie, éclats des cascades |
| `effects/drone_intervention` | `effects/` | passage du drone (DRONE INTERVENTION) |
| `branding/logo_main`, `loading_16x9`, `loading_9x19`, `favicon.png` | `branding/` | barre du haut, écran de chargement, icône d'onglet |

La refonte des symboles utilise quatre planches transparentes de la même famille de matériaux. Les vingt cases de l'atlas reprennent l'ordre existant. Les masques émissifs et les variantes PROTOCOL ZERO sont dérivés des mêmes contours. Les caisses ouvertes et scellées ont aussi des grands formats propres à PROTOCOL ZERO.

Les scènes de bonus disposent de compositions originales en paysage et en portrait. Pour chaque orientation de SYSTEM COLLAPSE, la deuxième et la troisième phase dérivent de la première avec la même caméra. Les scènes passent de l'une à l'autre en fondu. Le décor alternatif `bg_protocol_rewrite` accompagne l'annonce REALITY REWRITE lorsque l'option « flashs réduits » est désactivée.

Le texte reste écrit par l'interface, jamais dans les images : valeurs des wilds et des
multiplicateurs, mot WILD, tours restants, montants. Les effets respectent les options
« animations réduites » et « flashs réduits ».

### 15.3 Ce qui n'est pas utilisé, et pourquoi

| Élément du pack | Raison |
|---|---|
| Exports 512 px et masters des symboles | en 1920×1080, une case mesure environ 100 px CSS, soit 200 px sur un écran de densité 2 : 256 px suffisent |
| Variantes `_win` des symboles | le gain est rendu par le masque `_emissive`, plus léger et teinté par le moteur |
| Couches de parallaxe `_far`, `_mid`, `_near` | une image composée par niveau suffit et pèse 3 fois moins ; la parallaxe reste possible plus tard |
| `bg_transition_pz`, `distant_drone_overlay`, `hologram_panel_overlay` | la transition est faite par le flash et le portail du niveau |
| `circuit_tile`, `distortion_noise`, `glitch_slices`, `wipe_hex`, `wipe_glitch`, `shatter_mask`, `rain_streak` | ils demandent des shaders ou des masques de transition qui ne sont pas encore écrits |
| `explosion_key_01..03` | images de référence sur fond gris uni, non détourées |
| `info_frame`, `paytable_card` | les règles forment un panneau qui défile et s'adapte à l'écran ; une image de taille fixe ne s'y prête pas (`panel_holo` est utilisé) |
| `keyboard_focus` | l'anneau de focus reste en CSS : toujours visible, contrasté, à la bonne taille |
| `icons.svg` | le jeu a déjà ses icônes SVG ; un SVG externe devrait d'abord être nettoyé (scripts, liens) |
| `logo_simple`, `emblem`, `icon_256`, tuiles et visuels de présentation | ils servent à la plateforme (tuile 3:4, visuel 16:9), pas au jeu ; à déposer dans l'éditeur Studio. Le pack n'ayant ni tuile ni visuel 16:9, des compositions faites avec ses images sont dans `marketing/` (`frontend/scripts/make_showcase.mjs`) |

### 15.4 Défauts relevés dans le pack

| Défaut | Traitement |
|---|---|
| `DW_emissive` et `DW_pz` : objectif du drone posé sur un carré blanc, d'où une lueur carrée | **corrigé à l'import** : le carré devient un anneau rond (`round_dw_lens`). Le master reste à reprendre. |
| `DW_win` : même carré | non utilisé |
| Décors OVERCLOCK (deux formats), SYSTEM COLLAPSE phases 1 et 2 (portrait) et PROTOCOL ZERO : zone réservée à la grille en **rectangle uni à bords francs**. La grille ne la couvre jamais exactement : sa taille dépend de l'écran. | **adouci à l'import** : bords fondus dans le décor (`feather_reserved_zone`) |
| L1 (DATA CHIP) : 5 broches par côté au lieu des 6 demandées | non corrigé ; à reprendre sur le master |
| `fs_end_plate_*` : rayons très fins, presque invisibles | le jeu ajoute un fond sombre elliptique derrière le message |
| `fs_end_plate` et `fs_end_plate_breach`, `freespins_counter` et `freespins_counter_breach` : fichiers identiques | sans conséquence (Vite n'embarque qu'une copie) ; à différencier si voulu |
| Aucun fichier audio | musique et effets sonores restent synthétisés ; briefs au § 12 |

### 15.5 Poids et chargement

| Mesure | Valeur |
|---|---|
| Build de production `frontend/dist/` | 4,1 Mo, dont 3,1 Mo d'images et 0,95 Mo de JS et CSS non compressés |
| Données chargées au démarrage, paysage 1366×820 | ≈ 1,7 Mo, dont 0,83 Mo d'images |
| Préchargement en tâche de fond | ≈ 0,5 Mo : décors des bonus de l'orientation courante |
| Chargé seulement quand le niveau apparaît | atlas PROTOCOL ZERO et décors de PROTOCOL ZERO |

Le premier plateau s'affiche dès que l'atlas de base, son masque de lueur, les cadres et la
case sont chargés. Les effets arrivent ensuite. Si une image manque, le jeu garde son dessin procédural ou son
style CSS.

Contrôles faits après l'intégration :
- `scripts/check_all.sh` au vert : tests Python, svelte-check, Vitest, deux builds, absence
  d'URL externe, Playwright (31 tests, dont les 8 tailles d'écran) ;
- revue visuelle sur captures : jeu de base, BREACH, OVERCLOCK, SYSTEM COLLAPSE, PROTOCOL
  ZERO, gros gains, menus, portrait et paysage, petits écrans.

Le contrôle qualité artistique du § 13 reste à faire par un humain : non-ressemblance,
reprise manuelle, traçabilité `assets/_provenance.csv`. Le pack ne documente ni l'outil,
ni le modèle, ni les seeds : ce fichier ne peut pas être rempli depuis le dépôt.
