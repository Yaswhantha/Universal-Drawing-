# Universal Drawing Studio — Development Plan

## Phase 1: Core Architecture & Schema
- Define unified `UDSProject`, `CanvasObject`, `Layer`, `CanvasSettings`, and `SymbolDefinition` TypeScript types.
- Implement immutable `HistoryState` (Undo/Redo) and pure `geometry.ts` transforms, snapping, unit conversion (`px`, `mm`, `cm`, `in`), adaptive grid calculations, alignment, distribution, Z-order, and orthogonal/curved connector routing.

## Phase 2: Infinite Canvas, Rulers & Tooling
- Build SVG + PointerEvent `CanvasWorkspace` supporting mouse, stylus pressure, and two-finger touch pan/zoom across `10%–1000%`.
- Implement horizontal/vertical rulers, clickable ruler guides, line/dot grid styles, smart alignment guides, 15 basic shapes/curves, 8 brushes/eraser, rich text + math symbols, and sensitive-region blur redaction (`B`).

## Phase 3: Computer Science & Electrical Engineering Libraries
- Build searchable, drag-and-drop `SYMBOL_CATALOG` (65+ symbols) covering ER/Chen/Crow's Foot, UML, Computer Networks (including Star/Ring/Mesh/LAN/WAN topologies), Flowcharts/Algorithms, Electrical Basics, Electronics/ICs, Cloud Architecture, Mind/Org/BPMN, STEM, and Custom Saved Shapes.

## Phase 4: Workspace, Resizable Panels & Mobile Touch Experience
- Deliver adaptive workspace: TopMenuBar, LeftToolbar rail + resizable Library drawer, resizable RightInspector (Properties / Layers / Canvas), BottomStatusBar, Light/Dark modes, 4 custom accent themes, and dedicated Android/tablet `MobileStudioBar` with thumb-zone dock and slide-up sheets.

## Phase 5: Screenshot Capture & Annotation Workflow
- Build `ScreenshotModal` supporting Electron `desktopCapturer` (`Ctrl+Alt+S`), browser `getDisplayMedia`, clipboard paste, image upload, interactive drag-to-crop region preview, and automatic import onto `"Screenshot Capture"` layer.

## Phase 6: File I/O, Export & Offline Storage
- Implement `localStorage` autosave, crash recovery banner, recent project manager, and multi-format Import/Export (`PNG`, `JPG`, `WebP`, `SVG`, `PDF` via `jsPDF` & `pdfjs-dist`, `.uds.json`, Print).

## Phase 7: Cross-Platform Packaging & PWA
- Configure `vite-plugin-pwa` offline service worker + manifest icons, Electron packaging (`electron-builder.json` for Windows NSIS/Portable and Ubuntu AppImage/deb), and Capacitor Android configuration (`capacitor.config.json`).

## Phase 8: Verification & Documentation
- Validate via automated `node:test` suites, `tsc --noEmit`, Vite production build, and headless Chromium Playwright verification across desktop (`1440x900`) and mobile (`390x844`) viewports.
