# 01 — Analyse de la documentation officielle Stake Engine

> Synthèse rédigée par l'équipe à partir de la documentation publique Stake Engine
> (section *Approval guidelines*, *RGS*, *Math SDK*, *Web SDK*), consultée pour ce projet.
> Ce document reformule les exigences ; il ne remplace pas la documentation officielle,
> qui fait foi. Les éléments marqués **[à revérifier]** doivent être recontrôlés juste
> avant la soumission, car la documentation évolue.

## 1. Modèle d'exécution

| Point | Ce que dit la documentation | Conséquence pour NEXUS 49 |
|---|---|---|
| Résultats pré-calculés | Le RGS tire un résultat dans une table de correspondance pondérée (*lookup table*) publiée avec la version mathématique. Le front n'influence jamais le résultat. | Le moteur Python génère tous les tours en amont (« books »). Le front ne fait que **rejouer la liste d'événements** reçue. |
| Jeux sans état | Chaque mise est indépendante. Interdits : jackpots, jeu de quitte-ou-double, *continuation*, encaissement anticipé. | Aucune jauge ni multiplicateur ne survit à un tour. L'énergie est remise à zéro à chaque tour, le bonus se termine dans le même tour. |
| Modes | 20 modes maximum ; le mode le moins cher doit coûter 1,0×. | 11 modes : `stable`, `dynamic`, `chaos` (1×), `*_boost` (3×), `breach`, `overclock`, `collapse` (achat de bonus), `override`, `surge` (tours spéciaux). |
| Originalité | Créations originales, aucune marque Stake, droits sur tous les assets. | Univers, symboles et noms originaux ; tous les assets du prototype sont générés par code ou à produire (voir `ASSET_MANIFEST.md`). |
| Public | Rien qui attire les mineurs. | Direction artistique adulte (cyberpunk), aucun personnage enfantin. |

## 2. Format des fichiers mathématiques (Math SDK)

* `index.json` liste les modes, leur coût et leurs fichiers.
* `lookUpTable_<mode>_0.csv` : `id, poids (entier non signé 64 bits), gain` ; le gain est en
  centièmes de mise (100 = 1×). Nos gains sont tous **multiples de 10** (0,1×), car la table
  de paiement n'utilise que des multiples de 0,1× et tous les multiplicateurs sont entiers.
* `books_<mode>.jsonl.zst` : un objet JSON par tour (`id`, `payoutMultiplier`, `events`),
  compressé zstd.
* Limites : ≤ 4,2 Go par fichier d'événements, ≤ 10 000 000 d'événements par mode.
* Les poids ne sont que des entiers : nous les calculons en fractions exactes puis les
  arrondissons à l'entier (`math/nexus49/balance.py`), et le RTP est recalculé à partir des
  entiers publiés.

## 3. Exigences mathématiques

**Tests critiques** (bloquent la soumission) :

