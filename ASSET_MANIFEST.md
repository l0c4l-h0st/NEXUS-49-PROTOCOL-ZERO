# ASSET_MANIFEST — NEXUS 49: PROTOCOL ZERO

Liste de **tous** les assets définitifs à produire. Aujourd'hui, **aucun n'existe** : le
prototype dessine des placeholders procéduraux (`frontend/src/render/symbols.ts`) et
synthétise ses sons (`frontend/src/lib/audio.ts`). Chaque asset ci-dessous remplace un
placeholder **sous le même nom**, sans toucher à la logique du jeu.

Direction artistique de référence : `documentation/07_DIRECTION_ARTISTIQUE.md`.

## 0. Règles communes

* **Originalité.** Assets créés pour ce jeu. Les prompts servent de brief, pour un
  illustrateur ou pour une génération assistée **suivie d'une reprise manuelle**. Les
  relecteurs Stake Engine refusent les visuels génériques générés par IA, les emoji, les
  dégradés et bordures « par défaut ». Aucune marque, aucun personnage, aucun logo existant.
* **Palette.** `#080B14` nuit · `#00C8FF` cyan · `#8B35FF` violet · `#FF168F` magenta ·
  `#B9FF35` lime · `#FF7A18` orange · `#E8F4FF` blanc froid. PROTOCOL ZERO seulement :
  `#000000`, `#FFFFFF`, écarlate `#FF1F3D`.
* **Lisibilité.** Chaque symbole doit rester reconnaissable à **40 px** (grille 10×10 sur
  mobile), par sa silhouette et pas seulement par sa couleur (daltonisme).
* **Pas de texte dans les images**, sauf les logos et les bannières de gain. Les valeurs
  (×2, ×100, compteurs) sont dessinées par le jeu par-dessus l'image.
* **Formats.** Images : PNG 32 bits sRGB avec transparence (sources PSD/Figma livrées à
  part), puis atlas WebP générés au build. Audio : WAV 48 kHz 24 bits en source, livrés en
  OGG et M4A (AAC), normalisés à −16 LUFS intégrés (musique) et −1 dBTP de crête.
* **Livraison.** Dans `assets/<catégorie>/` avec exactement les noms ci-dessous.

Préfixe commun à tous les prompts d'images (noté `[STYLE]`) :

> `[STYLE]` = *original cyberpunk slot-game art for "NEXUS 49", year 2189, clean vector-like
> neon line work with 45° cut corners, subtle scanlines, dark navy #080B14 environment,
> crisp edges, high contrast, readable silhouette at small size, no text, no logos, no
> watermark, centered, transparent background*

## 1. Symboles — `assets/symbols/`

Format : PNG **256×256** transparent, sujet dans un carré de sécurité de 236×236 (marge 8 %).
Variante `_win` (même cadrage, plus lumineuse) pour l'état gagnant. Les wilds et spéciaux
ont en plus une boucle d'animation facultative (`_loop`, feuille de 12 images 256×256).

| Fichier | Symbole | Couleur dominante | Rôle | Prompt |
|---|---|---|---|---|
| `L1.png` | DATA SHARD | cyan `#00C8FF` | bas | `[STYLE]`, a single sharp crystal shard of data, faceted, glowing cyan edges, tiny binary dust |
| `L2.png` | NODE | violet `#8B35FF` | bas | `[STYLE]`, a network node: a hexagon with three connection lines leaving it, violet glow |
| `L3.png` | PULSE | bleu `#3D7BFF` | bas | `[STYLE]`, a circular signal pulse with one sine wave crossing it, electric blue |
| `L4.png` | CIPHER | lime `#B9FF35` | bas | `[STYLE]`, an abstract cipher glyph made of three stacked angled bars, lime green |
| `L5.png` | GLYPH | magenta `#FF168F` | bas | `[STYLE]`, an invented futuristic rune inside a diamond frame, magenta glow |
| `H1.png` | NEURAL CHIP | cyan clair `#4FE3FF` | haut | `[STYLE]`, a square microchip with golden pins and a brain-like circuit pattern on its die |
| `H2.png` | DRONE EYE | violet clair `#B07BFF` | haut | `[STYLE]`, a spherical surveillance drone seen from the front, one large glowing lens iris |
| `H3.png` | SYNTH HEART | rose `#FF4FB0` | haut | `[STYLE]`, a synthetic mechanical heart, chrome plates, a pulse line running through it |
| `H4.png` | GHOST MASK | orange `#FF9A3C` | haut | `[STYLE]`, a hacker's smooth face mask with narrow glowing eye slits, chipped edges |
| `H5.png` | NEXUS CROWN | or pâle `#FFF27A` | haut (meilleur) | `[STYLE]`, a crown made of circuit traces and light, five points, brightest symbol of the set |
| `W.png` | WILD | magenta `#FF168F` | wild | `[STYLE]`, hexagonal holographic frame containing a glitching "W" shape made of light bars |
| `MW.png` | MULTIPLIER WILD | ambre `#FFC83D` | wild ×2/×3/×5 | `[STYLE]`, hexagonal frame with an empty center plate for a number, amber energy |
| `EW.png` | EXPANDING WILD | lime `#B9FF35` | wild qui s'étend | `[STYLE]`, hexagonal frame with four arrows bursting outward from the center, lime |
| `SW.png` | STICKY WILD | cyan `#00C8FF` | wild collant | `[STYLE]`, hexagonal frame clamped by four mechanical locks, cyan, small counter plate |
| `DW.png` | DRONE WILD | orange `#FF7A18` | wild mobile | `[STYLE]`, hexagonal frame with a small quad-rotor drone inside, propeller motion |
| `SC.png` | ZERO SCATTER | lime `#B9FF35` | scatter | `[STYLE]`, a diamond containing a bold zero ring split by a glitch line, intense lime glow |
| `EC.png` | ENERGY CORE | orange `#FF7A18` | collecte | `[STYLE]`, a glowing reactor core in a cylindrical cage, orange plasma |
| `MC.png` | MULTIPLIER CORE | violet `#8B35FF` | multiplicateur | `[STYLE]`, a ring-shaped core with an empty center plate for a number, violet energy |
| `CR.png` | ENCRYPTED CRATE | acier `#9FB4D0` | caisse | `[STYLE]`, a sealed metal data crate with a padlock made of light, steel blue |
| `CR_open.png` | caisse ouverte | acier | caisse révélée | `[STYLE]`, the same crate opened, beams of light escaping, empty inside |

