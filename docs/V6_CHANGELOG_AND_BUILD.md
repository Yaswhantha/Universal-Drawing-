# Universal Drawing Studio V6.0 — Changelog & Windows Desktop Build Guide

## 1. Summary of V6.0 Upgrades

Universal Drawing Studio V6.0 expands V5.2 into a unified 12-module design, vector, image-editing, layout, and CAD drafting platform built on shared document, layer, object, undo/redo, and SVG/canvas rendering engines (with no animation studio, timeline, or keyframes).

### A. V6.0 Workspace Modules (`ModuleSwitcherBar`)
1. **Drawing Studio** (`drawing`) — Freehand brushes, eraser, Canva-style shapes, smart alignment, and layer blending.
2. **Vector Studio** (`vector`) — Bezier pen, node editing, anchor handle breaking, path splitting/erasing, stroke expansion, compound paths, and duplicate-along-path.
3. **Graphic Design Studio** (`graphic_design`) — Print/social presets (`A4 Event Flyer`, `Modern Business Card`, `16:9 Social Banner`), gradients, masks, and typography.
4. **Image Editing Studio** (`image_editing`) — Non-destructive pixel adjustments, background removal, blur/redact regions, and true image/object cropping.
5. **Custom Shape Studio** (`custom_shape`) — Live vector anchor pad, mirror/symmetry tools, boolean ops, and reusable custom shape library.
6. **CAD & Technical Drawing** (`cad`) — Interactive CAD Command Bar (`LINE`, `PLINE`, `CIRCLE`, `ARC`, `ELLIPSE`, `RECTANGLE`, `MOVE`, `ROTATE`, `SCALE`, `MIRROR`, `OFFSET`, `ARRAY`, `DISTANCE`, `AREA`, `HELP`), 12 OSnap modes, Ortho (`F8`), Polar Tracking (`F10`), Dynamic Input (`DYN`), Blocks/XRefs, associative dimensions, and geometric constraint solving.
7. **Diagram Studio** (`diagram`) — 65+ CS, UML, ER, Electrical, Electronics, Cloud, and STEM symbols with dynamic orthogonal/curved connectors.
8. **AI Design Assistant** (`ai_assistant`) — Server-proxied Gemini generation of editable diagrams, layouts, and custom vector plans (never touching user API keys client-side).
9. **Document & Layout Studio** (`document_layout`) — Multi-page documents (`A4`, `Letter`, `Legal`, `Tabloid`, `A3`, custom), portrait/landscape orientation, margin/bleed/column guides, headers/footers, canvas print preview overlay, and multi-page PDF export.
10. **Templates & Asset Library** (`templates`) — Categorized starter projects across diagrams, circuits, CAD brackets, and print/social layouts.
11. **Project Manager** (`projects`) — Local `.uds.json` projects, autosave snapshots, archiving/unarchiving, duplication, and optional Google Drive backup.
12. **Export & Publishing Center** (`export`) — SVG, PNG, JPG, PDF (including multi-page PDF), JSON, and DXF export with live compatibility diagnostics (`supportedCount`, `approximatedCount`, warnings).

### B. Startup & Canvas Defaults
- **Grid**: OFF by default (`gridEnabled: false`)
- **Rulers**: OFF by default (`rulersEnabled: false`)
- **Guides**: OFF by default (`guidesEnabled: false`)
- **Default Unit & DPI**: Inches (`'in'`) at `96 DPI`, supporting accurate live conversion across `in`, `ft`, `m`, `px`, `pt`, `mm`, and `cm` without mutating object geometry.
- **UI Overlay Isolation**: Canvas UI overlays (artboard labels, print margins/bleed preview, crop rectangles, node handles, selection bounding boxes) carry `data-ui-overlay="true"` so exports capture artwork cleanly.

