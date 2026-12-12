#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${1:-4173}"
echo "Booting Pocket PDA Mark VI — Colossal (v6.0.0) on http://127.0.0.1:${PORT}"
echo "Offline 85-file vault served directly from ${DIR}/books"
cd "$DIR"
if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v npx >/dev/null 2>&1; then
  exec npx serve -s . -l "tcp://127.0.0.1:${PORT}"
else
  echo "Install python3 or Node.js to launch local HTTP server."
  exit 1
fi
