#!/usr/bin/env bash
set -euo pipefail

echo "=== Universal Drawing Studio Cross-Platform Build ==="
echo "1. Running automated unit tests..."
npx --yes tsx --test src/engine/geometry.test.ts src/engine/history.test.ts src/engine/library.test.ts

echo "2. Building production web bundle (Vite + PWA)..."
npm run build

echo ""
echo "Web/PWA bundle built at ./dist"
echo "To package Desktop (Windows .exe/.portable or Ubuntu .AppImage/.deb):"
echo "  npx electron-builder --config electron-builder.json --win --linux"
echo ""
echo "To build Android APK / AAB via Capacitor:"
echo "  npx cap add android && npx cap sync android"
echo "  cd android && ./gradlew assembleRelease bundleRelease"
