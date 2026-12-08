# 03 — Spécification mathématique et protocole d'événements

> Référence d'implémentation commune au moteur Python (`math/nexus49/n49`) et au front
> TypeScript (`frontend/src/lib/game`). Les deux sont testés l'un contre l'autre
> (`frontend/src/lib/game/__fixtures__/rounds.json`, généré par `math/nexus49/make_fixtures.py`).

## 1. Unités et arithmétique

* Tous les montants d'un livre sont des **entiers en centièmes de mise de base** : 100 = 1×.
* Table de paiement en multiples de 10 (0,1×) ; multiplicateurs entiers ⇒ tout gain est un
  multiple de 10, conformément au format de table de Stake Engine.
* Aucun nombre flottant dans le calcul d'un tour. Plafond : `WINCAP = 10 000 000` (100 000×).

## 2. Grille

* `cols × rows` : 7×7 (base, BREACH), 8×8 (OVERCLOCK), 9×9 (SYSTEM COLLAPSE), 10×10
  (PROTOCOL ZERO).
* Position `[c, r]` : colonne puis ligne, `r = 0` en haut. Une grille est une liste de
  colonnes, chacune de haut en bas.
* Jeton de case : code symbole (`H3`, `W`…) ou `CODE:valeur` pour les symboles valués :
  `MW:3` (wild ×3), `MC:25` (core ×25), `SW:2` (sticky wild, 2 tours restants).
* Ordre de parcours déterministe : colonne par colonne, de haut en bas. Voisins
  orthogonaux dans l'ordre haut, droite, bas, gauche.

## 3. Algorithme des clusters

```
visités ← ∅ ; clusters ← []
pour chaque case de départ s (ordre de parcours) :
    si s ∈ visités ou s n'est pas un symbole payant : continuer
    sym ← symbole(s) ; membres ← {s} ; file ← [s]
    tant que file non vide :
        p ← défiler(file)
        pour chaque voisin v de p (ordre fixe) :
            si v ∉ membres et (symbole(v) = sym ou (v est un wild et v ∉ déchargés)) :
                membres ← membres ∪ {v} ; enfiler(v)
    visités ← visités ∪ {cases de membres portant sym}
    si |membres| ≥ 5 : clusters.ajouter(sym, membres triés)
```

Propriétés : un cluster contient au moins un symbole payant ; une case n'est comptée qu'une
fois par cluster ; un wild peut appartenir à plusieurs clusters de symboles différents ;
deux groupes du même symbole reliés par un wild forment un seul cluster.

## 4. Évaluation d'une étape de cascade

