# 04 — Rapport mathématique

> Généré automatiquement par `math/nexus49/report.py` le 2026-12-08 à partir des fichiers publiés
> (tables de poids, statistiques du Math SDK, vérification indépendante). **Aucune valeur n'est saisie à la main.**
> Les données brutes sont dans `simulations/`.

## 1. Méthode

* **Moteur** : `math/nexus49/n49` (Python), un tour = liste complète d'événements, gains en centièmes de mise, entiers.
* **Génération** : Math SDK officiel Stake Engine (`run.py`), graine reproductible par tour.
  Chaque mode est découpé en *critères* : jeu de base sans déclenchement (`k0`), 3/4/5/6 scatters forcés (`k3`…`k6`),
  gain maximal (`wincap`, tables re-pondérées **sans changer les règles ni les valeurs possibles**, livre gardé seulement s'il
  atteint le plafond) ; achats : `bonus`, `wincap` et, pour `breach`, `bigwin` (mêmes tables re-pondérées, livre gardé
  seulement si le gain est dans [10 000× ; 100 000×[ : sans ce critère, la distribution naturelle de BREACH sautait de
  ~10 000× au gain max).
* **Pondération** (`balance.py`, remplace l'optimiseur du SDK) : poids d'un livre = P(critère) × 2^60 / N(critère).
  P(3/4/5 scatters) = probabilités naturelles des tables de scatters × un facteur unique résolu **en fractions exactes**
  pour un RTP de 96,699 % ; P(6 scatters) naturelle ; P(gain max) = valeur de conception ; pour les modes BOOST, P(6 scatters)
  est abaissée pour que la probabilité de PROTOCOL ZERO soit identique au mode 1× (BOOST ne l'augmente jamais).
  Achats : coût = plus petit entier ≥ gain moyen / 0,96699 garantissant un gain max ≥ 1 / 1 000 000, puis P(gain max) résolue ;
  P(`bigwin`) de `breach` = 1 / 40 000 (valeur de conception prolongeant la queue naturelle).
* **Contrôles** : RTP recalculé à partir des poids entiers publiés ; statistiques et tests de risque du SDK ;
  `verify_books.py` rejoue **chaque** livre (recalcul indépendant des grilles et des gains, cohérence table/livres,
  tailles de grille par niveau, contrats des critères).

## 2. Synthèse par mode

| Mode | Coût | Livres | RTP | dont jeu de base | dont bonus | Écart-type | Tours gagnants | Gain max (100 000×) |
|---|---|---|---|---|---|---|---|---|
| `stable` | 1× | 100 000 | 96.6990 % | 40.68 % | 56.02 % | 41.21 | 34.1 % | 1 / 8 456 376 |
| `dynamic` | 1× | 100 000 | 96.6990 % | 45.70 % | 51.00 % | 46.24 | 32.3 % | 1 / 6 641 786 |
| `chaos` | 1× | 100 000 | 96.6990 % | 37.54 % | 59.16 % | 55.48 | 28.7 % | 1 / 5 121 951 |
| `stable_boost` | 3× | 100 000 | 96.6990 % | 12.31 % | 84.39 % | 23.37 | 35.4 % | 1 / 2 987 764 |
| `dynamic_boost` | 3× | 100 000 | 96.6990 % | 15.63 % | 81.07 % | 27.53 | 33.4 % | 1 / 2 432 921 |
| `chaos_boost` | 3× | 100 000 | 96.6990 % | 11.84 % | 84.86 % | 31.61 | 29.7 % | 1 / 1 819 127 |
| `breach` | 75× | 100 000 | 96.6990 % | 0.00 % | 96.70 % | 6.13 | 100.0 % | 1 / 77 612 |
| `overclock` | 261× | 100 000 | 96.6990 % | 0.00 % | 96.70 % | 2.74 | 100.0 % | 1 / 52 263 |
| `collapse` | 780× | 100 000 | 96.6990 % | 0.00 % | 96.70 % | 1.21 | 100.0 % | 1 / 73 644 |

RTP exacts (fractions des poids publiés) :

* `stable` : 5574317828429719391/5764607523034045000 = 96.699000 %
* `dynamic` : 11148635656955373969/11529215046067745000 = 96.699000 %
* `chaos` : 2787158914286464951/2882303761517078750 = 96.699000 %
* `stable_boost` : 33445906971873935507/34587645138203580000 = 96.699000 %
* `dynamic_boost` : 33445906971795262553/34587645138203865000 = 96.699000 %
* `chaos_boost` : 33445906971733898519/34587645138204165000 = 96.699000 %
* `breach` : 836147674304062345813/864691128455107500000 = 96.699000 %
* `overclock` : 90931059580644802843/94035160219494049875 = 96.699000 %
* `collapse` : 724661317730818160153/749398977994431180000 = 96.699000 %

## 3. Fréquence des bonus (par tour joué)

Un tour est compté pour un niveau s'il y entre (déclenchement direct ou montée de niveau).

| Mode | BREACH | OVERCLOCK | SYSTEM COLLAPSE | PROTOCOL ZERO |
|---|---|---|---|---|
| `stable` | 1 / 201 | 1 / 657 | 1 / 3 028 | 1 / 195 652 |
| `dynamic` | 1 / 271 | 1 / 891 | 1 / 4 183 | 1 / 146 341 |
| `chaos` | 1 / 301 | 1 / 973 | 1 / 4 525 | 1 / 98 361 |
| `stable_boost` | 2.29 % | 1 / 143 | 1 / 664 | 1 / 195 652 |
| `dynamic_boost` | 1.80 % | 1 / 181 | 1 / 845 | 1 / 146 341 |
| `chaos_boost` | 1.54 % | 1 / 213 | 1 / 981 | 1 / 98 361 |
| `breach` | 100.00 % | 13.84 % | 1.48 % | — |
| `overclock` | — | 100.00 % | 15.63 % | — |
| `collapse` | — | — | 100.00 % | — |

Les modes d'achat démarrent au niveau acheté (fréquence 1) ; ils ne peuvent jamais atteindre PROTOCOL ZERO.

## 4. Distribution des gains (probabilité par tour, en × mise de base)

| Gain | `stable` | `dynamic` | `chaos` | `stable_boost` | `dynamic_boost` | `chaos_boost` | `breach` | `overclock` | `collapse` |
|---|---|---|---|---|---|---|---|---|---|
| 0 | 65.87 % | 67.66 % | 71.26 % | 64.61 % | 66.60 % | 70.31 % | — | 1 / 49 800 | — |
| [0 ; 1[ | 25.41 % | 24.09 % | 22.32 % | 24.96 % | 23.53 % | 21.99 % | 1 / 8 873 | 1 / 1 915 | — |
| [1 ; 2[ | 3.84 % | 3.63 % | 2.91 % | 3.83 % | 3.69 % | 2.75 % | 1 / 1 842 | 1 / 1 038 | — |
| [2 ; 5[ | 2.90 % | 2.65 % | 1.97 % | 2.68 % | 2.51 % | 1.95 % | 1 / 116 | 1 / 192 | — |
| [5 ; 10[ | 1 / 108 | 1 / 116 | 1 / 165 | 1 / 125 | 1 / 112 | 1 / 148 | 4.20 % | 1.53 % | — |
| [10 ; 20[ | 1 / 237 | 1 / 234 | 1 / 276 | 1 / 128 | 1 / 136 | 1 / 192 | 15.10 % | 4.25 % | — |
| [20 ; 50[ | 1 / 289 | 1 / 268 | 1 / 355 | 1.18 % | 1 / 104 | 1 / 138 | 38.69 % | 15.42 % | 1 / 755 |
| [50 ; 100[ | 1 / 625 | 1 / 615 | 1 / 755 | 1 / 160 | 1 / 184 | 1 / 198 | 24.32 % | 21.29 % | 1.71 % |
| [100 ; 500[ | 1 / 867 | 1 / 839 | 1 / 767 | 1 / 216 | 1 / 213 | 1 / 210 | 15.77 % | 45.40 % | 45.67 % |
| [500 ; 1000[ | 1 / 7 843 | 1 / 9 797 | 1 / 9 207 | 1 / 1 967 | 1 / 2 056 | 1 / 1 941 | 1 / 134 | 7.62 % | 30.95 % |
| [1000 ; 5000[ | 1 / 22 520 | 1 / 18 255 | 1 / 11 272 | 1 / 4 419 | 1 / 3 474 | 1 / 3 093 | 1 / 444 | 3.67 % | 21.08 % |
| [5000 ; 10000[ | 1 / 756 628 | 1 / 598 052 | 1 / 253 867 | 1 / 196 644 | 1 / 176 758 | 1 / 98 940 | 1 / 13 943 | 1 / 940 | 1 / 252 |
| [10000 ; 100000[ | 1 / 1 973 987 | 1 / 2 045 888 | 1 / 939 498 | 1 / 2 929 330 | 1 / 536 917 | 1 / 269 088 | 1 / 40 000 | 1 / 3 213 | 1 / 1 423 |
| ≥ 100 000 | 1 / 8 456 376 | 1 / 6 641 786 | 1 / 5 121 951 | 1 / 2 987 764 | 1 / 2 432 921 | 1 / 1 819 127 | 1 / 77 612 | 1 / 52 263 | 1 / 73 644 |

Nombre de montants de gain distincts publiés : `stable` 9 702, `dynamic` 10 437, `chaos` 11 413, `stable_boost` 9 699, `dynamic_boost` 10 521, `chaos_boost` 11 474, `breach` 6 816, `overclock` 11 970, `collapse` 21 616.

## 5. Critères de simulation

| Mode | Critère | Livres | Gain moyen (×) | Probabilité publiée |
|---|---|---|---|---|
| `stable` | `k0` | 60 000 | 0.4075 | 99.41 % |
| `stable` | `k3` | 20 000 | 57.4794 | 1 / 201 |
| `stable` | `k4` | 10 000 | 210.5209 | 1 / 1 204 |
| `stable` | `k5` | 6 000 | 622.6209 | 1 / 8 026 |
| `stable` | `k6` | 3 500 | 2 395.8844 | 1 / 200 000 |
| `stable` | `wincap` | 500 | 100 000.0 | 1 / 9 000 000 |
| `dynamic` | `k0` | 60 000 | 0.4576 | 99.56 % |
| `dynamic` | `k3` | 20 000 | 69.5463 | 1 / 271 |
| `dynamic` | `k4` | 10 000 | 243.6497 | 1 / 1 626 |
| `dynamic` | `k5` | 6 000 | 761.9534 | 1 / 10 834 |
| `dynamic` | `k6` | 3 500 | 3 175.1914 | 1 / 149 254 |
| `dynamic` | `wincap` | 500 | 100 000.0 | 1 / 7 500 000 |
| `chaos` | `k0` | 60 000 | 0.3757 | 99.60 % |
| `chaos` | `k3` | 20 000 | 87.5507 | 1 / 301 |
| `chaos` | `k4` | 10 000 | 300.911 | 1 / 1 805 |
| `chaos` | `k5` | 6 000 | 952.3992 | 1 / 12 038 |
| `chaos` | `k6` | 3 500 | 3 931.1739 | 1 / 100 000 |
| `chaos` | `wincap` | 500 | 100 000.0 | 1 / 6 000 000 |
| `stable_boost` | `k0` | 60 000 | 0.3715 | 97.27 % |
| `stable_boost` | `k3` | 20 000 | 57.8723 | 2.29 % |
| `stable_boost` | `k4` | 10 000 | 212.9999 | 1 / 262 |
| `stable_boost` | `k5` | 6 000 | 615.3063 | 1 / 1 743 |
| `stable_boost` | `k6` | 3 500 | 2 360.7468 | 1 / 209 302 |
| `stable_boost` | `wincap` | 500 | 100 000.0 | 1 / 3 000 000 |
| `dynamic_boost` | `k0` | 60 000 | 0.4727 | 97.85 % |
| `dynamic_boost` | `k3` | 20 000 | 68.9172 | 1.80 % |
| `dynamic_boost` | `k4` | 10 000 | 263.3993 | 1 / 333 |
| `dynamic_boost` | `k5` | 6 000 | 764.0161 | 1 / 2 218 |
| `dynamic_boost` | `k6` | 3 500 | 3 185.0239 | 1 / 155 440 |
| `dynamic_boost` | `wincap` | 500 | 100 000.0 | 1 / 2 500 000 |
| `chaos_boost` | `k0` | 60 000 | 0.3571 | 98.17 % |
| `chaos_boost` | `k3` | 20 000 | 84.5997 | 1.54 % |
| `chaos_boost` | `k4` | 10 000 | 308.7398 | 1 / 390 |
| `chaos_boost` | `k5` | 6 000 | 961.5461 | 1 / 2 603 |
| `chaos_boost` | `k6` | 3 500 | 4 176.8452 | 1 / 103 448 |
| `chaos_boost` | `wincap` | 500 | 100 000.0 | 1 / 2 000 000 |
| `breach` | `bigwin` | 2 000 | 45 530.6549 | 1 / 40 000 |
| `breach` | `bonus` | 97 600 | 71.1241 | 100.00 % |
| `breach` | `wincap` | 400 | 100 000.0 | 1 / 378 943 |
| `overclock` | `bonus` | 99 600 | 251.4773 | 100.00 % |
| `overclock` | `wincap` | 400 | 100 000.0 | 1 / 109 964 |
| `collapse` | `bonus` | 99 600 | 753.901 | 100.00 % |
| `collapse` | `wincap` | 400 | 100 000.0 | 1 / 282 583 |

## 6. Contrôles Stake Engine

### Tests critiques

| Test | Limite | Valeur | Résultat |
|---|---|---|---|
| Mode le moins cher | 1,0× | 1× | OK |
| Écart-type des modes 1,0× | ≥ 0,6 | min 41.21 | OK |
| RTP de chaque mode | 96,0 % – 96,7 % | 96.6990 % – 96.6990 % | OK |
| Gain max | ≤ 1 000 000× | 100 000× | OK |
| Coût max | ≤ 50 000× | 780× | OK |

### Contrôles non critiques (pire valeur sur tous les modes, d'après `stats_summary.json` du SDK)

| Contrôle | Limite | Pire valeur | Résultat |
|---|---|---|---|
| Gain max | ≤ 100000 | 100000 | OK |
| Coût max | ≤ 5000 | 780 | OK |
| Écart-type | ≤ 60 | 55.482 | OK |
| CVaR par mise | ≤ 700 | 483.034 | OK |
| CVaR absolue | ≤ 50000 | 14819.2 | OK |
| P(≥ 5 000×) | ≤ 0.05 | 0.004682 | OK |
| P(≥ 10 000×) | ≤ 0.01 | 0.0007164 | OK |
| P(≥ 25 000×) | ≤ 0.005 | 6.933e-05 | OK |
| P(≥ 50 000×) | ≤ 0.001 | 2.917e-05 | OK |
| P(≥ 100 000×) | ≤ 0.0005 | 1.913e-05 | OK |
| ETL > 40× (normalisé) | ≤ 0.9 | 0.6618 | OK |
| ETL > 10 000× (normalisé) | ≤ 0.8 | 0.03958 | OK |
| ETL somme | ≤ 1.5 | 0.7014 | OK |
| ETL somme absolue | ≤ 10000 | 14.756 | OK |

Exposition : gain max 100 000× ⇒ mise de base max 500 $ ; coût du mode le plus cher à cette mise : 390 000 $ (limite 500 000 $). Le SDK indique : « Risk checks: 6 of 6 pass — max base bet $500 ».

Autres attentes : gain max plus fréquent que 1 / 10 000 000 dans chaque mode ; taux de tours gagnants des modes 1× bien plus fréquent que 1 / 50 (voir § 2) ; 100 000 simulations par mode.

## 7. Vérification indépendante des livres

| Mode | Livres publiés | Livres rejoués | Livres au gain max | Plus gros livre |
|---|---|---|---|---|
| `stable` | 100 000 | 100 000 | 505 | 181 Kio |
| `dynamic` | 100 000 | 100 000 | 509 | 181 Kio |
| `chaos` | 100 000 | 100 000 | 510 | 167 Kio |
| `stable_boost` | 100 000 | 100 000 | 501 | 188 Kio |
| `dynamic_boost` | 100 000 | 100 000 | 506 | 179 Kio |
| `chaos_boost` | 100 000 | 100 000 | 518 | 172 Kio |
| `breach` | 100 000 | 100 000 | 401 | 165 Kio |
| `overclock` | 100 000 | 100 000 | 401 | 154 Kio |
| `collapse` | 100 000 | 100 000 | 401 | 159 Kio |

Pour chaque livre : recalcul des grilles à partir des événements, recalcul de chaque gain de cluster et de chaque multiplicateur, total égal au `payoutMultiplier` et à la table de poids, gains multiples de 0,1×, tailles de grille par niveau, respect des critères (achat → premier événement `bonusEnter` du niveau acheté, jamais PROTOCOL ZERO).

## 8. Empreintes des fichiers publiés (SHA-256)

* `books_breach.jsonl.zst` : `aae2c0e8bb0c9cd2eae34960548bb555de7244419e372a87cc01aaffde340a5e`
* `books_chaos.jsonl.zst` : `aaa83aeb0bca7944e8e022190cad85d47e25f82c7adea59a264774f31b4e38a9`
* `books_chaos_boost.jsonl.zst` : `85228237c8f7263aca3d7a67b2a48fcdaa5dce238c5673bcb60c08e1d0e69dc9`
* `books_collapse.jsonl.zst` : `e8a3c426c12b175b387e78a8bac2a143a910a149ff64873a7c2a4bab23c17a1f`
* `books_dynamic.jsonl.zst` : `f77890a43d327aa9285e0a7e84fdfe424e57ef0b186d2dc2fe1de3a5cd1c569c`
* `books_dynamic_boost.jsonl.zst` : `86ad59401d5d954caba7d6ab78ceeda1a944587ef3e04f524db051bc33c5cdd1`
* `books_overclock.jsonl.zst` : `1be16902e19a7e3274b43f0d6a71b60c611b7e3fd01cdc51825047678649762d`
* `books_stable.jsonl.zst` : `f794e7aeda7d694a4fc4eaa44409116587171a6a68c146493e4457e24f1b417d`
* `books_stable_boost.jsonl.zst` : `524086d0672204d4b96c4ec50bfc45acefcf66f4c76157b4b8bd1c6d5bbd975a`
* `index.json` : `b1760e52b1fb7fbdeb92e0e6507c37c858027aa9c016fe38e08f1709b605e755`
* `lookUpTable_breach_0.csv` : `90635122ad14e135d52708d64fec6ae9757e03c68e862b031265e9e383b56084`
* `lookUpTable_chaos_0.csv` : `14489cd496c395579f0d82e237278f9b94368c5456b6e38aae3c94ae2d35089f`
* `lookUpTable_chaos_boost_0.csv` : `1c8ff3d53bacb9f279693fd0ddf4087b9af96e2aae415fc9ab10fa509b2d07c9`
* `lookUpTable_collapse_0.csv` : `da90c2e64c454719d88a30bea9cebb477b6c8262e8f3b3e09fe5ab2ebb5faebb`
* `lookUpTable_dynamic_0.csv` : `20bee34310c08e160b7354fd37442631a3870014d23d5b3c67f8ef8cd3052d66`
* `lookUpTable_dynamic_boost_0.csv` : `0994d5a907a06b73fc09961c21a0da3325bf124f616a149b6a4ecfcbd0d6d31d`
* `lookUpTable_overclock_0.csv` : `7a915d482fddd7ad16c8dac037e609b6c1f97617d78167c897b33b6194c274b2`
* `lookUpTable_stable_0.csv` : `675c9984a2220d94daa1328c067164e13ee216c5d5c0dcec7d4e21f561cf532b`
* `lookUpTable_stable_boost_0.csv` : `9f54982e5bc3a8d14bb51e06633233e49d206dcd23f50f18522693c3f691dbeb`

## 9. Limites et points d'attention

* 100 000 livres par mode : conforme à la fourchette recommandée (100 000 – 1 000 000). Une version candidate peut monter à 1 000 000 avec `run.py --sims 1000000` (plus de diversité ; fichiers plus lourds).
* Les gains max des modes 1× et BOOST proviennent tous de PROTOCOL ZERO (critère `wincap` = 6 scatters) : c'est voulu par la conception (le noyau est le seul niveau à multiplicateurs ×250/×500).
* Les statistiques de ce rapport décrivent les **tables publiées** ; le RTP théorique d'un tirage infini dans ces tables est exactement celui indiqué (fractions), sans erreur d'échantillonnage côté RGS.
