#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

npm run build
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets/www
cp -r dist/. android/app/src/main/assets/www/

cd android
./gradlew assembleDebug
echo "APK ready at: $ROOT_DIR/android/app/build/outputs/apk/debug/app-debug.apk"

cd "$ROOT_DIR"
node scripts/sync-all-drops.mjs