1. `base(cl) = PAYTABLE[sym][min(taille, 15) − 5]`.
2. Attribution des MULTIPLIER WILDS : chaque MW (dans l'ordre des positions triées) est
   attribué au cluster qui le contient avec la plus grande `base`, égalité départagée par le
   rang du symbole (H5 > … > L1). `clusterMult = min(max(1, Σ MW attribués), 50)`.
3. `cascadeMult` = valeur du niveau à cette étape (échelle BREACH indexée par l'étape,
   multiplicateur persistant OVERCLOCK/PROTOCOL ZERO, 1 sinon).
4. `gain(cl) = base × clusterMult × cascadeMult` ; `stepWin = Σ gain(cl)`.
5. Cases retirées = cases gagnantes non fixes + ENERGY CORES adjacents à une case gagnante.
   Les wilds fixes (SW, DW) gagnants sont « déchargés » jusqu'à la fin du tour de rouleaux.
6. Chute : dans chaque colonne, les cases mobiles survivantes gardent leur ordre et sont
   tassées dans les emplacements mobiles du bas ; les nouvelles cases remplissent les
   emplacements mobiles du haut. Les cases fixes ne bougent jamais.
7. Effets d'apparition des nouvelles cases (caisses, expanding wilds), puis nouvelle étape.
   Limite : 100 étapes par tour de rouleaux.

## 5. Fin d'un tour de rouleaux

`coreMult = min(Σ MC sur la grille finale, 1000)` (minimum 1, uniquement si le tour a gagné) ;
`globalMult = min(phase + bonus de caisses, 50)` (SYSTEM COLLAPSE) ou ×2 de POWER SURGE (base) ;
`spinWin = Σ stepWin × coreMult × globalMult`. Le total du tour est plafonné à 100 000× : dès
qu'une étape ou un tour l'atteint, un événement `wincap` est émis et le tour s'arrête.

## 6. Tirages et reproductibilité

* Tables de poids entières (`WeightTable`) ; tirages sans remise pour les positions.
* Chaque livre utilise un flux aléatoire indépendant `Random("nexus49|mode|critère|graine")`.
* Les tables utilisées pour générer les livres `wincap`/`bigwin` sont des copies
  re-pondérées des tables normales **avec exactement le même support** (mêmes symboles, mêmes
  valeurs possibles, mêmes règles) : un livre biaisé est toujours un résultat légal du jeu ; sa
  probabilité publiée est fixée par la pondération (voir rapport mathématique).

## 7. Protocole d'événements (contenu de `events` dans un livre)

Chaque événement porte `index` (rang) et `type`. Montants en centièmes de mise.

| type | Champs | Sens |
|---|---|---|
| `reveal` | `gameType` (basegame/freegame), `level`, `cols`, `rows`, `board` | nouvelle grille complète |
| `crateReveal` | `positions`, `symbol` | caisses du jeu de base révélant un symbole |
| `systemEvent` | `name`, `cells`+`symbol` ou `changes` | DATA CORRUPTION / SIGNAL OVERRIDE |
| `energyFeature` | `name`, `meter`, `changes?`, `globalMult?` | SYSTEM GLITCH / DRONE INTERVENTION / POWER SURGE |
| `winInfo` | `step`, `cascadeMult`, `wins[]`, `stepWin`, `spinWin`, `totalWin` | gains de l'étape (détail par cluster) |
| `wildDischarge` | `positions` | wilds fixes déchargés |
| `tumble` | `removed`, `newSymbols` (par colonne, de haut en bas) | chute et remplissage |
| `energy` | `collected`, `gained` | cores collectés |
| `spinWin` | `baseWin`, `multCores`, `coreMult`, `globalMult`, `spinWin`, `totalWin` | fin d'un tour de rouleaux gagnant |
| `scatterTrigger` | `count`, `positions`, `level` | déclenchement d'un bonus |
| `bonusEnter` | `level`, `cols`, `rows`, `spins`, `purchased` | entrée dans un bonus |
| `phaseChange` | `phase`, `name`, `globalMult` | phases de SYSTEM COLLAPSE |
| `freeSpin` | `spin`, `total`, `level` | début d'un tour gratuit |
| `wildMove` | `moves[{from, to}]` | déplacement des DRONE WILDS |
| `crateOpen` | `position`, `choices`, `prize`, `changes` | caisse chiffrée (contenu déjà déterminé) |
| `wildExpand` | `origin`, `cells` | expanding wild |
| `rewrite` | `sequence` + champs propres | REALITY REWRITE |
| `multiplierUp` | `target`, `value` | multiplicateur persistant +1 |
| `energyReward` | `reward`, `amount`, `meter`, `total`, `persistentMult`, `globalMult` | palier d'énergie en bonus |
| `stickyUpdate` | `remaining[{pos, turns}]`, `expired` | décompte des sticky wilds |
| `retrigger` | `count`, `addedSpins`, `total` | tours ajoutés (valeur réellement ajoutée) |
| `levelUp` | `from`, `to`, `cols`, `rows`, `addedSpins`, `total` | montée de niveau |
| `bonusEnd` | `level`, `levels`, `bonusWin`, `totalWin` | fin du bonus |
| `wincap` | `amount` | gain maximal atteint |
| `finalWin` | `amount` | dernier événement : gain total du tour = `payoutMultiplier` |

Le front reconstruit la grille après chaque événement (`boardsAfterEachEvent`) ; le
vérificateur Python fait de même (`n49/replay.py`) et recalcule chaque gain.

## 8. Critères de simulation (rappel)

| Modes | Critère | Contenu | Acceptation |
|---|---|---|---|
| 1× et BOOST | `k0` | 0–2 scatters (proportions naturelles) | toujours |
| | `k3`…`k6` | exactement k scatters au révélé | bonus déclenché |
| | `wincap` | 6 scatters, tables re-pondérées | gain = 100 000× |
| Achats | `bonus` | bonus acheté, tables normales | toujours |
| | `wincap` | tables re-pondérées | gain = 100 000× |
| `breach` | `bigwin` | tables re-pondérées | 10 000× ≤ gain < 100 000× |

Pondération et résultats : `04_RAPPORT_MATHEMATIQUE.md`.
