#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
python3 -m http.server 4173 --directory "$ROOT/app" >/dev/null 2>&1 &
SERVER_PID=$!
trap "kill $SERVER_PID 2>/dev/null || true" EXIT
sleep 1
open -na "Google Chrome" --args --app="http://127.0.0.1:4173/" --user-data-dir="$ROOT/portable-profile" || open "http://127.0.0.1:4173/"
wait $SERVER_PID