Variantes **PROTOCOL ZERO** (même cadrage, palette noir / blanc / écarlate, traitement
distordu) : `L1_pz.png` … `CR_pz.png`. Prompt : prompt du symbole + *, monochrome white on
black with scarlet #FF1F3D accents, chromatic aberration, broken scanlines, unsettling*.

## 2. Fonds — `assets/backgrounds/`

Format : PNG ou WebP, **paysage 2560×1440** et **portrait 1440×2560** ; zone centrale
laissée calme (la grille la recouvre). Une couche de parallaxe facultative (`_fg.png`,
transparente, même taille).

| Fichier | Niveau | Prompt |
|---|---|---|
| `bg_base` | NEXUS CITY | *original cyberpunk megacity skyline at night in 2189, distant towers, fine rain, a faint network grid in the sky, navy #080B14 with cyan and violet lights, calm center area, no text* |
| `bg_breach` | BREACH | *a firewall made of hexagonal light panels cracking open, cyan and magenta glitch streaks, dark navy, calm center area, no text* |
| `bg_overclock` | OVERCLOCK | *inside an overheating processor, glowing orange circuits, lime heat sparks, heat haze distortion, dark brown-black, calm center area, no text* |
| `bg_collapse` | SYSTEM COLLAPSE | *a digital city collapsing into falling code fragments, magenta and orange debris, deep crimson-black, calm center area, no text* |
| `bg_protocol` | PROTOCOL ZERO | *an infinite black void with thin white geometric lines, a single scarlet #FF1F3D horizon, heavy distortion, minimal, unsettling, no text* |

## 3. Interface — `assets/ui/`

| Fichier | Dimensions | Usage | Prompt / brief |
|---|---|---|---|
| `logo.png` | 1200×400 | titre (écran de chargement, barre supérieure) | *logo lettering "NEXUS 49" with "PROTOCOL ZERO" subtitle, custom geometric typeface, cyan and magenta neon, transparent* — **seul asset avec texte** ; police dessinée pour le jeu |
| `logo_small.png` | 400×120 | barre supérieure compacte | version réduite du logo |
| `grid_frame.png` | 9-slice, 512×512 | cadre de la grille | *terminal frame with 45° cut corners, thin cyan double line, small corner brackets, transparent center* |
| `panel.png` | 9-slice, 256×256 | panneaux (règles, réglages, achats) | *dark translucent terminal panel, 1 px cyan border, cut corners* |
| `button_primary.png` / `button.png` | 9-slice, 256×96 | boutons | états normal, survol, pressé, désactivé (4 fichiers chacun) |
| `spin.png` | 256×256 | bouton principal | *circular spin button, rotating arrow made of light segments, cyan*, états normal / pressé / désactivé |
| `level_badges.png` | 5 × 512×128 | bandeaux de niveau | un bandeau par niveau, couleurs de `07` § 3, sans texte (le jeu écrit le nom) |
| `energy_meter.png` | 512×64 | jauge d'énergie | *segmented horizontal energy bar, orange plasma*, fond + remplissage séparés |

Icônes : déjà dessinées en SVG dans `frontend/src/components/Icon.svelte` (réglages, son,
muet, plein écran, fermer). À reprendre par le graphiste dans le même trait.

## 4. Effets — `assets/effects/`

Feuilles d'animation PNG (images 256×256, 30 i/s), ou particules générées par le moteur.
Règle photosensibilité : au plus 3 flashs par seconde, une version atténuée pour l'option
« flashs réduits » (voir `07` § 6).