| Test | Limite | Choix NEXUS 49 |
|---|---|---|
| Mode de base | mode le moins cher à 1,0× | `stable`, `dynamic`, `chaos` à 1,0× |
| Volatilité du mode de base | écart-type ≥ 0,6 pour chaque mode 1,0× | contrôlé par le rapport de simulation |
| RTP | 96,0 % – 96,7 % pour **chaque** mode | cible exacte 96,699 % (jamais au-dessus de 96,70 %, même après l'arrondi de Studio à 4 décimales) |
| Gain maximal | ≤ 1 000 000× | 100 000× (plafond appliqué au tour entier) |
| Coût maximal | ≤ 50 000× | < 1 000× pour l'achat le plus cher |

**Contrôles non critiques** (chaque famille échouée réduit l'exposition et la mise maximales) :
gain max ≤ 100 000×, coût ≤ 5 000×, écart-type ≤ 60, CVaR par mise ≤ 700, CVaR absolue
≤ 50 000, probabilités de queue (P(≥ 5 000×) ≤ 0,05 … P(≥ 100 000×) ≤ 0,0005), ETL.
Le rapport de risque du SDK est exécuté à chaque génération (`run.py`) et ses résultats sont
recopiés dans le rapport mathématique.

**Autres attentes** : 100 000 à 1 000 000 de simulations par mode de machine à sous ; gain
maximal réellement atteignable (≈ plus fréquent que 1 sur 10 000 000) ; taux de tours gagnants
pas plus rare que 1 sur 50 ; pas de trous dans la distribution des gains.

**Exposition** : `gain max × mise max ≤ 50 000 000 $`. Avec 100 000×, la mise de base
maximale est donc 500 $ (si aucune famille de contrôles n'échoue).

## 4. RGS (serveur de jeu distant)

* Paramètres de lancement : `sessionID`, `rgs_url` (sans schéma), `lang`, `currency`,
  `device`, `social`, `demo`. Le front appelle toujours `https://{rgs_url}` — **jamais
  d'URL codée en dur**. Une `rgs_url` invalide doit produire une erreur de connexion ou
  d'authentification visible.
* Montants entiers en micro-unités : `1 000 000` = 1,00. Ils peuvent dépasser la précision
  des nombres JavaScript : notre client analyse le JSON avec des `bigint`.
* Points d'entrée utilisés : `POST /wallet/authenticate`, `/wallet/balance`, `/wallet/play`
  (`amount`, `mode`), `/wallet/end-round`, `/bet/event` (sauvegarde de progression,
  chaîne courte), `GET /bet/replay/{game}/{version}/{mode}/{event}` (sans session).
* `authenticate` fournit `minBet`, `maxBet`, `stepBet`, `defaultBetLevel`, `betLevels`, les
  modes (coût, mise max) et les drapeaux de juridiction. **Les niveaux de mise ne sont jamais
  codés en dur** ; un tour actif renvoyé par `authenticate` impose sa mise et doit être
  terminé (reprise).
* Ne pas appeler `/play` si le solde est insuffisant ; n'appeler `/end-round` **que pour un
  tour gagnant** (un tour à 0× est clos automatiquement).
* Les gains inférieurs au centime doivent être affichés avec la précision suffisante.
* Codes d'erreur traités : `ERR_IPB` (solde), `ERR_VAL` (montant/requête invalide),
  `ERR_GLE` (limites), `ERR_ATE`/session, 423 (pause), 429 (cadence), réseau, 404 (replay).
* Devises : symbole, nombre de décimales et position propres à chaque devise ; testées par les
  relecteurs avec USD, EUR, CAD, MXN, JPY, USDT, BTC et, en mode social, XSC et XGC (sans
  « $ »). Notre table couvre les devises de la page RGS.
* Langues : l'anglais est obligatoire ; toute autre valeur de `lang` non prise en charge doit
  retomber sur l'anglais sans texte corrompu. Le prototype fournit `en` et `fr`.

## 5. Front-end et interface

* Tient dans le cadre **sans défilement**, zoom par double tap désactivé, mobile et
  *popout* (petite fenêtre S/L) pris en charge sans déformation du plateau.
* Pas de chargeur/logo Stake Engine ; **toutes les ressources (images, polices) servies par
  le CDN Engine** : le build ne contient que des fichiers statiques, aucune requête externe
  (les polices sont embarquées dans le build).
* Règles accessibles depuis l'interface : toutes les règles, la table de paiement complète,
  les valeurs possibles des symboles spéciaux, le RTP et le gain maximal **par mode**, le
  coût de chaque mode, l'accès aux bonus et leurs redéclenchements, un guide des boutons et
  l'**avertissement général** (dysfonctionnement, connexion, reprise, RTP sur un grand
  nombre de parties, affichage illustratif, règlement selon le RGS).
* Interface : changement de mise, tous les niveaux de `authenticate` utilisables, solde
  visible, gain final visible et mis à jour par étapes, son désactivable, **barre d'espace =
  bouton de mise**, autoplay **avec confirmation** (jamais plusieurs mises en un clic),
  **confirmation obligatoire pour tout mode coûtant plus de 2×** (achats de fonction et BOOST
  à 3×), lisibilité conservée en mode rapide.
* Pas d'informations de jeu dans la console, pas d'erreurs réseau.

## 6. Mode social (stake.us)

* Activé par `social=true` (ou par le drapeau de juridiction). Anglais uniquement.
* Termes interdits partout où le joueur peut lire (boutons, règles, dialogues, erreurs,
  replay) : *bet, betting, buy, bought, purchase, wager, gamble, cash, money, credit,
  currency, deposit, withdraw, fund, paid, pay(s), payer, stake, rebet, cost of, total bet,
  bonus buy, win feature…* avec les remplacements proposés (*play, play amount, coins,
  balance, win, feature, instantly triggered…*).
* Les **noms de modes** ne doivent pas contenir ces termes et doivent être identiques dans le
  jeu, le replay et les fichiers mathématiques → nos modes s'appellent `breach`,
  `overclock`, `collapse`, jamais « buy… ». L'accès aux bonus s'appelle **FEATURE ACCESS**
  dans toutes les langues.

## 7. Replay

Obligatoire pour l'approbation. Paramètres `replay=true`, `game`, `version`, `mode`,
`event`, `rgs_url` ; optionnels `currency`, `amount`, `lang`, `social`, `device`.
Chargement automatique, bouton **PLAY**, aucune commande de mise, aucun appel authentifié,
animation complète, affichage du coût (multiplicateur et coût réel), du gain, bouton
**PLAY AGAIN**, message d'erreur si le chargement échoue (404 sans corps), pas de passage au
jeu normal, fonctionne en *popout S*. Les relecteurs demandent des identifiants d'événements
par mode : gain normal, gros gain, gain maximal, perte, déclenchement de bonus — le script
`math/nexus49/export_frontend.py` en extrait une sélection (`showcase`).

## 8. Processus d'approbation

* Une demande couvre une version front et une version math. Avant de soumettre : tuile 3:4
  (408 × 546) et visuel 16:9 (640 × 360) créés dans l'éditeur de Studio, versions publiées,
  tests critiques au vert, un modèle de niveaux de mise compatible.
* Trois relecteurs notent le jeu (total sur 9, publication à partir de 6). Causes fréquentes
  de refus : gameplay superficiel, **assets génériques générés par IA (polices standard,
  dégradés, icônes emoji, effets de bordure)**, style incohérent, absence de fonctions.
* Après publication, seules des corrections visuelles mineures sont permises : **la
  mathématique et les modes sont figés**.
* Stake Engine publie un prompt de revue automatique (« AI review ») à exécuter avant la
  soumission ; il reproduit les tests des relecteurs (bet levels réécrits, tour interrompu,
  solde nul, `rgs_url` invalide, 4 tailles d'écran).

## 9. Écarts entre le cahier des charges et la documentation (et décisions)

| # | Demande du cahier des charges | Ce qu'impose / permet la documentation | Décision |
|---|---|---|---|
| 1 | RTP « aussi proche que possible de 96,70 %, jamais au-dessus » | Bande 96,0–96,7 % ; Studio arrondit à 4 décimales | Cible exacte **96,699 %** calculée en fractions rationnelles puis vérifiée sur les poids entiers publiés. |
| 2 | Gain max 100 000× (repli 50 000×) | 100 000× est la limite non critique ; exposition ≤ 50 M$ | **100 000×** conservé : mise de base max 500 $. Le repli 50 000× (mise max 1 000 $) reste une option si l'opérateur le préfère (voir rapport). |
| 3 | « Bonus Buy » | « buy » interdit en mode social ; noms de modes identiques partout | Libellé **FEATURE ACCESS** et modes `breach`/`overclock`/`collapse` dans toutes les langues. |
| 4 | Collecte d'énergie, bonus progressifs | Jeux sans état | Toute progression vit **dans un seul tour** ; rien n'est reporté au tour suivant. |
| 5 | Caisses chiffrées avec choix du joueur | Résultat dicté uniquement par le RGS | Le contenu est déterminé par le tour publié ; le choix est **purement visuel**, les autres caisses restent « ENCRYPTED » (aucun faux lot affiché). Expliqué dans l'écran et dans les règles. |
| 6 | Mode démo local avec crédits fictifs | Le jeu ne doit jamais afficher de démo non sollicitée ; ressources uniquement statiques | Démo **réservée au build de développement** (`npm run build:demo`), bannière « fictional credits », exclue du build de production (vérifié par test). En production, une `rgs_url` absente ou invalide affiche une erreur. |
| 7 | Langues | Anglais obligatoire, repli anglais | Anglais + français ; le mode social force l'anglais. |
| 8 | Assets premium | Refus fréquents pour assets génériques/emoji | Pack d'illustrations produit d'après `ASSET_MANIFEST.md` et intégré (§ 15) ; contrôle qualité artistique humain à faire avant soumission. Les icônes de l'interface sont des SVG dessinés pour le jeu. |
| 9 | Publication | Soumise à revue humaine | Rien n'est considéré comme publié : la checklist de conformité (`06_CONFORMITE.md`) liste ce qui reste à faire et à faire valider. |

## 10. Points non documentés (non inventés)

* La documentation ne précise pas les dimensions exactes des fenêtres *popout S/L* ni des
  « quatre tailles d'écran » des relecteurs : nous testons un ensemble large
  (1920×1080 à 480×270, portrait et paysage).
* Aucun format de fichier de langue n'est imposé (la documentation suggère seulement un
  préfixe `sweeps_<lang>`) : nous utilisons un dictionnaire TypeScript par langue.
* La forme exacte de certaines réponses (ex. corps d'erreur selon le code HTTP) peut varier :
  le client se fonde sur le code d'erreur quand il existe et sinon sur le statut HTTP.
