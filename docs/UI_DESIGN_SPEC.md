# Universal Drawing Studio — UI & UX Design Specification

## 1. Visual System & Themes
- **Typography**: `Plus Jakarta Sans` (display headings & UI headers), `DM Sans` (controls & inspector forms), `JetBrains Mono` (`tabular-nums` coordinates, zoom readouts, electrical values, UML/ER fields).
- **Modes & Accents**: Full Light Mode (`#f8fafc` / `#ffffff`) and Dark Mode (`#020617` / `#0f172a`) with 4 selectable accent themes (`Precision Cobalt`, `Blueprint Cyan`, `Lab Emerald`, `Amber Drafting`) driven by CSS custom properties (`--uds-accent`).
- **Canvas Surfaces**: `White`, `Paper`, `Blueprint (#0c2340)`, `Dark Slate`, `Transparent Checker`, and `Custom Color`.

## 2. Desktop Studio Layout (`>= 1024px`)
1. **TopMenuBar (`48px`)**: Brand wordmark, inline editable project name, `New`, `Templates`, `Projects`, `Save`, Undo/Redo, Copy/Paste/Duplicate/Group/Ungroup/Delete, `Capture (Ctrl+Alt+S)`, `Import`, `Export`, `Print`, Theme & Help.
2. **LeftToolbar (`48px` rail + resizable `210px–420px` Library Drawer)**: Select (`V`), Pan (`H`), Shapes flyout, Brushes flyout, Text (`T`), Connector (`L`), Wire (`W`), Crop (`C`), Blur Redact (`B`), and searchable Symbol Library drawer with category tabs.
3. **Central CanvasWorkspace**: Dynamic top/left unit rulers (`px`, `mm`, `cm`, `in`) with click-to-place guides, adaptive line/dot grids, smart alignment guides, snap ports, and inline double-click text editing.
4. **RightInspector (resizable `250px–440px`)**: Three tabs — `Properties` (Arrange/Align, Transform, Fill/Gradient/Shadow, Connector/Crow's Foot, Electrical RefDes/Value/V/I, UML/ER attributes, Text & Math symbols), `Layers` (Add, Reorder, Visibility, Lock), and `Canvas` (Backgrounds, Grid Style/Color/Spacing, Measurement Units, Guides).
5. **BottomStatusBar (`32px`)**: Live unit-formatted `X/Y` cursor coordinates, active tool, object/selection count, Grid/Snap/Ruler quick toggles, `10%–1000%` zoom controls, and Fit to Screen.

## 3. Mobile & Android Touch Layout (`< 768px`)
- Compact top header (`48px`) with Menu drawer trigger, project title, Undo, Redo, and primary `Export` button.
- Fixed bottom thumb-zone navigation dock (`64px`) with `Select`, `Draw` (including Blur Region), `Shapes`, `Library`, and `Inspect` slide-up sheets (`>= 44px` touch targets, zero horizontal overflow).
- Two-finger pinch-to-zoom (`10%–1000%`) and drag panning on the touch canvas.
