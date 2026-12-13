import React, { useMemo, useState } from 'react';
import {
  Brush,
  Cable,
  ChevronRight,
  Circle,
  Cloud,
  Compass,
  Crop,
  Eraser,
  EyeOff,
  Hand,
  Heart,
  Hexagon,
  Highlighter,
  Lasso,
  Layers2,
  MessageSquare,
  Minus,
  MousePointer2,
  Octagon,
  PenTool,
  Pencil,
  Plus,
  Search,
  Shapes,
  Sparkles,
  Spline,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
  Waypoints,
  X,
} from 'lucide-react';
import type {
  BrushKind,
  BrushSettings,
  CustomBrushPreset,
  LibraryCategoryId,
  ShapeVariant,
  SymbolDefinition,
  ToolType,
} from '../types/studio';
import { LIBRARY_CATEGORIES, SYMBOL_CATALOG } from '../engine/libraryCatalog';
import { buildPolygonPoints, buildStarPoints } from '../engine/geometry';
import { SymbolPreviewThumb } from './SymbolRenderer';
import { ColorInput } from './ColorInput';

export type LeftDrawerTab = 'elements' | 'diagrams';

interface LeftToolbarProps {
  activeTool: ToolType;
  brushSettings: BrushSettings;
  customSymbols: SymbolDefinition[];
  customBrushes?: CustomBrushPreset[];
  libraryOpen: boolean;
  drawerTab: LeftDrawerTab;
  drawerWidth: number;
  onChangeDrawerTab: (tab: LeftDrawerTab) => void;
  onToggleLibrary: () => void;
  onOpenCustomShapeModal: () => void;
  onOpenDriveModal: () => void;
  onSelectTool: (tool: ToolType) => void;
  onEnterCropMode?: () => void;
  onInsertShape: (variant: ShapeVariant) => void;
  onBrushSettingsChange: (next: BrushSettings) => void;
  onChooseSymbol: (def: SymbolDefinition) => void;
  onDeleteCustomSymbol: (id: string) => void;
  onSaveCustomBrush?: (preset: CustomBrushPreset) => void;
  onDeleteCustomBrush?: (id: string) => void;
}

interface CanvaShapeMeta {
  id: ShapeVariant;
  label: string;
  group: 'basic' | 'badges' | 'lines';
}

export const CANVA_SHAPES: CanvaShapeMeta[] = [
  { id: 'rect', label: 'Rectangle', group: 'basic' },
  { id: 'roundedRect', label: 'Rounded', group: 'basic' },
  { id: 'square', label: 'Square', group: 'basic' },
  { id: 'circle', label: 'Circle', group: 'basic' },
  { id: 'ellipse', label: 'Ellipse', group: 'basic' },
  { id: 'triangle', label: 'Triangle', group: 'basic' },
  { id: 'diamond', label: 'Diamond', group: 'basic' },
  { id: 'pentagon', label: 'Pentagon', group: 'basic' },
  { id: 'hexagon', label: 'Hexagon', group: 'basic' },
  { id: 'octagon', label: 'Octagon', group: 'basic' },
  { id: 'parallelogram', label: 'Slant Box', group: 'basic' },
  { id: 'trapezoid', label: 'Trapezoid', group: 'basic' },
  { id: 'polygon', label: 'Polygon', group: 'basic' },
  { id: 'star', label: 'Star', group: 'badges' },
  { id: 'burst', label: 'Starburst', group: 'badges' },
  { id: 'pill', label: 'Pill CTA', group: 'badges' },
  { id: 'badge', label: 'Ribbon', group: 'badges' },
  { id: 'speechBubble', label: 'Callout', group: 'badges' },
  { id: 'heart', label: 'Heart', group: 'badges' },
  { id: 'cloudShape', label: 'Cloud', group: 'badges' },
  { id: 'cross', label: 'Cross', group: 'badges' },
  { id: 'blockArrowRight', label: 'Block Arrow', group: 'badges' },
  { id: 'frame', label: 'Card Frame', group: 'badges' },
  { id: 'line', label: 'Line', group: 'lines' },
  { id: 'arrow', label: 'Arrow', group: 'lines' },
  { id: 'doubleArrow', label: '2-Way Arrow', group: 'lines' },
  { id: 'curvedLine', label: 'Curved Line', group: 'lines' },
  { id: 'arc', label: 'Arc', group: 'lines' },
];

