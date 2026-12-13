import React, { useMemo, useState } from 'react';
import { BookOpen, Info, Keyboard, Search, Settings2, X } from 'lucide-react';
import type {
  AccentTheme,
  CanvasBackgroundPreset,
  CanvasObject,
  CanvasSettings,
  MeasurementUnit,
  ShortcutActionId,
  ShortcutMap,
  ThemeMode,
} from '../types/studio';
import { pxToUnit, unitToPx } from '../engine/geometry';
import { ColorInput } from './ColorInput';

interface DocumentPropertiesModalProps {
  open: boolean;
  projectName: string;
  canvasSettings: CanvasSettings;
  onClose: () => void;
  onApply: (patch: { name: string; canvasSettings: Partial<CanvasSettings> }) => void;
}

export const DocumentPropertiesModal: React.FC<DocumentPropertiesModalProps> = ({
  open,
  projectName,
  canvasSettings,
  onClose,
  onApply,
}) => {
  const [name, setName] = useState(projectName);
  const [unit, setUnit] = useState<MeasurementUnit>(canvasSettings.unit || 'in');
  const [dpi, setDpi] = useState<number>(canvasSettings.dpi || 96);
  const [widthVal, setWidthVal] = useState<number>(() =>
    Number(pxToUnit(canvasSettings.width, canvasSettings.unit || 'in', canvasSettings.dpi || 96).toFixed(2))
  );
  const [heightVal, setHeightVal] = useState<number>(() =>
    Number(pxToUnit(canvasSettings.height, canvasSettings.unit || 'in', canvasSettings.dpi || 96).toFixed(2))
  );
  const [bgPreset, setBgPreset] = useState<CanvasBackgroundPreset>(canvasSettings.backgroundPreset);
  const [bgColor, setBgColor] = useState<string>(canvasSettings.backgroundColor);

  if (!open) return null;

  const handleUnitChange = (nextUnit: MeasurementUnit) => {
    const pxW = unitToPx(widthVal, unit, dpi);
    const pxH = unitToPx(heightVal, unit, dpi);
    setUnit(nextUnit);
    setWidthVal(Number(pxToUnit(pxW, nextUnit, dpi).toFixed(2)));
    setHeightVal(Number(pxToUnit(pxH, nextUnit, dpi).toFixed(2)));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nextPxW = Math.max(100, Math.round(unitToPx(widthVal, unit, dpi)));
    const nextPxH = Math.max(100, Math.round(unitToPx(heightVal, unit, dpi)));
    onApply({
      name: name.trim() || 'Untitled Studio',
      canvasSettings: {
        width: nextPxW,
        height: nextPxH,
        dpi,
        unit,
        backgroundPreset: bgPreset,
        backgroundColor: bgColor,
        infiniteMode: false,
      },
    });
    onClose();
  };

  return (
    <div
      data-testid="uds-doc-props-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Document Properties</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Document Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Measurement Unit</span>
              <select
                value={unit}
                onChange={(e) => handleUnitChange(e.target.value as MeasurementUnit)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"
              >
                <option value="in">Inches (in)</option>
                <option value="ft">Feet (ft)</option>
                <option value="m">Meters (m)</option>
                <option value="px">Pixels (px)</option>
                <option value="pt">Points (pt)</option>
                <option value="mm">Millimeters (mm)</option>
                <option value="cm">Centimeters (cm)</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Resolution (DPI)</span>
              <select
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"
              >
                <option value={72}>72 DPI (Screen)</option>
                <option value={96}>96 DPI (Standard)</option>
                <option value={150}>150 DPI (Draft Print)</option>
                <option value={300}>300 DPI (High Print)</option>
                <option value={600}>600 DPI (Ultra Print)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Width ({unit})</span>
              <input
                type="number"
                step="0.01"
                min={0.5}
                value={widthVal}
                onChange={(e) => setWidthVal(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono-num"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Height ({unit})</span>
              <input
                type="number"
                step="0.01"
                min={0.5}
                value={heightVal}
                onChange={(e) => setHeightVal(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono-num"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Background Preset</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['white', 'paper', 'blueprint', 'slate', 'transparent', 'custom'] as CanvasBackgroundPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setBgPreset(p)}
                  className={`py-1.5 rounded border capitalize cursor-pointer ${
                    bgPreset === p
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 font-semibold'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            {bgPreset === 'custom' && (
              <div className="flex items-center justify-between pt-1">
                <span>Background Color</span>
                <ColorInput value={bgColor} fallback="#ffffff" onChange={setBgColor} className="w-8 h-8 rounded" />
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium">
            Cancel
          </button>
          <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700">
            Apply Document Properties
          </button>
        </div>
      </form>
    </div>
  );
};

interface FindObjectModalProps {
  open: boolean;
  objects: CanvasObject[];
  onClose: () => void;
  onSelectObject: (obj: CanvasObject) => void;
}

export const FindObjectModal: React.FC<FindObjectModalProps> = ({
  open,
  objects,
  onClose,
  onSelectObject,
}) => {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return objects;
    return objects.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.kind.toLowerCase().includes(q) ||
        (o.text?.content.toLowerCase().includes(q) ?? false) ||
        (o.symbolId?.toLowerCase().includes(q) ?? false)
    );
  }, [objects, query]);

  if (!open) return null;

  return (
    <div
      data-testid="uds-find-modal"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find object by name, kind, or text content…"
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {matches.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">No matching objects found.</div>
          ) : (
            matches.map((obj) => (
              <button
                key={obj.id}
                type="button"
                onClick={() => {
                  onSelectObject(obj);
                  onClose();
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between text-xs cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {obj.name}
                  </div>
                  {obj.text?.content && (
                    <div className="text-[11px] text-slate-500 truncate">{obj.text.content}</div>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono-num uppercase text-slate-500">
                  {obj.kind}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const DEFAULT_SHORTCUTS: Record<ShortcutActionId, string> = {
  tool_select: 'v',
  tool_editPath: 'a',
  tool_lasso: 'l',
  tool_brush: 'b',
  tool_pen: 'p',
  tool_text: 't',
  tool_rect: 'r',
  tool_circle: 'o',
  tool_crop: 'c',
  toggle_grid: "'",
  toggle_rulers: ';',
  toggle_snap: 's',
  zoom_fit: '0',
  zoom_100: '1',
  open_command_palette: 'k',
};

const SHORTCUT_LABELS: Record<ShortcutActionId, string> = {
  tool_select: 'Select Tool',
  tool_editPath: 'Edit Path Anchor Nodes',
  tool_lasso: 'Lasso Selection',
  tool_brush: 'Brush Tool',
  tool_pen: 'Pen / Bezier Tool',
  tool_text: 'Text Tool',
  tool_rect: 'Rectangle Shape',
  tool_circle: 'Circle / Ellipse Shape',
  tool_crop: 'Interactive Crop Mode',
  toggle_grid: 'Toggle Grid',
  toggle_rulers: 'Toggle Rulers',
  toggle_snap: 'Toggle Snap to Grid',
  zoom_fit: 'Fit Canvas to Screen',
  zoom_100: 'Zoom 100%',
  open_command_palette: 'Command Palette',
};

interface PreferencesModalProps {
  open: boolean;
  theme: ThemeMode;
  accent: AccentTheme;
  density: 'compact' | 'comfortable';
  customShortcuts: ShortcutMap;
  onClose: () => void;
  onChangeTheme: (t: ThemeMode) => void;
  onChangeAccent: (a: AccentTheme) => void;
  onChangeDensity: (d: 'compact' | 'comfortable') => void;
  onSaveShortcuts: (map: ShortcutMap) => void;
}

export const PreferencesAndShortcutsModal: React.FC<PreferencesModalProps> = ({
  open,
  theme,
  accent,
  density,
  customShortcuts,
  onClose,
  onChangeTheme,
  onChangeAccent,
  onChangeDensity,
  onSaveShortcuts,
}) => {
  const [draft, setDraft] = useState<ShortcutMap>({ ...DEFAULT_SHORTCUTS, ...customShortcuts });

  if (!open) return null;

  return (
    <div
      data-testid="uds-preferences-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <Settings2 className="w-4 h-4 text-blue-600" />
            <span>Workspace Preferences &amp; Custom Shortcuts</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="font-semibold text-slate-500 mb-1">Theme</div>
              <div className="flex gap-1">
                {(['light', 'dark'] as ThemeMode[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeTheme(t)}
                    className={`flex-1 py-1.5 rounded border capitalize cursor-pointer ${
                      theme === t ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 font-semibold' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="font-semibold text-slate-500 mb-1">Density</div>
              <div className="flex gap-1">
                {(['compact', 'comfortable'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onChangeDensity(d)}
                    className={`flex-1 py-1.5 rounded border capitalize cursor-pointer ${
                      density === d ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 font-semibold' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="font-semibold text-slate-500 mb-1">Accent</div>
              <select
                value={accent}
                onChange={(e) => onChangeAccent(e.target.value as AccentTheme)}
                className="w-full py-1.5 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 capitalize"
              >
                <option value="cobalt">Cobalt</option>
                <option value="blueprint">Blueprint</option>
                <option value="emerald">Emerald</option>
                <option value="amber">Amber</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Single-Key Tool Shortcuts</span>
              <button
                type="button"
                onClick={() => setDraft({ ...DEFAULT_SHORTCUTS })}
                className="text-[11px] text-blue-600 hover:underline cursor-pointer"
              >
                Reset Defaults
              </button>
            </div>
            {(() => {
              const counts = new Map<string, number>();
              Object.values(draft).forEach((k) => {
                if (k) counts.set(k, (counts.get(k) || 0) + 1);
              });
              const dupes = Array.from(counts.entries())
                .filter(([, c]) => c > 1)
                .map(([k]) => k.toUpperCase());
              if (dupes.length === 0) return null;
              return (
                <div className="px-2.5 py-1.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px]">
                  Shortcut conflict detected for key(s): <strong>{dupes.join(', ')}</strong>
                </div>
              );
            })()}
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(DEFAULT_SHORTCUTS) as ShortcutActionId[]).map((id) => (
                <label
                  key={id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40"
                >
                  <span className="truncate">{SHORTCUT_LABELS[id]}</span>
                  <input
                    type="text"
                    maxLength={1}
                    value={draft[id] ?? DEFAULT_SHORTCUTS[id]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        [id]: e.target.value.toLowerCase() || DEFAULT_SHORTCUTS[id],
                      }))
                    }
                    className="w-8 text-center font-mono-num uppercase rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 py-0.5"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveShortcuts(draft);
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
};

interface TutorialsAndAboutModalProps {
  open: boolean;
  initialTab: 'tutorials' | 'shortcuts' | 'about';
  onClose: () => void;
}

export const TutorialsAndAboutModal: React.FC<TutorialsAndAboutModalProps> = ({
  open,
  initialTab,
  onClose,
}) => {
  const [tab, setTab] = useState<'tutorials' | 'shortcuts' | 'about'>(initialTab);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  if (!open) return null;

  return (
    <div
      data-testid="uds-help-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {(['tutorials', 'shortcuts', 'about'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  tab === t
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t === 'tutorials' ? <BookOpen className="w-3.5 h-3.5" /> : t === 'shortcuts' ? <Keyboard className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
                <span className="capitalize">{t}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[70vh] overflow-y-auto text-xs space-y-3 leading-relaxed">
          {tab === 'tutorials' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                <h3 className="font-bold text-slate-900 dark:text-white mb-1">1. Canvas Visibility, Rulers &amp; Inches Default</h3>
                <p className="text-slate-600 dark:text-slate-300">
                  Grid and Rulers begin turned OFF for a clean drawing canvas and default to Inches (96 DPI). Use the <strong>View</strong> menu or <strong>Canvas</strong> tab to toggle Grid, Rulers, Guides, Wireframe Outlines, and Layer Boundaries independently. Overlays never export into SVG, PNG, JPG, WebP, or PDF output.
                </p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                <h3 className="font-bold text-slate-900 dark:text-white mb-1">2. Vector Anchor Editing &amp; Boolean Ops</h3>
                <p className="text-slate-600 dark:text-slate-300">
                  Switch to <strong>Vector Design</strong> or pick <strong>Edit Path Nodes (A)</strong> to drag anchor handles directly, insert new vertices with <strong>Add Anchor</strong>, remove vertices, toggle Smooth/Corner points, outline strokes, or create compound paths.
                </p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                <h3 className="font-bold text-slate-900 dark:text-white mb-1">3. Interactive Crop &amp; Non-Destructive Image Editing</h3>
                <p className="text-slate-600 dark:text-slate-300">
                  Select an image or vector shape and press <strong>C</strong> to crop interactively. In the <strong>Effects</strong> inspector, tune Exposure, Levels, Curves, Color Balance, Motion Blur, Blend Modes, or bake pixels to PNG.
                </p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                <h3 className="font-bold text-slate-900 dark:text-white mb-1">4. Diagrams, CAD Precision &amp; DXF</h3>
                <p className="text-slate-600 dark:text-slate-300">
                  Place ER, UML, Network, Flowchart, or Circuit symbols from the catalog and wire them with smart ports. In <strong>CAD &amp; Technical</strong>, draw Dimension Lines, Construction Lines, Center Lines, Parallel/Perpendicular geometry, and export AutoCAD DXF.
                </p>
              </div>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="grid grid-cols-2 gap-2">
              {[
                ['Ctrl + S', 'Save & Local Snapshot'],
                ['Ctrl + Z / Y', 'Undo / Redo'],
                ['Ctrl + C / X / V', 'Copy / Cut / Paste'],
                ['Ctrl + D', 'Duplicate Selected'],
                ['Ctrl + G / Shift+G', 'Group / Ungroup'],
                ['Ctrl + F', 'Find Objects'],
                ['Ctrl + E', 'Export & Publishing Studio'],
                ['Ctrl + 0 / 1', 'Fit Canvas / Zoom 100%'],
                ['Arrow Keys', 'Nudge Selected (Shift = 10px)'],
                ['F11', 'Focus Canvas (Hide Panels)'],
                ['Space + Drag', 'Pan Canvas'],
                ['Double-Click Ruler Corner', 'Reset Ruler Origin (0, 0)'],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">{desc}</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono-num text-[10px] font-semibold">
                    {k}
                  </kbd>
                </div>
              ))}
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-2">
              <div className="text-base font-bold text-slate-900 dark:text-white">
                Universal Drawing Studio — V6.0
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                Unified desktop-grade drawing, graphic design, non-destructive image editing, vector path engineering, Custom Shape Studio V3, parametric CAD drafting &amp; constraints, multi-page print layout, and AI Design Assistant workspace.
              </p>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 font-mono-num text-[11px] space-y-1">
                <div>Default Unit: Inches (in) @ 96 DPI (also ft, m, mm, cm, px, pt)</div>
                <div>Supported Exports: PNG, JPG, JPEG, WebP, SVG, PDF (Multi-Page), DXF R12, UDS JSON</div>
                <div>Storage: Local Autosave + Local File Backups + Google Drive Backup</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
