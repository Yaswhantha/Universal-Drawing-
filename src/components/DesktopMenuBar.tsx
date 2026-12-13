import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import type { CanvasObject, CanvasSettings, ToolType } from '../types/studio';
import type { BooleanOpType } from '../engine/booleanOps';
import type { ZOrderAction } from '../engine/geometry';

export type MenuId = 'file' | 'edit' | 'view' | 'object' | 'image' | 'layer' | 'tools' | 'cad' | 'window' | 'help';

export interface DesktopMenuBarProps {
  canvasSettings: CanvasSettings;
  selectedObjects: CanvasObject[];
  canUndo: boolean;
  canRedo: boolean;
  hasClipboard: boolean;
  focusMode: boolean;
  cadConsoleVisible: boolean;
  onNewBlank: () => void;
  onOpenTemplates: () => void;
  onOpenProjects: () => void;
  onSaveProject: () => void;
  onOpenDocProps: () => void;
  onOpenDocumentLayout: () => void;
  onOpenCustomShapeStudio: () => void;
  onOpenCommandPalette: () => void;
  onToggleCadConsole: () => void;
  onCreateCadBlock: () => void;
  onOpenLocalBackups: () => void;
  onOpenDriveBackup: () => void;
  onImportFile: () => void;
  onOpenExport: () => void;
  onExportDxf: () => void;
  onPrint: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onSelectAll: () => void;
  onDeselect: () => void;
  onOpenFind: () => void;
  onDeleteSelected: () => void;
  onUpdateCanvasSettings: (patch: Partial<CanvasSettings>) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoom100: () => void;
  onZoom200: () => void;
  onFitCanvas: () => void;
  onFitSelection: () => void;
  onFitWidth: () => void;
  onFitHeight: () => void;
  onResetView: () => void;
  onToggleFocusMode: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onZOrder: (action: ZOrderAction) => void;
  onConvertToPath: () => void;
  onToggleOpenClosedPath: () => void;
  onOutlineStroke: () => void;
  onJoinPaths: () => void;
  onCreateCompoundPath: () => void;
  onBooleanOp: (op: BooleanOpType) => void;
  onMatchSizes: (dim: 'width' | 'height' | 'both') => void;
  onAutoLayoutDiagram: (layout: 'grid' | 'row') => void;
  onEnterCropMode: () => void;
  onRemoveImageBg: () => void;
  onBakeImageFilters: () => void;
  onResetImageFilters: () => void;
  onRotateImage90: () => void;
  onAutoBrightenImage: () => void;
  onAddLayer: () => void;
  onDuplicateLayer: () => void;
  onMergeVisibleLayers: () => void;
  onFlattenLayers: () => void;
  onSelectTool: (tool: ToolType) => void;
  onOpenPreferences: () => void;
  onOpenHelpTab: (tab: 'tutorials' | 'shortcuts' | 'about') => void;
}

