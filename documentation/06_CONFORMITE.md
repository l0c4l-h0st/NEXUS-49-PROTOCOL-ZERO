# 06 — Checklist de conformité Stake Engine

> État au moment de la rédaction de ce prototype. **Rien n'est considéré comme publié ni
> approuvé** : seule la revue officielle Stake Engine fait foi. Chaque ligne indique où se
> trouve la preuve. Les exigences sont résumées dans `01_ANALYSE_DOCUMENTATION_STAKE_ENGINE.md`.

Légende des statuts :

| Statut | Signification |
|---|---|
| **TESTÉ** | implémenté et couvert par un test automatisé exécuté (nom du test indiqué) |
| **VÉRIFIÉ** | implémenté et vérifié par un script ou une relecture, sans test automatisé dédié |
| **À FAIRE** | pas encore réalisé dans ce prototype |
| **HUMAIN** | dépend d'un jugement humain (relecteurs Stake Engine, direction artistique, opérateur) |

Suites de tests citées :
`py` = `math/tests/` (pytest), `unit` = `frontend/src/**/*.test.ts` (Vitest),
`e2e-demo` = `frontend/e2e/demo.spec.ts`, `e2e-prod` = `frontend/e2e/production.spec.ts`
(Playwright, build de production contre un RGS simulé par interception réseau).

## 1. Mathématique et fichiers publiés

| Exigence | Statut | Preuve |
|---|---|---|
| Fichiers `index.json`, `lookUpTable_{mode}_0.csv`, `books_{mode}.jsonl.zst` générés par le Math SDK officiel | **TESTÉ** | `run.py` ; tests RGS du SDK (6/6) ; `py: test_published.py::test_lookup_table` |
| RTP de chaque mode dans 96,0–96,7 %, jamais au-dessus de 96,70 % | **TESTÉ** | 96,6990 % exact (fractions) — `py: test_published.py::test_lookup_table` (bande vérifiée en fractions exactes sur les poids publiés), rapport § 2 |
| Mode le moins cher à 1,0× ; écart-type des modes 1× ≥ 0,6 | **TESTÉ** | rapport § 6 (tests critiques) |
| Gain max 100 000× atteignable dans chaque mode, plafonné sur le tour entier | **TESTÉ** | `py: test_engine.py::test_win_cap_ends_round_immediately`, `test_published.py::test_lookup_table` (présence), vérificateur (rapport § 7) |
| Gain max plus fréquent que 1 / 10 000 000 | **VÉRIFIÉ** | rapport § 2 (le plus rare : 1 / 8 456 376 en `stable`) |
| Pas de trou dans la distribution des gains des achats | **VÉRIFIÉ** | critère `bigwin` de `breach` ; rapport § 4 |
| Contrôles non critiques (écart-type, CVaR, ETL, queues) | **VÉRIFIÉ** | rapport § 6 : tous OK ; « Risk checks 6 of 6 pass — max base bet $500 » |
| Prix des achats fixes et ronds (bonus 100×/300×/1 000×, tours spéciaux 50×/500×), identiques dans le code, les fichiers et l'interface | **TESTÉ** | `py: test_published.py::test_feature_costs_match_config`, `test_engine.py::test_purchase_prices_are_round_and_fixed`, `e2e-demo` « feature access requires confirmation and charges the bonus cost », « a feature spin is offered beside the bonuses and charges its own cost » |
| Un achat (bonus ou tour spécial) ne mène jamais à PROTOCOL ZERO | **TESTÉ** | `py: test_engine.py::test_protocol_zero_is_never_purchasable`, `test_feature_spin_always_corrupts_then_overrides` (jamais 6 ZERO KEYS), `test_published.py::test_boost_never_increases_protocol_zero` (P(PZ) = 0 pour les achats), vérificateur de livres |
| BOOST n'augmente pas la fréquence de PROTOCOL ZERO | **TESTÉ** | `py: test_engine.py::test_boost_never_raises_protocol_zero_probability`, `test_published.py::test_boost_never_increases_protocol_zero` ; rapport § 3 |
| Chaque livre rejoué indépendamment (grilles, clusters, multiplicateurs, total) | **TESTÉ** | `verify_books.py` : 1 100 000 / 1 100 000 livres OK (`simulations/verify_report.json`) |
| Gains multiples de 0,1× (centièmes multiples de 10) | **TESTÉ** | `py: test_published.py::test_lookup_table`, `test_grid_paytable.py::test_paytable_values_are_valid_rgs_amounts`, vérificateur |
| Noms de modes sans terme interdit, identiques partout | **TESTÉ** | `py: test_published.py::test_modes_and_names`, `unit: i18n.test.ts` |
| 100 000 à 1 000 000 simulations par mode | **VÉRIFIÉ** | 100 000 par mode (bas de la fourchette) ; `run.py --sims` permet 1 000 000 |
| Empreintes des fichiers publiés archivées | **VÉRIFIÉ** | `simulations/publish_sha256.json` |
| Mise de base max compatible avec l'exposition (≤ 50 M$) | **HUMAIN** | 500 $ maximum à 100 000× : à configurer par l'opérateur dans les niveaux de mise |