const SHAPE_FLYOUT_LIST: { id: ToolType; label: string; icon: React.ReactNode }[] = [
  { id: 'rect', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
  { id: 'roundedRect', label: 'Rounded', icon: <Square className="w-4 h-4 rounded" /> },
  { id: 'circle', label: 'Circle', icon: <Circle className="w-4 h-4" /> },
  { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
  { id: 'diamond', label: 'Diamond', icon: <Shapes className="w-4 h-4" /> },
  { id: 'hexagon', label: 'Hexagon', icon: <Hexagon className="w-4 h-4" /> },
  { id: 'octagon', label: 'Octagon', icon: <Octagon className="w-4 h-4" /> },
  { id: 'star', label: 'Star', icon: <Star className="w-4 h-4" /> },
  { id: 'heart', label: 'Heart', icon: <Heart className="w-4 h-4" /> },
  { id: 'speechBubble', label: 'Callout', icon: <MessageSquare className="w-4 h-4" /> },
  { id: 'pill', label: 'Pill CTA', icon: <Square className="w-4 h-4" /> },
  { id: 'burst', label: 'Burst', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'line', label: 'Line', icon: <Minus className="w-4 h-4" /> },
  { id: 'arrow', label: 'Arrow', icon: <ChevronRight className="w-4 h-4" /> },
  { id: 'doubleArrow', label: '2-Way', icon: <Waypoints className="w-4 h-4" /> },
  { id: 'freeformPolygon', label: 'Free Poly', icon: <PenTool className="w-4 h-4" /> },
  { id: 'bezier', label: 'Bezier', icon: <Spline className="w-4 h-4" /> },
];

const BRUSH_LIST: { id: ToolType; label: string; icon: React.ReactNode }[] = [
  { id: 'pencil', label: 'Pencil', icon: <Pencil className="w-4 h-4" /> },
  { id: 'pen', label: 'Pen', icon: <PenTool className="w-4 h-4" /> },
  { id: 'brush', label: 'Brush', icon: <Brush className="w-4 h-4" /> },
  { id: 'marker', label: 'Marker', icon: <Highlighter className="w-4 h-4" /> },
  { id: 'highlighter', label: 'Highlighter', icon: <Highlighter className="w-4 h-4" /> },
  { id: 'calligraphy', label: 'Calligraphy', icon: <PenTool className="w-4 h-4" /> },
  { id: 'airbrush', label: 'Airbrush', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'pixelBrush', label: 'Pixel Brush', icon: <Square className="w-4 h-4" /> },
  { id: 'smudge', label: 'Smudge', icon: <Brush className="w-4 h-4" /> },
  { id: 'blurBrush', label: 'Blur Brush', icon: <EyeOff className="w-4 h-4" /> },
  { id: 'gradientBrush', label: 'Gradient Ink', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'retouchClone', label: 'Clone Stamp', icon: <Brush className="w-4 h-4" /> },
  { id: 'retouchHeal', label: 'Spot Heal', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'retouchDodge', label: 'Dodge Light', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'retouchBurn', label: 'Burn Darken', icon: <Brush className="w-4 h-4" /> },
  { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
];

const SELECTION_TOOLS: { id: ToolType; label: string; desc: string }[] = [
  { id: 'select', label: 'Select & Transform (V)', desc: 'Click, multi-select, move & resize' },
  { id: 'rectSelect', label: 'Rect Marquee', desc: 'Box-select intersecting objects' },
  { id: 'ellipseSelect', label: 'Ellipse Marquee', desc: 'Oval area selection' },
  { id: 'lasso', label: 'Lasso Select (L)', desc: 'Freehand lasso selection' },
  { id: 'magicSelect', label: 'Magic Select', desc: 'Click to select matching style/kind' },
  { id: 'eyedropper', label: 'Eyedropper Sample (I)', desc: 'Copy fill & stroke color from object' },
];

const VECTOR_NODE_TOOLS: { id: ToolType; label: string; desc: string }[] = [
  { id: 'editPath', label: 'Edit Anchor Nodes (A)', desc: 'Drag vertices & Bezier handles' },
  { id: 'addAnchor', label: 'Add Anchor Point (+)', desc: 'Click path segment to insert node' },
  { id: 'removeAnchor', label: 'Remove Anchor (-)', desc: 'Click node handle to delete vertex' },
  { id: 'convertAnchor', label: 'Smooth / Corner Node', desc: 'Toggle smooth curve vs sharp corner' },
  { id: 'bezier', label: 'Bezier Pen', desc: 'Click vertices to draw custom vector' },
  { id: 'shapeBuilder', label: 'Shape Builder (Shift+M)', desc: 'Click overlapping shapes to merge (Alt=Cut)' },
  { id: 'knife', label: 'Knife Split Path', desc: 'Click shape/path to slice into segments' },
  { id: 'scissors', label: 'Scissors Split Vertex', desc: 'Cut path open at clicked segment' },
  { id: 'pathEraser', label: 'Path Segment Eraser', desc: 'Remove clicked segment along path' },
  { id: 'widthTool', label: 'Stroke Width Tool', desc: 'Click shape/path to vary stroke weight' },
];

const CAD_TOOLS: { id: ToolType; label: string; desc: string }[] = [
  { id: 'cadLine', label: 'CAD Line', desc: 'Precision line + measured length' },
  { id: 'cadDimension', label: 'Dimension Line', desc: 'Associative technical callout' },
  { id: 'cadMultileader', label: 'Multileader Callout', desc: 'Leader arrow with engineering note' },
  { id: 'cadAngle', label: 'Angle Measure', desc: 'Angle measurement callout' },
  { id: 'cadCircle', label: 'CAD Circle', desc: 'Diameter / center circle' },
  { id: 'cadArc', label: 'CAD Arc', desc: 'Architectural arc' },
  { id: 'cadEllipse', label: 'CAD Ellipse', desc: 'Precision drafted ellipse' },
  { id: 'cadPolygon', label: 'CAD Polygon', desc: 'Regular N-sided drafted polygon' },
  { id: 'cadSpline', label: 'CAD Spline', desc: 'Smooth drafted B-spline curve' },
  { id: 'cadRay', label: 'CAD Ray', desc: 'Long directional drafting ray' },
  { id: 'cadPoint', label: 'CAD Point Marker', desc: 'Precision coordinate marker' },
  { id: 'cadConstruction', label: 'Construction Line', desc: 'Dashed reference geometry' },
  { id: 'cadCenterLine', label: 'Center Line', desc: 'Axis & symmetry centerline' },
  { id: 'cadParallel', label: 'Parallel Guide', desc: 'Parallel drafted reference' },
  { id: 'cadPerpendicular', label: 'Perpendicular', desc: '90° orthogonal drafted line' },
];

const QUICK_COLORS = [
  '#0f172a',
  '#2563eb',
  '#7c3aed',
  '#059669',
  '#dc2626',
  '#d97706',
  '#0284c7',
  '#ffffff',
];

const ShapeThumbSvg: React.FC<{ variant: ShapeVariant }> = ({ variant }) => {
  const fill = '#dbeafe';
  const stroke = '#2563eb';
  const sw = 2;
  const w = 36;
  const h = 36;

  return (
    <svg viewBox="-2 -2 40 40" className="w-8 h-8 pointer-events-none">
      {variant === 'rect' && <rect x={3} y={6} width={30} height={24} fill={fill} stroke={stroke} strokeWidth={sw} />}
      {variant === 'roundedRect' && <rect x={3} y={6} width={30} height={24} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />}
      {variant === 'square' && <rect x={5} y={5} width={26} height={26} fill={fill} stroke={stroke} strokeWidth={sw} />}
      {variant === 'circle' && <circle cx={18} cy={18} r={14} fill={fill} stroke={stroke} strokeWidth={sw} />}
      {variant === 'ellipse' && <ellipse cx={18} cy={18} rx={16} ry={11} fill={fill} stroke={stroke} strokeWidth={sw} />}
      {variant === 'triangle' && <polygon points="18,4 33,32 3,32" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'diamond' && <polygon points="18,3 33,18 18,33 3,18" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'pentagon' && <polygon points={buildPolygonPoints(w, h, 5)} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'hexagon' && <polygon points={buildPolygonPoints(w, h, 6)} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'octagon' && <polygon points={buildPolygonPoints(w, h, 8)} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'polygon' && <polygon points={buildPolygonPoints(w, h, 7)} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'parallelogram' && <polygon points="9,7 34,7 27,29 2,29" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'trapezoid' && <polygon points="9,7 27,7 34,29 2,29" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'star' && <polygon points={buildStarPoints(w, h, 5)} fill="#fef3c7" stroke="#d97706" strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'burst' && <polygon points={buildStarPoints(w, h, 12, 0.72)} fill="#fef3c7" stroke="#d97706" strokeWidth={1.6} strokeLinejoin="round" />}
      {variant === 'pill' && <rect x={2} y={10} width={32} height={16} rx={8} fill={fill} stroke={stroke} strokeWidth={sw} />}
      {variant === 'badge' && <polygon points="2,8 34,8 30,18 34,28 2,28 6,18" fill="#ede9fe" stroke="#7c3aed" strokeWidth={sw} strokeLinejoin="round" />}
      {variant === 'speechBubble' && (
        <path d="M 6 4 H 30 Q 34 4 34 8 V 22 Q 34 26 30 26 H 14 L 8 33 L 9 26 H 6 Q 2 26 2 22 V 8 Q 2 4 6 4 Z" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
      )}
      {variant === 'heart' && (
        <path d="M 18 32 C 6 24 2 15 2 10 A 8 8 0 0 1 18 10 A 8 8 0 0 1 34 10 C 34 15 30 24 18 32 Z" fill="#ffe4e6" stroke="#e11d48" strokeWidth={sw} strokeLinejoin="round" />
      )}
      {variant === 'cloudShape' && (
        <path d="M 9 28 H 28 C 33 28 35 20 30 16 C 31 8 23 5 17 9 C 12 5 5 9 6 17 C 2 20 3 28 9 28 Z" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
      )}
      {variant === 'cross' && (
        <polygon points="13,3 23,3 23,13 33,13 33,23 23,23 23,33 13,33 13,23 3,23 3,13 13,13" fill="#d1fae5" stroke="#059669" strokeWidth={sw} strokeLinejoin="round" />
      )}
      {variant === 'blockArrowRight' && (
        <polygon points="3,12 21,12 21,5 34,18 21,31 21,24 3,24" fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
      )}
      {variant === 'frame' && (
        <>
          <rect x={4} y={4} width={28} height={28} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={9} y={9} width={18} height={18} rx={2} fill="none" stroke={stroke} strokeWidth={1.3} strokeDasharray="3 2" />
        </>
      )}
      {variant === 'line' && <line x1={3} y1={18} x2={33} y2={18} stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />}
      {variant === 'arrow' && (
        <>
          <line x1={3} y1={18} x2={27} y2={18} stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />
          <polygon points="34,18 25,13 25,23" fill={stroke} />
        </>
      )}
      {variant === 'doubleArrow' && (
        <>
          <line x1={9} y1={18} x2={27} y2={18} stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />
          <polygon points="2,18 11,13 11,23" fill={stroke} />
          <polygon points="34,18 25,13 25,23" fill={stroke} />
        </>
      )}
      {variant === 'curvedLine' && <path d="M 3 28 Q 18 2 33 14" fill="none" stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />}
      {variant === 'arc' && <path d="M 4 28 A 14 20 0 0 1 32 28" fill="none" stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />}
    </svg>
  );
};

export const LeftToolbar: React.FC<LeftToolbarProps> = ({
  activeTool,
  brushSettings,
  customSymbols,
  customBrushes = [],
  libraryOpen,
  drawerTab,
  drawerWidth,
  onChangeDrawerTab,
  onToggleLibrary,
  onOpenCustomShapeModal,
  onOpenDriveModal,
  onSelectTool,
  onEnterCropMode,
  onInsertShape,
  onBrushSettingsChange,
  onChooseSymbol,
  onDeleteCustomSymbol,
  onSaveCustomBrush,
  onDeleteCustomBrush,
}) => {
  const [flyout, setFlyout] = useState<'selection' | 'vector' | 'shapes' | 'brushes' | 'cad' | null>(null);
  const [activeCategory, setActiveCategory] = useState<LibraryCategoryId>('er_diagrams');
  const [searchQuery, setSearchQuery] = useState('');
  const [elementFilter, setElementFilter] = useState('');

  const isSelectActive = SELECTION_TOOLS.some((s) => s.id === activeTool);
  const isVectorNodeActive = VECTOR_NODE_TOOLS.some((v) => v.id === activeTool);
  const isShapeActive = CANVA_SHAPES.some((s) => s.id === activeTool) || activeTool === 'freeformPolygon';
  const isBrushActive = BRUSH_LIST.some((b) => b.id === activeTool);
  const isCadActive = CAD_TOOLS.some((c) => c.id === activeTool);

  const filteredShapes = useMemo(() => {
    const q = elementFilter.trim().toLowerCase();
    if (!q) return CANVA_SHAPES;
    return CANVA_SHAPES.filter((s) => s.label.toLowerCase().includes(q) || s.group.includes(q));
  }, [elementFilter]);

  const filteredSymbols = useMemo(() => {
    const all = [...SYMBOL_CATALOG, ...customSymbols];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return all.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }
    return all.filter((s) => s.category === activeCategory);
  }, [activeCategory, customSymbols, searchQuery]);

  const railBtn = (
    active: boolean,
    label: string,
    microLabel: string,
    icon: React.ReactNode,
    onClick: () => void
  ) => (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`w-12 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
        active
          ? 'text-white shadow-xs'
          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
      style={active ? { backgroundColor: 'var(--uds-accent)' } : undefined}
    >
      {icon}
      <span className="text-[9px] font-medium leading-none">{microLabel}</span>
    </button>
  );

  return (
    <aside className="hidden md:flex h-full z-30 shrink-0 relative">
      {/* Canva-Style Vertical Icon + Micro-Label Rail */}
      <div className="w-14 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col items-center py-2 gap-1 overflow-y-auto studio-scroll">
        {railBtn(isSelectActive || flyout === 'selection', 'Selection Tools (V / Marquee / Lasso / Magic)', 'Select', <MousePointer2 className="w-4 h-4" />, () => {
          setFlyout((prev) => (prev === 'selection' ? null : 'selection'));
          if (!isSelectActive) onSelectTool('select');
        })}

        {railBtn(isVectorNodeActive || flyout === 'vector', 'Vector Path & Anchor Node Tools (A)', 'Nodes', <Spline className="w-4 h-4" />, () => {
          setFlyout((prev) => (prev === 'vector' ? null : 'vector'));
          if (!isVectorNodeActive) onSelectTool('editPath');
        })}

        {railBtn(activeTool === 'lasso', 'Lasso Freeform Select', 'Lasso', <Lasso className="w-4 h-4" />, () => {
          setFlyout(null);
          onSelectTool('lasso');
        })}

        {railBtn(activeTool === 'hand', 'Pan / Hand (H)', 'Pan', <Hand className="w-4 h-4" />, () => {
          setFlyout(null);
          onSelectTool('hand');
        })}

        <div className="w-8 h-px bg-slate-200 dark:bg-slate-800 my-0.5" />

        {railBtn(
          libraryOpen && drawerTab === 'elements',
          'Elements & Canva Shapes',
          'Elements',
          <Shapes className="w-4 h-4" />,
          () => {
            setFlyout(null);
            if (!libraryOpen) {
              onChangeDrawerTab('elements');
              onToggleLibrary();
            } else if (drawerTab !== 'elements') {
              onChangeDrawerTab('elements');
            } else {
              onToggleLibrary();
            }
          }
        )}

        {railBtn(
          libraryOpen && drawerTab === 'diagrams',
          'Diagram & Electrical Symbol Libraries',
          'Diagrams',
          <Layers2 className="w-4 h-4" />,
          () => {
            setFlyout(null);
            if (!libraryOpen) {
              onChangeDrawerTab('diagrams');
              onToggleLibrary();
            } else if (drawerTab !== 'diagrams') {
              onChangeDrawerTab('diagrams');
            } else {
              onToggleLibrary();
            }
          }
        )}

        {railBtn(isShapeActive || flyout === 'shapes', 'Basic Shapes', 'Draw Shp', <Sparkles className="w-4 h-4" />, () =>
          setFlyout((prev) => (prev === 'shapes' ? null : 'shapes'))
        )}

        {railBtn(isBrushActive || flyout === 'brushes', 'Brushes & Freehand', 'Brushes', <Brush className="w-4 h-4" />, () =>
          setFlyout((prev) => (prev === 'brushes' ? null : 'brushes'))
        )}

        {railBtn(activeTool === 'text', 'Text & Math (T)', 'Text', <Type className="w-4 h-4" />, () => {
          setFlyout(null);
          onSelectTool('text');
        })}

        {railBtn(activeTool === 'connector', 'Diagram Connector (L)', 'Connect', <Waypoints className="w-4 h-4" />, () => {
          setFlyout(null);
          onSelectTool('connector');
        })}

        {railBtn(activeTool === 'wire', 'Electrical Wire (W)', 'Wire', <Cable className="w-4 h-4" />, () => {
          setFlyout(null);
          onSelectTool('wire');
        })}

        {railBtn(isCadActive || flyout === 'cad', 'CAD Technical Drawing Tools', 'CAD', <Compass className="w-4 h-4" />, () =>
          setFlyout((prev) => (prev === 'cad' ? null : 'cad'))
        )}

        {railBtn(activeTool === 'crop', 'Crop Image or Object (C)', 'Crop', <Crop className="w-4 h-4" />, () => {
          setFlyout(null);
          if (onEnterCropMode) {
            onEnterCropMode();
          } else {
            onSelectTool('crop');
          }
        })}

        {railBtn(activeTool === 'blur', 'Blur / Redact Region (B)', 'Blur', <EyeOff className="w-4 h-4" />, () => {
          setFlyout(null);
          onSelectTool('blur');
        })}

        <div className="w-8 h-px bg-slate-200 dark:bg-slate-800 my-0.5 mt-auto" />

        {railBtn(false, 'Create Custom Shape', 'Custom', <Plus className="w-4 h-4" />, () => {
          setFlyout(null);
          onOpenCustomShapeModal();
        })}

        {railBtn(false, 'Google Drive Cloud Backup', 'Drive', <Cloud className="w-4 h-4" />, () => {
          setFlyout(null);
          onOpenDriveModal();
        })}
      </div>

      {/* Selection Tools Flyout */}
      {flyout === 'selection' && (
        <div className="absolute left-15 top-3 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 z-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">Selection Tools</span>
            <button type="button" onClick={() => setFlyout(null)} aria-label="Close selection menu" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            {SELECTION_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  onSelectTool(tool.id);
                  setFlyout(null);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors ${
                  activeTool === tool.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-medium">{tool.label}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">{tool.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Vector Anchor & Path Editing Flyout */}
      {flyout === 'vector' && (
        <div className="absolute left-15 top-14 w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 z-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">Vector Path &amp; Nodes</span>
            <button type="button" onClick={() => setFlyout(null)} aria-label="Close vector menu" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1 max-h-80 overflow-y-auto studio-scroll pr-1">
            {VECTOR_NODE_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  onSelectTool(tool.id);
                  setFlyout(null);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors ${
                  activeTool === tool.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-medium">{tool.label}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">{tool.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Shapes Drag-Draw Flyout Popover */}
      {flyout === 'shapes' && (
        <div className="absolute left-15 top-16 w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 z-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Drag-to-Draw Shapes &amp; Curves
            </span>
            <button
              type="button"
              onClick={() => setFlyout(null)}
              aria-label="Close shapes menu"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5 max-h-80 overflow-y-auto">
            {SHAPE_FLYOUT_LIST.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  onSelectTool(s.id);
                  setFlyout(null);
                }}
                className={`flex flex-col items-center justify-center gap-1 p-2 rounded-lg text-[11px] border transition-colors ${
                  activeTool === s.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {s.icon}
                <span className="truncate w-full text-center">{s.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Brushes Flyout Popover */}
      {flyout === 'brushes' && (
        <div className="absolute left-15 top-28 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 z-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Brushes &amp; Ink
            </span>
            <button
              type="button"
              onClick={() => setFlyout(null)}
              aria-label="Close brushes menu"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mb-3">
            {BRUSH_LIST.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectTool(b.id)}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs border transition-colors ${
                  activeTool === b.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {b.icon}
                <span>{b.label}</span>
              </button>
            ))}
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                <span>Brush Size</span>
                <span className="font-mono-num">{brushSettings.size}px</span>
              </div>
              <input
                type="range"
                min={1}
                max={48}
                value={brushSettings.size}
                aria-label="Brush size"
                onChange={(e) =>
                  onBrushSettingsChange({ ...brushSettings, size: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                <span>Opacity</span>
                <span className="font-mono-num">{Math.round(brushSettings.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(brushSettings.opacity * 100)}
                aria-label="Brush opacity"
                onChange={(e) =>
                  onBrushSettingsChange({
                    ...brushSettings,
                    opacity: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 mb-1.5">
                Ink Color
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {QUICK_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Select color ${c}`}
                    onClick={() => onBrushSettingsChange({ ...brushSettings, color: c })}
                    className={`w-5 h-5 rounded-full border ${
                      brushSettings.color === c
                        ? 'ring-2 ring-blue-600 ring-offset-1'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <ColorInput
                  value={brushSettings.color}
                  fallback="#0f172a"
                  aria-label="Custom brush color"
                  onChange={(hex) =>
                    onBrushSettingsChange({ ...brushSettings, color: hex })
                  }
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
            </div>

            {onSaveCustomBrush && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Custom Brush Presets
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const baseKind = (isBrushActive && activeTool !== 'eraser' ? activeTool : 'brush') as BrushKind;
                      onSaveCustomBrush({
                        id: `brush_${Date.now().toString(36)}`,
                        name: `${baseKind} ${brushSettings.size}px`,
                        baseKind,
                        size: brushSettings.size,
                        opacity: brushSettings.opacity,
                        color: brushSettings.color,
                        hardness: brushSettings.hardness ?? 0.85,
                        spacing: 1,
                      });
                    }}
                    className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-medium cursor-pointer"
                  >
                    + Save Brush
                  </button>
                </div>
                {customBrushes.length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {customBrushes.map((preset) => (
                      <div
                        key={preset.id}
                        className="flex items-center justify-between gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onBrushSettingsChange({
                              ...brushSettings,
                              size: preset.size,
                              opacity: preset.opacity,
                              color: preset.color,
                              hardness: preset.hardness,
                            });
                            onSelectTool(preset.baseKind);
                          }}
                          className="flex-1 text-left truncate text-slate-700 dark:text-slate-200"
                        >
                          {preset.name}
                        </button>
                        {onDeleteCustomBrush && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomBrush(preset.id)}
                            aria-label={`Delete ${preset.name}`}
                            className="text-slate-400 hover:text-red-500"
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
          </div>
        </div>
      )}

      {/* CAD Precision Drawing Flyout */}
      {flyout === 'cad' && (
        <div className="absolute left-15 top-56 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 z-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              CAD &amp; Dimension Tools
            </span>
            <button
              type="button"
              onClick={() => setFlyout(null)}
              aria-label="Close CAD tools menu"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1.5">
            {CAD_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  onSelectTool(tool.id);
                  setFlyout(null);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors ${
                  activeTool === tool.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-medium">{tool.label}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">{tool.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Expandable Canva Elements & Engineering Libraries Drawer */}
      {libraryOpen && (
        <div
          data-testid="uds-library-drawer"
          style={{ width: drawerWidth }}
          className="h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shrink-0"
        >
          {/* Drawer Header + Switcher */}
          <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg flex-1">
              <button
                type="button"
                onClick={() => onChangeDrawerTab('elements')}
                className={`py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  drawerTab === 'elements'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Elements &amp; Shapes
              </button>
              <button
                type="button"
                onClick={() => onChangeDrawerTab('diagrams')}
                className={`py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  drawerTab === 'diagrams'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Diagrams &amp; CAD
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleLibrary}
              aria-label="Close library panel"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {drawerTab === 'elements' ? (
            <>
              <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={elementFilter}
                    onChange={(e) => setElementFilter(e.target.value)}
                    placeholder="Search shapes, badges, callouts..."
                    aria-label="Search Canva shapes"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-transparent focus:border-blue-500 outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={onOpenCustomShapeModal}
                  className="w-full py-2 px-3 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-700 hover:to-blue-700 flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Create Custom Shape</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto studio-scroll p-2.5 space-y-4">
                {/* User Custom Shapes */}
                {customSymbols.length > 0 && !elementFilter && (
                  <div>
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Your Custom Shapes ({customSymbols.length})
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {customSymbols.map((sym) => (
                        <div
                          key={sym.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/uds-symbol', JSON.stringify(sym));
                          }}
                          className="group relative flex flex-col items-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-violet-500 cursor-grab"
                        >
                          <button
                            type="button"
                            onClick={() => onChooseSymbol(sym)}
                            className="w-full flex flex-col items-center gap-1 text-center"
                            aria-label={`Insert custom ${sym.name}`}
                          >
                            <SymbolPreviewThumb def={sym} />
                            <span className="text-[10px] font-medium truncate w-full">{sym.name}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomSymbol(sym.id)}
                            aria-label={`Delete custom shape ${sym.name}`}
                            className="absolute top-0.5 right-0.5 p-0.5 rounded opacity-0 group-hover:opacity-100 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Canva Shapes Grid */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Shapes, Badges &amp; Callouts ({filteredShapes.length})
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {filteredShapes.map((shp) => {
                      const isArmed = activeTool === shp.id;
                      return (
                        <button
                          key={shp.id}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/uds-shape', shp.id);
                          }}
                          onClick={() => onSelectTool(shp.id)}
                          aria-pressed={isArmed}
                          title={`Select ${shp.label} then drag on canvas (or drag tile directly)`}
                          aria-label={`Draw shape ${shp.label}`}
                          className={`flex flex-col items-center justify-center gap-1 p-2 rounded-lg border transition-colors cursor-pointer ${
                            isArmed
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 ring-1 ring-blue-500/40'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30'
                          }`}
                        >
                          <ShapeThumbSvg variant={shp.id} />
                          <span
                            className={`text-[10px] font-medium truncate w-full text-center ${
                              isArmed
                                ? 'text-blue-700 dark:text-blue-300'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {shp.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                Click a shape then drag on canvas, or drag directly
              </div>
            </>
          ) : (
            <>
              {/* Search */}
              <div className="p-2.5 border-b border-slate-200 dark:border-slate-800">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ER, UML, Resistor, IC..."
                    aria-label="Search diagram components"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-transparent focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Category Pills */}
              <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1">
                {LIBRARY_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory(cat.id);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                      activeCategory === cat.id && !searchQuery
                        ? 'text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                    style={
                      activeCategory === cat.id && !searchQuery
                        ? { backgroundColor: 'var(--uds-accent)' }
                        : undefined
                    }
                  >
                    {cat.shortLabel}
                  </button>
                ))}
              </div>

              {/* Symbol Grid */}
              <div className="flex-1 overflow-y-auto studio-scroll p-2.5">
                {filteredSymbols.length === 0 ? (
                  <div className="text-center py-8 px-3 text-xs text-slate-500 dark:text-slate-400 space-y-2">
                    {activeCategory === 'custom' ? (
                      <>
                        <p>No custom shapes saved yet.</p>
                        <button
                          type="button"
                          onClick={onOpenCustomShapeModal}
                          className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-[11px] font-semibold"
                        >
                          Create Custom Shape
                        </button>
                      </>
                    ) : (
                      'No matching components found.'
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {filteredSymbols.map((sym) => (
                      <div
                        key={sym.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/uds-symbol', JSON.stringify(sym));
                        }}
                        className="group relative flex flex-col items-center gap-1 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors cursor-grab active:cursor-grabbing"
                      >
                        <button
                          type="button"
                          onClick={() => onChooseSymbol(sym)}
                          className="w-full flex flex-col items-center gap-1 text-center"
                          aria-label={`Insert ${sym.name}`}
                        >
                          <SymbolPreviewThumb def={sym} />
                          <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 leading-tight line-clamp-2">
                            {sym.name}
                          </span>
                        </button>
                        {sym.category === 'custom' && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomSymbol(sym.id)}
                            aria-label={`Delete custom shape ${sym.name}`}
                            className="absolute top-1 right-1 p-1 rounded opacity-0 group-hover:opacity-100 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                Click to place or drag onto canvas
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
};
