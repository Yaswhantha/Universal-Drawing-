# Universal Drawing Studio V5 — Architecture, Changelog & Build Guide

Universal Drawing Studio (UDS) V5 expands V1–V4 into a modular drawing, graphic design, image editing, vector illustration, diagramming, CAD, and AI-assisted design studio while preserving backwards compatibility with `.uds.json` projects, local IndexedDB/file autosave backups, Google Drive backup, and interactive image cropping.

---

## 1. V5 Application Modules

Switch seamlessly between modules from the top `ModuleSwitcherBar` (or the mobile navigation sheet) without losing active layers, objects, or canvas state:

1. **Drawing Studio** (`drawing`) — Select, Multi-select, Rectangular/Elliptical/Freeform/Lasso/Magic selection, Bezier & Freeform curves, Pencil, Brush, Airbrush, Marker, Highlighter, Calligraphy, Pixel Brush, Smudge, Blur Brush, Gradient Brush, Eraser, Flood Fill, and Custom Brush presets saved locally.
2. **Graphic Design Studio** (`design`) — Multi-artboard management, Canva-style basic/badge/callout/speech-bubble/ribbon/line shapes, Boolean operations (`union`, `subtract`, `intersect`, `exclude`, `combine`), Skew X/Y transforms, rich Typography controls (font weight, letter spacing, line height, vertical text, curved text-on-path, text outline, shadow, gradient fill, Convert Text to Path), and Focus Canvas fullscreen mode.
3. **Image Editing Studio** (`image_edit`) — Non-destructive live filters (`brightness`, `contrast`, `saturation`, `hue`, `exposure`, `temperature`, `shadows`, `highlights`, `sharpen`, `blur`, `pixelate`, `vignette`), preset filters (`grayscale`, `sepia`, `vivid`, `cool`, `warm`, `noir`, `invert`), vector shape masks (`circle`, `rounded`, `diamond`, `hexagon`, `star`), gradient overlays, corner-sampled Background Removal (`Remove BG`), Pixel Resize, Rotate +90° Pixels, Perspective Tilt Warp, Interactive Crop (`CropToolbar`), and Bake to Transparent PNG.
4. **Vector Design Studio** (`vector`) — Dedicated vector anchor & path editing (`editPath`, `addAnchor`, `removeAnchor`, `convertAnchor`), Convert Shape/Text to Path, Toggle Open/Closed Path, Outline Stroke, Join Paths, Compound Paths, and Boolean Path Operations.
5. **Diagrams & Flowcharts** (`diagrams`) — Orthogonal/curved connectors with smart port snapping, auto-layout (`row`, `column`, `tree`), Crow's Foot ER notation, IEEE electrical schematics, UML, network topologies, and flowcharts.
6. **CAD & Technical Drawing** (`cad`) — Precision CAD drawing tools (`cadLine`, `cadDimension`, `cadAngle`, `cadCircle`, `cadArc`), live unit/angle HUD callouts (`in`, `mm`, `cm`, `px`), configurable CAD scale ratio, object-to-object snapping, canvas rotation, and two-way **AutoCAD DXF** import & export (`.dxf`).
7. **AI Design Assistant** (`ai_assistant`) — Docked assistant panel (`AIAssistantPanel`) with prompt improvement, structured studio prompt breakdown, prompt history & favorites, direct one-click execution onto the active canvas, and strict domain enforcement.
8. **Templates & Assets Library** (`templates`) — Built-in project templates plus Custom Symbol and Custom Brush libraries.
9. **Project Manager** (`projects`) — Searchable project library, custom folder organization, starred favorites, project duplication, version history snapshots (`createProjectSnapshot`), and local/disk autosave restoration.
10. **Export & Publishing Studio** (`export`) — Unified `ExportStudioModal` with live raster previews across static & CAD/print formats (`PNG`, `JPG`, `JPEG`, `WebP`, `SVG`, `PDF / Print`, `AutoCAD DXF`, `.uds.json`), configurable DPI, resize dimensions, quality/compression, and color profile metadata.

---

## 2. Desktop Workspace, Defaults, Visibility, Color & Layers