## 2. Intégration RGS

| Exigence | Statut | Preuve |
|---|---|---|
| `authenticate` → solde, configuration, tour en cours | **TESTÉ** | `unit: rgs/http.test.ts`, `e2e-prod` « full round against an RGS » |
| Niveaux de mise lus dans `authenticate`, jamais codés en dur | **TESTÉ** | `e2e-prod` « bet levels come from authenticate, never from the game » (niveaux inhabituels, bornes `minBet`/`maxBet`) |
| Montants en entiers ×1 000 000 sans perte de précision (`bigint`) | **TESTÉ** | `unit: bigjson.test.ts`, `money.test.ts` |
| `play` puis `end-round` **seulement** pour un tour gagnant | **TESTÉ** | `e2e-prod` « win credited by end-round only », « a losing round is not closed with end-round » |
| `/bet/event` envoyé pendant les bonus (reprise) | **TESTÉ** | `e2e-prod` (événements numériques), `e2e-demo` « an interrupted round resumes after a reload » |
| Reprise d'un tour interrompu | **TESTÉ** | `e2e-demo` (rechargement en plein tour), `unit: localRgs.test.ts` |
| Codes d'erreur RGS traduits pour le joueur | **TESTÉ** | `unit: rgs/http.test.ts` « maps RGS error codes » |
| Solde insuffisant : aucune requête `play` | **TESTÉ** | `e2e-prod` « no play request when the balance is too low » |
| `rgs_url` absente ou injoignable : message d'erreur, jamais de démo | **TESTÉ** | `e2e-prod` « unreachable RGS shows an error, never a demo » |
| Modes absents de la réponse RGS non proposés | **TESTÉ** | `e2e-prod` « modes missing from the RGS are not offered » |
| Devises (dont devises sociales XSC/XGC sans symbole $) | **TESTÉ** | `unit: money.test.ts`, `e2e-prod` « social casino jurisdiction » |
| Langues (anglais + français, repli anglais) ; le paramètre `lang` du lancement prime, sinon la langue du navigateur | **TESTÉ** | `unit: i18n.test.ts`, `params.test.ts`, `e2e-demo` « language » (2 tests) |
| Drapeaux de juridiction : `socialCasino`, `displaySessionTimer`, `displayNetPosition`, `displayRTP` | **TESTÉ** | `e2e-prod` « session timer, net position and RTP… », « session info hidden by default » |
| Drapeaux `disabledAutoplay`, `disabledBuyFeature` | **TESTÉ** | `e2e-prod` « autoplay is not offered… », « feature access is hidden… » |
| Drapeaux `disabledTurbo`, `disabledSuperTurbo`, `disabledSpacebar`, `disabledSlamstop`, `disabledFullscreen`, `minimumRoundDuration` | **VÉRIFIÉ** | lus par `lib/rgs/parse.ts`, appliqués dans l'interface ; pas de test dédié |
| Aucune information de jeu dans la console | **TESTÉ** | `e2e-prod` « full round against an RGS » : console vide pendant un tour complet (seules les notes du pilote WebGL émises par Chromium lui-même sont ignorées) |
| Aucune ressource externe | **VÉRIFIÉ** | `scripts/check_all.sh` : aucune URL dans `dist/` hormis des textes de bibliothèques jamais chargés ; polices et illustrations embarquées |
| Démo et panneau DEV absents du build de production | **TESTÉ** | `e2e-prod` (pas de bouton DEV ni de note de démo) |

## 3. Interface (règles des relecteurs)

