#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PORT=4173
python3 -m http.server "$PORT" --directory "$ROOT/app" >/dev/null 2>&1 &
SERVER_PID=$!
trap "kill $SERVER_PID 2>/dev/null || true" EXIT
sleep 1
URL="http://127.0.0.1:$PORT/"
if command -v google-chrome >/dev/null 2>&1; then
  google-chrome --app="$URL" --user-data-dir="$ROOT/portable-profile"
elif command -v chromium >/dev/null 2>&1; then
  chromium --app="$URL" --user-data-dir="$ROOT/portable-profile"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" && wait $SERVER_PID
else
  echo "Pocket PDA Station running offline at $URL (Press Ctrl+C to stop)"
  wait $SERVER_PID
fi
