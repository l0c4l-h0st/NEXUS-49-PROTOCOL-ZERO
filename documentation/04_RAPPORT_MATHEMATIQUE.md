# 04 — Rapport mathématique

> Généré automatiquement par `math/nexus49/report.py` le 2026-12-08 à partir des fichiers publiés
> (tables de poids, statistiques du Math SDK, vérification indépendante). **Aucune valeur n'est saisie à la main.**
> Les données brutes sont dans `simulations/`.

## 1. Méthode

* **Moteur** : `math/nexus49/n49` (Python), un tour = liste complète d'événements, gains en centièmes de mise, entiers.
* **Génération** : Math SDK officiel Stake Engine (`run.py`), graine reproductible par tour.
  Chaque mode est découpé en *critères* : jeu de base sans déclenchement (`k0`), 3/4/5/6 scatters forcés (`k3`…`k6`),
  gain maximal (`wincap`, tables re-pondérées **sans changer les règles ni les valeurs possibles**, livre gardé seulement s'il
  atteint le plafond) ; achats de bonus : `bonus`, `wincap` et, pour `breach`, `bigwin` (mêmes tables re-pondérées, livre
  gardé seulement si le gain est dans [10 000× ; 100 000×[ : sans ce critère, la distribution naturelle de BREACH sautait
  de ~10 000× au gain max) ; tours spéciaux (`override`, `surge`) : `spin` (tour naturel) et `wincap` (5 scatters,
  tables re-pondérées, gardé seulement s'il atteint le plafond).
* **Pondération** (`balance.py`, remplace l'optimiseur du SDK) : poids d'un livre = P(critère) × 2^60 / N(critère).
  P(3/4/5 scatters) = probabilités naturelles des tables de scatters × un facteur unique résolu **en fractions exactes**
  pour un RTP de 96,699 % ; P(6 scatters) naturelle ; P(gain max) = valeur de conception ; pour les modes BOOST, P(6 scatters)
  est abaissée pour que la probabilité de PROTOCOL ZERO soit identique au mode 1× (BOOST ne l'augmente jamais).
  Achats (bonus et tours spéciaux) : **prix rond fixé par conception** ; le contenu du bonus ou du tour est réglé pour que
  son gain moyen soit juste sous prix × 96,699 %, puis P(gain max) est résolue en fractions exactes (elle doit rester entre
  1 / 10 000 000 et 1 / 5 000, sinon la génération échoue) ; P(`bigwin`) de `breach` = 1 / 40 000 (valeur de conception
  prolongeant la queue naturelle).
* **Contrôles** : RTP recalculé à partir des poids entiers publiés ; statistiques et tests de risque du SDK ;
  `verify_books.py` rejoue **chaque** livre (recalcul indépendant des grilles et des gains, cohérence table/livres,
  tailles de grille par niveau, contrats des critères).

## 2. Synthèse par mode

| Mode | Coût | Livres | RTP | dont jeu de base | dont bonus | Écart-type | Tours gagnants | Gain max (100 000×) |
|---|---|---|---|---|---|---|---|---|
| `stable` | 1× | 100 000 | 96.6990 % | 42.69 % | 54.01 % | 40.63 | 33.9 % | 1 / 8 559 783 |
| `dynamic` | 1× | 100 000 | 96.6990 % | 45.11 % | 51.59 % | 47.44 | 32.2 % | 1 / 7 092 678 |
| `chaos` | 1× | 100 000 | 96.6990 % | 39.24 % | 57.46 % | 57.63 | 28.4 % | 1 / 5 198 020 |
| `stable_boost` | 3× | 100 000 | 96.6990 % | 13.28 % | 83.42 % | 24.02 | 35.0 % | 1 / 2 951 649 |
| `dynamic_boost` | 3× | 100 000 | 96.6990 % | 14.06 % | 82.64 % | 27.17 | 33.0 % | 1 / 2 466 004 |
| `chaos_boost` | 3× | 100 000 | 96.6990 % | 12.43 % | 84.27 % | 32.11 | 29.3 % | 1 / 1 719 425 |
| `breach` | 100× | 100 000 | 96.6990 % | 0.00 % | 96.70 % | 4.42 | 100.0 % | 1 / 107 349 |
| `overclock` | 300× | 100 000 | 96.6990 % | 0.00 % | 96.70 % | 2.44 | 100.0 % | 1 / 53 609 |
| `collapse` | 1000× | 100 000 | 96.6990 % | 0.00 % | 96.70 % | 1.56 | 100.0 % | 1 / 7 170 |
| `override` | 50× | 100 000 | 96.6990 % | 90.89 % | 5.81 % | 9.49 | 100.0 % | 1 / 47 270 |
| `surge` | 500× | 100 000 | 96.6990 % | 95.55 % | 1.15 % | 1.91 | 100.0 % | 1 / 19 314 |

RTP exacts (fractions des poids publiés) :

* `stable` : 11148635656875444599/11529215046068070000 = 96.699000 %
* `dynamic` : 5574317828482194397/5764607523033962500 = 96.699000 %
* `chaos` : 11148635657118509737/11529215046068155000 = 96.699000 %
* `stable_boost` : 1045184592870796537/1080863910568875000 = 96.699000 %
* `dynamic_boost` : 42336591103527193/43781829288865500 = 96.699000 %
* `chaos_boost` : 33445906971750958057/34587645138203745000 = 96.699000 %
* `breach` : 159266223677003613659/164703072086692000000 = 96.699000 %
* `overclock` : 278715891434914233247/288230376151702800000 = 96.699000 %
* `collapse` : 2787158914349279297127/2882303761516973000000 = 96.699000 %
* `override` : 6967897285868836359/7205759403792732500 = 96.699000 %
* `surge` : 557431782869872125791/576460752303410600000 = 96.699000 %

## 3. Fréquence des bonus (par tour joué)

Un tour est compté pour un niveau s'il y entre (déclenchement direct ou montée de niveau).

| Mode | BREACH | OVERCLOCK | SYSTEM COLLAPSE | PROTOCOL ZERO |
|---|---|---|---|---|
| `stable` | 1 / 268 | 1 / 803 | 1 / 3 740 | 1 / 195 652 |
| `dynamic` | 1 / 348 | 1 / 1 060 | 1 / 4 985 | 1 / 146 341 |
| `chaos` | 1 / 394 | 1 / 1 182 | 1 / 5 832 | 1 / 98 361 |
| `stable_boost` | 1.76 % | 1 / 172 | 1 / 793 | 1 / 195 652 |
| `dynamic_boost` | 1.43 % | 1 / 213 | 1 / 937 | 1 / 146 341 |
| `chaos_boost` | 1.16 % | 1 / 261 | 1 / 1 169 | 1 / 98 361 |
| `breach` | 100.00 % | 16.54 % | 1.89 % | — |
| `overclock` | — | 100.00 % | 16.62 % | — |
| `collapse` | — | — | 100.00 % | — |
| `override` | 1 / 242 | 1 / 701 | 1 / 3 202 | — |
| `surge` | 1 / 242 | 1 / 881 | 1 / 3 959 | — |

Les achats de bonus démarrent au niveau acheté (fréquence 1). Les tours spéciaux peuvent déclencher BREACH, OVERCLOCK ou
SYSTEM COLLAPSE (3 à 5 scatters). Aucun achat ne peut atteindre PROTOCOL ZERO.

## 4. Distribution des gains (probabilité par tour, en × mise de base)

| Gain | `stable` | `dynamic` | `chaos` | `stable_boost` | `dynamic_boost` | `chaos_boost` | `breach` | `overclock` | `collapse` | `override` | `surge` |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 66.09 % | 67.82 % | 71.61 % | 65.03 % | 66.99 % | 70.73 % | — | — | — | 1 / 33 201 | 1 / 9 961 |
| [0 ; 1[ | 23.60 % | 23.24 % | 21.61 % | 23.51 % | 22.89 % | 21.42 % | 1 / 48 802 | 1 / 4 743 | — | 1 / 99 602 | — |
| [1 ; 2[ | 4.98 % | 4.11 % | 3.08 % | 4.77 % | 4.01 % | 3.02 % | 1 / 10 845 | 1 / 1 556 | — | 1 / 589 | — |
| [2 ; 5[ | 3.42 % | 2.91 % | 2.02 % | 3.22 % | 2.84 % | 2.08 % | 1 / 751 | 1 / 285 | — | 8.42 % | — |
| [5 ; 10[ | 1 / 104 | 1 / 114 | 1 / 141 | 1 / 115 | 1 / 109 | 1 / 149 | 1.24 % | 1.03 % | — | 17.11 % | — |
| [10 ; 20[ | 1 / 275 | 1 / 216 | 1 / 246 | 1 / 184 | 1 / 175 | 1 / 199 | 7.43 % | 3.24 % | — | 22.75 % | — |
| [20 ; 50[ | 1 / 335 | 1 / 322 | 1 / 356 | 1 / 118 | 1 / 147 | 1 / 180 | 33.52 % | 13.00 % | 1 / 3 831 | 28.60 % | 1 / 1 992 |
| [50 ; 100[ | 1 / 635 | 1 / 680 | 1 / 783 | 1 / 157 | 1 / 190 | 1 / 221 | 31.54 % | 19.97 % | 1 / 186 | 12.98 % | 3.49 % |
| [100 ; 500[ | 1 / 921 | 1 / 858 | 1 / 834 | 1 / 207 | 1 / 202 | 1 / 205 | 24.62 % | 48.40 % | 33.33 % | 9.32 % | 68.42 % |
| [500 ; 1000[ | 1 / 7 947 | 1 / 8 323 | 1 / 7 931 | 1 / 1 870 | 1 / 1 955 | 1 / 1 894 | 1.10 % | 9.01 % | 34.60 % | 1 / 198 | 19.35 % |
| [1000 ; 5000[ | 1 / 19 463 | 1 / 17 215 | 1 / 11 055 | 1 / 3 981 | 1 / 3 397 | 1 / 2 916 | 1 / 254 | 4.73 % | 30.73 % | 1 / 692 | 8.39 % |
| [5000 ; 10000[ | 1 / 547 554 | 1 / 473 153 | 1 / 294 824 | 1 / 159 509 | 1 / 118 894 | 1 / 67 132 | 1 / 8 873 | 1 / 692 | 1 / 151 | 1 / 99 602 | 1 / 429 |
| [10000 ; 100000[ | 1 / 2 718 931 | 1 / 1 122 452 | 1 / 871 324 | 1 / 1 239 075 | 1 / 552 675 | 1 / 404 102 | 1 / 17 942 | 1 / 2 929 | 1 / 996 | 1 / 99 602 | 1 / 2 372 |
| ≥ 100 000 | 1 / 8 559 783 | 1 / 7 092 678 | 1 / 5 198 020 | 1 / 2 951 649 | 1 / 2 466 004 | 1 / 1 719 425 | 1 / 107 349 | 1 / 53 609 | 1 / 7 170 | 1 / 47 270 | 1 / 19 314 |

Nombre de montants de gain distincts publiés : `stable` 10 557, `dynamic` 11 344, `chaos` 12 301, `stable_boost` 10 581, `dynamic_boost` 11 379, `chaos_boost` 12 477, `breach` 7 598, `overclock` 13 091, `collapse` 24 929, `override` 2 274, `surge` 4 673.

## 5. Critères de simulation

| Mode | Critère | Livres | Gain moyen (×) | Probabilité publiée |
|---|---|---|---|---|
| `stable` | `k0` | 60 000 | 0.4275 | 99.55 % |
| `stable` | `k3` | 20 000 | 78.8507 | 1 / 268 |
| `stable` | `k4` | 10 000 | 242.6919 | 1 / 1 607 |
| `stable` | `k5` | 6 000 | 779.9801 | 1 / 10 712 |
| `stable` | `k6` | 3 500 | 2 407.9353 | 1 / 200 000 |
| `stable` | `wincap` | 500 | 100 000.0 | 1 / 9 000 000 |
| `dynamic` | `k0` | 60 000 | 0.4516 | 99.66 % |
| `dynamic` | `k3` | 20 000 | 97.6305 | 1 / 348 |
| `dynamic` | `k4` | 10 000 | 279.2712 | 1 / 2 088 |
| `dynamic` | `k5` | 6 000 | 957.4371 | 1 / 13 917 |
| `dynamic` | `k6` | 3 500 | 3 080.3245 | 1 / 149 254 |
| `dynamic` | `wincap` | 500 | 100 000.0 | 1 / 7 500 000 |
| `chaos` | `k0` | 60 000 | 0.3927 | 99.70 % |
| `chaos` | `k3` | 20 000 | 118.6775 | 1 / 394 |
| `chaos` | `k4` | 10 000 | 336.5206 | 1 / 2 367 |
| `chaos` | `k5` | 6 000 | 1 196.5076 | 1 / 15 782 |
| `chaos` | `k6` | 3 500 | 3 998.3257 | 1 / 100 000 |
| `chaos` | `wincap` | 500 | 100 000.0 | 1 / 6 000 000 |
| `stable_boost` | `k0` | 60 000 | 0.4006 | 97.90 % |
| `stable_boost` | `k3` | 20 000 | 79.5586 | 1.76 % |
| `stable_boost` | `k4` | 10 000 | 247.274 | 1 / 341 |
| `stable_boost` | `k5` | 6 000 | 772.5328 | 1 / 2 274 |
| `stable_boost` | `k6` | 3 500 | 2 433.0924 | 1 / 209 302 |
| `stable_boost` | `wincap` | 500 | 100 000.0 | 1 / 3 000 000 |
| `dynamic_boost` | `k0` | 60 000 | 0.4237 | 98.30 % |
| `dynamic_boost` | `k3` | 20 000 | 97.2186 | 1.43 % |
| `dynamic_boost` | `k4` | 10 000 | 295.005 | 1 / 421 |
| `dynamic_boost` | `k5` | 6 000 | 950.4356 | 1 / 2 806 |
| `dynamic_boost` | `k6` | 3 500 | 3 047.6838 | 1 / 155 440 |
| `dynamic_boost` | `wincap` | 500 | 100 000.0 | 1 / 2 500 000 |
| `chaos_boost` | `k0` | 60 000 | 0.3742 | 98.61 % |
| `chaos_boost` | `k3` | 20 000 | 119.4591 | 1.16 % |
| `chaos_boost` | `k4` | 10 000 | 353.6602 | 1 / 516 |
| `chaos_boost` | `k5` | 6 000 | 1 264.1088 | 1 / 3 440 |
| `chaos_boost` | `k6` | 3 500 | 4 121.1074 | 1 / 103 448 |
| `chaos_boost` | `wincap` | 500 | 100 000.0 | 1 / 2 000 000 |
| `breach` | `bigwin` | 2 000 | 48 192.0195 | 1 / 40 000 |
| `breach` | `bonus` | 97 600 | 94.5659 | 100.00 % |
| `breach` | `wincap` | 400 | 100 000.0 | 1 / 107 349 |
| `overclock` | `bonus` | 99 600 | 289.2381 | 100.00 % |
| `overclock` | `wincap` | 400 | 100 000.0 | 1 / 116 095 |
| `collapse` | `bonus` | 99 600 | 953.1766 | 99.99 % |
| `collapse` | `wincap` | 400 | 100 000.0 | 1 / 7 170 |
| `override` | `spin` | 99 600 | 46.235 | 100.00 % |
| `override` | `wincap` | 400 | 100 000.0 | 1 / 47 270 |
| `surge` | `spin` | 99 600 | 478.3423 | 99.99 % |
| `surge` | `wincap` | 400 | 100 000.0 | 1 / 19 314 |

## 6. Contrôles Stake Engine

### Tests critiques

| Test | Limite | Valeur | Résultat |
|---|---|---|---|
| Mode le moins cher | 1,0× | 1× | OK |
| Écart-type des modes 1,0× | ≥ 0,6 | min 40.63 | OK |
| RTP de chaque mode | 96,0 % – 96,7 % | 96.6990 % – 96.6990 % | OK |
| Gain max | ≤ 1 000 000× | 100 000× | OK |
| Coût max | ≤ 50 000× | 1000× | OK |

### Contrôles non critiques (pire valeur sur tous les modes, d'après `stats_summary.json` du SDK)

| Contrôle | Limite | Pire valeur | Résultat |
|---|---|---|---|
| Gain max | ≤ 100000 | 100000 | OK |
| Coût max | ≤ 5000 | 1000 | OK |
| Écart-type | ≤ 60 | 57.629 | OK |
| CVaR par mise | ≤ 700 | 490.936 | OK |
| CVaR absolue | ≤ 50000 | 28103 | OK |
| P(≥ 5 000×) | ≤ 0.05 | 0.007779 | OK |
| P(≥ 10 000×) | ≤ 0.01 | 0.001143 | OK |
| P(≥ 25 000×) | ≤ 0.005 | 0.0002198 | OK |
| P(≥ 50 000×) | ≤ 0.001 | 0.0001495 | OK |
| P(≥ 100 000×) | ≤ 0.0005 | 0.0001395 | OK |
| ETL > 40× (normalisé) | ≤ 0.9 | 0.6755 | OK |
| ETL > 10 000× (normalisé) | ≤ 0.8 | 0.04604 | OK |
| ETL somme | ≤ 1.5 | 0.7081 | OK |
| ETL somme absolue | ≤ 10000 | 44.883 | OK |

Exposition : gain max 100 000× ⇒ mise de base max 500 $ ; coût du mode le plus cher à cette mise : 500 000 $ (limite 500 000 $).

Autres attentes : gain max plus fréquent que 1 / 10 000 000 dans chaque mode ; taux de tours gagnants des modes 1× bien plus fréquent que 1 / 50 (voir § 2) ; 100 000 simulations par mode.

## 7. Vérification indépendante des livres

| Mode | Livres publiés | Livres rejoués | Livres au gain max | Plus gros livre |
|---|---|---|---|---|
| `stable` | 100 000 | 100 000 | 504 | 188 Kio |
| `dynamic` | 100 000 | 100 000 | 504 | 172 Kio |
| `chaos` | 100 000 | 100 000 | 509 | 166 Kio |
| `stable_boost` | 100 000 | 100 000 | 504 | 181 Kio |
| `dynamic_boost` | 100 000 | 100 000 | 503 | 175 Kio |
| `chaos_boost` | 100 000 | 100 000 | 513 | 172 Kio |
| `breach` | 100 000 | 100 000 | 400 | 159 Kio |
| `overclock` | 100 000 | 100 000 | 401 | 154 Kio |
| `collapse` | 100 000 | 100 000 | 400 | 158 Kio |
| `override` | 100 000 | 100 000 | 400 | 158 Kio |
| `surge` | 100 000 | 100 000 | 400 | 161 Kio |

Pour chaque livre : recalcul des grilles à partir des événements, recalcul de chaque gain de cluster et de chaque multiplicateur, total égal au `payoutMultiplier` et à la table de poids, gains multiples de 0,1×, tailles de grille par niveau, respect des critères (achat de bonus → premier événement `bonusEnter` du niveau acheté ; tour spécial → DATA CORRUPTION puis SIGNAL OVERRIDE sur le premier révélé ; jamais PROTOCOL ZERO après un achat).

## 8. Empreintes des fichiers publiés (SHA-256)

* `books_breach.jsonl.zst` : `6ea19d7144cca85f5cc7ec006a2357670a8c3699eb67137be8126747d26ed845`
* `books_chaos.jsonl.zst` : `41ae9bcec0843b8bb9fc3f1f60769d93c3ba948a0499a477e5b4df0c8aea7731`
* `books_chaos_boost.jsonl.zst` : `3cc5f6b58916ef4e82096d178b22f3d1177c433d09de4c42fa66c6e01126d1a5`
* `books_collapse.jsonl.zst` : `59bf8f6a1076c2748aaa2c0cfd43d16ba0c074e8ca0e543835171fe0604907d9`
* `books_dynamic.jsonl.zst` : `06641c1c155ba98c49f95c07c1d1160889266c0044041734c161177dc8589670`
* `books_dynamic_boost.jsonl.zst` : `d28a5bd7a985fc6c06eda05de686ea98a11ecdb3de528f344efd52b9bd97641e`
* `books_overclock.jsonl.zst` : `8cd1bec252d7bd44bd8410edb4ae9de2f0eaeb231fcbe58ad045cb69c62b04fc`
* `books_override.jsonl.zst` : `74e53f67e0627bf1e0a9f99bbfd362d246a3c57adb364dc10dfb0a91b9aea572`
* `books_stable.jsonl.zst` : `dc196d0be184b4a5494e80155ed668b2685f13811b9b5094468a349e2399d8ed`
* `books_stable_boost.jsonl.zst` : `0fe83a9588746082bf5ec82c832bc76159e323d11d9282634ced178deff81ed6`
* `books_surge.jsonl.zst` : `92105e3d8fc190fa39ffef749f3ca25b5356ee5af6e9944992b42b685a68f3c8`
* `index.json` : `a3e23612d3885aca41a50ff7019ef8b9cc73d8ea0009f82fa58a36ab5e450e49`
* `lookUpTable_breach_0.csv` : `2a537981ebfcaf8970b8c6c584d6f921bcb42d8d6b6df5cf4486cddfc9a742b2`
* `lookUpTable_chaos_0.csv` : `a78fdf113b023ba48b32a01937b064886b215433593a0ce1ebf608b5548b3471`
* `lookUpTable_chaos_boost_0.csv` : `82e3bcecdc7df17ed4eaff498dd99bcc366745d24b310ac75561ca405c96e291`
* `lookUpTable_collapse_0.csv` : `1203b1d145721877bb55456ebddbb066bac9d337bd36d5ae9467a2c805571647`
* `lookUpTable_dynamic_0.csv` : `3c9c6f7b7f7365066cd8b09ca08511d11daf6be0fc98b361f9c616ae2cac6588`
* `lookUpTable_dynamic_boost_0.csv` : `05711452a0f6128aa8f7825901aeadda95b970a04198d01295a0312c7b27e458`
* `lookUpTable_overclock_0.csv` : `e2ebfd84148dcc7bc9f2b44425a35d3de92344ab24717602270c5e1c1b56448e`
* `lookUpTable_override_0.csv` : `dce5ac87010ce2127e42f16886ad4165a9a8aa758482620a4121094959727be8`
* `lookUpTable_stable_0.csv` : `f34da3a98bd1d65c774e8bad6e5b5bea29f8f74d78a6c4a1215c25061a33058f`
* `lookUpTable_stable_boost_0.csv` : `bd1c20883023ab5bf6b4fc3363bdabb04d6a82cd71f83dad4b760ab4709d873a`
* `lookUpTable_surge_0.csv` : `73e764b7af98ba2e3c9267259a0a92b1878943d69429d8be4002eceacb5ca99f`

## 9. Limites et points d'attention

* 100 000 livres par mode : conforme à la fourchette recommandée (100 000 – 1 000 000). Une version candidate peut monter à 1 000 000 avec `run.py --sims 1000000` (plus de diversité ; fichiers plus lourds).
* Les gains max des modes 1× et BOOST proviennent tous de PROTOCOL ZERO (critère `wincap` = 6 scatters) : c'est voulu par la conception (le noyau est le seul niveau à multiplicateurs ×250/×500).
* Les statistiques de ce rapport décrivent les **tables publiées** ; le RTP théorique d'un tirage infini dans ces tables est exactement celui indiqué (fractions), sans erreur d'échantillonnage côté RGS.
