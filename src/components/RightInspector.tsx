import React, { useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Bold,
  BookmarkPlus,
  BringToFront,
  Compass,
  CopyPlus,
  Crop,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  FolderPlus,
  History,
  Italic,
  Layers,
  Link2,
  List,
  Lock,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  SendToBack,
  Snowflake,
  Strikethrough,
  Trash2,
  Underline,
  Unlink,
  Unlock,
} from 'lucide-react';
import type {
  ArrowHeadType,
  Artboard,
  BlendMode,
  BrushSettings,
  CadArrowStyle,
  CadBlockDefinition,
  CadConstraint,
  CadConstraintType,
  CadDimensionStyle,
  CadDimensionType,
  CadExternalReference,
  CadNumberFormat,
  CanvasBackgroundPreset,
  CanvasObject,
  CanvasSettings,
  ConstraintSolveResult,
  CustomColorPalette,
  ConnectorRouting,
  GridStyle,
  ImageAdjustments,
  ImageFilterPreset,
  ImageMaskShape,
  Layer,
  MeasurementUnit,
  StrokeCap,
  StrokeJoin,
  StrokeStyle,
  TextPathMode,
  TextTransformMode,
} from '../types/studio';
import type { BooleanOpType } from '../engine/booleanOps';
import { createDefaultCadDimStyle, isCadDimensionObject } from '../engine/cadEngine';
import { createDefaultImageAdjustments } from '../engine/imageProcessing';
import { isTransparentColor, scalePathObjectToSize, type AlignMode, type ZOrderAction } from '../engine/geometry';
import { isObjectCroppable } from '../engine/crop';
import { ColorInput, TransparentSwatchButton } from './ColorInput';
import { ColorPanel } from './ColorPanel';

export type InspectorTab = 'properties' | 'color' | 'effects' | 'layers' | 'canvas';

interface RightInspectorProps {
  panelWidth: number;
  selectedObjects: CanvasObject[];
  layers: Layer[];
  activeLayerId: string;
  canvasSettings: CanvasSettings;
  brushSettings?: BrushSettings;
  savedSwatches?: string[];
  colorHistory?: string[];
  customPalettes?: CustomColorPalette[];
  activeTab?: InspectorTab;
  onChangeTab?: (tab: InspectorTab) => void;
  artboards?: Artboard[];
  activeArtboardId?: string;
  onSelectArtboard?: (id: string) => void;
  onAddArtboard?: () => void;
  onDeleteArtboard?: (id: string) => void;
  onBrushColorChange?: (color: string) => void;
  onAddSwatch?: (color: string) => void;
  onRemoveSwatch?: (color: string) => void;
  onSaveCustomPalette?: (name: string, colors: string[]) => void;
  onDeleteCustomPalette?: (id: string) => void;
  onPreviewObjects?: (ids: string[], patch: Partial<CanvasObject>) => void;
  onUpdateObjects: (ids: string[], patch: Partial<CanvasObject>) => void;
  onAlign: (mode: AlignMode) => void;
  onAlignToTarget?: (mode: AlignMode, target: 'selection' | 'canvas' | 'key') => void;
  onMatchSizes?: (dim: 'width' | 'height' | 'both') => void;
  onAutoLayoutDiagram?: (layout: 'grid' | 'row' | 'col') => void;
  onDistribute: (axis: 'horizontal' | 'vertical') => void;
  onZOrder: (action: ZOrderAction) => void;
  onBooleanOp?: (op: BooleanOpType) => void;
  onEditPathNodes?: () => void;
  onConvertToPath?: () => void;
  onToggleOpenClosedPath?: () => void;
  onOutlineStroke?: () => void;
  onJoinPaths?: () => void;
  onCreateCompoundPath?: () => void;
  onRefinePath?: () => void;
  onBreakAnchorHandles?: () => void;
  onDuplicateAlongPath?: () => void;
  onConvertTextToPath?: () => void;
  onRemoveImageBackground?: () => void;
  onBakeImageAdjustments?: () => void;
  onResizeImagePixels?: (w: number, h: number) => void;
  onRotateImagePixels?: (angle: number) => void;
  onPerspectiveWarpImage?: (skewRatio: number) => void;
  onSaveSnapshot?: (label?: string) => void;
  onExportDxf?: () => void;
  onSaveCustomShape: () => void;
  onEnterCropMode?: () => void;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer?: (id: string) => void;
  onGroupLayers?: (ids: string[]) => void;
  onMergeSelectedLayers?: (ids: string[]) => void;
  onMergeVisibleLayers?: () => void;
  onFlattenLayers?: () => void;
  onDeleteLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<Layer>) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onUpdateCanvasSettings: (patch: Partial<CanvasSettings>) => void;
  cadConstraints?: CadConstraint[];
  lastConstraintSolve?: ConstraintSolveResult;
  onAddCadConstraint?: (type: CadConstraintType, targetValue?: number) => void;
  onToggleCadConstraint?: (id: string) => void;
  onRemoveCadConstraint?: (id: string) => void;
  onSolveCadConstraints?: () => void;
  cadBlocks?: CadBlockDefinition[];
  cadXrefs?: CadExternalReference[];
  allObjects?: CanvasObject[];
  onCreateCadBlock?: () => void;
  onInsertCadBlock?: (blockId: string) => void;
  onRenameCadBlock?: (blockId: string, name: string) => void;
  onDeleteCadBlock?: (blockId: string) => void;
  onExplodeCadBlock?: () => void;
  onAttachCadXref?: () => void;
  onToggleCadXref?: (id: string) => void;
  onUpdateCadXref?: (id: string, patch: Partial<CadExternalReference>) => void;
  onRemoveCadXref?: (id: string) => void;
  onAddAssociativeDim?: (targetId: string, dimensionType: CadDimensionType) => void;
  onReattachCadDimension?: (dimId: string, targetId: string) => void;
  onDetachCadDimensionToStatic?: (dimId: string) => void;
}

const MATH_SYMBOLS = [
  '∑', '∫', '∂', '√', '∞', '≈', '≠', '≤', '≥', '±',
  '×', '÷', 'π', 'θ', 'λ', 'Δ', 'Ω', 'µ', '→', '⇒',
];

const FONTS = [
  'Plus Jakarta Sans',
  'DM Sans',
  'JetBrains Mono',
  'Inter',
  'Roboto',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Arial',
  'Verdana',
  'Trebuchet MS',
];

const LAYER_COLORS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#64748b'];

const BLEND_MODES: BlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
];

