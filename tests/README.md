# Tests

Les suites de tests vivent à côté du code qu'elles vérifient. Ce dossier en est l'index.

| Suite | Emplacement | Commande |
|---|---|---|
| Python (règles, moteur, fichiers publiés) | `math/tests/` | `math/.venv/bin/python -m pytest math/tests` |
| Vitest (client RGS, montants, i18n, grille, démo, caisses) | `frontend/src/**/*.test.ts` | `cd frontend && npm test` |
| Playwright (démo, production contre un RGS simulé, mobile, tailles d'écran) | `frontend/e2e/` | `cd frontend && npm run build && npm run build:demo && npm run e2e` |
| Vérification de chaque livre publié | `math/nexus49/verify_books.py` | lancé par `scripts/run_math.sh` |
| Tests RGS du Math SDK officiel | dans le SDK | lancés par `math/nexus49/run.py` |

Tout lancer : `scripts/check_all.sh`. Correspondance entre exigences Stake Engine et tests :
`documentation/06_CONFORMITE.md`.