interface MenuItemDef {
  type?: 'item' | 'divider' | 'label';
  id?: string;
  label?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export const DesktopMenuBar: React.FC<DesktopMenuBarProps> = (props) => {
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const hasSel = props.selectedObjects.length > 0;
  const hasMulti = props.selectedObjects.length >= 2;
  const hasImage = props.selectedObjects.some((o) => o.kind === 'image');
  const cs = props.canvasSettings;

  const menus: { id: MenuId; label: string; items: MenuItemDef[] }[] = [
    {
      id: 'file',
      label: 'File',
      items: [
        { label: 'New Blank Canvas', shortcut: 'Ctrl+N', onClick: props.onNewBlank },
        { label: 'New from Templates…', onClick: props.onOpenTemplates },
        { label: 'Open Project Library…', onClick: props.onOpenProjects },
        { type: 'divider' },
        { label: 'Save Project Now', shortcut: 'Ctrl+S', onClick: props.onSaveProject },
        { label: 'Document Properties…', onClick: props.onOpenDocProps },
        { type: 'divider' },
        { label: 'Local File Autosave & Backups…', onClick: props.onOpenLocalBackups },
        { label: 'Google Drive Cloud Backup…', onClick: props.onOpenDriveBackup },
        { type: 'divider' },
        { label: 'Import Image / SVG / DXF / PDF…', onClick: props.onImportFile },
        { label: 'Export & Publishing Studio…', shortcut: 'Ctrl+E', onClick: props.onOpenExport },
        { label: 'Export AutoCAD DXF', onClick: props.onExportDxf },
        { type: 'divider' },
        { label: 'Print Canvas…', shortcut: 'Ctrl+P', onClick: props.onPrint },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        { label: 'Undo', shortcut: 'Ctrl+Z', disabled: !props.canUndo, onClick: props.onUndo },
        { label: 'Redo', shortcut: 'Ctrl+Y', disabled: !props.canRedo, onClick: props.onRedo },
        { type: 'divider' },
        { label: 'Cut', shortcut: 'Ctrl+X', disabled: !hasSel, onClick: props.onCut },
        { label: 'Copy', shortcut: 'Ctrl+C', disabled: !hasSel, onClick: props.onCopy },
        { label: 'Paste', shortcut: 'Ctrl+V', disabled: !props.hasClipboard, onClick: props.onPaste },
        { label: 'Duplicate', shortcut: 'Ctrl+D', disabled: !hasSel, onClick: props.onDuplicate },
        { type: 'divider' },
        { label: 'Select All', shortcut: 'Ctrl+A', onClick: props.onSelectAll },
        { label: 'Deselect All', shortcut: 'Esc', disabled: !hasSel, onClick: props.onDeselect },
        { label: 'Find Objects…', shortcut: 'Ctrl+F', onClick: props.onOpenFind },
        { type: 'divider' },
        { label: 'Delete Selected', shortcut: 'Del', disabled: !hasSel, onClick: props.onDeleteSelected },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        { type: 'label', label: 'Canvas Visibility' },
        {
          id: 'uds-menu-view-grid',
          label: 'Show Grid',
          shortcut: "Ctrl+'",
          checked: cs.gridEnabled,
          onClick: () => props.onUpdateCanvasSettings({ gridEnabled: !cs.gridEnabled }),
        },
        {
          id: 'uds-menu-view-rulers',
          label: 'Show Rulers',
          shortcut: 'Ctrl+R',
          checked: cs.rulersEnabled,
          onClick: () => props.onUpdateCanvasSettings({ rulersEnabled: !cs.rulersEnabled }),
        },
        {
          id: 'uds-menu-view-guides',
          label: 'Show Guides',
          checked: cs.guidesEnabled ?? false,
          onClick: () =>
            props.onUpdateCanvasSettings({ guidesEnabled: !(cs.guidesEnabled ?? false) }),
        },
        {
          id: 'uds-menu-view-print-preview',
          label: 'Show Print Bleed & Margins',
          checked: cs.showPrintPreview ?? false,
          onClick: () =>
            props.onUpdateCanvasSettings({ showPrintPreview: !(cs.showPrintPreview ?? false) }),
        },
        {
          id: 'uds-menu-view-smart-guides',
          label: 'Show Smart Guides',
          checked: cs.showSmartGuides ?? true,
          onClick: () =>
            props.onUpdateCanvasSettings({ showSmartGuides: !(cs.showSmartGuides ?? true) }),
        },
        {
          id: 'uds-menu-view-selection',
          label: 'Show Selection Boundaries',
          checked: cs.showSelectionBoundaries ?? true,
          onClick: () =>
            props.onUpdateCanvasSettings({
              showSelectionBoundaries: !(cs.showSelectionBoundaries ?? true),
            }),
        },
        {
          id: 'uds-menu-view-outlines',
          label: 'Show Object Outlines (Wireframe)',
          checked: cs.showObjectOutlines ?? false,
          onClick: () =>
            props.onUpdateCanvasSettings({ showObjectOutlines: !(cs.showObjectOutlines ?? false) }),
        },
        {
          id: 'uds-menu-view-layer-bounds',
          label: 'Show Layer Boundaries',
          checked: cs.showLayerBoundaries ?? false,
          onClick: () =>
            props.onUpdateCanvasSettings({
              showLayerBoundaries: !(cs.showLayerBoundaries ?? false),
            }),
        },
        {
          id: 'uds-menu-view-background',
          label: 'Show Canvas Background',
          checked: cs.showCanvasBackground ?? true,
          onClick: () =>
            props.onUpdateCanvasSettings({
              showCanvasBackground: !(cs.showCanvasBackground ?? true),
            }),
        },
        { type: 'divider' },
        {
          label: 'Snap to Grid',
          checked: cs.snapToGrid,
          onClick: () => props.onUpdateCanvasSettings({ snapToGrid: !cs.snapToGrid }),
        },
        {
          label: 'Snap to Objects',
          checked: cs.snapToObjects ?? true,
          onClick: () =>
            props.onUpdateCanvasSettings({ snapToObjects: !(cs.snapToObjects ?? true) }),
        },
        {
          label: 'Clear All Guides',
          disabled: (cs.guides?.length ?? 0) === 0,
          onClick: () => props.onUpdateCanvasSettings({ guides: [] }),
        },
        { type: 'divider' },
        { label: 'Zoom In', shortcut: 'Ctrl++', onClick: props.onZoomIn },
        { label: 'Zoom Out', shortcut: 'Ctrl+-', onClick: props.onZoomOut },
        { label: 'Zoom 100%', shortcut: 'Ctrl+1', onClick: props.onZoom100 },
        { label: 'Zoom 200%', onClick: props.onZoom200 },
        { label: 'Fit Canvas to Screen', shortcut: 'Ctrl+0', onClick: props.onFitCanvas },
        { label: 'Fit Selection', disabled: !hasSel, onClick: props.onFitSelection },
        { label: 'Fit Width', onClick: props.onFitWidth },
        { label: 'Fit Height', onClick: props.onFitHeight },
        { label: 'Reset Pan & Zoom', onClick: props.onResetView },
        { type: 'divider' },
        {
          label: props.focusMode ? 'Exit Focus Canvas' : 'Focus Canvas (Hide Panels)',
          shortcut: 'F11',
          checked: props.focusMode,
          onClick: props.onToggleFocusMode,
        },
      ],
    },
    {
      id: 'object',
      label: 'Object',
      items: [
        { label: 'Group Selected', shortcut: 'Ctrl+G', disabled: !hasMulti, onClick: props.onGroup },
        {
          label: 'Ungroup',
          shortcut: 'Ctrl+Shift+G',
          disabled: !props.selectedObjects.some((o) => o.kind === 'group'),
          onClick: props.onUngroup,
        },
        { type: 'divider' },
        { label: 'Bring Forward', disabled: !hasSel, onClick: () => props.onZOrder('forward') },
        { label: 'Send Backward', disabled: !hasSel, onClick: () => props.onZOrder('backward') },
        { label: 'Bring to Front', disabled: !hasSel, onClick: () => props.onZOrder('front') },
        { label: 'Send to Back', disabled: !hasSel, onClick: () => props.onZOrder('back') },
        { type: 'divider' },
        { label: 'Convert Shape / Text to Path', disabled: !hasSel, onClick: props.onConvertToPath },
        { label: 'Toggle Open / Closed Path', disabled: !hasSel, onClick: props.onToggleOpenClosedPath },
        { label: 'Outline Stroke to Vector Path', disabled: !hasSel, onClick: props.onOutlineStroke },
        { label: 'Join Selected Paths', disabled: !hasMulti, onClick: props.onJoinPaths },
        { label: 'Create Compound Path', disabled: !hasMulti, onClick: props.onCreateCompoundPath },
        { type: 'divider' },
        { label: 'Boolean Union', disabled: !hasMulti, onClick: () => props.onBooleanOp('union') },
        { label: 'Boolean Subtract', disabled: !hasMulti, onClick: () => props.onBooleanOp('subtract') },
        { label: 'Boolean Intersect', disabled: !hasMulti, onClick: () => props.onBooleanOp('intersect') },
        { label: 'Boolean Exclude', disabled: !hasMulti, onClick: () => props.onBooleanOp('exclude') },
        { label: 'Combine Shapes', disabled: !hasMulti, onClick: () => props.onBooleanOp('combine') },
        { type: 'divider' },
        { label: 'Equal Width', disabled: !hasMulti, onClick: () => props.onMatchSizes('width') },
        { label: 'Equal Height', disabled: !hasMulti, onClick: () => props.onMatchSizes('height') },
        { label: 'Equal Size (W & H)', disabled: !hasMulti, onClick: () => props.onMatchSizes('both') },
        { label: 'Auto-Layout Diagram (Grid)', onClick: () => props.onAutoLayoutDiagram('grid') },
        { label: 'Auto-Layout Diagram (Row)', onClick: () => props.onAutoLayoutDiagram('row') },
      ],
    },
    {
      id: 'image',
      label: 'Image',
      items: [
        { label: 'Crop Selected Object / Image', shortcut: 'C', disabled: !hasSel, onClick: props.onEnterCropMode },
        { type: 'divider' },
        { label: 'Remove Background', disabled: !hasImage, onClick: props.onRemoveImageBg },
        { label: 'Bake Filters to PNG', disabled: !hasImage, onClick: props.onBakeImageFilters },
        { label: 'Reset Image Filters', disabled: !hasImage, onClick: props.onResetImageFilters },
        { type: 'divider' },
        { label: 'Rotate Pixels +90°', disabled: !hasImage, onClick: props.onRotateImage90 },
        { label: 'Auto-Brighten (+20)', disabled: !hasImage, onClick: props.onAutoBrightenImage },
      ],
    },
    {
      id: 'layer',
      label: 'Layer',
      items: [
        { label: 'New Layer', onClick: props.onAddLayer },
        { label: 'Duplicate Active Layer', onClick: props.onDuplicateLayer },
        { type: 'divider' },
        { label: 'Merge Visible Layers', onClick: props.onMergeVisibleLayers },
        { label: 'Flatten All Visible Layers', onClick: props.onFlattenLayers },
      ],
    },
    {
      id: 'tools',
      label: 'Tools',
      items: [
        { label: 'Select & Transform', shortcut: 'V', onClick: () => props.onSelectTool('select') },
        { label: 'Rectangular Marquee', onClick: () => props.onSelectTool('rectSelect') },
        { label: 'Elliptical Marquee', onClick: () => props.onSelectTool('ellipseSelect') },
        { label: 'Lasso Selection', shortcut: 'L', onClick: () => props.onSelectTool('lasso') },
        { label: 'Magic Select Similar', onClick: () => props.onSelectTool('magicSelect') },
        { type: 'divider' },
        { label: 'Edit Anchor Points', shortcut: 'A', onClick: () => props.onSelectTool('editPath') },
        { label: 'Add Anchor Point', onClick: () => props.onSelectTool('addAnchor') },
        { label: 'Remove Anchor Point', onClick: () => props.onSelectTool('removeAnchor') },
        { label: 'Convert Anchor (Smooth/Corner)', onClick: () => props.onSelectTool('convertAnchor') },
        { type: 'divider' },
        { label: 'Brush Tool', shortcut: 'B', onClick: () => props.onSelectTool('brush') },
        { label: 'Pen / Bezier Tool', shortcut: 'P', onClick: () => props.onSelectTool('pen') },
        { label: 'Shape Builder Tool', shortcut: 'Shift+M', onClick: () => props.onSelectTool('shapeBuilder') },
        { label: 'Knife Split Path', onClick: () => props.onSelectTool('knife') },
        { label: 'Scissors Cut Path', onClick: () => props.onSelectTool('scissors') },
        { label: 'Eyedropper Color Sample', shortcut: 'I', onClick: () => props.onSelectTool('eyedropper') },
        { label: 'Text Tool', shortcut: 'T', onClick: () => props.onSelectTool('text') },
        { type: 'divider' },
        { label: 'Custom Shape Studio…', onClick: props.onOpenCustomShapeStudio },
        { label: 'Preferences & Custom Shortcuts…', onClick: props.onOpenPreferences },
      ],
    },
    {
      id: 'cad',
      label: 'CAD',
      items: [
        { label: 'CAD Line', onClick: () => props.onSelectTool('cadLine') },
        { label: 'CAD Circle', onClick: () => props.onSelectTool('cadCircle') },
        { label: 'CAD Arc', onClick: () => props.onSelectTool('cadArc') },
        { label: 'CAD Ellipse', onClick: () => props.onSelectTool('cadEllipse') },
        { label: 'CAD Polygon', onClick: () => props.onSelectTool('cadPolygon') },
        { label: 'CAD Spline', onClick: () => props.onSelectTool('cadSpline') },
        { label: 'CAD Ray / Construction', onClick: () => props.onSelectTool('cadRay') },
        { label: 'CAD Point Marker', onClick: () => props.onSelectTool('cadPoint') },
        { type: 'divider' },
        { label: 'Associative Dimension', onClick: () => props.onSelectTool('cadDimension') },
        { label: 'CAD Multileader Callout', onClick: () => props.onSelectTool('cadMultileader') },
        { label: 'CAD Trim / Extend', onClick: () => props.onSelectTool('cadTrim') },
        { label: 'CAD Offset / Fillet', onClick: () => props.onSelectTool('cadOffset') },
        { type: 'divider' },
        {
          label: 'Ortho Mode',
          shortcut: 'F8',
          checked: cs.orthoMode ?? false,
          onClick: () => props.onUpdateCanvasSettings({ orthoMode: !(cs.orthoMode ?? false) }),
        },
        {
          label: 'Polar Tracking',
          shortcut: 'F10',
          checked: cs.polarTracking ?? true,
          onClick: () =>
            props.onUpdateCanvasSettings({ polarTracking: !(cs.polarTracking ?? true) }),
        },
        { label: 'Create Block from Selection', disabled: !hasSel, onClick: props.onCreateCadBlock },
        {
          label: props.cadConsoleVisible ? 'Hide CAD Command Console' : 'Show CAD Command Console',
          checked: props.cadConsoleVisible,
          onClick: props.onToggleCadConsole,
        },
      ],
    },
    {
      id: 'window',
      label: 'Window',
      items: [
        { label: 'Command Palette…', shortcut: 'Ctrl+Shift+P', onClick: props.onOpenCommandPalette },
        { label: 'Document & Print Layout Studio…', onClick: props.onOpenDocumentLayout },
        { label: 'Custom Shape Studio…', onClick: props.onOpenCustomShapeStudio },
        { type: 'divider' },
        {
          label: 'CAD Command Console',
          checked: props.cadConsoleVisible,
          onClick: props.onToggleCadConsole,
        },
        {
          label: props.focusMode ? 'Show Side Panels' : 'Focus Canvas (Hide Panels)',
          shortcut: 'F11',
          checked: props.focusMode,
          onClick: props.onToggleFocusMode,
        },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { label: 'Interactive Studio Tutorials…', onClick: () => props.onOpenHelpTab('tutorials') },
        { label: 'Keyboard Shortcuts & Manual…', onClick: () => props.onOpenHelpTab('shortcuts') },
        { type: 'divider' },
        { label: 'About Universal Drawing Studio V6', onClick: () => props.onOpenHelpTab('about') },
      ],
    },
  ];

  return (
    <nav
      ref={barRef}
      data-testid="uds-desktop-menubar"
      aria-label="Application Menu Bar"
      className="hidden md:flex items-center gap-0.5 px-3 h-7 bg-slate-100/90 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] shrink-0 select-none z-40"
    >
      {menus.map((m) => {
        const isOpen = openMenu === m.id;
        return (
          <div key={m.id} className="relative">
            <button
              type="button"
              data-testid={`uds-menu-${m.id}`}
              aria-expanded={isOpen}
              onClick={() => setOpenMenu(isOpen ? null : m.id)}
              onMouseEnter={() => {
                if (openMenu && openMenu !== m.id) setOpenMenu(m.id);
              }}
              className={`px-2 py-0.5 rounded font-medium transition-colors cursor-pointer ${
                isOpen
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
              }`}
            >
              {m.label}
            </button>

            {isOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-0.5 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1 z-50 max-h-[75vh] overflow-y-auto"
              >
                {m.items.map((item, idx) => {
                  if (item.type === 'divider') {
                    return (
                      <div
                        key={`div-${idx}`}
                        className="my-1 border-t border-slate-100 dark:border-slate-800"
                      />
                    );
                  }
                  if (item.type === 'label') {
                    return (
                      <div
                        key={`lbl-${idx}`}
                        className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400"
                      >
                        {item.label}
                      </div>
                    );
                  }
                  return (
                    <button
                      key={`${item.label}-${idx}`}
                      type="button"
                      role="menuitem"
                      data-testid={item.id}
                      disabled={item.disabled}
                      onClick={() => {
                        if (item.disabled) return;
                        item.onClick?.();
                        setOpenMenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                          {item.checked ? (
                            <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          ) : null}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.shortcut ? (
                        <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                          {item.shortcut}
                        </span>
                      ) : item.label?.endsWith('…') ? (
                        <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
};
