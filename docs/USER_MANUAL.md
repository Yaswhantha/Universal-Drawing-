# Universal Drawing Studio (UDS) — User Manual

## Workspace Overview
- **Top Menu Bar**: Create blank projects, open diagram/circuit templates, browse local projects, undo/redo, copy/paste/duplicate/group, import files, export high-res drawings, switch Light/Dark themes, and choose custom accent colors.
- **Left Drawing Rail & Library Drawer**:
  - **Select (`V`)**: Click, Shift+Click multi-select, marquee drag-select, move, resize (8 handles), rotate, or double-click any object to edit text inline.
  - **Hand (`H` or `Space+Drag`)**: Pan across the infinite canvas.
  - **Basic Shapes**: Rectangle, Rounded Rect, Square, Circle, Ellipse, Triangle, Polygon, Star, Line, Arrow, Double Arrow, Curved Line, Arc, Freeform Polygon, and Bezier Curve.
  - **Brushes & Freehand**: Pencil, Pen, Brush, Marker, Highlighter, Calligraphy Pen, Airbrush, and Eraser with adjustable size, opacity, color, and stylus pressure support.
  - **Text & Math (`T`)**: Insert editable text boxes with font family, size, bold/italic/underline, alignment, background, bullet lists, and one-click mathematical symbol insertion.
  - **Connector (`L`) & Electrical Wire (`W`)**: Hover near any shape or component to snap to connection ports. Configure straight, orthogonal (Manhattan), or curved routing, arrowheads, and Crow's Foot ER notations.
  - **Crop (`C`)**: Drag a region on canvas to crop objects and set artboard bounds.
  - **Diagram & Component Libraries**: Search and click-to-place or drag-and-drop components across ER/Database, UML, Computer Networks, Flowcharts/Algorithms, Electrical, Electronics/ICs/Logic Gates, Cloud Architecture, Mind Maps/Org/BPMN, STEM, and your Custom Shape Library.
- **Right Inspector**: Edit object transform, fill/gradient, stroke/border style, shadow, electrical parameters (`RefDes`, `Value`, `Voltage`, `Current`), UML/ER fields, layer visibility/locking/ordering, and canvas grid/background presets.
- **Mobile & Tablet Touch Interface**:
  - Use one finger to draw, select, or move objects.
  - Use two fingers to pinch-zoom and pan smoothly.
  - Access Draw, Shapes, Library, and Inspect tools from the ergonomic bottom thumb dock and slide-up bottom sheets.

## Import & Export Formats
- **Import** (via Import button or drag-and-drop onto canvas): `PNG`, `JPG`, `JPEG`, `WebP`, `SVG`, `PDF` (renders pages onto canvas), and `.uds.json` project files.
- **Export**: `PNG`, `JPG`, `WebP`, `SVG` (vector), `PDF` (via `jspdf`), `.uds.json` editable project files, plus **Print** (`Ctrl+P` / Print button) with support for 1x/2x/3x scale, transparent backgrounds, and selected-objects-only export.