export const RightInspector: React.FC<RightInspectorProps> = ({
  panelWidth,
  selectedObjects,
  layers,
  activeLayerId,
  canvasSettings,
  brushSettings,
  savedSwatches = [],
  colorHistory = [],
  customPalettes = [],
  activeTab,
  onChangeTab,
  artboards = [],
  activeArtboardId,
  onSelectArtboard,
  onAddArtboard,
  onDeleteArtboard,
  onBrushColorChange,
  onAddSwatch,
  onRemoveSwatch,
  onSaveCustomPalette,
  onDeleteCustomPalette,
  onPreviewObjects,
  onUpdateObjects,
  onAlign,
  onAlignToTarget,
  onMatchSizes,
  onAutoLayoutDiagram,
  onDistribute,
  onZOrder,
  onBooleanOp,
  onEditPathNodes,
  onConvertToPath,
  onToggleOpenClosedPath,
  onOutlineStroke,
  onJoinPaths,
  onCreateCompoundPath,
  onRefinePath,
  onBreakAnchorHandles,
  onDuplicateAlongPath,
  onConvertTextToPath,
  onRemoveImageBackground,
  onBakeImageAdjustments,
  onResizeImagePixels,
  onRotateImagePixels,
  onPerspectiveWarpImage,
  onSaveSnapshot,
  onExportDxf,
  onSaveCustomShape,
  onEnterCropMode,
  onSelectLayer,
  onAddLayer,
  onDuplicateLayer,
  onGroupLayers,
  onMergeSelectedLayers,
  onMergeVisibleLayers,
  onFlattenLayers,
  onDeleteLayer,
  onUpdateLayer,
  onMoveLayer,
  onUpdateCanvasSettings,
  cadConstraints = [],
  lastConstraintSolve,
  onAddCadConstraint,
  onToggleCadConstraint,
  onRemoveCadConstraint,
  onSolveCadConstraints,
  cadBlocks = [],
  cadXrefs = [],
  allObjects = [],
  onCreateCadBlock,
  onInsertCadBlock,
  onRenameCadBlock,
  onDeleteCadBlock,
  onExplodeCadBlock,
  onAttachCadXref,
  onToggleCadXref,
  onUpdateCadXref,
  onRemoveCadXref,
  onAddAssociativeDim,
  onReattachCadDimension,
  onDetachCadDimensionToStatic,
}) => {
  const [internalTab, setInternalTab] = useState<InspectorTab>('properties');
  const [lockAspectRatio, setLockAspectRatio] = useState<boolean>(false);
  const [alignTarget, setAlignTarget] = useState<'selection' | 'canvas' | 'key'>('selection');
  const [fontSearch, setFontSearch] = useState<string>('');
  const [layerSearch, setLayerSearch] = useState<string>('');
  const [selectedLayerIds, setSelectedLayerIds] = useState<string[]>([]);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingLayerName, setEditingLayerName] = useState<string>('');
  const [constraintValueInput, setConstraintValueInput] = useState<string>('120');
  const [reattachTargetId, setReattachTargetId] = useState<string>('');

  const tab = activeTab ?? internalTab;
  const setTab = (next: InspectorTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };

  const first = selectedObjects[0] ?? null;
  const selIds = selectedObjects.map((o) => o.id);

  const patchAll = (patch: Partial<CanvasObject>) => {
    if (selIds.length === 0) return;
    onUpdateObjects(selIds, patch);
  };
  const previewAll = (patch: Partial<CanvasObject>) => {
    if (selIds.length === 0) return;
    (onPreviewObjects ?? onUpdateObjects)(selIds, patch);
  };

  const patchImageAdj = (patch: Partial<ImageAdjustments>) => {
    if (!first) return;
    const base = createDefaultImageAdjustments(first.imageAdjustments);
    patchAll({ imageAdjustments: { ...base, ...patch } });
  };

  const TAB_LABELS: { id: InspectorTab; label: string }[] = [
    { id: 'properties', label: 'Props' },
    { id: 'color', label: 'Color' },
    { id: 'effects', label: 'Effects' },
    { id: 'layers', label: 'Layers' },
    { id: 'canvas', label: 'Canvas' },
  ];

  return (
    <aside
      data-testid="uds-right-inspector"
      style={{ width: panelWidth }}
      className="hidden md:flex max-w-[244px] lg:max-w-none flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shrink-0 z-30"
    >
      {/* Tab Switcher */}
      <div className="grid grid-cols-5 border-b border-slate-200 dark:border-slate-800 p-1 gap-0.5 bg-slate-50 dark:bg-slate-950/40">
        {TAB_LABELS.map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`uds-inspector-tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-4 text-xs">
        {tab === 'properties' && (
          <>
            {!first ? (
              <div className="py-10 text-center text-slate-500 dark:text-slate-400 space-y-2">
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  No object selected
                </p>
                <p className="text-[11px] leading-relaxed">
                  Click any shape, freehand stroke, diagram node, or circuit component on the canvas to edit its properties.
                </p>
              </div>
            ) : (
              <>
                {/* Header & Lock / Custom Library */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={first.name}
                    aria-label="Object name"
                    onChange={(e) => patchAll({ name: e.target.value })}
                    className="font-semibold text-xs text-slate-900 dark:text-white bg-transparent border border-transparent focus:border-blue-500 rounded px-1.5 py-1 flex-1 min-w-0 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => patchAll({ locked: !first.locked })}
                    title={first.locked ? 'Unlock Object' : 'Lock Object'}
                    aria-label={first.locked ? 'Unlock object' : 'Lock object'}
                    className={`p-1.5 rounded border ${
                      first.locked
                        ? 'border-amber-500 text-amber-600 bg-amber-50 dark:bg-amber-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {first.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                  {selectedObjects.length === 1 && isObjectCroppable(first) && onEnterCropMode && (
                    <button
                      type="button"
                      onClick={onEnterCropMode}
                      title="Crop Selected Image or Object (C)"
                      aria-label="Enter Crop Mode"
                      className="p-1.5 rounded border border-amber-400/70 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                    >
                      <Crop className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSaveCustomShape}
                    title="Save to Custom Shape Library"
                    aria-label="Save selection to custom shape library"
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Arrange: Alignment, Distribution, Z-Order, Flip */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Arrange &amp; Align
                    </div>
                    <div className="flex items-center gap-0.5 text-[10px]">
                      {(['selection', 'canvas', 'key'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setAlignTarget(t)}
                          className={`px-1.5 py-0.5 rounded capitalize ${
                            alignTarget === t
                              ? 'bg-blue-600 text-white font-semibold'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {t === 'canvas' ? 'Page' : t === 'selection' ? 'Sel' : 'Key'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {(['left', 'center', 'right', 'top', 'middle', 'bottom'] as AlignMode[]).map((mode) => {
                      const handleClick = () =>
                        onAlignToTarget ? onAlignToTarget(mode, alignTarget) : onAlign(mode);
                      const iconMap: Record<AlignMode, React.ReactNode> = {
                        left: <AlignStartVertical className="w-3.5 h-3.5" />,
                        center: <AlignCenterVertical className="w-3.5 h-3.5" />,
                        right: <AlignEndVertical className="w-3.5 h-3.5" />,
                        top: <AlignStartHorizontal className="w-3.5 h-3.5" />,
                        middle: <AlignCenterHorizontal className="w-3.5 h-3.5" />,
                        bottom: <AlignEndHorizontal className="w-3.5 h-3.5" />,
                      };
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={handleClick}
                          title={`Align ${mode}`}
                          aria-label={`Align ${mode}`}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-center"
                        >
                          {iconMap[mode]}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-6 gap-1">
                    <button type="button" onClick={() => onZOrder('front')} title="Bring to Front" aria-label="Bring to Front" className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-center">
                      <BringToFront className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => onZOrder('forward')} title="Bring Forward" aria-label="Bring Forward" className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-center">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => onZOrder('backward')} title="Send Backward" aria-label="Send Backward" className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-center">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => onZOrder('back')} title="Send to Back" aria-label="Send to Back" className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-center">
                      <SendToBack className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => patchAll({ flipX: !first.flipX })} title="Flip Horizontal" aria-label="Flip Horizontal" className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-center">
                      <FlipHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => patchAll({ flipY: !first.flipY })} title="Flip Vertical" aria-label="Flip Vertical" className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-center">
                      <FlipVertical className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {selectedObjects.length >= 2 && (onMatchSizes || onAutoLayoutDiagram) && (
                    <div className="space-y-1">
                      {onMatchSizes && (
                        <div className="grid grid-cols-3 gap-1">
                          <button type="button" onClick={() => onMatchSizes('width')} className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px]">
                            Match W
                          </button>
                          <button type="button" onClick={() => onMatchSizes('height')} className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px]">
                            Match H
                          </button>
                          <button type="button" onClick={() => onMatchSizes('both')} className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px]">
                            Match Both
                          </button>
                        </div>
                      )}
                      {onAutoLayoutDiagram && (
                        <div className="grid grid-cols-3 gap-1">
                          <button type="button" onClick={() => onAutoLayoutDiagram('grid')} className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px]">
                            Auto Grid
                          </button>
                          <button type="button" onClick={() => onAutoLayoutDiagram('row')} className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px]">
                            Auto Row
                          </button>
                          <button type="button" onClick={() => onAutoLayoutDiagram('col')} className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px]">
                            Auto Col
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedObjects.length >= 3 && (
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => onDistribute('horizontal')}
                        className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
                      >
                        Distribute Horiz
                      </button>
                      <button
                        type="button"
                        onClick={() => onDistribute('vertical')}
                        className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
                      >
                        Distribute Vert
                      </button>
                    </div>
                  )}

                  {selectedObjects.length >= 2 && onBooleanOp && (
                    <div className="space-y-1 pt-1">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        Boolean &amp; Path Combine
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'union', label: 'Union' },
                            { id: 'subtract', label: 'Subtract' },
                            { id: 'intersect', label: 'Intersect' },
                            { id: 'exclude', label: 'Exclude' },
                            { id: 'combine', label: 'Combine' },
                          ] as const
                        ).map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => onBooleanOp(b.id)}
                            className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Transform / Geometry */}
                {first.kind !== 'connector' && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Transform
                      </span>
                      <button
                        type="button"
                        onClick={() => setLockAspectRatio((v) => !v)}
                        title="Lock aspect ratio when resizing W/H"
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border ${
                          lockAspectRatio
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-500'
                        }`}
                      >
                        <Link2 className="w-3 h-3" />
                        <span>{lockAspectRatio ? 'Ratio Locked' : 'Free Ratio'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500">X</span>
                        <input
                          type="number"
                          value={Math.round(first.x)}
                          onChange={(e) => patchAll({ x: Number(e.target.value) })}
                          className="w-16 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500">Y</span>
                        <input
                          type="number"
                          value={Math.round(first.y)}
                          onChange={(e) => patchAll({ y: Number(e.target.value) })}
                          className="w-16 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500">W</span>
                        <input
                          type="number"
                          min={8}
                          value={Math.round(first.width)}
                          onChange={(e) => {
                            const nextW = Math.max(8, Number(e.target.value) || 8);
                            const nextH =
                              lockAspectRatio && first.width > 0
                                ? Math.max(8, Math.round((nextW / first.width) * first.height))
                                : first.height;
                            if (selectedObjects.length === 1 && (first.points || first.svgPathD)) {
                              patchAll(scalePathObjectToSize(first, nextW, nextH));
                            } else if (lockAspectRatio && first.width > 0) {
                              patchAll({ width: nextW, height: nextH });
                            } else {
                              patchAll({ width: nextW });
                            }
                          }}
                          className="w-16 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500">H</span>
                        <input
                          type="number"
                          min={8}
                          value={Math.round(first.height)}
                          onChange={(e) => {
                            const nextH = Math.max(8, Number(e.target.value) || 8);
                            const nextW =
                              lockAspectRatio && first.height > 0
                                ? Math.max(8, Math.round((nextH / first.height) * first.width))
                                : first.width;
                            if (selectedObjects.length === 1 && (first.points || first.svgPathD)) {
                              patchAll(scalePathObjectToSize(first, nextW, nextH));
                            } else if (lockAspectRatio && first.height > 0) {
                              patchAll({ width: nextW, height: nextH });
                            } else {
                              patchAll({ height: nextH });
                            }
                          }}
                          className="w-16 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      <button type="button" onClick={() => patchAll({ x: first.x - 1 })} className="py-0.5 rounded border border-slate-200 dark:border-slate-800 text-[10px]">X -1</button>
                      <button type="button" onClick={() => patchAll({ x: first.x + 1 })} className="py-0.5 rounded border border-slate-200 dark:border-slate-800 text-[10px]">X +1</button>
                      <button type="button" onClick={() => patchAll({ y: first.y - 1 })} className="py-0.5 rounded border border-slate-200 dark:border-slate-800 text-[10px]">Y -1</button>
                      <button type="button" onClick={() => patchAll({ y: first.y + 1 })} className="py-0.5 rounded border border-slate-200 dark:border-slate-800 text-[10px]">Y +1</button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 w-16">Rotate</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={first.rotation}
                        onChange={(e) => patchAll({ rotation: Number(e.target.value) })}
                        className="flex-1 accent-blue-600"
                      />
                      <span className="font-mono-num w-10 text-right">{first.rotation}°</span>
                      <button
                        type="button"
                        onClick={() => patchAll({ rotation: (first.rotation + 90) % 360 })}
                        className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px]"
                      >
                        +90°
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500">Skew X</span>
                        <input
                          type="number"
                          min={-45}
                          max={45}
                          value={first.skewX ?? 0}
                          onChange={(e) => patchAll({ skewX: Number(e.target.value) })}
                          className="w-12 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500">Skew Y</span>
                        <input
                          type="number"
                          min={-45}
                          max={45}
                          value={first.skewY ?? 0}
                          onChange={(e) => patchAll({ skewY: Number(e.target.value) })}
                          className="w-12 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Vector Path & Node Tools */}
                {(first.kind === 'shape' || first.kind === 'path' || first.kind === 'freehand') && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Vector Path Tools
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {onEditPathNodes && (
                        <button type="button" onClick={onEditPathNodes} className="py-1 px-2 rounded border border-blue-500/40 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-[11px] font-medium">
                          Edit Nodes
                        </button>
                      )}
                      {first.kind === 'shape' && onConvertToPath && (
                        <button type="button" onClick={onConvertToPath} className="py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          Convert to Path
                        </button>
                      )}
                      {(first.kind === 'path' || first.kind === 'freehand') && onToggleOpenClosedPath && (
                        <button type="button" onClick={onToggleOpenClosedPath} className="py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          {first.closed ? 'Open Path' : 'Close Path'}
                        </button>
                      )}
                      {onOutlineStroke && (
                        <button type="button" onClick={onOutlineStroke} className="py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          Outline Stroke
                        </button>
                      )}
                      {onRefinePath && (first.points?.length ?? 0) >= 3 && (
                        <button type="button" onClick={onRefinePath} className="py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          Simplify Curve
                        </button>
                      )}
                      {onBreakAnchorHandles && (first.points?.length ?? 0) >= 2 && (
                        <button type="button" onClick={onBreakAnchorHandles} className="py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          Break Handles
                        </button>
                      )}
                      {selectedObjects.length >= 2 && onJoinPaths && (
                        <button type="button" onClick={onJoinPaths} className="py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          Join Paths
                        </button>
                      )}
                      {selectedObjects.length >= 2 && onCreateCompoundPath && (
                        <button type="button" onClick={onCreateCompoundPath} className="py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          Compound Path
                        </button>
                      )}
                      {selectedObjects.length >= 2 && onDuplicateAlongPath && (
                        <button type="button" onClick={onDuplicateAlongPath} className="col-span-2 py-1 px-2 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]">
                          Duplicate Along Path
                        </button>
                      )}
                      {first.blockId && onExplodeCadBlock && (
                        <button type="button" onClick={onExplodeCadBlock} className="col-span-2 py-1 px-2 rounded border border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 text-[11px]">
                          Explode CAD Block Instance
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* CAD Dimension & Associative Reference Inspector */}
                {isCadDimensionObject(first) && first.cad && (() => {
                  const cad = first.cad;
                  const dimStyle = createDefaultCadDimStyle(cad.style ?? canvasSettings.cadDimStyle);
                  const candidates = allObjects.filter(
                    (o) => o.id !== first.id && !isCadDimensionObject(o)
                  );
                  const linkedTarget1 = cad.refObjectId
                    ? allObjects.find((o) => o.id === cad.refObjectId)
                    : undefined;
                  const linkedTarget2 = cad.refObjectId2
                    ? allObjects.find((o) => o.id === cad.refObjectId2)
                    : undefined;
                  const isBrokenAssociation = Boolean(
                    cad.detached ||
                      (cad.refObjectId && !linkedTarget1) ||
                      (cad.refObjectId2 && !linkedTarget2)
                  );
                  const chosenTargetId =
                    reattachTargetId && candidates.some((c) => c.id === reattachTargetId)
                      ? reattachTargetId
                      : candidates[0]?.id ?? '';

                  const patchCad = (patch: Partial<NonNullable<CanvasObject['cad']>>) => {
                    patchAll({
                      cad: {
                        ...cad,
                        ...patch,
                      },
                    });
                  };

                  const patchDimStyle = (patch: Partial<CadDimensionStyle>) => {
                    patchCad({
                      style: {
                        ...dimStyle,
                        ...patch,
                      },
                    });
                  };

                  return (
                    <div
                      data-testid="uds-cad-dimension-panel"
                      className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          CAD Dimension
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[10px] font-mono-num capitalize">
                          {cad.dimensionType ?? cad.kind}
                        </span>
                      </div>

                      <div className="flex items-center justify-between px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px]">
                        <span className="text-slate-500">Measured</span>
                        <span
                          data-testid="uds-cad-dim-measured"
                          className="font-mono-num font-semibold text-slate-900 dark:text-slate-100"
                        >
                          {cad.annotation ?? `${(cad.measuredValue ?? 0).toFixed(2)} ${cad.unit ?? canvasSettings.unit}`}
                        </span>
                      </div>

                      {isBrokenAssociation && (
                        <div
                          data-testid="uds-cad-detached-alert"
                          className="p-2 rounded border border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Broken Association (DETACHED)</span>
                          </div>
                          <p className="text-[10px] leading-snug opacity-90">
                            The referenced CAD target was removed or disconnected. Re-attach to a geometry object or convert to a static dimension.
                          </p>
                          {candidates.length > 0 && onReattachCadDimension && (
                            <div className="flex items-center gap-1">
                              <select
                                aria-label="Re-attach target object"
                                value={chosenTargetId}
                                onChange={(e) => setReattachTargetId(e.target.value)}
                                className="flex-1 min-w-0 px-1.5 py-1 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-[10px]"
                              >
                                {candidates.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                data-testid="uds-cad-reattach-btn"
                                onClick={() => chosenTargetId && onReattachCadDimension(first.id, chosenTargetId)}
                                className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-semibold shrink-0 cursor-pointer"
                              >
                                Re-attach
                              </button>
                            </div>
                          )}
                          {onDetachCadDimensionToStatic && (
                            <button
                              type="button"
                              data-testid="uds-cad-static-btn"
                              onClick={() => onDetachCadDimensionToStatic(first.id)}
                              className="w-full py-1 px-2 rounded border border-amber-400 bg-white/80 dark:bg-slate-900/60 hover:bg-white text-[10px] font-medium cursor-pointer"
                            >
                              Convert to Static Dimension
                            </button>
                          )}
                        </div>
                      )}

                      {!isBrokenAssociation && (
                        <div className="space-y-1.5">
                          {linkedTarget1 ? (
                            <div className="flex items-center justify-between gap-1 px-2 py-1 rounded border border-emerald-300/70 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-[10px]">
                              <span className="truncate text-emerald-800 dark:text-emerald-300">
                                Linked: {linkedTarget1.name}
                                {linkedTarget2 && linkedTarget2.id !== linkedTarget1.id ? ` ↔ ${linkedTarget2.name}` : ''}
                              </span>
                              {onDetachCadDimensionToStatic && (
                                <button
                                  type="button"
                                  data-testid="uds-cad-unlink-btn"
                                  onClick={() => onDetachCadDimensionToStatic(first.id)}
                                  title="Unlink associative target"
                                  aria-label="Unlink associative target"
                                  className="px-1.5 py-0.5 rounded border border-emerald-400/60 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                                >
                                  <Unlink className="w-3 h-3" />
                                  <span>Static</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            candidates.length > 0 && onReattachCadDimension && (
                              <div className="flex items-center gap-1">
                                <select
                                  aria-label="Attach dimension to object"
                                  value={chosenTargetId}
                                  onChange={(e) => setReattachTargetId(e.target.value)}
                                  className="flex-1 min-w-0 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px]"
                                >
                                  {candidates.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  data-testid="uds-cad-attach-btn"
                                  onClick={() => chosenTargetId && onReattachCadDimension(first.id, chosenTargetId)}
                                  className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-semibold shrink-0 cursor-pointer"
                                >
                                  Link Obj
                                </button>
                              </div>
                            )
                          )}
                        </div>
                      )}

                      {/* Override Dimension Text & Reset */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-500">
                          <span>Text Override</span>
                          {cad.isOverridden && (
                            <button
                              type="button"
                              data-testid="uds-cad-reset-override-btn"
                              onClick={() => patchCad({ isOverridden: false, overriddenText: undefined })}
                              className="inline-flex items-center gap-0.5 text-sky-600 hover:underline cursor-pointer"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              <span>Reset Measured</span>
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          aria-label="Dimension text override"
                          placeholder={cad.annotation ?? 'Custom label (leave blank for auto)'}
                          value={cad.isOverridden ? cad.overriddenText ?? '' : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            patchCad({
                              isOverridden: val.length > 0,
                              overriddenText: val.length > 0 ? val : undefined,
                            });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-mono-num outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500">Offset</span>
                          <input
                            type="number"
                            aria-label="Dimension line offset"
                            min={-240}
                            max={240}
                            step={4}
                            value={Math.round(cad.dimLineOffset ?? -28)}
                            onChange={(e) => patchCad({ dimLineOffset: Number(e.target.value) })}
                            className="w-12 text-right font-mono-num bg-transparent outline-none"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 cursor-pointer">
                          <span className="text-[10px] text-slate-500">Lock Pos</span>
                          <input
                            type="checkbox"
                            aria-label="Lock dimension position"
                            checked={Boolean(cad.lockedPosition)}
                            onChange={(e) => patchCad({ lockedPosition: e.target.checked })}
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label="Dimension number format"
                          value={dimStyle.numberFormat}
                          onChange={(e) =>
                            patchDimStyle({ numberFormat: e.target.value as CadNumberFormat })
                          }
                          className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px]"
                        >
                          <option value="decimal">Format: Decimal</option>
                          <option value="architectural">Architectural</option>
                          <option value="engineering">Engineering</option>
                          <option value="fractional">Fractional</option>
                        </select>
                        <select
                          aria-label="Dimension arrow style"
                          value={dimStyle.arrowStyle}
                          onChange={(e) =>
                            patchDimStyle({ arrowStyle: e.target.value as CadArrowStyle })
                          }
                          className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px]"
                        >
                          <option value="closedFilled">Arrow: Filled</option>
                          <option value="open">Arrow: Open</option>
                          <option value="tick">Arch Tick</option>
                          <option value="dot">Dot</option>
                          <option value="none">No Arrow</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                          <span className="text-[10px] text-slate-500">Precision</span>
                          <input
                            type="number"
                            aria-label="Dimension precision"
                            min={0}
                            max={4}
                            value={dimStyle.precision}
                            onChange={(e) =>
                              patchDimStyle({
                                precision: Math.max(0, Math.min(4, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-10 text-right font-mono-num bg-transparent outline-none"
                          />
                        </label>
                        <select
                          aria-label="Dimension text position"
                          value={dimStyle.textPosition}
                          onChange={(e) =>
                            patchDimStyle({
                              textPosition: e.target.value as CadDimensionStyle['textPosition'],
                            })
                          }
                          className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px]"
                        >
                          <option value="above">Text: Above</option>
                          <option value="centered">Text: Centered</option>
                          <option value="below">Text: Below</option>
                          <option value="outside">Text: Outside</option>
                        </select>
                      </div>
                    </div>
                  );
                })()}

                {/* Quick Associative Dimension Creation for Selected Geometry */}
                {!isCadDimensionObject(first) &&
                  selectedObjects.length === 1 &&
                  onAddAssociativeDim &&
                  first.kind !== 'connector' && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Associative CAD Dimension
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[10px]">
                        <button
                          type="button"
                          data-testid="uds-add-assoc-dim-h"
                          onClick={() => onAddAssociativeDim(first.id, 'horizontal')}
                          className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer"
                        >
                          + Width
                        </button>
                        <button
                          type="button"
                          data-testid="uds-add-assoc-dim-v"
                          onClick={() => onAddAssociativeDim(first.id, 'vertical')}
                          className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer"
                        >
                          + Height
                        </button>
                        <button
                          type="button"
                          data-testid="uds-add-assoc-dim-r"
                          onClick={() => onAddAssociativeDim(first.id, 'radius')}
                          className="py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer"
                        >
                          + Radius
                        </button>
                      </div>
                    </div>
                  )}

                {/* CAD Parametric Constraints & Solver */}
                {onAddCadConstraint && (
                  <div data-testid="uds-cad-constraints-panel" className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5 text-sky-600" />
                        CAD Constraints ({cadConstraints.length})
                      </span>
                      {onSolveCadConstraints && (
                        <button
                          type="button"
                          data-testid="uds-solve-constraints-btn"
                          onClick={onSolveCadConstraints}
                          className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-semibold cursor-pointer"
                        >
                          Solve &amp; Verify
                        </button>
                      )}
                    </div>
                    {lastConstraintSolve && (
                      <div
                        data-testid="uds-constraint-status"
                        className={`px-2 py-1 rounded border text-[10px] font-medium ${
                          lastConstraintSolve.status === 'fullyConstrained'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                            : lastConstraintSolve.status === 'conflicting'
                            ? 'bg-red-50 border-red-300 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300'
                            : 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                        }`}
                      >
                        <div>
                          {lastConstraintSolve.status === 'fullyConstrained'
                            ? 'Fully Constrained'
                            : lastConstraintSolve.status === 'conflicting'
                            ? 'Conflicting Constraints'
                            : lastConstraintSolve.status === 'underConstrained'
                            ? `Under-Constrained (${lastConstraintSolve.degreesOfFreedom} DOF)`
                            : 'Unverified'}
                        </div>
                        <div className="text-[9px] opacity-85">
                          {lastConstraintSolve.message} (max residual {lastConstraintSolve.maxResidual.toFixed(2)}px)
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-1 text-[10px]">
                      {(['horizontal', 'vertical', 'fixed', 'parallel', 'perpendicular', 'equalLength', 'equalRadius', 'coincident'] as CadConstraintType[]).map((ct) => (
                        <button
                          key={ct}
                          type="button"
                          onClick={() => onAddCadConstraint(ct)}
                          className="py-1 px-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 capitalize truncate cursor-pointer"
                        >
                          {ct === 'equalLength' ? 'Eq Len' : ct === 'equalRadius' ? 'Eq Rad' : ct}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        aria-label="Dimensional constraint target value"
                        value={constraintValueInput}
                        onChange={(e) => setConstraintValueInput(e.target.value)}
                        className="w-16 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-[10px]"
                      />
                      {(['distance', 'radius', 'angle'] as CadConstraintType[]).map((dt) => (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => onAddCadConstraint(dt, Number(constraintValueInput) || 100)}
                          className="flex-1 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] capitalize cursor-pointer"
                        >
                          {dt}
                        </button>
                      ))}
                    </div>
                    {cadConstraints.length > 0 && (
                      <div className="space-y-1 max-h-28 overflow-y-auto">
                        {cadConstraints.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-[10px]"
                          >
                            <label className="flex items-center gap-1 min-w-0 flex-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={c.enabled}
                                onChange={() => onToggleCadConstraint?.(c.id)}
                              />
                              <span className="truncate font-mono-num">
                                {c.type}
                                {typeof c.targetValue === 'number' ? ` = ${c.targetValue}` : ''}
                              </span>
                            </label>
                            {onRemoveCadConstraint && (
                              <button
                                type="button"
                                onClick={() => onRemoveCadConstraint(c.id)}
                                className="text-red-500 p-0.5"
                                aria-label="Remove constraint"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Appearance: Fill, Gradient, Stroke, Opacity, Shadow */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Appearance
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                      <span>Fill</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            patchAll(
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
                          aria-label="Toggle fill transparency"
                          className={`text-[10px] underline ${
                            isTransparentColor(first.fill) && !first.gradient?.enabled
                              ? 'text-blue-600 dark:text-blue-400 font-semibold'
                              : 'text-slate-500'
                          }`}
                        >
                          {isTransparentColor(first.fill) && !first.gradient?.enabled ? 'Opaque' : 'Transp.'}
                        </button>
                        <ColorInput
                          aria-label="Fill color"
                          value={first.fill}
                          fallback="#eff6ff"
                          onPreview={(hex) =>
                            previewAll({
                              fill: hex,
                              ...(first.gradient?.enabled
                                ? { gradient: { ...first.gradient, enabled: false } }
                                : {}),
                            })
                          }
                          onChange={(hex) =>
                            patchAll({
                              fill: hex,
                              ...(first.gradient?.enabled
                                ? { gradient: { ...first.gradient, enabled: false } }
                                : {}),
                            })
                          }
                          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                      <span>Stroke</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            patchAll(
                              isTransparentColor(first.stroke)
                                ? { stroke: '#0f172a', strokeWidth: first.strokeWidth > 0 ? first.strokeWidth : 2 }
                                : { stroke: 'none' }
                            )
                          }
                          aria-label="Toggle stroke transparency"
                          className={`text-[10px] underline ${
                            isTransparentColor(first.stroke)
                              ? 'text-blue-600 dark:text-blue-400 font-semibold'
                              : 'text-slate-500'
                          }`}
                        >
                          {isTransparentColor(first.stroke) ? 'Opaque' : 'Transp.'}
                        </button>
                        <ColorInput
                          aria-label="Stroke color"
                          value={first.stroke}
                          fallback="#0f172a"
                          onPreview={(hex) =>
                            previewAll({
                              stroke: hex,
                              ...(first.strokeWidth <= 0 ? { strokeWidth: 2 } : {}),
                            })
                          }
                          onChange={(hex) =>
                            patchAll({
                              stroke: hex,
                              ...(first.strokeWidth <= 0 ? { strokeWidth: 2 } : {}),
                            })
                          }
                          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Canva-style quick fill palette */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <TransparentSwatchButton
                      active={isTransparentColor(first.fill) && !first.gradient?.enabled}
                      aria-label="Palette fill transparent"
                      title="Transparent Fill"
                      sizeClass="w-5 h-5"
                      roundedClass="rounded-md"
                      onClick={() =>
                        patchAll({
                          fill: 'none',
                          ...(first.gradient?.enabled
                            ? { gradient: { ...first.gradient, enabled: false } }
                            : {}),
                        })
                      }
                    />
                    {['#2563eb', '#7c3aed', '#e11d48', '#f59e0b', '#10b981', '#06b6d4', '#0f172a', '#eff6ff', '#ffffff'].map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() =>
                          patchAll({
                            fill: swatch,
                            ...(first.gradient?.enabled
                              ? { gradient: { ...first.gradient, enabled: false } }
                              : {}),
                          })
                        }
                        aria-label={`Palette fill ${swatch}`}
                        className={`w-5 h-5 rounded-md border transition-transform hover:scale-110 ${
                          first.fill === swatch && !first.gradient?.enabled ? 'ring-2 ring-blue-500 ring-offset-1' : 'border-slate-300 dark:border-slate-700'
                        }`}
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                      <span>Width</span>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        step={0.5}
                        value={first.strokeWidth}
                        onChange={(e) => patchAll({ strokeWidth: Number(e.target.value) })}
                        className="w-12 text-right font-mono-num bg-transparent outline-none"
                      />
                    </label>
                    <select
                      value={first.strokeStyle}
                      aria-label="Border style"
                      onChange={(e) => patchAll({ strokeStyle: e.target.value as StrokeStyle })}
                      className="bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 outline-none"
                    >
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 w-16">Opacity</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(first.opacity * 100)}
                      onChange={(e) => patchAll({ opacity: Number(e.target.value) / 100 })}
                      className="flex-1 accent-blue-600"
                    />
                    <span className="font-mono-num w-9 text-right">
                      {Math.round(first.opacity * 100)}%
                    </span>
                  </div>

                  {/* Stroke Cap, Join, Pattern & Glow */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Stroke cap"
                      value={first.strokeCap ?? 'round'}
                      onChange={(e) => patchAll({ strokeCap: e.target.value as StrokeCap })}
                      className="bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 outline-none text-[11px]"
                    >
                      <option value="butt">Cap: Butt</option>
                      <option value="round">Cap: Round</option>
                      <option value="square">Cap: Square</option>
                    </select>
                    <select
                      aria-label="Stroke join"
                      value={first.strokeJoin ?? 'round'}
                      onChange={(e) => patchAll({ strokeJoin: e.target.value as StrokeJoin })}
                      className="bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 outline-none text-[11px]"
                    >
                      <option value="miter">Join: Miter</option>
                      <option value="round">Join: Round</option>
                      <option value="bevel">Join: Bevel</option>
                    </select>
                  </div>

                  {/* Gradient, Pattern, Shadow & Glow Toggles */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        patchAll({
                          gradient: {
                            enabled: !first.gradient?.enabled,
                            startColor: first.gradient?.startColor ?? '#eff6ff',
                            endColor: first.gradient?.endColor ?? '#bfdbfe',
                            angle: first.gradient?.angle ?? 45,
                          },
                        })
                      }
                      className={`py-1 rounded border text-[11px] font-medium ${
                        first.gradient?.enabled
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Gradient Fill
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchAll({
                          shadow: {
                            enabled: !first.shadow?.enabled,
                            color: 'rgba(15, 23, 42, 0.25)',
                            blur: 8,
                            offsetX: 0,
                            offsetY: 4,
                          },
                        })
                      }
                      className={`py-1 rounded border text-[11px] font-medium ${
                        first.shadow?.enabled
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Drop Shadow
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchAll({
                          patternFill: {
                            enabled: !first.patternFill?.enabled,
                            pattern: first.patternFill?.pattern ?? 'stripes',
                            color: first.patternFill?.color ?? '#334155',
                            spacing: first.patternFill?.spacing ?? 10,
                          },
                        })
                      }
                      className={`py-1 rounded border text-[11px] font-medium ${
                        first.patternFill?.enabled
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Pattern Fill
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchAll({
                          outerGlow: {
                            enabled: !first.outerGlow?.enabled,
                            color: first.outerGlow?.color ?? '#38bdf8',
                            blur: first.outerGlow?.blur ?? 8,
                            offsetX: 0,
                            offsetY: 0,
                          },
                        })
                      }
                      className={`py-1 rounded border text-[11px] font-medium ${
                        first.outerGlow?.enabled
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Outer Glow
                    </button>
                  </div>

                  {first.gradient?.enabled && (
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 p-2 rounded border border-slate-200 dark:border-slate-800">
                      <ColorInput
                        aria-label="Gradient start color"
                        value={first.gradient.startColor}
                        fallback="#eff6ff"
                        onPreview={(hex) =>
                          previewAll({ gradient: { ...first.gradient!, startColor: hex } })
                        }
                        onChange={(hex) =>
                          patchAll({ gradient: { ...first.gradient!, startColor: hex } })
                        }
                        className="w-6 h-6 rounded"
                      />
                      <span className="text-slate-400">→</span>
                      <ColorInput
                        aria-label="Gradient end color"
                        value={first.gradient.endColor}
                        fallback="#bfdbfe"
                        onPreview={(hex) =>
                          previewAll({ gradient: { ...first.gradient!, endColor: hex } })
                        }
                        onChange={(hex) =>
                          patchAll({ gradient: { ...first.gradient!, endColor: hex } })
                        }
                        className="w-6 h-6 rounded"
                      />
                      <input
                        type="number"
                        value={first.gradient.angle}
                        onChange={(e) =>
                          patchAll({ gradient: { ...first.gradient!, angle: Number(e.target.value) } })
                        }
                        className="w-12 ml-auto text-right font-mono-num bg-transparent border border-slate-200 dark:border-slate-700 rounded px-1"
                      />
                      <span>°</span>
                    </div>
                  )}
                </div>

                {/* Polygon / Star Specifics */}
                {(first.shapeVariant === 'polygon' || first.shapeVariant === 'star') && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex justify-between">
                      <span>{first.shapeVariant === 'polygon' ? 'Polygon Sides' : 'Star Points'}</span>
                      <span className="font-mono-num">
                        {first.shapeVariant === 'polygon' ? first.polygonSides ?? 6 : first.starPoints ?? 5}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={12}
                      value={first.shapeVariant === 'polygon' ? first.polygonSides ?? 6 : first.starPoints ?? 5}
                      onChange={(e) =>
                        patchAll(
                          first.shapeVariant === 'polygon'
                            ? { polygonSides: Number(e.target.value) }
                            : { starPoints: Number(e.target.value) }
                        )
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>
                )}

                {/* Connector / Wire Routing & Crow's Foot Markers */}
                {first.kind === 'connector' && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Connector / Wire Routing
                    </div>
                    <select
                      value={first.routing ?? 'orthogonal'}
                      onChange={(e) => patchAll({ routing: e.target.value as ConnectorRouting })}
                      className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                    >
                      <option value="orthogonal">Orthogonal (Manhattan)</option>
                      <option value="straight">Straight Line</option>
                      <option value="curved">Smooth Curved</option>
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={first.startHead ?? 'none'}
                        aria-label="Start marker"
                        onChange={(e) => patchAll({ startHead: e.target.value as ArrowHeadType })}
                        className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                      >
                        <option value="none">Start: None</option>
                        <option value="triangle">Start: Arrow</option>
                        <option value="diamond">Start: Diamond</option>
                        <option value="circle">Start: Circle</option>
                        <option value="crow_one">ER: One (||)</option>
                        <option value="crow_many">ER: Many (&lt;)</option>
                      </select>
                      <select
                        value={first.endHead ?? 'triangle'}
                        aria-label="End marker"
                        onChange={(e) => patchAll({ endHead: e.target.value as ArrowHeadType })}
                        className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                      >
                        <option value="none">End: None</option>
                        <option value="triangle">End: Arrow</option>
                        <option value="open">End: Open</option>
                        <option value="diamond">End: Diamond</option>
                        <option value="crow_one">ER: One (||)</option>
                        <option value="crow_many">ER: Many (&lt;)</option>
                        <option value="crow_zero_many">ER: Zero/Many (o&lt;)</option>
                        <option value="crow_one_many">ER: One/Many (|&lt;)</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      placeholder="Connection label (e.g. 1:N, 5V Rail)"
                      value={first.connectorLabel ?? ''}
                      onChange={(e) => patchAll({ connectorLabel: e.target.value })}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                    />
                  </div>
                )}

                {/* Electrical Component Properties */}
                {first.electrical && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Electrical Parameters
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Ref (R1)"
                        value={first.electrical.refDes ?? ''}
                        onChange={(e) =>
                          patchAll({ electrical: { ...first.electrical, refDes: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num"
                      />
                      <input
                        type="text"
                        placeholder="Value (10kΩ)"
                        value={first.electrical.value ?? ''}
                        onChange={(e) =>
                          patchAll({ electrical: { ...first.electrical, value: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num"
                      />
                      <input
                        type="text"
                        placeholder="Voltage (5V)"
                        value={first.electrical.voltage ?? ''}
                        onChange={(e) =>
                          patchAll({ electrical: { ...first.electrical, voltage: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num"
                      />
                      <input
                        type="text"
                        placeholder="Current (20mA)"
                        value={first.electrical.current ?? ''}
                        onChange={(e) =>
                          patchAll({ electrical: { ...first.electrical, current: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num"
                      />
                    </div>
                  </div>
                )}

                {/* Diagram Attributes / UML Fields */}
                {first.diagram && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Diagram Fields / Attributes
                    </div>
                    {first.diagram.attributes && (
                      <textarea
                        rows={3}
                        value={first.diagram.attributes.join('\n')}
                        onChange={(e) =>
                          patchAll({
                            diagram: {
                              ...first.diagram,
                              attributes: e.target.value.split('\n'),
                            },
                          })
                        }
                        className="w-full p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-[11px]"
                      />
                    )}
                    {first.diagram.methods && (
                      <textarea
                        rows={2}
                        value={first.diagram.methods.join('\n')}
                        onChange={(e) =>
                          patchAll({
                            diagram: {
                              ...first.diagram,
                              methods: e.target.value.split('\n'),
                            },
                          })
                        }
                        className="w-full p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-[11px]"
                      />
                    )}
                  </div>
                )}

                {/* Text & Math Editor */}
                {first.text && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Text & Math Formatting
                    </div>
                    <textarea
                      rows={2}
                      value={first.text.content}
                      aria-label="Text content"
                      onChange={(e) =>
                        patchAll({ text: { ...first.text!, content: e.target.value } })
                      }
                      className="w-full p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs"
                    />
                    <div className="space-y-1.5">
                      <div className="relative">
                        <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={fontSearch}
                          onChange={(e) => setFontSearch(e.target.value)}
                          placeholder="Filter font..."
                          aria-label="Filter font families"
                          className="w-full pl-6 pr-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <select
                          value={first.text.fontFamily}
                          aria-label="Font family"
                          onChange={(e) =>
                            patchAll({ text: { ...first.text!, fontFamily: e.target.value } })
                          }
                          className="col-span-2 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                        >
                          {FONTS.filter((f) =>
                            !fontSearch.trim() || f.toLowerCase().includes(fontSearch.toLowerCase())
                          ).map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={8}
                          max={96}
                          aria-label="Font size"
                          value={first.text.fontSize}
                          onChange={(e) =>
                            patchAll({
                              text: { ...first.text!, fontSize: Number(e.target.value) },
                            })
                          }
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          patchAll({ text: { ...first.text!, bold: !first.text!.bold } })
                        }
                        aria-label="Bold"
                        className={`p-1.5 rounded border ${
                          first.text.bold
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchAll({ text: { ...first.text!, italic: !first.text!.italic } })
                        }
                        aria-label="Italic"
                        className={`p-1.5 rounded border ${
                          first.text.italic
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchAll({ text: { ...first.text!, underline: !first.text!.underline } })
                        }
                        aria-label="Underline"
                        className={`p-1.5 rounded border ${
                          first.text.underline
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <Underline className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchAll({ text: { ...first.text!, strikethrough: !first.text!.strikethrough } })
                        }
                        aria-label="Strikethrough"
                        className={`p-1.5 rounded border ${
                          first.text.strikethrough
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <Strikethrough className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchAll({ text: { ...first.text!, bulleted: !first.text!.bulleted } })
                        }
                        aria-label="Bulleted list"
                        className={`p-1.5 rounded border ${
                          first.text.bulleted
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <ColorInput
                        value={first.text.color}
                        fallback="#0f172a"
                        aria-label="Text color"
                        onPreview={(hex) =>
                          previewAll({ text: { ...first.text!, color: hex } })
                        }
                        onChange={(hex) =>
                          patchAll({ text: { ...first.text!, color: hex } })
                        }
                        className="w-6 h-6 rounded ml-auto"
                      />
                    </div>

                    {/* Typography V5 Controls */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <select
                        aria-label="Font weight"
                        value={first.text.fontWeight ?? (first.text.bold ? 700 : 400)}
                        onChange={(e) =>
                          patchAll({
                            text: { ...first.text!, fontWeight: Number(e.target.value) },
                          })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                      >
                        <option value={300}>Light 300</option>
                        <option value={400}>Regular 400</option>
                        <option value={500}>Medium 500</option>
                        <option value={600}>Semi 600</option>
                        <option value={700}>Bold 700</option>
                        <option value={800}>Heavy 800</option>
                      </select>
                      <select
                        aria-label="Text case transform"
                        value={first.text.textTransform ?? 'none'}
                        onChange={(e) =>
                          patchAll({
                            text: { ...first.text!, textTransform: e.target.value as TextTransformMode },
                          })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                      >
                        <option value="none">Case: Normal</option>
                        <option value="uppercase">UPPERCASE</option>
                        <option value="lowercase">lowercase</option>
                        <option value="capitalize">Title Case</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 text-[10px]">Track</span>
                        <input
                          type="number"
                          min={-2}
                          max={20}
                          step={0.5}
                          value={first.text.letterSpacing ?? 0}
                          onChange={(e) =>
                            patchAll({
                              text: { ...first.text!, letterSpacing: Number(e.target.value) },
                            })
                          }
                          className="w-10 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 text-[10px]">Line</span>
                        <input
                          type="number"
                          min={0.9}
                          max={2.4}
                          step={0.1}
                          value={first.text.lineHeight ?? 1.3}
                          onChange={(e) =>
                            patchAll({
                              text: { ...first.text!, lineHeight: Number(e.target.value) },
                            })
                          }
                          className="w-10 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 text-[10px]">Para</span>
                        <input
                          type="number"
                          min={0}
                          max={32}
                          step={1}
                          value={first.text.paragraphSpacing ?? 0}
                          onChange={(e) =>
                            patchAll({
                              text: { ...first.text!, paragraphSpacing: Number(e.target.value) },
                            })
                          }
                          className="w-10 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        aria-label="Text path mode"
                        value={first.text.textOnPath ?? 'none'}
                        onChange={(e) =>
                          patchAll({
                            text: { ...first.text!, textOnPath: e.target.value as TextPathMode },
                          })
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60"
                      >
                        <option value="none">Straight Text</option>
                        <option value="arcUp">Curve Arc Up</option>
                        <option value="arcDown">Curve Arc Down</option>
                        <option value="wave">Wave Path</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          patchAll({
                            text: { ...first.text!, verticalText: !first.text!.verticalText },
                          })
                        }
                        className={`px-2 py-1 rounded border text-[11px] ${
                          first.text.verticalText
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        Vertical Text
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="flex-1 flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500">Outline</span>
                        <input
                          type="number"
                          min={0}
                          max={8}
                          step={0.5}
                          value={first.text.outlineWidth ?? 0}
                          onChange={(e) =>
                            patchAll({
                              text: { ...first.text!, outlineWidth: Number(e.target.value) },
                            })
                          }
                          className="w-10 text-right font-mono-num bg-transparent outline-none"
                        />
                      </label>
                      <ColorInput
                        value={first.text.outlineColor ?? '#ffffff'}
                        fallback="#ffffff"
                        aria-label="Text outline color"
                        onChange={(hex) =>
                          patchAll({ text: { ...first.text!, outlineColor: hex } })
                        }
                        className="w-6 h-6 rounded"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          patchAll({
                            text: {
                              ...first.text!,
                              gradientText: {
                                enabled: !first.text!.gradientText?.enabled,
                                startColor: first.text!.gradientText?.startColor ?? '#2563eb',
                                endColor: first.text!.gradientText?.endColor ?? '#7c3aed',
                                angle: first.text!.gradientText?.angle ?? 45,
                              },
                            },
                          })
                        }
                        className={`px-2 py-1 rounded border text-[11px] ${
                          first.text.gradientText?.enabled
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        Gradient
                      </button>
                    </div>

                    {onConvertTextToPath && first.kind === 'text' && (
                      <button
                        type="button"
                        onClick={onConvertTextToPath}
                        className="w-full py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 text-[11px] font-medium"
                      >
                        Convert Text to Vector Path
                      </button>
                    )}

                    {/* Math Symbols Quick Insert */}
                    <div>
                      <div className="text-[10px] text-slate-500 mb-1">Insert Math Symbol</div>
                      <div className="grid grid-cols-10 gap-1">
                        {MATH_SYMBOLS.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() =>
                              patchAll({
                                text: { ...first.text!, content: first.text!.content + sym },
                              })
                            }
                            className="py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-blue-950 text-center font-mono-num"
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === 'color' && (
          <ColorPanel
            selectedObjects={selectedObjects}
            brushSettings={brushSettings ?? { size: 3, opacity: 1, color: '#0f172a', smoothing: true }}
            savedSwatches={savedSwatches}
            colorHistory={colorHistory}
            customPalettes={customPalettes}
            onBrushColorChange={(c) => onBrushColorChange?.(c)}
            onPreviewObjects={(ids, patch) => (onPreviewObjects ?? onUpdateObjects)(ids, patch)}
            onUpdateObjects={onUpdateObjects}
            onAddSwatch={(c) => onAddSwatch?.(c)}
            onRemoveSwatch={(c) => onRemoveSwatch?.(c)}
            onSaveCustomPalette={(n, colors) => onSaveCustomPalette?.(n, colors)}
            onDeleteCustomPalette={(id) => onDeleteCustomPalette?.(id)}
          />
        )}

        {tab === 'effects' && (
          <div className="space-y-3">
            {!first || first.kind !== 'image' ? (
              <div className="py-6 text-center text-slate-500 dark:text-slate-400 space-y-2">
                <p className="font-medium text-slate-700 dark:text-slate-200">
                  Image Effects &amp; Masking
                </p>
                <p className="text-[11px] leading-relaxed">
                  Select an imported or pasted raster image on the canvas to adjust exposure, levels, curves, color balance, vignette, masking, or remove its background.
                </p>
              </div>
            ) : (() => {
              const adj = createDefaultImageAdjustments(first.imageAdjustments);
              const sliders: {
                key: keyof ImageAdjustments;
                label: string;
                min: number;
                max: number;
                step?: number;
              }[] = [
                { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
                { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
                { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                { key: 'hue', label: 'Hue Rotate', min: -180, max: 180 },
                { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
                { key: 'temperature', label: 'Temperature', min: -100, max: 100 },
                { key: 'tint', label: 'Tint (G/M)', min: -100, max: 100 },
                { key: 'gamma', label: 'Gamma', min: 0.3, max: 2.5, step: 0.05 },
                { key: 'levelsBlack', label: 'Levels Black', min: 0, max: 120 },
                { key: 'levelsWhite', label: 'Levels White', min: 135, max: 255 },
                { key: 'curvesGamma', label: 'Curves Midtone', min: 0.4, max: 2.2, step: 0.05 },
                { key: 'colorBalanceR', label: 'Red Balance', min: -100, max: 100 },
                { key: 'colorBalanceG', label: 'Green Balance', min: -100, max: 100 },
                { key: 'colorBalanceB', label: 'Blue Balance', min: -100, max: 100 },
                { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
                { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
                { key: 'sharpen', label: 'Sharpen', min: 0, max: 100 },
                { key: 'blur', label: 'Gaussian Blur', min: 0, max: 24 },
                { key: 'motionBlur', label: 'Motion Blur', min: 0, max: 24 },
                { key: 'pixelate', label: 'Pixelate', min: 0, max: 32 },
                { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                { key: 'straightenAngle', label: 'Straighten (°)', min: -15, max: 15, step: 0.5 },
                { key: 'roundedCorners', label: 'Corner Radius', min: 0, max: 80 },
              ];

              return (
                <>
                  {/* Quick Image Pixel Operations */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {onRemoveImageBackground && (
                      <button
                        type="button"
                        onClick={onRemoveImageBackground}
                        className="py-1.5 px-2 rounded border border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        <span>Remove BG</span>
                      </button>
                    )}
                    {onBakeImageAdjustments && (
                      <button
                        type="button"
                        onClick={onBakeImageAdjustments}
                        className="py-1.5 px-2 rounded border border-blue-500/50 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-medium cursor-pointer"
                      >
                        Bake to PNG
                      </button>
                    )}
                    {onRotateImagePixels && (
                      <button
                        type="button"
                        onClick={() => onRotateImagePixels(90)}
                        className="py-1.5 px-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Rotate +90°
                      </button>
                    )}
                    {onResizeImagePixels && (
                      <button
                        type="button"
                        onClick={() =>
                          onResizeImagePixels(
                            Math.max(64, Math.round(first.width)),
                            Math.max(64, Math.round(first.height))
                          )
                        }
                        className="py-1.5 px-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Resample Size
                      </button>
                    )}
                    {onPerspectiveWarpImage && (
                      <button
                        type="button"
                        onClick={() => onPerspectiveWarpImage(0.12)}
                        className="col-span-2 py-1.5 px-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Perspective Tilt Warp
                      </button>
                    )}
                  </div>

                  {/* Preset Filters */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Filter Presets
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        ['none', 'grayscale', 'sepia', 'vivid', 'cool', 'warm', 'noir', 'invert'] as ImageFilterPreset[]
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => patchImageAdj({ presetFilter: preset })}
                          className={`py-1 rounded border text-[10px] capitalize cursor-pointer ${
                            adj.presetFilter === preset
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Shape Masking */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Clipping Mask Shape
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        ['none', 'circle', 'rounded', 'star', 'diamond', 'hexagon'] as ImageMaskShape[]
                      ).map((mask) => (
                        <button
                          key={mask}
                          type="button"
                          onClick={() => patchImageAdj({ maskShape: mask })}
                          className={`py-1 rounded border text-[10px] capitalize cursor-pointer ${
                            adj.maskShape === mask
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {mask}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 12 Color & Lens Adjustments */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Color &amp; Tone
                      </span>
                      <button
                        type="button"
                        onClick={() => patchAll({ imageAdjustments: createDefaultImageAdjustments() })}
                        className="text-[10px] text-blue-600 hover:underline cursor-pointer"
                      >
                        Reset All
                      </button>
                    </div>
                    {sliders.map((s) => {
                      const val = Number(adj[s.key] ?? 0);
                      return (
                        <div key={s.key}>
                          <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300">
                            <span>{s.label}</span>
                            <span className="font-mono-num">{val}</span>
                          </div>
                          <input
                            type="range"
                            min={s.min}
                            max={s.max}
                            step={s.step ?? 1}
                            value={val}
                            onChange={(e) => patchImageAdj({ [s.key]: Number(e.target.value) })}
                            className="w-full accent-blue-600"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Blend Mode & Image Overlays */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Blend Mode
                      </span>
                      <select
                        aria-label="Image blend mode"
                        value={adj.blendMode ?? 'normal'}
                        onChange={(e) => patchImageAdj({ blendMode: e.target.value as BlendMode })}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px]"
                      >
                        {BLEND_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Outer Glow
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(adj.outerGlow?.enabled)}
                        onChange={(e) =>
                          patchImageAdj({
                            outerGlow: {
                              enabled: e.target.checked,
                              color: adj.outerGlow?.color ?? '#38bdf8',
                              blur: adj.outerGlow?.blur ?? 12,
                            },
                          })
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Inner Shadow
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(adj.innerShadow?.enabled)}
                        onChange={(e) =>
                          patchImageAdj({
                            innerShadow: {
                              enabled: e.target.checked,
                              color: adj.innerShadow?.color ?? '#0f172a',
                              blur: adj.innerShadow?.blur ?? 10,
                            },
                          })
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Gradient Color Overlay
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(adj.gradientOverlay?.enabled)}
                        onChange={(e) =>
                          patchImageAdj({
                            gradientOverlay: {
                              enabled: e.target.checked,
                              startColor: adj.gradientOverlay?.startColor ?? '#2563eb',
                              endColor: adj.gradientOverlay?.endColor ?? '#ec4899',
                              opacity: adj.gradientOverlay?.opacity ?? 0.35,
                              angle: adj.gradientOverlay?.angle ?? 45,
                            },
                          })
                        }
                      />
                    </label>
                    {adj.gradientOverlay?.enabled && (
                      <div className="flex items-center gap-2">
                        <ColorInput
                          aria-label="Overlay start color"
                          value={adj.gradientOverlay.startColor}
                          fallback="#2563eb"
                          onChange={(hex) =>
                            patchImageAdj({
                              gradientOverlay: { ...adj.gradientOverlay!, startColor: hex },
                            })
                          }
                          className="w-6 h-6 rounded"
                        />
                        <ColorInput
                          aria-label="Overlay end color"
                          value={adj.gradientOverlay.endColor}
                          fallback="#ec4899"
                          onChange={(hex) =>
                            patchImageAdj({
                              gradientOverlay: { ...adj.gradientOverlay!, endColor: hex },
                            })
                          }
                          className="w-6 h-6 rounded"
                        />
                        <input
                          type="range"
                          min={0.05}
                          max={0.95}
                          step={0.05}
                          value={adj.gradientOverlay.opacity}
                          onChange={(e) =>
                            patchImageAdj({
                              gradientOverlay: {
                                ...adj.gradientOverlay!,
                                opacity: Number(e.target.value),
                              },
                            })
                          }
                          className="flex-1 accent-blue-600"
                        />
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {tab === 'layers' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900 dark:text-white">
                Document Layers
              </span>
              <button
                type="button"
                onClick={onAddLayer}
                className="flex items-center gap-1 px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-medium hover:bg-blue-700"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={layerSearch}
                onChange={(e) => setLayerSearch(e.target.value)}
                placeholder="Search layers..."
                aria-label="Search layers"
                className="w-full pl-6 pr-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] outline-none"
              />
            </div>

            {(onGroupLayers || onMergeSelectedLayers || onMergeVisibleLayers || onFlattenLayers) && (
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                {onGroupLayers && (
                  <button
                    type="button"
                    disabled={selectedLayerIds.length < 1}
                    onClick={() => onGroupLayers(selectedLayerIds.length ? selectedLayerIds : [activeLayerId])}
                    className="py-1 px-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center justify-center gap-1"
                  >
                    <FolderPlus className="w-3 h-3" />
                    <span>Group Folder</span>
                  </button>
                )}
                {onMergeSelectedLayers && (
                  <button
                    type="button"
                    disabled={selectedLayerIds.length < 2}
                    onClick={() => {
                      onMergeSelectedLayers(selectedLayerIds);
                      setSelectedLayerIds([]);
                    }}
                    className="py-1 px-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center justify-center gap-1"
                  >
                    <Layers className="w-3 h-3" />
                    <span>Merge Sel</span>
                  </button>
                )}
                {onMergeVisibleLayers && (
                  <button
                    type="button"
                    onClick={onMergeVisibleLayers}
                    className="py-1 px-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Merge Visible
                  </button>
                )}
                {onFlattenLayers && (
                  <button
                    type="button"
                    onClick={onFlattenLayers}
                    className="py-1 px-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Flatten Image
                  </button>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              {layers
                .filter((l) => !layerSearch.trim() || l.name.toLowerCase().includes(layerSearch.toLowerCase()))
                .map((layer, idx) => (
                <div
                  key={layer.id}
                  className={`p-2 rounded-lg border transition-colors space-y-1.5 ${
                    layer.id === activeLayerId
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      aria-label={`Select layer ${layer.name}`}
                      checked={selectedLayerIds.includes(layer.id)}
                      onChange={(e) =>
                        setSelectedLayerIds((prev) =>
                          e.target.checked ? [...prev, layer.id] : prev.filter((id) => id !== layer.id)
                        )
                      }
                      className="shrink-0"
                    />
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: layer.colorTag || '#64748b' }}
                    />
                    {editingLayerId === layer.id ? (
                      <input
                        autoFocus
                        value={editingLayerName}
                        onChange={(e) => setEditingLayerName(e.target.value)}
                        onBlur={() => {
                          if (editingLayerName.trim()) {
                            onUpdateLayer(layer.id, { name: editingLayerName.trim() });
                          }
                          setEditingLayerId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && editingLayerName.trim()) {
                            onUpdateLayer(layer.id, { name: editingLayerName.trim() });
                            setEditingLayerId(null);
                          } else if (e.key === 'Escape') {
                            setEditingLayerId(null);
                          }
                        }}
                        className="flex-1 min-w-0 px-1 py-0.5 text-xs rounded border border-blue-500 bg-white dark:bg-slate-900 outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectLayer(layer.id)}
                        onDoubleClick={() => {
                          setEditingLayerId(layer.id);
                          setEditingLayerName(layer.name);
                        }}
                        title="Click to activate, double-click to rename"
                        className="flex-1 text-left font-medium text-slate-800 dark:text-slate-100 truncate"
                      >
                        {layer.name}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                      aria-label={`Toggle visibility for ${layer.name}`}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                      aria-label={`Toggle lock for ${layer.name}`}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      {layer.locked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Unlock className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                    {onDuplicateLayer && (
                      <button
                        type="button"
                        onClick={() => onDuplicateLayer(layer.id)}
                        title={`Duplicate ${layer.name}`}
                        aria-label={`Duplicate ${layer.name}`}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <CopyPlus className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveLayer(layer.id, 'up')}
                      aria-label={`Move ${layer.name} up`}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === layers.length - 1}
                      onClick={() => onMoveLayer(layer.id, 'down')}
                      aria-label={`Move ${layer.name} down`}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    {layers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteLayer(layer.id)}
                        aria-label={`Delete ${layer.name}`}
                        className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <span className="shrink-0">Op</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((layer.opacity ?? 1) * 100)}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { opacity: Number(e.target.value) / 100 })
                      }
                      className="flex-1 min-w-0 accent-blue-600"
                    />
                    <span className="font-mono-num w-7 text-right shrink-0">
                      {Math.round((layer.opacity ?? 1) * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateLayer(layer.id, { frozen: !layer.frozen })}
                      title={layer.frozen ? 'Thaw Layer' : 'Freeze CAD Layer'}
                      aria-label={`Freeze ${layer.name}`}
                      className={`p-0.5 rounded shrink-0 ${
                        layer.frozen ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300' : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      <Snowflake className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 text-[10px] text-slate-500">
                    <div className="flex items-center gap-1">
                      <span className="text-[9px]">CAD Line</span>
                      <select
                        aria-label={`CAD line type for ${layer.name}`}
                        value={layer.cadLineType ?? 'solid'}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { cadLineType: e.target.value as StrokeStyle })
                        }
                        className="px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[9px] outline-none"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dash</option>
                        <option value="dotted">Dot</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {LAYER_COLORS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => onUpdateLayer(layer.id, { colorTag: tag, cadColor: tag })}
                          aria-label={`Tag layer color ${tag}`}
                          className={`w-2.5 h-2.5 rounded-full ${
                            layer.colorTag === tag ? 'ring-1 ring-offset-1 ring-slate-700 dark:ring-white' : 'opacity-65 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: tag }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {onSaveSnapshot && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onSaveSnapshot()}
                  className="w-full py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Save Version Snapshot</span>
                </button>
              </div>
            )}
          </div>
        )}



        {tab === 'canvas' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Canvas Background
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'white', label: 'White' },
                    { id: 'paper', label: 'Paper' },
                    { id: 'blueprint', label: 'Blueprint' },
                    { id: 'slate', label: 'Dark Slate' },
                    { id: 'transparent', label: 'Checker' },
                    { id: 'custom', label: 'Custom' },
                  ] as { id: CanvasBackgroundPreset; label: string }[]
                ).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => onUpdateCanvasSettings({ backgroundPreset: bg.id })}
                    className={`py-1.5 px-2 rounded border text-[11px] font-medium ${
                      canvasSettings.backgroundPreset === bg.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
              {canvasSettings.backgroundPreset === 'custom' && (
                <label className="flex items-center justify-between pt-1">
                  <span>Custom Color</span>
                  <ColorInput
                    aria-label="Custom background color"
                    value={canvasSettings.backgroundColor}
                    fallback="#ffffff"
                    onChange={(hex) =>
                      onUpdateCanvasSettings({ backgroundColor: hex })
                    }
                    className="w-7 h-7 rounded"
                  />
                </label>
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Page &amp; Canvas Size Presets
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'US Letter', w: 816, h: 1056 },
                  { label: 'US Legal', w: 816, h: 1344 },
                  { label: 'Instagram 1:1', w: 1080, h: 1080 },
                  { label: 'Slide 16:9', w: 1280, h: 720 },
                  { label: 'A4 Poster', w: 794, h: 1123 },
                  { label: 'Infinite Free', w: 1600, h: 1000, inf: true },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onUpdateCanvasSettings({
                        infiniteMode: Boolean(preset.inf),
                        width: preset.w,
                        height: preset.h,
                      })
                    }
                    className={`py-1.5 px-2 rounded border text-[11px] font-medium text-left ${
                      (preset.inf
                        ? canvasSettings.infiniteMode
                        : !canvasSettings.infiniteMode &&
                          canvasSettings.width === preset.w &&
                          canvasSettings.height === preset.h)
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>{preset.label}</div>
                    <div className="text-[9px] text-slate-400 font-mono-num">
                      {preset.inf ? 'Expandable' : `${preset.w}×${preset.h} px`}
                    </div>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Custom Page Size (px)
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="flex-1 flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500">W</span>
                    <input
                      type="number"
                      min={100}
                      max={10000}
                      aria-label="Custom canvas width"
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
                  <button
                    type="button"
                    title="Swap Width & Height"
                    aria-label="Swap canvas orientation"
                    onClick={() =>
                      onUpdateCanvasSettings({
                        infiniteMode: false,
                        width: canvasSettings.height,
                        height: canvasSettings.width,
                      })
                    }
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                  <label className="flex-1 flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500">H</span>
                    <input
                      type="number"
                      min={100}
                      max={10000}
                      aria-label="Custom canvas height"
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
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Canvas Visibility (Independent Controls)
              </div>
              <label className="flex items-center justify-between">
                <span>Show Grid</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.gridEnabled}
                  onChange={(e) => onUpdateCanvasSettings({ gridEnabled: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Rulers</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.rulersEnabled}
                  onChange={(e) => onUpdateCanvasSettings({ rulersEnabled: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Guides</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.guidesEnabled ?? false}
                  onChange={(e) => onUpdateCanvasSettings({ guidesEnabled: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Smart Guides</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.showSmartGuides ?? true}
                  onChange={(e) => onUpdateCanvasSettings({ showSmartGuides: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Selection Boundaries</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.showSelectionBoundaries ?? true}
                  onChange={(e) =>
                    onUpdateCanvasSettings({ showSelectionBoundaries: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Object Outlines (Wireframe)</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.showObjectOutlines ?? false}
                  onChange={(e) =>
                    onUpdateCanvasSettings({ showObjectOutlines: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Layer Boundaries</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.showLayerBoundaries ?? false}
                  onChange={(e) =>
                    onUpdateCanvasSettings({ showLayerBoundaries: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Show Canvas Background</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.showCanvasBackground ?? true}
                  onChange={(e) =>
                    onUpdateCanvasSettings({ showCanvasBackground: e.target.checked })
                  }
                />
              </label>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Grid, Snap &amp; Workspace
              </div>
              <label className="flex items-center justify-between">
                <span>Snap to Grid</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.snapToGrid}
                  onChange={(e) => onUpdateCanvasSettings({ snapToGrid: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Smart Alignment Snap</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.smartSnap}
                  onChange={(e) => onUpdateCanvasSettings({ smartSnap: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Infinite Canvas</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.infiniteMode}
                  onChange={(e) => onUpdateCanvasSettings({ infiniteMode: e.target.checked })}
                />
              </label>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Grid Spacing</span>
                  <span className="font-mono-num">{canvasSettings.gridSize}px</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={60}
                  step={5}
                  value={canvasSettings.gridSize}
                  onChange={(e) =>
                    onUpdateCanvasSettings({ gridSize: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Grid Opacity</span>
                  <span className="font-mono-num">{Math.round((canvasSettings.gridOpacity ?? 0.28) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.9}
                  step={0.05}
                  value={canvasSettings.gridOpacity ?? 0.28}
                  onChange={(e) =>
                    onUpdateCanvasSettings({ gridOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600"
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <div>
                  <div className="text-[10px] text-slate-500 mb-1">Grid Style</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['line', 'dot', 'cross'] as GridStyle[]).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => onUpdateCanvasSettings({ gridStyle: style })}
                        className={`py-1 rounded border text-[11px] capitalize ${
                          canvasSettings.gridStyle === style
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex items-center justify-between px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-[10px] text-slate-500">Major Div</span>
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={canvasSettings.gridMajorInterval ?? 5}
                      onChange={(e) =>
                        onUpdateCanvasSettings({ gridMajorInterval: Math.max(2, Number(e.target.value) || 5) })
                      }
                      className="w-10 text-right font-mono-num bg-transparent outline-none"
                    />
                  </label>
                  <div className="flex items-center justify-between px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                    <span className="font-mono-num text-[10px]">{canvasSettings.gridColor}</span>
                    <ColorInput
                      aria-label="Grid color"
                      value={canvasSettings.gridColor}
                      fallback="#94a3b8"
                      onChange={(hex) => onUpdateCanvasSettings({ gridColor: hex })}
                      className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex items-center justify-between px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-[10px] text-slate-500">Minor px</span>
                    <input
                      type="number"
                      min={0.5}
                      max={4}
                      step={0.5}
                      value={canvasSettings.gridLineThickness ?? 1}
                      onChange={(e) =>
                        onUpdateCanvasSettings({ gridLineThickness: Math.max(0.5, Number(e.target.value) || 1) })
                      }
                      className="w-10 text-right font-mono-num bg-transparent outline-none"
                    />
                  </label>
                  <label className="flex items-center justify-between px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-[10px] text-slate-500">Major px</span>
                    <input
                      type="number"
                      min={0.5}
                      max={6}
                      step={0.5}
                      value={canvasSettings.gridMajorLineThickness ?? 1.5}
                      onChange={(e) =>
                        onUpdateCanvasSettings({ gridMajorLineThickness: Math.max(0.5, Number(e.target.value) || 1.5) })
                      }
                      className="w-10 text-right font-mono-num bg-transparent outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Units, DPI &amp; Rulers
                </span>
                <select
                  aria-label="Document DPI"
                  value={canvasSettings.dpi ?? 96}
                  onChange={(e) => onUpdateCanvasSettings({ dpi: Number(e.target.value) })}
                  className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-[10px]"
                >
                  <option value={72}>72 DPI</option>
                  <option value={96}>96 DPI</option>
                  <option value={150}>150 DPI</option>
                  <option value={300}>300 DPI</option>
                  <option value={600}>600 DPI</option>
                </select>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {(['in', 'ft', 'm', 'px', 'pt', 'mm', 'cm'] as MeasurementUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onUpdateCanvasSettings({ unit: u })}
                    className={`py-1 rounded border text-[10px] font-mono-num uppercase ${
                      canvasSettings.unit === u
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-600 dark:text-slate-300">
                  Active Guides ({canvasSettings.guides?.length ?? 0})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateCanvasSettings({ rulerOriginX: 0, rulerOriginY: 0 })}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Reset (0,0)
                  </button>
                  {(canvasSettings.guides?.length ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => onUpdateCanvasSettings({ guides: [] })}
                      className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      Clear Guides
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                Click the top or left ruler to place a guide. Double-click any guide to remove it.
              </p>
            </div>

            {/* Canvas Rotation & CAD Scale */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                CAD Scale, Precision &amp; Canvas Rotation
              </div>
              <label className="flex items-center justify-between">
                <span>Snap to Objects</span>
                <input
                  type="checkbox"
                  checked={canvasSettings.snapToObjects ?? true}
                  onChange={(e) => onUpdateCanvasSettings({ snapToObjects: e.target.checked })}
                />
              </label>
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Canvas Tilt</span>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  value={canvasSettings.canvasRotation ?? 0}
                  onChange={(e) =>
                    onUpdateCanvasSettings({ canvasRotation: Number(e.target.value) })
                  }
                  className="flex-1 accent-blue-600"
                />
                <button
                  type="button"
                  onClick={() => onUpdateCanvasSettings({ canvasRotation: 0 })}
                  className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono-num text-[10px]"
                >
                  {canvasSettings.canvasRotation ?? 0}°
                </button>
              </div>
              <label className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">CAD Scale Ratio</span>
                <input
                  type="number"
                  min={0.01}
                  max={1000}
                  step={0.5}
                  value={canvasSettings.cadScaleRatio ?? 1}
                  onChange={(e) =>
                    onUpdateCanvasSettings({
                      cadScaleRatio: Math.max(0.01, Number(e.target.value) || 1),
                    })
                  }
                  className="w-16 text-right font-mono-num bg-transparent outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex items-center justify-between px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  <span className="text-[10px] text-slate-500">Dist Dec</span>
                  <input
                    type="number"
                    min={0}
                    max={4}
                    value={canvasSettings.cadDecimalPrecision ?? 2}
                    onChange={(e) =>
                      onUpdateCanvasSettings({
                        cadDecimalPrecision: Math.max(0, Math.min(4, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-10 text-right font-mono-num bg-transparent outline-none"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  <span className="text-[10px] text-slate-500">Ang Dec</span>
                  <input
                    type="number"
                    min={0}
                    max={3}
                    value={canvasSettings.cadAnglePrecision ?? 1}
                    onChange={(e) =>
                      onUpdateCanvasSettings({
                        cadAnglePrecision: Math.max(0, Math.min(3, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-10 text-right font-mono-num bg-transparent outline-none"
                  />
                </label>
              </div>
              {onExportDxf && (
                <button
                  type="button"
                  onClick={onExportDxf}
                  className="w-full py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                >
                  Export Vector CAD (.DXF)
                </button>
              )}
            </div>

            {/* Multiple Artboards */}
            {onAddArtboard && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Artboards ({artboards.length})
                  </span>
                  <button
                    type="button"
                    onClick={onAddArtboard}
                    className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-medium cursor-pointer"
                  >
                    + Artboard
                  </button>
                </div>
                {artboards.length > 0 && (
                  <div className="space-y-1">
                    {artboards.map((ab) => (
                      <div
                        key={ab.id}
                        className={`flex items-center justify-between px-2 py-1 rounded border text-[11px] ${
                          ab.id === activeArtboardId
                            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectArtboard?.(ab.id)}
                          className="flex-1 text-left truncate cursor-pointer"
                        >
                          {ab.name} ({ab.width}×{ab.height})
                        </button>
                        {artboards.length > 1 && onDeleteArtboard && (
                          <button
                            type="button"
                            onClick={() => onDeleteArtboard(ab.id)}
                            aria-label={`Delete ${ab.name}`}
                            className="text-red-500 p-0.5"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CAD Blocks & External References (XRefs) */}
            {(onCreateCadBlock || onAttachCadXref) && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    CAD Blocks ({cadBlocks.length}) &amp; XRefs ({cadXrefs.length})
                  </span>
                  {onCreateCadBlock && (
                    <button
                      type="button"
                      disabled={selectedObjects.length === 0}
                      onClick={onCreateCadBlock}
                      className="px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-medium disabled:opacity-40 cursor-pointer"
                    >
                      + Block
                    </button>
                  )}
                </div>
                {cadBlocks.length > 0 && (
                  <div className="space-y-1">
                    {cadBlocks.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 text-[11px]"
                      >
                        {onRenameCadBlock ? (
                          <input
                            type="text"
                            aria-label={`Rename block ${b.name}`}
                            value={b.name}
                            onChange={(e) => onRenameCadBlock(b.id, e.target.value)}
                            className="flex-1 min-w-0 bg-transparent outline-none truncate font-medium"
                          />
                        ) : (
                          <span className="truncate flex-1">{b.name} ({b.objects.length})</span>
                        )}
                        <span className="text-[9px] text-slate-400 font-mono-num shrink-0">
                          {b.objects.length}
                        </span>
                        {onInsertCadBlock && (
                          <button
                            type="button"
                            onClick={() => onInsertCadBlock(b.id)}
                            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 text-[10px] font-medium shrink-0"
                          >
                            Insert
                          </button>
                        )}
                        {onDeleteCadBlock && (
                          <button
                            type="button"
                            onClick={() => onDeleteCadBlock(b.id)}
                            aria-label={`Delete block ${b.name}`}
                            className="text-red-500 p-0.5 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {onAttachCadXref && (
                  <button
                    type="button"
                    onClick={onAttachCadXref}
                    className="w-full py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                  >
                    Attach External Reference (XRef)
                  </button>
                )}
                {cadXrefs.length > 0 && (
                  <div className="space-y-1.5">
                    {cadXrefs.map((x) => (
                      <div
                        key={x.id}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 text-[10px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleCadXref?.(x.id)}
                            className="flex-1 text-left truncate font-medium"
                          >
                            {x.visible ? '● ' : '○ '}
                            {x.name} ({x.sourceType.toUpperCase()})
                          </button>
                          {onRemoveCadXref && (
                            <button
                              type="button"
                              onClick={() => onRemoveCadXref(x.id)}
                              className="text-red-500 p-0.5"
                              aria-label={`Remove XRef ${x.name}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        {onUpdateCadXref && (
                          <div className="flex items-center gap-2 text-[9px] text-slate-500">
                            <span>Opacity</span>
                            <input
                              type="range"
                              aria-label={`Opacity for XRef ${x.name}`}
                              min={0.1}
                              max={1}
                              step={0.05}
                              value={x.opacity}
                              onChange={(e) =>
                                onUpdateCadXref(x.id, { opacity: Number(e.target.value) })
                              }
                              className="flex-1 accent-sky-600"
                            />
                            <span className="font-mono-num w-7 text-right">
                              {Math.round(x.opacity * 100)}%
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
