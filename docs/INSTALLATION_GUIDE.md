# Universal Drawing Studio (UDS) — Installation & Packaging Guide

## 1. Prerequisites
- **Node.js 20+** and **npm 10+**
- For Windows & Ubuntu native desktop builds: `electron` and `electron-builder`
- For Android native builds: Android Studio / Android SDK 34+ (`JAVA_HOME` + `ANDROID_HOME`) and `@capacitor/cli` + `@capacitor/android`

---

## 2. Running Locally (Web / Progressive Web App)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. Because UDS includes a Workbox Service Worker and Web App Manifest (`vite-plugin-pwa`), you can install it directly as a standalone offline desktop or Android app from Chrome/Edge ("Install App").

---

## 3. Windows 10 & Windows 11 Build (`.exe` Installer & Portable)
1. Build the production web bundle:
   ```bash
   npm run build
   ```
2. Install Electron builder dependencies (if not installed globally):
   ```bash
   npm install -D electron electron-builder
   ```
3. Generate Windows NSIS installer and Portable `.exe`:
   ```bash
   npx electron-builder --config electron-builder.json --win
   ```
   Outputs in `release/`:
   - `Universal Drawing Studio Setup x.x.x.exe` (NSIS installer with Desktop & Start Menu shortcuts)
   - `Universal Drawing Studio x.x.x.exe` (Portable standalone executable)

---

## 4. Ubuntu Linux Build (`.AppImage` & `.deb` for Ubuntu 22.04+)
1. Build the production web bundle:
   ```bash
   npm run build
   ```
2. Package `.AppImage` and `.deb` (including `.desktop` launcher entry):
   ```bash
   npx electron-builder --config electron-builder.json --linux
   ```
   Outputs in `release/`:
   - `Universal Drawing Studio-x.x.x.AppImage` (`chmod +x` and run directly)
   - `universal-drawing-studio_x.x.x_amd64.deb` (`sudo dpkg -i universal-drawing-studio_x.x.x_amd64.deb`)

---

## 5. Android Smartphone & Tablet Build (`.apk` & `.aab`)
### Option A: Native Android APK / AAB via Capacitor
1. Build the web assets:
   ```bash
   npm run build
   ```
2. Initialize and sync Capacitor Android project:
   ```bash
   npm install @capacitor/core && npm install -D @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
3. Build release APK & Play Store AAB:
   ```bash
   cd android
   ./gradlew assembleRelease   # APK -> android/app/build/outputs/apk/release/
   ./gradlew bundleRelease     # AAB -> android/app/build/outputs/bundle/release/
   ```

### Option B: Instant Installable PWA on Android
Open the hosted UDS URL in Chrome on Android and tap **Install App** in the top bar (or Chrome menu -> *Add to Home screen*) for full offline local-first drawing.
