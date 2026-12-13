# Universal Drawing Studio — Architecture Documentation

## 1. Local-First Shared Architecture
Universal Drawing Studio uses a single TypeScript + React + SVG/Canvas core shared across Web/PWA, Windows 10/11 & Ubuntu Linux (Electron), and Android smartphones/tablets (Capacitor):

```
src/
  types/studio.ts            # Unified UDSProject, CanvasObject, Layer, MeasurementUnit, GuideLine schema
  engine/
    geometry.ts              # Pure geometry, snapping, unit conversion (px/mm/cm/in), adaptive grid, alignment, connector routing
    history.ts               # Immutable Undo/Redo stack and ID-remapping object duplication
    libraryCatalog.ts        # 65+ CS, Electrical, Electronic, Cloud, Mind/Org, and STEM symbols
    templates.ts             # Starter ER, Op-Amp/RC Circuit, Network Topology, Star/Ring/Mesh, and Blank templates
    storage.ts               # Local-first autosave, schema normalization, crash recovery, recent projects, custom symbols
    exportImport.ts          # Vector SVG, high-DPI PNG/JPG/WebP, jsPDF export; pdfjs-dist & image/JSON import
  components/
    SymbolRenderer.tsx       # Declarative SVG vector engine for shapes, strokes, circuits, UML/ER, blur redaction, connectors
    CanvasWorkspace.tsx      # Infinite PointerEvent viewport (10%-1000% zoom, unit rulers, guides, dot/line grids, stylus)
    TopMenuBar.tsx           # Desktop studio menu bar, capture trigger & theme/PWA controls
    LeftToolbar.tsx          # Vertical tool rail, flyouts & resizable drag-and-drop symbol library
    RightInspector.tsx       # Resizable properties, math/text, electrical inspector, layer manager & canvas/unit config
    BottomStatusBar.tsx      # Unit-aware cursor coordinates, grid/snap/ruler toggles, zoom controls, offline status
    MobileStudioBar.tsx      # Dedicated Android/tablet touch header, thumb dock & slide-up sheets
    ScreenshotModal.tsx      # Screen/window capture, clipboard paste, file load & interactive region crop modal
    Modals.tsx               # Export, Template Gallery, Recent Projects & Shortcuts modals
electron/
  main.cjs                   # Desktop window, native menus, Ctrl+Alt+S global shortcut & desktopCapturer IPC
  preload.cjs                # Context-isolated udsDesktop bridge for native save & screen capture
```

## 2. Graphics, Ruler & Zoom Engine
- **Hybrid Vector SVG + Freehand Path Engine**: Vector shapes, UML/ER tables, IEEE electrical schematics, and redaction blur boxes remain crisp across **`10%` to `1000%`** cursor-centered zoom. Freehand strokes simplify dense pointer points while preserving stylus pressure metadata.
- **Adaptive Grid & Multi-Unit Rulers**: Supports `px`, `mm`, `cm`, and `in` (96 DPI reference) across dynamic horizontal/vertical rulers and status bar readouts. Grid spacing subdivides or coarsens cleanly with zoom level (`getAdaptiveGridStep`), supporting both `Line` and `Dot` grid styles with custom color.
- **Interactive Ruler Guides**: Clicking either ruler drops a canvas guide at the exact world coordinate; double-clicking any guide line removes it.
- **Transient vs. Committed State**: Dragging, resizing, rotating, and erasing update a transient render array at 60fps and commit a single immutable snapshot to `HistoryState` on pointer release.

## 3. Screenshot Capture & Annotation Pipeline
- **Desktop (Electron)**: `CommandOrControl+Alt+S` registers system-wide via `globalShortcut`. On trigger, `main.cjs` hides the studio window (`220ms` compositor settle), captures the HiDPI primary display via `desktopCapturer`, restores/focuses the window, and sends the PNG frame to `ScreenshotModal`. On Ubuntu Wayland, `getDisplayMedia` / `xdg-desktop-portal` or OS screenshot + clipboard paste (`Ctrl+V`) provides seamless fallback.
- **Web / PWA**: `ScreenshotModal` supports `navigator.mediaDevices.getDisplayMedia`, clipboard paste (`Ctrl+V`), and image file loading with interactive drag-to-crop region selection, then inserts onto a dedicated `"Screenshot Capture"` layer ready for arrows, text, highlights, crop, and blur redaction.
