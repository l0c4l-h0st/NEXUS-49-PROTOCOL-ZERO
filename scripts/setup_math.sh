#!/usr/bin/env bash
# Installs the official Stake Engine Math SDK at a pinned commit and links the
# NEXUS 49 game folder into the SDK's games/ directory (the SDK resolves all
# game paths relative to its own games/ folder).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK_DIR="$ROOT/math/.sdk/math-sdk"
SDK_URL="https://github.com/StakeEngine/math-sdk"
SDK_COMMIT="${SDK_COMMIT:-141b4e89065ac4400769709a919259a923430c4d}"
VENV="$ROOT/math/.venv"
PY="${PYTHON:-python3}"

if [ ! -d "$SDK_DIR/.git" ]; then
  mkdir -p "$(dirname "$SDK_DIR")"
  git clone --filter=blob:none "$SDK_URL" "$SDK_DIR"
fi
git -C "$SDK_DIR" fetch --depth 1 origin "$SDK_COMMIT" 2>/dev/null || true
git -C "$SDK_DIR" checkout --quiet "$SDK_COMMIT"

if [ ! -x "$VENV/bin/python" ]; then
  "$PY" -m venv "$VENV"
fi
"$VENV/bin/python" -m pip install --quiet --upgrade pip
# SDK requirements without its self-referencing git line, plus ours.
grep -v '^-e ' "$SDK_DIR/requirements.txt" > "$ROOT/math/.sdk/requirements.sdk.txt"
"$VENV/bin/python" -m pip install --quiet -r "$ROOT/math/.sdk/requirements.sdk.txt"
"$VENV/bin/python" -m pip install --quiet -r "$ROOT/math/requirements.txt"
"$VENV/bin/python" -m pip install --quiet -e "$SDK_DIR"

ln -sfn "$ROOT/math/nexus49" "$SDK_DIR/games/nexus49"
echo "Math SDK ready at $SDK_DIR (commit $SDK_COMMIT)"
echo "Python: $VENV/bin/python"
