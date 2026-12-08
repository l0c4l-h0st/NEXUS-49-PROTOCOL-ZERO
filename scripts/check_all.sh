#!/usr/bin/env bash
# Every automated check of the project, without regenerating the math:
# Python tests, type checks, Vitest, both builds, Playwright (desktop + mobile).
# Needs scripts/setup_math.sh (for the Python venv) and `npm ci` in frontend/.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PY="$ROOT/math/.venv/bin/python"

echo "== Python tests"
(cd "$ROOT/math" && "$PY" -m pytest -q tests)

cd "$ROOT/frontend"
echo "== svelte-check"
npm run --silent check
echo "== Vitest"
npm test --silent
echo "== production build"
npm run --silent build
echo "== demo build"
npm run --silent build:demo
echo "== production bundle references no external host"
# Allowed: text inside library error messages (svelte.dev, pixijs.com) and the
# SVG/XML namespaces (w3.org). None of them is ever requested by the game.
if grep -rEoh "https?://[a-zA-Z0-9.-]+" dist | grep -vxE "https?://(svelte\.dev|www\.pixijs\.com|www\.w3\.org)" | sort -u | grep .; then
  echo "unexpected external URL in dist/" >&2
  exit 1
fi
echo "== Playwright"
npx playwright test
echo "All checks passed."
