#!/usr/bin/env bash
# Full NEXUS 49 math pipeline, in order:
#   1. run.py            simulate books with the Math SDK, weight the lookup tables
#                        (balance.py), write configs and run the SDK's RGS checks
#   2. verify_books.py   replay every published book independently
#   3. export_frontend.py  shared/game-data.json + local-demo book packs
#   4. report.py         documentation/04_RAPPORT_MATHEMATIQUE.md + simulations/*.json
#   5. pytest            Python tests, including checks on the published files
#
# Arguments are passed to run.py, e.g.:
#   scripts/run_math.sh                       # 100,000 books per mode
#   scripts/run_math.sh --sims 1000000        # release candidate
#   scripts/run_math.sh --skip-sims           # re-weight and re-check existing books
# Run scripts/setup_math.sh once before.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK_DIR="$ROOT/math/.sdk/math-sdk"
PY="$ROOT/math/.venv/bin/python"
GAME="$ROOT/math/nexus49"

if [ ! -x "$PY" ] || [ ! -e "$SDK_DIR/games/nexus49" ]; then
  echo "Math SDK not installed: run scripts/setup_math.sh first" >&2
  exit 1
fi

echo "== 1/5 simulate and weight (run.py $*)"
(cd "$SDK_DIR" && "$PY" games/nexus49/run.py "$@")
echo "== 2/5 verify every published book"
(cd "$GAME" && "$PY" verify_books.py)
echo "== 3/5 export front-end data"
(cd "$GAME" && "$PY" export_frontend.py)
echo "== 4/5 write the math report"
(cd "$GAME" && "$PY" report.py)
echo "== 5/5 Python tests"
(cd "$ROOT/math" && "$PY" -m pytest -q tests)
echo "Math pipeline complete. Publication files: $GAME/library/publish_files"
