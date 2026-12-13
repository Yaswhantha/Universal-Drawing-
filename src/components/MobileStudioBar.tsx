import React, { useMemo, useState } from 'react';
import {
  Brush,
  Cable,
  Camera,
  Circle,
  Cloud,
  Crop,
  Download,
  Eraser,
  EyeOff,
  FolderOpen,
  HardDrive,
  Layers2,
  Menu,
  Moon,
  MousePointer2,
  PenTool,
  Pencil,
  Redo2,
  Search,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Sun,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Upload,
  Waypoints,
  X,
} from 'lucide-react';
import type {
  BrushSettings,
  CanvasObject,
  CanvasSettings,
  Layer,
  LibraryCategoryId,
  ShapeVariant,
  StudioModuleId,
  SymbolDefinition,
  ThemeMode,
  ToolType,
} from '../types/studio';
import { LIBRARY_CATEGORIES, SYMBOL_CATALOG } from '../engine/libraryCatalog';
import { isTransparentColor } from '../engine/geometry';
import { SymbolPreviewThumb } from './SymbolRenderer';
import { ColorInput, TransparentSwatchButton } from './ColorInput';
import { BrandLogo } from './BrandLogo';

interface MobileStudioBarProps {
  projectName: string;
  activeTool: ToolType;
  brushSettings: BrushSettings;
  selectedObjects: CanvasObject[];
  layers: Layer[];
  activeLayerId: string;
  canvasSettings: CanvasSettings;
  customSymbols: SymbolDefinition[];
  canUndo: boolean;
  canRedo: boolean;
  theme: ThemeMode;
  zoom: number;
  onSelectTool: (tool: ToolType) => void;
  onBrushSettingsChange: (next: BrushSettings) => void;
  onChooseSymbol: (def: SymbolDefinition) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleTheme: () => void;
  onOpenTemplates: () => void;
  onOpenProjects: () => void;
  onOpenLocalBackup?: () => void;
  onOpenDrive: () => void;
  onOpenCustomShape: () => void;
  onInsertShape: (variant: ShapeVariant) => void;
  onOpenCapture: () => void;
  onTriggerImport: () => void;
  onOpenExport: () => void;
  onUpdateObjects: (ids: string[], patch: Partial<CanvasObject>) => void;
  onDeleteSelection: () => void;
  onDuplicateSelection: () => void;
  onAddLayer: () => void;
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<Layer>) => void;
  onUpdateCanvasSettings: (patch: Partial<CanvasSettings>) => void;
  onFitToScreen: () => void;
  onEnterCropMode?: () => void;
  activeModule?: StudioModuleId;
  onSelectModule?: (mod: StudioModuleId) => void;
}

type SheetKind = 'menu' | 'draw' | 'shapes' | 'library' | 'inspect' | null;