### C. Preserved V4 / V5.2 Fixes, CAD Dimension Engine & Responsive Polish
- **Bug 1 (Responsive Header, Inspector & Brand Visibility)**: `BrandLogo` remains visible and unstretched at all desktop, compact (`900px`), and mobile widths, paired with adaptive `"Universal Drawing Studio"` / `"UDS"` brand text and compact overflow menus. `BottomStatusBar` wraps cleanly onto a single crisp horizontal line at compact desktop widths (`>= 768px`), and `RightInspector` layer cards wrap cleanly into two sub-rows at `244px` compact inspector width with zero clipping.
- **Bug 2 (True Crop Tool)**: Crop mode previews the crop bounds (`uds-crop-rect`), clips/adjusts image and vector object bounds on apply (`cropObjectsToRect` / raster crop), and closes cleanly with full Undo/Redo support.
- **CAD Associative Dimensions & Broken Association Repair**:
  - Interactive CAD dimension drawing in `CanvasWorkspace` now captures OSnap object/anchor targets (`refObjectId`, `refObjectId2`, `refAnchor`, `refAnchor2`) and applies active `cadDimStyle` settings.
  - `cadEngine.ts` adds `isCadDimensionObject`, `reattachCadDimensionToObject`, and `detachCadDimensionToStatic` so broken (`DETACHED`) dimensions caused by deleting referenced geometry can be inspected, re-attached to another target object, or converted into static dimensions cleanly.
  - `RightInspector` adds the **CAD Dimension & Associative Reference** panel (`uds-cad-dimension-panel`) with live `Measured` readout, `DETACHED` warning banner + target picker + `Re-attach` / `Convert to Static Dimension`, custom `Text Override` + `Reset Measured`, `Offset`, `Lock Pos`, `Number Format`, `Arrow Style`, `Precision`, `Text Position`, and one-click `+ Width` / `+ Height` / `+ Radius` associative dimension buttons on selected objects.
  - `App.tsx` adds `.dxf` XRef parsing/mounting (`importDxfToObjects` into locked `xrefId` groups), inline CAD Block rename/delete, XRef opacity slider, and automatic `select` tool restoration after command/dimension creation.
  - `RightInspector` Layers tab includes per-layer `CAD Line` style (`Solid` / `Dash` / `Dot`) wrapped cleanly inside compact inspector cards.
- **Command Palette (`Ctrl+Shift+P` / `Ctrl+K`)**: Instant fuzzy launcher across modules, CAD commands, view toggles, layout tools, and export actions.

### D. Key Files Modified in V6.0 Repair & Upgrade
- `src/engine/cadEngine.ts` & `src/engine/cadEngine.test.ts`
- `src/components/CanvasWorkspace.tsx`
- `src/components/RightInspector.tsx`
- `src/App.tsx`
- `docs/V6_CHANGELOG_AND_BUILD.md` & `docs/TESTING_REPORT.md`

---

## 2. Windows Desktop Packaging (`electron-builder`)

> **Environment Note:** This project was built and verified inside a Linux container that does not have `electron-builder`, `wine`, or `makensis` installed. A native Windows `.exe` installer was **not** compiled in this sandbox; run the commands below on a Windows 10/11 machine (or Windows GitHub Actions runner) to generate the `.exe` installer and portable executable.

### Prerequisites on Windows
1. **Node.js 20+ LTS** (`node -v`) and npm (`npm -v`)
2. **Electron + Electron Builder** installed locally or via `npx`:
   ```powershell
   npm install
   npm install -D electron electron-builder
   ```
3. Verify `electron/main.cjs`, `electron/preload.cjs`, `electron-builder.json`, and `public/icon.ico` exist in the workspace root.

### Build Steps for Windows `.exe` (NSIS Installer & Portable)
1. Build the production web bundle (`dist/`):
   ```powershell
   npm run build
   ```
2. Package the Windows `x64` / `arm64` NSIS installer and `x64` portable binary using `electron-builder.json`:
   ```powershell
   npx electron-builder --win --config electron-builder.json
   ```
3. Output artifacts will be written to `release/`:
   - `Universal Drawing Studio Setup <version>.exe` (NSIS installer)
   - `Universal Drawing Studio <version>.exe` (Portable x64 executable)