| Fichier | Images | Usage | Brief |
|---|---|---|---|
| `fx_cluster.png` | 12 | contour d'un symbole gagnant | anneau de lumière qui monte puis s'éteint une fois |
| `fx_dissolve.png` | 10 | disparition (cascade) | le symbole se fragmente en pixels qui s'envolent |
| `fx_expand.png` | 12 | EXPANDING WILD | onde lime qui part vers les 4 voisins |
| `fx_multiplier.png` | 14 | multiplicateur appliqué | éclat violet + traînée vers le compteur |
| `fx_energy.png` | 12 | collecte d'énergie | particule orange qui rejoint la jauge |
| `fx_glitch.png` | 8 | événements système | déchirure horizontale RVB, courte |
| `fx_crate_open.png` | 16 | caisse chiffrée | serrure lumineuse qui se déchiffre, couvercle qui s'ouvre |
| `fx_level_wash.png` | 1 (dégradé radial) | changement de niveau | voile coloré plein écran (opacité pilotée par le jeu) |
| `banner_big.png`, `banner_mega.png`, `banner_epic.png`, `banner_legendary.png`, `banner_max.png` | 1600×600 | annonces de gros gain | lettrage dessiné BIG / MEGA / EPIC / LEGENDARY / MAX WIN, intensité croissante (avec texte) |

## 5. Audio — `assets/audio/`

| Fichier | Durée | Usage (nom du son dans `lib/audio.ts`) | Brief |
|---|---|---|---|
| `music_base` | boucle 90–120 s | jeu de base | électro sombre, 100 BPM, nappe + pulsation discrète, tonalité A |
| `music_breach` | boucle 60–90 s | BREACH | plus tendu, arpèges glitchés, tonalité B |
| `music_overclock` | boucle 60–90 s | OVERCLOCK | rythme plus rapide (120 BPM), basses saturées, tonalité C |
| `music_collapse` | boucle 60–90 s | SYSTEM COLLAPSE | percussions lourdes, dissonances, tonalité G |
| `music_protocol` | boucle 60 s | PROTOCOL ZERO | quasi-silence, drone grave, impulsions rares et distordues, tonalité E |
| `sfx_click` | < 0,1 s | `click` | clic d'interface sec |
| `sfx_spin` | 0,3 s | `spin` | démarrage, balayage montant |
| `sfx_land` | 0,1 s | `land` | verrouillage de colonne |
| `sfx_tumble` | 0,15 s | `tumble` | chute de symboles |
| `sfx_win` | 0,4 s | `win` | arpège court (3 variantes selon la taille du gain) |
| `sfx_bigwin` | 1–2 s | `bigwin` | montée majeure, pour BIG à LEGENDARY |
| `sfx_maxwin` | 3 s | `maxwin` | thème complet de gain maximal |
| `sfx_scatter` | 0,3 s | `scatter` | tintement cristallin (ton montant pour 1er, 2e, 3e scatter) |
| `sfx_trigger` | 1,5 s | `trigger` | alarme de brèche, déclenchement de bonus |
| `sfx_levelup` | 1 s | `levelup` | montée de niveau |
| `sfx_crate` | 0,3 s | `crate` | serrure numérique |
| `sfx_glitch` | 0,3 s | `glitch` | craquement numérique |
| `sfx_surge` | 0,8 s | `surge` | surtension (événement système) |
| `sfx_energy` | 0,1 s | `energy` | collecte d'énergie |
| `sfx_mult` | 0,3 s | `mult` | impact métallique de multiplicateur |

Règles : aucun son de « quasi-gain », annonces de gain limitées en volume de crête, chaque
effet lisible sous la musique, tout coupable par le bouton son et réglable (musique / effets).

## 6. Présentation Stake Engine (créées dans l'éditeur de Studio)

| Visuel | Dimensions | Brief |
|---|---|---|
| Tuile de jeu 3:4 | **408×546** | logo NEXUS 49 en haut, la NEXUS CROWN et un ZERO SCATTER au premier plan, skyline de NEXUS CITY derrière, cyan / magenta sur nuit `#080B14` ; lisible en vignette |
| Visuel 16:9 | **640×360** | grille 7×7 en perspective avec un cluster lumineux, logo à gauche, fissure écarlate de PROTOCOL ZERO à l'horizon |

Les dimensions viennent de la documentation Stake Engine (voir
`documentation/01_ANALYSE_DOCUMENTATION_STAKE_ENGINE.md` § 8).

## 7. Suivi

| Catégorie | Nombre | État |
|---|---|---|
| Symboles (+ variantes `_win`, `_pz`) | 20 (+ 40) | placeholders procéduraux |
| Fonds (paysage + portrait) | 5 × 2 | couleur unie par niveau + cadre et quadrillage vectoriels |
| Interface | 8 éléments + états | CSS + icônes SVG |
| Effets | 13 | animations vectorielles du moteur |
| Musique | 5 boucles | nappe synthétisée |
| Effets sonores | 15 | sons synthétisés |
| Présentation | 2 | à créer |