export const MobileStudioBar: React.FC<MobileStudioBarProps> = ({
  projectName,
  activeTool,
  brushSettings,
  selectedObjects,
  layers,
  activeLayerId,
  canvasSettings,
  customSymbols,
  canUndo,
  canRedo,
  theme,
  zoom,
  onSelectTool,
  onBrushSettingsChange,
  onChooseSymbol,
  onUndo,
  onRedo,
  onToggleTheme,
  onOpenTemplates,
  onOpenProjects,
  onOpenLocalBackup,
  onOpenDrive,
  onOpenCustomShape,
  onInsertShape,
  onOpenCapture,
  onTriggerImport,
  onOpenExport,
  onUpdateObjects,
  onDeleteSelection,
  onDuplicateSelection,
  onAddLayer,
  onSelectLayer,
  onUpdateLayer,
  onUpdateCanvasSettings,
  onFitToScreen,
  onEnterCropMode,
  activeModule,
  onSelectModule,
}) => {
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [activeCategory, setActiveCategory] = useState<LibraryCategoryId>('er_diagrams');
  const [search, setSearch] = useState('');

  const filteredSymbols = useMemo(() => {
    const all = [...SYMBOL_CATALOG, ...customSymbols];
    const q = search.trim().toLowerCase();
    if (q) {
      return all.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }
    return all.filter((s) => s.category === activeCategory);
  }, [activeCategory, customSymbols, search]);

  const first = selectedObjects[0] ?? null;
  const selIds = selectedObjects.map((o) => o.id);

  return (
    <>
      {/* Mobile Top Bar (<= 52px, >= 44px touch targets) */}
      <header
        data-testid="uds-mobile-header"
        className="md:hidden fixed top-0 left-0 right-0 h-12 z-40 px-2 flex items-center justify-between gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setSheet((s) => (s === 'menu' ? null : 'menu'))}
            aria-label="Open studio menu"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo size={24} className="w-6 h-6 shrink-0" />
          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-[110px]">
            {projectName}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Mobile Undo"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Mobile Redo"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 disabled:opacity-35"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            aria-label="Mobile Export"
            className="min-w-[44px] min-h-[40px] px-3 rounded-lg text-xs font-semibold text-white flex items-center gap-1"
            style={{ backgroundColor: 'var(--uds-accent)' }}
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Mobile Bottom Thumb-Zone Dock (64px) */}
      <nav
        aria-label="Mobile drawing navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 z-40 grid grid-cols-5 items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1"
      >
        <button
          type="button"
          onClick={() => {
            setSheet(null);
            onSelectTool('select');
          }}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[10px] font-medium ${
            activeTool === 'select' && !sheet
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <MousePointer2 className="w-5 h-5" />
          <span className="mt-0.5">Select</span>
        </button>

        <button
          type="button"
          onClick={() => setSheet((s) => (s === 'draw' ? null : 'draw'))}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[10px] font-medium ${
            sheet === 'draw'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Brush className="w-5 h-5" />
          <span className="mt-0.5">Draw</span>
        </button>

        <button
          type="button"
          onClick={() => setSheet((s) => (s === 'shapes' ? null : 'shapes'))}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[10px] font-medium ${
            sheet === 'shapes'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Shapes className="w-5 h-5" />
          <span className="mt-0.5">Shapes</span>
        </button>

        <button
          type="button"
          onClick={() => setSheet((s) => (s === 'library' ? null : 'library'))}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[10px] font-medium ${
            sheet === 'library'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Layers2 className="w-5 h-5" />
          <span className="mt-0.5">Library</span>
        </button>

        <button
          type="button"
          onClick={() => setSheet((s) => (s === 'inspect' ? null : 'inspect'))}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[10px] font-medium ${
            sheet === 'inspect'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <SlidersHorizontal className="w-5 h-5" />
          <span className="mt-0.5">Inspect</span>
        </button>
      </nav>

      {/* Mobile Slide-Up Bottom Sheet */}
      {sheet && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end"
          onClick={() => setSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-h-[72vh] rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="pt-2.5 pb-2 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto absolute left-1/2 -translate-x-1/2 top-2" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white capitalize mt-1">
                {sheet === 'library'
                  ? 'Diagram & Electrical Library'
                  : sheet === 'inspect'
                  ? 'Properties, Layers & Canvas'
                  : sheet === 'draw'
                  ? 'Brushes, Text & Wiring'
                  : sheet === 'shapes'
                  ? 'Basic Shapes'
                  : 'Project & Studio Menu'}
              </span>
              <button
                type="button"
                onClick={() => setSheet(null)}
                aria-label="Close mobile sheet"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {sheet === 'menu' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <BrandLogo size={32} />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                        Universal Drawing Studio
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {projectName}
                      </div>
                    </div>
                  </div>
                  {onSelectModule && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Studio Modules
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'drawing', label: 'Drawing' },
                            { id: 'design', label: 'Design' },
                            { id: 'image_edit', label: 'Image Edit' },
                            { id: 'vector', label: 'Vector' },
                            { id: 'diagrams', label: 'Diagrams' },
                            { id: 'cad', label: 'CAD' },
                            { id: 'ai_assistant', label: 'AI Assistant' },
                          ] as { id: StudioModuleId; label: string }[]
                        ).map((mod) => (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => {
                              onSelectModule(mod.id);
                              setSheet(null);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                              activeModule === mod.id
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {mod.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(null);
                      onOpenTemplates();
                    }}
                    className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium"
                  >
                    <Shapes className="w-4 h-4 text-blue-600" />
                    <span>Templates</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(null);
                      onOpenProjects();
                    }}
                    className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium"
                  >
                    <FolderOpen className="w-4 h-4 text-blue-600" />
                    <span>Projects</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(null);
                      onTriggerImport();
                    }}
                    className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium"
                  >
                    <Upload className="w-4 h-4 text-emerald-600" />
                    <span>Import File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(null);
                      onOpenDrive();
                    }}
                    className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium"
                  >
                    <Cloud className="w-4 h-4 text-blue-600" />
                    <span>Cloud Drive</span>
                  </button>
                  {onOpenLocalBackup && (
                    <button
                      type="button"
                      onClick={() => {
                        setSheet(null);
                        onOpenLocalBackup();
                      }}
                      className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium"
                    >
                      <HardDrive className="w-4 h-4 text-emerald-600" />
                      <span>Local Backups</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(null);
                      onOpenCapture();
                    }}
                    className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium"
                  >
                    <Camera className="w-4 h-4 text-blue-600" />
                    <span>Capture Screen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      setSheet(null);
                    }}
                    className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-medium"
                  >
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                  </button>
                </div>
                </div>
              )}

              {sheet === 'draw' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'pencil', label: 'Pencil', icon: <Pencil className="w-4 h-4" /> },
                      { id: 'pen', label: 'Pen', icon: <PenTool className="w-4 h-4" /> },
                      { id: 'brush', label: 'Brush', icon: <Brush className="w-4 h-4" /> },
                      { id: 'marker', label: 'Marker', icon: <Brush className="w-4 h-4" /> },
                      { id: 'highlighter', label: 'Highlight', icon: <Brush className="w-4 h-4" /> },
                      { id: 'calligraphy', label: 'Calligraphy', icon: <PenTool className="w-4 h-4" /> },
                      { id: 'airbrush', label: 'Airbrush', icon: <Brush className="w-4 h-4" /> },
                      { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
                      { id: 'text', label: 'Text Box', icon: <Type className="w-4 h-4" /> },
                      { id: 'connector', label: 'Connector', icon: <Waypoints className="w-4 h-4" /> },
                      { id: 'wire', label: 'Wire', icon: <Cable className="w-4 h-4" /> },
                      { id: 'blur', label: 'Blur Region', icon: <EyeOff className="w-4 h-4" /> },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectTool(t.id as ToolType);
                          setSheet(null);
                        }}
                        className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium ${
                          activeTool === t.id
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {t.icon}
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Stroke Size</span>
                        <span className="font-mono-num">{brushSettings.size}px</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={40}
                        value={brushSettings.size}
                        onChange={(e) =>
                          onBrushSettingsChange({ ...brushSettings, size: Number(e.target.value) })
                        }
                        className="w-full accent-blue-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs">Color</span>
                      {['#0f172a', '#2563eb', '#059669', '#dc2626', '#d97706', '#7c3aed'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onBrushSettingsChange({ ...brushSettings, color: c })}
                          className="w-8 h-8 rounded-full border border-slate-300"
                          style={{ backgroundColor: c }}
                          aria-label={`Color ${c}`}
                        />
                      ))}
                      <ColorInput
                        aria-label="Brush color"
                        value={brushSettings.color}
                        fallback="#0f172a"
                        onChange={(hex) =>
                          onBrushSettingsChange({ ...brushSettings, color: hex })
                        }
                        className="w-9 h-9 rounded ml-auto"
                      />
                    </div>
                  </div>
                </div>
              )}

              {sheet === 'shapes' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(null);
                      onOpenCustomShape();
                    }}
                    className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-xs font-semibold"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Create Custom Shape</span>
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'rect', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
                      { id: 'roundedRect', label: 'Rounded', icon: <Square className="w-4 h-4" /> },
                      { id: 'circle', label: 'Circle', icon: <Circle className="w-4 h-4" /> },
                      { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
                      { id: 'diamond', label: 'Diamond', icon: <Shapes className="w-4 h-4" /> },
                      { id: 'hexagon', label: 'Hexagon', icon: <Shapes className="w-4 h-4" /> },
                      { id: 'star', label: 'Star', icon: <Star className="w-4 h-4" /> },
                      { id: 'burst', label: 'Starburst', icon: <Sparkles className="w-4 h-4" /> },
                      { id: 'pill', label: 'Pill CTA', icon: <Square className="w-4 h-4" /> },
                      { id: 'badge', label: 'Ribbon', icon: <Shapes className="w-4 h-4" /> },
                      { id: 'speechBubble', label: 'Callout', icon: <Shapes className="w-4 h-4" /> },
                      { id: 'heart', label: 'Heart', icon: <Shapes className="w-4 h-4" /> },
                      { id: 'cloudShape', label: 'Cloud', icon: <Cloud className="w-4 h-4" /> },
                      { id: 'blockArrowRight', label: 'Block Arrow', icon: <Waypoints className="w-4 h-4" /> },
                      { id: 'frame', label: 'Card Frame', icon: <Square className="w-4 h-4" /> },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onInsertShape(s.id as ShapeVariant);
                          setSheet(null);
                        }}
                        className="min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium"
                      >
                        {s.icon}
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {sheet === 'library' && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search ER, UML, Resistor, Gate..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                    />
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {LIBRARY_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setActiveCategory(cat.id);
                        }}
                        className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap ${
                          activeCategory === cat.id && !search
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {cat.shortLabel}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {filteredSymbols.map((sym) => (
                      <button
                        key={sym.id}
                        type="button"
                        onClick={() => {
                          onChooseSymbol(sym);
                          setSheet(null);
                        }}
                        className="min-h-[76px] flex flex-col items-center justify-center gap-1 p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40"
                      >
                        <SymbolPreviewThumb def={sym} />
                        <span className="text-[11px] font-medium text-center line-clamp-2">
                          {sym.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {sheet === 'inspect' && (
                <div className="space-y-4">
                  {first ? (
                    <div className="space-y-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">{first.name}</span>
                        <div className="flex gap-1.5">
                          {onEnterCropMode && (
                            <button
                              type="button"
                              onClick={() => {
                                setSheet(null);
                                onEnterCropMode();
                              }}
                              className="px-2.5 py-2 rounded-lg border border-amber-500/60 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 text-xs font-medium flex items-center gap-1"
                            >
                              <Crop className="w-3.5 h-3.5" />
                              Crop
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={onDuplicateSelection}
                            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteSelection();
                              setSheet(null);
                            }}
                            className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                          <span>Fill</span>
                          <div className="flex items-center gap-1.5">
                            <TransparentSwatchButton
                              active={isTransparentColor(first.fill) && !first.gradient?.enabled}
                              aria-label="Mobile transparent fill"
                              title="Transparent Fill"
                              sizeClass="w-5 h-5"
                              roundedClass="rounded"
                              onClick={() =>
                                onUpdateObjects(
                                  selIds,
                                  isTransparentColor(first.fill)
                                    ? { fill: '#eff6ff' }
                                    : {
                                        fill: 'none',
                                        ...(first.gradient?.enabled
                                          ? { gradient: { ...first.gradient, enabled: false } }
                                          : {}),
                                      }
                                )
                              }
                            />
                            <ColorInput
                              aria-label="Mobile fill color"
                              value={first.fill}
                              fallback="#eff6ff"
                              onChange={(hex) =>
                                onUpdateObjects(selIds, {
                                  fill: hex,
                                  ...(first.gradient?.enabled
                                    ? { gradient: { ...first.gradient, enabled: false } }
                                    : {}),
                                })
                              }
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                          <span>Stroke</span>
                          <div className="flex items-center gap-1.5">
                            <TransparentSwatchButton
                              active={isTransparentColor(first.stroke) || first.strokeWidth <= 0}
                              aria-label="Mobile transparent stroke"
                              title="Transparent Stroke"
                              sizeClass="w-5 h-5"
                              roundedClass="rounded"
                              onClick={() =>
                                onUpdateObjects(
                                  selIds,
                                  isTransparentColor(first.stroke)
                                    ? { stroke: '#0f172a', strokeWidth: first.strokeWidth > 0 ? first.strokeWidth : 2 }
                                    : { stroke: 'none' }
                                )
                              }
                            />
                            <ColorInput
                              aria-label="Mobile stroke color"
                              value={first.stroke}
                              fallback="#0f172a"
                              onChange={(hex) =>
                                onUpdateObjects(selIds, {
                                  stroke: hex,
                                  ...(first.strokeWidth <= 0 ? { strokeWidth: 2 } : {}),
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-500">Opacity</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(first.opacity * 100)}
                          onChange={(e) =>
                            onUpdateObjects(selIds, { opacity: Number(e.target.value) / 100 })
                          }
                          className="flex-1 accent-blue-600"
                        />
                        <span className="font-mono-num w-9 text-right">
                          {Math.round(first.opacity * 100)}%
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Select an object on canvas to edit styles.</p>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Zoom: {Math.round(zoom * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => {
                        onFitToScreen();
                        setSheet(null);
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      Fit to Screen
                    </button>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold">Page &amp; Canvas Size</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: 'US Letter', w: 816, h: 1056 },
                        { label: '1:1 Square', w: 1080, h: 1080 },
                        { label: 'Infinite', w: 1600, h: 1000, inf: true },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() =>
                            onUpdateCanvasSettings({
                              infiniteMode: Boolean(p.inf),
                              width: p.w,
                              height: p.h,
                            })
                          }
                          className={`py-2 px-2 rounded-lg border text-[11px] font-medium ${
                            (p.inf
                              ? canvasSettings.infiniteMode
                              : !canvasSettings.infiniteMode &&
                                canvasSettings.width === p.w &&
                                canvasSettings.height === p.h)
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                        <span>W</span>
                        <input
                          type="number"
                          min={100}
                          max={10000}
                          value={Math.round(canvasSettings.width)}
                          onChange={(e) =>
                            onUpdateCanvasSettings({
                              infiniteMode: false,
                              width: Math.max(100, Number(e.target.value) || 100),
                            })
                          }
                          className="w-16 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                        <span>H</span>
                        <input
                          type="number"
                          min={100}
                          max={10000}
                          value={Math.round(canvasSettings.height)}
                          onChange={(e) =>
                            onUpdateCanvasSettings({
                              infiniteMode: false,
                              height: Math.max(100, Number(e.target.value) || 100),
                            })
                          }
                          className="w-16 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={canvasSettings.gridEnabled}
                        onChange={(e) => onUpdateCanvasSettings({ gridEnabled: e.target.checked })}
                      />
                      <span>Grid</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={canvasSettings.snapToGrid}
                        onChange={(e) => onUpdateCanvasSettings({ snapToGrid: e.target.checked })}
                      />
                      <span>Snap</span>
                    </label>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Layers</span>
                      <button
                        type="button"
                        onClick={onAddLayer}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
                      >
                        + Layer
                      </button>
                    </div>
                    {layers.map((l) => (
                      <div
                        key={l.id}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs ${
                          l.id === activeLayerId
                            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <button type="button" onClick={() => onSelectLayer(l.id)} className="font-medium">
                          {l.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateLayer(l.id, { visible: !l.visible })}
                          className="text-slate-500"
                        >
                          {l.visible ? 'Visible' : 'Hidden'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