| Exigence | Statut | Preuve |
|---|---|---|
| Tient sans défilement, du 1920×1080 au 480×270, portrait et paysage | **TESTÉ** | `e2e-demo` « fits W×H without scrolling » (8 tailles, captures dans `frontend/test-results/`) |
| Mobile | **TESTÉ** | projet Playwright `mobile` (Pixel 7) ; appareils réels : **À FAIRE** |
| Zoom par double tap désactivé | **VÉRIFIÉ** | `touch-action: manipulation` (`app.css`) et `user-scalable=no` (`index.html`) |
| Confirmation pour tout mode coûtant plus de 2× (bonus, tours spéciaux et BOOST 3×) | **TESTÉ** | `e2e-demo` « feature access requires confirmation… », « BOOST (3x cost) must be confirmed… » |
| Autoplay uniquement après confirmation | **TESTÉ** | `e2e-prod` « autoplay starts only after confirmation and stops after the chosen count » |
| Barre d'espace = bouton de mise | **TESTÉ** | `e2e-prod` « the space bar starts a round » |
| Solde, mise et gain toujours visibles ; gain mis à jour par étapes | **TESTÉ** | `e2e-prod` (montants vérifiés), `e2e-demo` |
| Son désactivable ; volumes musique / effets | **VÉRIFIÉ** | `SettingsPanel.svelte`, bouton son de la barre supérieure |
| Réduction des animations et des flashs (préférence système respectée) | **VÉRIFIÉ** | `settings.svelte.ts` (`prefers-reduced-motion`), `renderer.ts` |
| Règles complètes : table de paiement, symboles spéciaux, RTP et gain max par mode, coûts, bonus, guide des boutons, avertissement général | **VÉRIFIÉ** | `RulesPanel.svelte` (valeurs lues dans `shared/game-data.json`) : partie illustrée (vrais symboles, schémas de cluster et de cascade, niveaux bonus) puis règles détaillées (en anglais) |
| Fiche de bonus et récapitulatif : n'attendent jamais indéfiniment (30 s / 9 s), continuent seuls en turbo, autoplay et replay | **TESTÉ** | `unit: presenter.test.ts` (3 tests), `e2e-demo` « a bonus starts with its rules card and waits for START » |
| Tension avant un bonus : déclenchée seulement par les ZERO KEY réellement posées, identique que la clé suivante tombe ou non, sans son ni effet après un « raté » ; elle ne modifie jamais le résultat | **VÉRIFIÉ** | `renderer.ts` (`reveal`), `unit: player.test.ts` (seul le premier plateau d'un tour de base) ; **à confirmer** auprès des relecteurs Stake Engine |
| Bannières : chaque annonce dit l'effet concret | **TESTÉ** | `unit: player.test.ts` « every banner says what happened and its effect » |
| Caisses chiffrées : choix purement visuel, aucun faux lot affiché, explication | **TESTÉ** | `unit: presenter.test.ts` (4 tests) ; texte dans les règles |
| Mode social : aucun terme interdit | **TESTÉ** | `unit: i18n.test.ts`, `e2e-demo` « social mode uses no restricted wording », `e2e-prod` |
| Icônes de l'interface dessinées pour le jeu (pas d'emoji) | **VÉRIFIÉ** | `components/Icon.svelte` (SVG) |

## 4. Replay

| Exigence | Statut | Preuve |
|---|---|---|
| `GET /bet/replay/{game}/{version}/{mode}/{event}` sans session ni appel wallet | **TESTÉ** | `e2e-prod` « replay through the RGS, without any wallet call », `unit: rgs/http.test.ts` |
| Bouton PLAY, animation complète, PLAY AGAIN, coût réel et gain affichés | **TESTÉ** | `e2e-prod` (coût réel 100 × 2,00 € = 200,00 €), `e2e-demo` « replay mode plays a recorded round » |
| Erreur claire si le tour est introuvable (404 sans corps) | **TESTÉ** | `e2e-prod` « unknown replay shows an error », `unit: rgs/http.test.ts` |
| Fonctionne en petite fenêtre (popout S) | **TESTÉ** | `e2e-demo` « replay fits a small popout » |
| Identifiants de tours remarquables par mode pour les relecteurs | **VÉRIFIÉ** | `export_frontend.py` (`showcase` dans `shared/game-data.json`) |

## 5. Soumission et éléments non techniques

| Élément | Statut | Commentaire |
|---|---|---|
| Illustrations (symboles, fonds, interface, effets) | **HUMAIN** | pack intégré et optimisé (`ASSET_MANIFEST.md` § 15) ; contrôle qualité artistique (§ 13 : non-ressemblance, reprise, traçabilité) et reprise des défauts relevés (§ 15.4) à faire |
| Musique et effets sonores finaux | **À FAIRE** | le pack d'assets n'en contient pas ; synthèse WebAudio provisoire (`lib/audio.ts`) ; briefs dans `ASSET_MANIFEST.md` § 12 |
| Tuile 3:4 (408×546) et visuel 16:9 (640×360) dans l'éditeur Studio | **À FAIRE** | prompts prêts dans `ASSET_MANIFEST.md` |
| Exécution du prompt « AI review » officiel avant soumission | **À FAIRE** | à lancer sur la version candidate |
| Tests sur appareils réels (iOS Safari, Android Chrome, tablettes) | **À FAIRE** | seuls des navigateurs émulés ont été testés |
| Profil de niveaux de mise compatible (mise max 500 $) | **HUMAIN** | choix de l'opérateur |
| Qualité perçue : originalité, cohérence graphique, profondeur du gameplay | **HUMAIN** | note des trois relecteurs (publication à partir de 6/9) |
| Validation juridique des textes (jeu responsable, avertissement général) | **HUMAIN** | textes fournis, relecture conseillée |
| Simulations portées à 1 000 000 par mode pour la version candidate | **À FAIRE** | optionnel ; `scripts/run_math.sh --sims 1000000` |

## 6. Rejouer les contrôles

```bash
scripts/check_all.sh
```

Le script exécute les tests Python, Vitest, `svelte-check`, les deux builds et la suite
Playwright. La chaîne mathématique complète (simulation, pondération, vérification,
rapport) se relance avec `scripts/run_math.sh`.
