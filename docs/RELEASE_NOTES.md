# Universal Drawing Studio — Release Notes

## v1.1.0 — Precision CAD, Capture & Topology Release
- **Intelligent Zoom (`10%–1000%`) & Adaptive Grid**: Expanded cursor-centered wheel and pinch zoom range with dynamic grid subdivision/coarsening.
- **Measurement Units & Ruler Guides**: Added `px`, `mm`, `cm`, and `in` unit switching across dynamic X/Y rulers and status bar readouts, plus click-on-ruler guide creation and double-click guide removal.
- **Line & Dot Grids + Custom Grid Color**: Switchable `Line` and `Dot` grids with custom color picker in Canvas settings.
- **Resizable Studio Panels**: Added pointer-drag vertical splitters for both the Left Library Drawer and Right Inspector Panel.
- **Screenshot Capture (`Ctrl+Alt+S`) & Region Crop**: Added `ScreenshotModal` with Electron `desktopCapturer` global hotkey (auto-hides UDS window cleanly), browser `getDisplayMedia`, clipboard paste (`Ctrl+V`), file load, interactive drag-to-crop preview, and automatic import onto `"Screenshot Capture"` layer.
- **Privacy Blur / Redact Tool (`B`)**: Added frosted blur redaction region tool for masking sensitive data on screenshots and diagrams.
- **Network Topologies Template**: Added `"Star, Ring & Mesh Topologies"` starter template alongside ER, Op-Amp/RC Circuit, and Cloud Network templates.

## v1.0.0 — Initial Cross-Platform Studio Release
- Full vector + freehand drawing engine with 15 shapes/curves, 8 brushes/eraser, stylus pressure support, and rich Text + Math symbol editor.
- 65+ Computer Science, ER/Crow's Foot, UML, Networking, Flowchart, Electrical, Electronic/IC, Cloud, and STEM symbols with snap ports and orthogonal/curved wire routing.
- Multi-format Import & Export (`PNG`, `JPG`, `WebP`, `SVG`, `PDF`, `.uds.json`, Print) and offline PWA + Electron + Capacitor configs.