- **Desktop Menu Bar (`DesktopMenuBar`)**: Full `File`, `Edit`, `View`, `Object`, `Image`, `Layer`, `Tools`, and `Help` menus, backed by modals for `DocumentPropertiesModal`, `FindObjectModal`, `PreferencesAndShortcutsModal`, and `TutorialsAndAboutModal`.
- **Clean Startup Defaults**: New workspaces and templates default to **Grid OFF** (`gridEnabled: false`), **Rulers OFF** (`rulersEnabled: false`), and **Inches (`in`)** at **96 DPI**. Switching display units (`in`, `mm`, `cm`, `px`) converts ruler/HUD/status-bar readouts without altering object or canvas pixel dimensions unless explicitly applied in Document Properties.
- **8 Independent Canvas Visibility Controls**: Toggle **Grid**, **Rulers**, **Guides**, **Smart Guides**, **Selection Boundaries**, **Object Outlines** (`showObjectOutlines`), **Layer Boundaries** (`showLayerBoundaries`), and **Canvas Background** (`showCanvasBackground`) independently. All non-artwork UI overlays carry `data-ui-overlay="true"` and are excluded from raster, SVG, PDF, and DXF exports.
- **Professional Color Panel (`ColorPanel`)**: Supports Fill/Stroke/Brush targets, interactive SV spectrum + hue/alpha sliders, `RGB`, `HSL`, `HSV`, and `CMYK` numeric editors, Hex input, color harmony generators, Saved Swatches, and Custom Color Palettes.
- **Layer Management**: Multi-select layers, blend modes (`normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`, `color-dodge`, `color-burn`, `hard-light`, `soft-light`, `difference`, `exclusion`), layer color tags, Duplicate Layer, Group Layers, Merge Selected Layers, Merge Visible Layers, and Flatten Layers.

---

## 3. AI Design Assistant Security & Domain Guardrails

- **No Frontend API Keys**: The React frontend (`src/components/AIAssistantPanel.tsx` and `src/engine/aiAssistant.ts`) never stores or exposes cloud API keys, never renders `<input type="password">` API key fields, and never transmits secrets from the browser.
- **Server-Side Proxy Routes (`server.ts`)**:
  - `GET /api/ai/status`: Reports configured server capabilities (`builtin`, `gemini` via server `process.env.GEMINI_API_KEY`, `openai`, `claude`, `openrouter`, and optional local `ollama` / `lmstudio` endpoints).
  - `POST /api/ai/test`: Verifies connectivity against the selected provider.
  - `POST /api/ai/generate`: Enforces domain guardrails on the server, constructs structured design operations (`addShape`, `addText`, `addSymbol`, `addConnector`, `updateSelected`, `alignSelected`, `arrangeLayers`, `setBackground`), and returns an executable `AIDesignPlan`.
- **Strict Design Domain Scope**: Off-topic prompts outside drawing, graphic design, image editing, vector design, diagrams, CAD, and studio features are rejected both client-side and server-side with the exact refusal notice:
  > *"I am the Universal Drawing Studio AI Assistant. I only support drawing, graphic design, image editing, vector design, diagrams, CAD, and features available in this application."*

---

## 4. Development, Testing & Cross-Platform Packaging

### Prerequisites
- Node.js 20+ (with `npm` or `npx`)

### Environment Variables (`.env.example`)
- `GEMINI_API_KEY`: Server-side Gemini API key used by `server.ts` `/api/ai/generate` (optional; the Built-in Offline Studio Planner and local endpoints work without any cloud key).
- `APP_URL`: Base URL for hosted OAuth / app links.

### Running & Verifying Locally
```bash
# Start full-stack Vite + Express development server on port 3000
npm run dev

# Type-check codebase
npm run lint

# Run pure engine unit tests
npx --yes tsx --test src/engine/*.test.ts

# Build production web bundle (dist/)
npm run build

# Start production Express server on port 3000
npm start
```

### Desktop Packaging (Windows 10/11 & Ubuntu Linux via Electron)
Configuration lives in `electron/main.cjs`, `electron/preload.cjs`, and `electron-builder.json` (`appId: com.universaldrawingstudio.app`, `webDir/output: dist` -> `release/`).

- **Windows 10/11** (NSIS installer `x64`/`arm64` & Portable `x64`, `public/icon.ico`):
  ```bash
  npm run build
  npx electron-builder --config electron-builder.json --win
  ```
- **Ubuntu Linux** (`AppImage` & `.deb`, `public/pwa-512x512.png`):
  ```bash
  npm run build
  npx electron-builder --config electron-builder.json --linux
  ```
- Desktop Electron IPC provides native save dialogs (`uds:save-native-file`), autosave linked backup path selection (`uds:pick-backup-file`, `uds:write-native-file-path`), and HiDPI screen capture (`uds:capture-screen`, global shortcut `CommandOrControl+Alt+S`).

### Mobile Packaging (Android via Capacitor)
Configuration lives in `capacitor.config.json` (`webDir: "dist"`):
```bash
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleRelease bundleRelease
```
