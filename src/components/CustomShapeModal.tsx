import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Grid,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AnchorNodeType,
  CanvasObject,
  GradientFill,
  PatternFill,
  Point2D,
  ShadowStyle,
  StrokeCap,
  StrokeJoin,
  StrokeStyle,
  SymbolDefinition,
} from '../types/studio';
import {
  generateId,
  isTransparentColor,
  normalizeFreehandPoints,
  simplifyStrokePoints,
} from '../engine/geometry';
import {
  breakAnchorHandles,
  exportCustomShapeToJson,
  exportCustomShapeToSvg,
  filletOrChamferPath,
  importCustomShapeFromJson,
  importSvgToCustomShapeData,
  joinAnchorEndpoints,
  mirrorPathPoints,
  offsetPathPoints,
  pointsToSvgPathD,
  refinePathPoints,
  reversePathDirection,
  simplifyVectorPath,
  smoothVectorPath,
  svgPathDToPoints,
} from '../engine/vectorEngine';
import { loadCustomSymbols } from '../engine/storage';
import { ColorInput, TransparentSwatchButton } from './ColorInput';

interface CustomShapeModalProps {
  open: boolean;
  onClose: () => void;
  onSaveCustomSymbol: (def: SymbolDefinition) => void;
  onUpdateCustomSymbol?: (def: SymbolDefinition) => void;
  onDeleteCustomSymbol?: (id: string) => void;
  customSymbols?: SymbolDefinition[];
  editingSymbol?: SymbolDefinition | null;
  onInsertDirectly: (obj: CanvasObject, layerId: string) => void;
  activeLayerId: string;
}

type DrawMethod = 'polygon' | 'bezier' | 'freeform' | 'line';
type InspectorTab = 'geometry' | 'style' | 'effects';

interface PresetSilhouette {
  id: string;
  label: string;
  subCategory: string;
  closed: boolean;
  points: Point2D[];
  smooth: boolean;
}

const STARTER_SILHOUETTES: PresetSilhouette[] = [
  {
    id: 'shield',
    label: 'Shield Badge',
    subCategory: 'Badges',
    closed: true,
    smooth: false,
    points: [
      { x: 45, y: 24, nodeType: 'corner' },
      { x: 195, y: 24, nodeType: 'corner' },
      { x: 195, y: 120, nodeType: 'corner' },
      { x: 120, y: 216, nodeType: 'corner' },
      { x: 45, y: 120, nodeType: 'corner' },
    ],
  },
  {
    id: 'bolt',
    label: 'Lightning Bolt',
    subCategory: 'Geometric',
    closed: true,
    smooth: false,
    points: [
      { x: 140, y: 20, nodeType: 'corner' },
      { x: 60, y: 130, nodeType: 'corner' },
      { x: 115, y: 130, nodeType: 'corner' },
      { x: 95, y: 220, nodeType: 'corner' },
      { x: 185, y: 105, nodeType: 'corner' },
      { x: 125, y: 105, nodeType: 'corner' },
    ],
  },
  {
    id: 'tag',
    label: 'Ribbon Tag',
    subCategory: 'Badges',
    closed: true,
    smooth: false,
    points: [
      { x: 24, y: 65, nodeType: 'corner' },
      { x: 170, y: 65, nodeType: 'corner' },
      { x: 216, y: 120, nodeType: 'corner' },
      { x: 170, y: 175, nodeType: 'corner' },
      { x: 24, y: 175, nodeType: 'corner' },
    ],
  },
  {
    id: 'blob',
    label: 'Organic Blob',
    subCategory: 'Organic',
    closed: true,
    smooth: true,
    points: smoothVectorPath(
      [
        { x: 120, y: 30 },
        { x: 195, y: 60 },
        { x: 210, y: 140 },
        { x: 155, y: 205 },
        { x: 65, y: 195 },
        { x: 35, y: 115 },
        { x: 65, y: 45 },
      ],
      true,
      0.24
    ),
  },
  {
    id: 'chevron',
    label: 'Chevron Banner',
    subCategory: 'Geometric',
    closed: true,
    smooth: false,
    points: [
      { x: 24, y: 60, nodeType: 'corner' },
      { x: 174, y: 60, nodeType: 'corner' },
      { x: 216, y: 120, nodeType: 'corner' },
      { x: 174, y: 180, nodeType: 'corner' },
      { x: 24, y: 180, nodeType: 'corner' },
      { x: 66, y: 120, nodeType: 'corner' },
    ],
  },
  {
    id: 'curve_wave',
    label: 'Open Wave',
    subCategory: 'Organic',
    closed: false,
    smooth: true,
    points: [
      { x: 24, y: 140, handleOut: { x: 40, y: -70 }, nodeType: 'smooth', smooth: true },
      { x: 120, y: 120, handleIn: { x: -35, y: 55 }, handleOut: { x: 35, y: -55 }, nodeType: 'symmetric', smooth: true },
      { x: 216, y: 100, handleIn: { x: -40, y: 70 }, nodeType: 'smooth', smooth: true },
    ],
  },
  {
    id: 'gear_cog',
    label: 'Precision Gear',
    subCategory: 'Technical',
    closed: true,
    smooth: false,
    points: Array.from({ length: 16 }, (_, idx) => {
      const ang = (idx / 16) * Math.PI * 2;
      const tooth = idx % 2 === 0 ? 86 : 66;
      return {
        x: Math.round((120 + tooth * Math.cos(ang)) * 10) / 10,
        y: Math.round((120 + tooth * Math.sin(ang)) * 10) / 10,
        nodeType: 'corner' as const,
      };
    }),
  },
  {
    id: 'badge_seal',
    label: 'Scallop Seal',
    subCategory: 'Badges',
    closed: true,
    smooth: true,
    points: smoothVectorPath(
      Array.from({ length: 12 }, (_, idx) => {
        const ang = (idx / 12) * Math.PI * 2;
        const rad = idx % 2 === 0 ? 92 : 74;
        return {
          x: Math.round((120 + rad * Math.cos(ang)) * 10) / 10,
          y: Math.round((120 + rad * Math.sin(ang)) * 10) / 10,
        };
      }),
      true,
      0.18
    ),
  },
];

const SWATCHES = [
  '#eff6ff',
  '#dbeafe',
  '#fae8ff',
  '#fce7f3',
  '#fef3c7',
  '#d1fae5',
  '#7c3aed',
  '#2563eb',
  '#e11d48',
  '#0f172a',
];

const PAD_SIZE = 240;

interface PadSnapshot {
  points: Point2D[];
  closed: boolean;
  smooth: boolean;
}

export const CustomShapeModal: React.FC<CustomShapeModalProps> = ({
  open,
  onClose,
  onSaveCustomSymbol,
  onUpdateCustomSymbol,
  onDeleteCustomSymbol,
  customSymbols: propCustomSymbols,
  editingSymbol,
  onInsertDirectly,
  activeLayerId,
}) => {
  const [editingSymbolId, setEditingSymbolId] = useState<string | null>(null);
  const [name, setName] = useState('Custom Shape');
  const [subCategory, setSubCategory] = useState('Custom');
  const [drawMethod, setDrawMethod] = useState<DrawMethod>('polygon');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('geometry');

  const [points, setPoints] = useState<Point2D[]>(STARTER_SILHOUETTES[0].points);
  const [closed, setClosed] = useState(true);
  const [smooth, setSmooth] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  // Fill & Stroke & Effects
  const [fillMode, setFillMode] = useState<'solid' | 'linear' | 'radial' | 'pattern' | 'none'>('solid');
  const [fill, setFill] = useState('#dbeafe');
  const [gradient, setGradient] = useState<GradientFill>({
    enabled: false,
    type: 'linear',
    startColor: '#2563eb',
    endColor: '#7c3aed',
    angle: 135,
  });
  const [patternFill, setPatternFill] = useState<PatternFill>({
    enabled: false,
    pattern: 'stripes',
    color: '#2563eb',
    backgroundColor: '#eff6ff',
    spacing: 12,
  });

  const [stroke, setStroke] = useState('#2563eb');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [strokeStyle, setStrokeStyle] = useState<StrokeStyle>('solid');
  const [strokeCap, setStrokeCap] = useState<StrokeCap>('round');
  const [strokeJoin, setStrokeJoin] = useState<StrokeJoin>('round');
  const [strokeAlign, setStrokeAlign] = useState<'center' | 'inside' | 'outside'>('center');

  const [opacity, setOpacity] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [targetWidth, setTargetWidth] = useState(160);
  const [targetHeight, setTargetHeight] = useState(160);
  const [lockAspect, setLockAspect] = useState(true);
  const [shadow, setShadow] = useState<ShadowStyle>({
    enabled: false,
    color: 'rgba(15, 23, 42, 0.35)',
    blur: 10,
    offsetX: 0,
    offsetY: 6,
  });
  const [outerGlow, setOuterGlow] = useState<ShadowStyle>({
    enabled: false,
    color: '#38bdf8',
    blur: 12,
    offsetX: 0,
    offsetY: 0,
  });

  // Pad settings & Undo/Redo
  const [snapToPadGrid, setSnapToPadGrid] = useState(true);
  const [padZoom, setPadZoom] = useState<1 | 1.5 | 2>(1);
  const [undoStack, setUndoStack] = useState<PadSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<PadSnapshot[]>([]);

  // Dragging state on SVG pad
  const [dragState, setDragState] = useState<
    | null
    | { kind: 'point'; idx: number }
    | { kind: 'handleIn' | 'handleOut'; idx: number }
    | { kind: 'freeform'; pts: Point2D[] }
  >(null);

  // Library Filter State
  const [libSearch, setLibSearch] = useState('');
  const [libFilter, setLibFilter] = useState<string>('All');
  const [localSymbols, setLocalSymbols] = useState<SymbolDefinition[]>([]);
  const svgFileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLocalSymbols(propCustomSymbols ?? loadCustomSymbols());
  }, [open, propCustomSymbols]);

  const loadSymbolIntoEditor = (sym: SymbolDefinition) => {
    const tmpl = sym.customTemplate;
    let loadedPts: Point2D[] = [];
    let isClosed = true;
    let isSmooth = false;
    if (tmpl?.points && tmpl.points.length >= 2) {
      const srcW = Math.max(20, tmpl.width || sym.defaultWidth || 160);
      const srcH = Math.max(20, tmpl.height || sym.defaultHeight || 160);
      const scale = 180 / Math.max(srcW, srcH);
      const padX = (PAD_SIZE - srcW * scale) / 2;
      const padY = (PAD_SIZE - srcH * scale) / 2;
      loadedPts = tmpl.points.map((p) => ({
        ...p,
        x: Math.round((p.x * scale + padX) * 100) / 100,
        y: Math.round((p.y * scale + padY) * 100) / 100,
        handleIn: p.handleIn
          ? { x: Math.round(p.handleIn.x * scale * 100) / 100, y: Math.round(p.handleIn.y * scale * 100) / 100 }
          : undefined,
        handleOut: p.handleOut
          ? { x: Math.round(p.handleOut.x * scale * 100) / 100, y: Math.round(p.handleOut.y * scale * 100) / 100 }
          : undefined,
      }));
      isClosed = tmpl.closed ?? true;
      isSmooth = Boolean(tmpl.smoothBezier);
    } else if (tmpl?.svgPathD) {
      const parsed = svgPathDToPoints(tmpl.svgPathD);
      loadedPts = parsed.points;
      isClosed = parsed.closed;
    }

    if (loadedPts.length >= 2) {
      setPoints(loadedPts);
      setClosed(isClosed);
      setSmooth(isSmooth);
    }
    setEditingSymbolId(sym.id);
    setName(sym.name);
    setSubCategory(sym.subCategory || 'Custom');
    setTargetWidth(Math.round(sym.defaultWidth || 160));
    setTargetHeight(Math.round(sym.defaultHeight || 160));
    setFill(tmpl?.fill ?? sym.defaultFill ?? '#dbeafe');
    setStroke(tmpl?.stroke ?? sym.defaultStroke ?? '#2563eb');
    setStrokeWidth(tmpl?.strokeWidth ?? sym.defaultStrokeWidth ?? 3);
    setStrokeStyle(tmpl?.strokeStyle ?? 'solid');
    setStrokeCap(tmpl?.strokeCap ?? 'round');
    setStrokeJoin(tmpl?.strokeJoin ?? 'round');
    setOpacity(tmpl?.opacity ?? 1);
    setRotation(tmpl?.rotation ?? 0);

    if (tmpl?.gradient?.enabled) {
      setFillMode(tmpl.gradient.type === 'radial' ? 'radial' : 'linear');
      setGradient(tmpl.gradient);
      setPatternFill((p) => ({ ...p, enabled: false }));
    } else if (tmpl?.patternFill?.enabled) {
      setFillMode('pattern');
      setPatternFill(tmpl.patternFill);
      setGradient((g) => ({ ...g, enabled: false }));
    } else if (isTransparentColor(tmpl?.fill ?? sym.defaultFill)) {
      setFillMode('none');
    } else {
      setFillMode('solid');
    }
    if (tmpl?.shadow) setShadow(tmpl.shadow);
    if (tmpl?.outerGlow) setOuterGlow(tmpl.outerGlow);
    setSelectedIdx(0);
    setUndoStack([]);
    setRedoStack([]);
  };

  useEffect(() => {
    if (open && editingSymbol) {
      loadSymbolIntoEditor(editingSymbol);
    }
  }, [open, editingSymbol]);

  const savedLibrary = propCustomSymbols ?? localSymbols;

  const filteredLibrary = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return savedLibrary.filter((sym) => {
      if (libFilter === 'Favorites' && !sym.favorite) return false;
      if (libFilter !== 'All' && libFilter !== 'Favorites' && (sym.subCategory || 'Custom') !== libFilter) {
        return false;
      }
      if (!q) return true;
      return (
        sym.name.toLowerCase().includes(q) ||
        (sym.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
        sym.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [savedLibrary, libSearch, libFilter]);

  const previewPath = useMemo(() => {
    return pointsToSvgPathD(points, closed, smooth);
  }, [points, closed, smooth]);

  const padFillPaint = useMemo(() => {
    if (fillMode === 'none' || !closed) return 'none';
    if (fillMode === 'linear' || fillMode === 'radial') return 'url(#cs-modal-grad)';
    if (fillMode === 'pattern') return 'url(#cs-modal-pat)';
    return fill;
  }, [fillMode, closed, fill]);

  const dashArray =
    strokeStyle === 'dashed' ? '8,5' : strokeStyle === 'dotted' ? '2,5' : undefined;

  if (!open) return null;

  const pushSnapshot = (nextPoints: Point2D[], nextClosed = closed, nextSmooth = smooth) => {
    setUndoStack((prev) => [...prev.slice(-24), { points: JSON.parse(JSON.stringify(points)), closed, smooth }]);
    setRedoStack([]);
    setPoints(nextPoints);
    setClosed(nextClosed);
    setSmooth(nextSmooth);
  };

  const handleModalUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { points: JSON.parse(JSON.stringify(points)), closed, smooth }]);
    setUndoStack((u) => u.slice(0, -1));
    setPoints(prev.points);
    setClosed(prev.closed);
    setSmooth(prev.smooth);
  };

  const handleModalRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { points: JSON.parse(JSON.stringify(points)), closed, smooth }]);
    setRedoStack((r) => r.slice(0, -1));
    setPoints(next.points);
    setClosed(next.closed);
    setSmooth(next.smooth);
  };

  const toPadCoords = (clientX: number, clientY: number, svgEl: SVGSVGElement): Point2D => {
    const rect = svgEl.getBoundingClientRect();
    let x = ((clientX - rect.left) / rect.width) * PAD_SIZE;
    let y = ((clientY - rect.top) / rect.height) * PAD_SIZE;
    if (padZoom !== 1) {
      const span = PAD_SIZE / padZoom;
      const offset = (PAD_SIZE - span) / 2;
      x = offset + (x / PAD_SIZE) * span;
      y = offset + (y / PAD_SIZE) * span;
    }
    if (snapToPadGrid && dragState?.kind !== 'freeform') {
      x = Math.round(x / 10) * 10;
      y = Math.round(y / 10) * 10;
    } else {
      x = Math.round(x * 10) / 10;
      y = Math.round(y * 10) / 10;
    }
    return {
      x: Math.max(4, Math.min(PAD_SIZE - 4, x)),
      y: Math.max(4, Math.min(PAD_SIZE - 4, y)),
    };
  };

  const handlePadPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.target !== e.currentTarget && (e.target as HTMLElement).getAttribute('data-pad-bg') !== '1') {
      return;
    }
    const pt = toPadCoords(e.clientX, e.clientY, e.currentTarget);
    if (drawMethod === 'freeform') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragState({ kind: 'freeform', pts: [pt] });
      return;
    }

    const nextPt: Point2D =
      drawMethod === 'bezier'
        ? { ...pt, smooth: true, nodeType: 'smooth', handleIn: { x: -18, y: 0 }, handleOut: { x: 18, y: 0 } }
        : { ...pt, smooth: false, nodeType: 'corner' };

    const nextClosed = drawMethod === 'line' ? false : closed;
    pushSnapshot([...points, nextPt], nextClosed, smooth);
    setSelectedIdx(points.length);
  };

  const handlePadPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const pt = toPadCoords(e.clientX, e.clientY, e.currentTarget);

    if (dragState.kind === 'freeform') {
      setDragState({ kind: 'freeform', pts: [...dragState.pts, pt] });
      return;
    }

    if (dragState.kind === 'point') {
      setPoints((prev) =>
        prev.map((p, i) => (i === dragState.idx ? { ...p, x: pt.x, y: pt.y } : p))
      );
      return;
    }

    if (dragState.kind === 'handleIn' || dragState.kind === 'handleOut') {
      setPoints((prev) =>
        prev.map((p, i) => {
          if (i !== dragState.idx) return p;
          const dx = Math.round((pt.x - p.x) * 10) / 10;
          const dy = Math.round((pt.y - p.y) * 10) / 10;
          const nt = p.nodeType ?? (p.smooth ? 'smooth' : 'corner');
          if (dragState.kind === 'handleIn') {
            let oppOut = p.handleOut;
            if (nt === 'symmetric') oppOut = { x: -dx, y: -dy };
            else if (nt === 'smooth' && oppOut) {
              const len = Math.hypot(oppOut.x, oppOut.y);
              const dLen = Math.hypot(dx, dy) || 1;
              oppOut = { x: (-dx / dLen) * len, y: (-dy / dLen) * len };
            }
            return { ...p, handleIn: { x: dx, y: dy }, handleOut: oppOut };
          }
          let oppIn = p.handleIn;
          if (nt === 'symmetric') oppIn = { x: -dx, y: -dy };
          else if (nt === 'smooth' && oppIn) {
            const len = Math.hypot(oppIn.x, oppIn.y);
            const dLen = Math.hypot(dx, dy) || 1;
            oppIn = { x: (-dx / dLen) * len, y: (-dy / dLen) * len };
          }
          return { ...p, handleOut: { x: dx, y: dy }, handleIn: oppIn };
        })
      );
    }
  };

  const handlePadPointerUp = () => {
    if (!dragState) return;
    if (dragState.kind === 'freeform' && dragState.pts.length >= 2) {
      const simplified = simplifyStrokePoints(dragState.pts, 8);
      const fitted = smoothVectorPath(simplified, closed, 0.22);
      pushSnapshot(fitted, closed, true);
      setSelectedIdx(0);
    }
    setDragState(null);
  };

  const selectedPoint = points[selectedIdx] ?? points[0];

  const updateSelectedPoint = (patch: Partial<Point2D>) => {
    if (!selectedPoint) return;
    const next = points.map((p, idx) => (idx === selectedIdx ? { ...p, ...patch } : p));
    setPoints(next);
  };

  const setPointNodeMode = (idx: number, mode: AnchorNodeType) => {
    const next = points.map((p, i) => {
      if (i !== idx) return p;
      if (mode === 'corner') {
        return { ...p, smooth: false, nodeType: 'corner' as const };
      }
      const prev = points[(i - 1 + points.length) % points.length];
      const nxt = points[(i + 1) % points.length];
      const tx = nxt.x - prev.x;
      const ty = nxt.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const span = Math.min(34, Math.max(12, len * 0.22));
      return {
        ...p,
        smooth: true,
        nodeType: mode,
        handleIn: p.handleIn ?? { x: (-tx / len) * span, y: (-ty / len) * span },
        handleOut: p.handleOut ?? { x: (tx / len) * span, y: (ty / len) * span },
      };
    });
    pushSnapshot(next, closed, next.some((pt) => Boolean(pt.smooth)));
  };

  const buildCustomObjects = (forceNewId = false) => {
    const rawPts = points.length >= 2 ? points : STARTER_SILHOUETTES[0].points;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of rawPts) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    const rawW = Math.max(8, maxX - minX);
    const rawH = Math.max(8, maxY - minY);
    const outW = Math.max(16, targetWidth || rawW);
    const outH = Math.max(16, targetHeight || rawH);
    const sx = outW / rawW;
    const sy = outH / rawH;

    const scaledPts: Point2D[] = rawPts.map((p) => ({
      ...p,
      x: Math.round((p.x - minX) * sx * 100) / 100,
      y: Math.round((p.y - minY) * sy * 100) / 100,
      handleIn: p.handleIn
        ? { x: Math.round(p.handleIn.x * sx * 100) / 100, y: Math.round(p.handleIn.y * sy * 100) / 100 }
        : undefined,
      handleOut: p.handleOut
        ? { x: Math.round(p.handleOut.x * sx * 100) / 100, y: Math.round(p.handleOut.y * sy * 100) / 100 }
        : undefined,
    }));

    const effFill = fillMode === 'none' || !closed ? 'none' : fill;
    const templateObj: Omit<CanvasObject, 'id' | 'layerId' | 'x' | 'y'> = {
      name: name.trim() || 'Custom Shape',
      kind: 'path',
      width: outW,
      height: outH,
      rotation,
      opacity,
      visible: true,
      locked: false,
      fill: effFill,
      stroke,
      strokeWidth,
      strokeStyle,
      strokeCap,
      strokeJoin,
      strokeAlign,
      gradient:
        fillMode === 'linear' || fillMode === 'radial'
          ? { ...gradient, type: fillMode, enabled: true }
          : undefined,
      patternFill: fillMode === 'pattern' ? { ...patternFill, enabled: true } : undefined,
      shadow: shadow.enabled ? { ...shadow } : undefined,
      outerGlow: outerGlow.enabled ? { ...outerGlow } : undefined,
      points: scaledPts,
      smoothPoints: scaledPts.map((p) => Boolean(p.smooth)),
      closed,
      smoothBezier: smooth || scaledPts.some((p) => Boolean(p.handleIn || p.handleOut)),
    };

    const existingSym = editingSymbolId ? savedLibrary.find((s) => s.id === editingSymbolId) : undefined;
    const def: SymbolDefinition = {
      id: !forceNewId && editingSymbolId ? editingSymbolId : generateId('csym'),
      name: templateObj.name,
      category: 'custom',
      subCategory: subCategory || 'Custom',
      favorite: existingSym?.favorite ?? false,
      tags: ['custom', subCategory.toLowerCase()],
      updatedAt: new Date().toISOString(),
      defaultWidth: templateObj.width,
      defaultHeight: templateObj.height,
      defaultFill: effFill,
      defaultStroke: stroke,
      defaultStrokeWidth: strokeWidth,
      ports: [
        { id: 'n', rx: 0.5, ry: 0 },
        { id: 'e', rx: 1, ry: 0.5 },
        { id: 's', rx: 0.5, ry: 1 },
        { id: 'w', rx: 0, ry: 0.5 },
      ],
      keywords: ['custom', templateObj.name.toLowerCase(), subCategory.toLowerCase()],
      customTemplate: templateObj,
    };

    const canvasObj: CanvasObject = {
      ...templateObj,
      id: generateId('path'),
      layerId: activeLayerId,
      x: 260,
      y: 200,
    };

    return { def, canvasObj };
  };

  const saveDefToLibrary = (def: SymbolDefinition) => {
    if (editingSymbolId && def.id === editingSymbolId && onUpdateCustomSymbol) {
      onUpdateCustomSymbol(def);
    } else {
      onSaveCustomSymbol(def);
    }
    setStatusNote(`Saved "${def.name}" to Custom Shape Library.`);
  };

  const handleDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const txt = await file.text();
    if (file.name.toLowerCase().endsWith('.json')) {
      const sym = importCustomShapeFromJson(txt);
      if (sym) {
        onSaveCustomSymbol(sym);
        loadSymbolIntoEditor(sym);
        setStatusNote(`Imported "${sym.name}" JSON custom shape.`);
        return;
      }
    }
    const importedSvg = importSvgToCustomShapeData(txt, file.name.replace(/\.[^.]+$/, ''));
    if (importedSvg) {
      pushSnapshot(importedSvg.points, importedSvg.closed, false);
      setName(importedSvg.name);
      setFill(importedSvg.fill);
      setStroke(importedSvg.stroke);
      setStrokeWidth(importedSvg.strokeWidth);
      setStatusNote(`Imported "${importedSvg.name}" SVG path.`);
    } else {
      setStatusNote('Could not parse SVG path or UDS shape JSON from file.');
    }
  };

  const viewBoxStr =
    padZoom === 1
      ? `0 0 ${PAD_SIZE} ${PAD_SIZE}`
      : (() => {
          const span = PAD_SIZE / padZoom;
          const off = (PAD_SIZE - span) / 2;
          return `${off} ${off} ${span} ${span}`;
        })();

  return (
    <div
      data-testid="uds-custom-shape-modal"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3"
    >
      <div className="w-full max-w-6xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header + Creation Mode Bar */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-600" />
            <h2 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Custom Shape Studio V3
            </h2>
            {editingSymbolId && (
              <span className="px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 text-[10px] font-semibold">
                Editing Library Shape
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                { id: 'polygon', label: 'Polygon Click' },
                { id: 'bezier', label: 'Bezier Pen' },
                { id: 'freeform', label: 'Freeform Draw' },
                { id: 'line', label: 'Line / Open' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setDrawMethod(m.id);
                  if (m.id === 'line') setClosed(false);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  drawMethod === m.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => pushSnapshot(points, !closed, smooth)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                closed
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {closed ? 'Closed Path' : 'Open Path'}
            </button>

            <button
              type="button"
              onClick={handleModalUndo}
              disabled={undoStack.length === 0}
              aria-label="Undo shape edit"
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleModalRedo}
              disabled={redoStack.length === 0}
              aria-label="Redo shape edit"
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom shape creator"
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto">
          {/* LEFT: Persistent Shape Library */}
          <div className="lg:col-span-3 border-r border-slate-200 dark:border-slate-800 p-3 flex flex-col gap-2.5 bg-slate-50/40 dark:bg-slate-950/30 min-h-0 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Shape Library ({savedLibrary.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingSymbolId(null);
                  setName('New Custom Shape');
                  pushSnapshot([], true, false);
                }}
                className="text-[11px] text-blue-600 hover:underline flex items-center gap-0.5 font-medium"
              >
                <Plus className="w-3 h-3" /> New Blank
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder="Search saved shapes..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(['All', 'Favorites', 'Custom', 'Badges', 'Geometric', 'Organic'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLibFilter(cat)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                    libFilter === cat
                      ? 'bg-slate-800 text-white border-slate-800 dark:bg-blue-600 dark:border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Starter Templates */}
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 pt-1">
              Starter Silhouettes
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {STARTER_SILHOUETTES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setEditingSymbolId(null);
                    setName(preset.label);
                    setSubCategory(preset.subCategory);
                    pushSnapshot(JSON.parse(JSON.stringify(preset.points)), preset.closed, preset.smooth);
                    setSelectedIdx(0);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-left hover:border-blue-500 truncate font-medium"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Persistent Saved Custom Shapes */}
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 pt-1">
              Saved Custom Shapes
            </div>
            <div className="space-y-1.5 flex-1 min-h-[120px] overflow-y-auto pr-0.5">
              {filteredLibrary.length === 0 ? (
                <div className="text-[11px] text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                  No saved shapes match. Click &ldquo;Save to Library&rdquo; to store shapes persistently.
                </div>
              ) : (
                filteredLibrary.map((sym) => {
                  const tmpl = sym.customTemplate;
                  const miniD =
                    tmpl?.svgPathD ||
                    (tmpl?.points ? pointsToSvgPathD(tmpl.points, tmpl.closed ?? true, tmpl.smoothBezier) : '');
                  const vw = Math.max(16, tmpl?.width ?? sym.defaultWidth ?? 120);
                  const vh = Math.max(16, tmpl?.height ?? sym.defaultHeight ?? 120);
                  return (
                    <div
                      key={sym.id}
                      data-testid={`cs-lib-item-${sym.id}`}
                      className={`p-2 rounded-lg border text-xs flex items-center gap-2 bg-white dark:bg-slate-900 ${
                        editingSymbolId === sym.id
                          ? 'border-violet-500 ring-1 ring-violet-500'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <svg
                        viewBox={`-6 -6 ${vw + 12} ${vh + 12}`}
                        className="w-8 h-8 shrink-0 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                      >
                        <path
                          d={miniD}
                          fill={tmpl?.fill || sym.defaultFill || '#dbeafe'}
                          stroke={tmpl?.stroke || sym.defaultStroke || '#2563eb'}
                          strokeWidth={Math.max(1, (tmpl?.strokeWidth ?? 2) * (vw / 120))}
                        />
                      </svg>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[11px] truncate text-slate-800 dark:text-slate-100">
                          {sym.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {Math.round(vw)}×{Math.round(vh)} · {sym.subCategory || 'Custom'}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          title="Favorite"
                          aria-label={`Favorite ${sym.name}`}
                          onClick={() => {
                            const updated = { ...sym, favorite: !sym.favorite };
                            if (onUpdateCustomSymbol) onUpdateCustomSymbol(updated);
                          }}
                          className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${
                            sym.favorite ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star className="w-3 h-3" fill={sym.favorite ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          title="Edit Shape"
                          aria-label={`Edit ${sym.name}`}
                          onClick={() => loadSymbolIntoEditor(sym)}
                          className="p-1 rounded text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Duplicate"
                          aria-label={`Duplicate ${sym.name}`}
                          onClick={() => {
                            const dup: SymbolDefinition = {
                              ...JSON.parse(JSON.stringify(sym)),
                              id: generateId('csym'),
                              name: `${sym.name} (Copy)`,
                              updatedAt: new Date().toISOString(),
                            };
                            onSaveCustomSymbol(dup);
                          }}
                          className="p-1 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {onDeleteCustomSymbol && (
                          <button
                            type="button"
                            title="Delete Shape"
                            aria-label={`Delete ${sym.name}`}
                            onClick={() => {
                              onDeleteCustomSymbol(sym.id);
                              if (editingSymbolId === sym.id) setEditingSymbolId(null);
                            }}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Import / Export Library Actions */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-1.5">
              <input
                ref={svgFileInputRef}
                type="file"
                accept=".svg,.json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => svgFileInputRef.current?.click()}
                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Upload className="w-3 h-3" /> Import SVG/JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  const svgStr = exportCustomShapeToSvg({
                    name,
                    points,
                    closed,
                    smoothBezier: smooth,
                    width: targetWidth,
                    height: targetHeight,
                    fill: fillMode === 'none' ? 'none' : fill,
                    stroke,
                    strokeWidth,
                    svgPathD: pointsToSvgPathD(normalizeFreehandPoints(points).points, closed, smooth),
                  });
                  handleDownload(svgStr, `${name.replace(/\s+/g, '_').toLowerCase()}.svg`, 'image/svg+xml');
                }}
                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-3 h-3" /> Export SVG
              </button>
              <button
                type="button"
                onClick={() => {
                  const { def } = buildCustomObjects(false);
                  handleDownload(
                    exportCustomShapeToJson(def),
                    `${def.name.replace(/\s+/g, '_').toLowerCase()}.shape.json`,
                    'application/json'
                  );
                }}
                className="col-span-2 flex items-center justify-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <FolderOpen className="w-3 h-3" /> Export Native Shape JSON
              </button>
            </div>
          </div>

          {/* CENTER: Interactive Bezier Pad + Live Preview + Point Table */}
          <div className="lg:col-span-5 p-4 flex flex-col gap-3 border-r border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Canvas Pad ({points.length} anchors · {drawMethod === 'freeform' ? 'Drag to draw' : 'Click to add / Drag points'})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSnapToPadGrid((v) => !v)}
                  className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1 ${
                    snapToPadGrid
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-400 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Grid className="w-3 h-3" /> Snap
                </button>
                <button
                  type="button"
                  onClick={() => setPadZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 1))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-mono-num"
                >
                  {padZoom}x
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (points.length > 0) pushSnapshot(points.slice(0, -1), closed, smooth);
                  }}
                  disabled={points.length === 0}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] disabled:opacity-40"
                >
                  Undo Pt
                </button>
                <button
                  type="button"
                  onClick={() => pushSnapshot([], closed, smooth)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
              <svg
                viewBox={viewBoxStr}
                onPointerDown={handlePadPointerDown}
                onPointerMove={handlePadPointerMove}
                onPointerUp={handlePadPointerUp}
                data-testid="uds-custom-shape-pad"
                className="sm:col-span-8 w-full aspect-square rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 cursor-crosshair shadow-inner select-none touch-none"
              >
                <defs>
                  <pattern id="cs-pad-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="0.7" />
                  </pattern>
                  {gradient.type === 'radial' || fillMode === 'radial' ? (
                    <radialGradient id="cs-modal-grad">
                      <stop offset="0%" stopColor={gradient.startColor} />
                      <stop offset="100%" stopColor={gradient.endColor} />
                    </radialGradient>
                  ) : (
                    <linearGradient
                      id="cs-modal-grad"
                      x1="0%"
                      y1="0%"
                      x2={`${Math.round(50 + 50 * Math.cos((gradient.angle * Math.PI) / 180))}%`}
                      y2={`${Math.round(50 + 50 * Math.sin((gradient.angle * Math.PI) / 180))}%`}
                    >
                      <stop offset="0%" stopColor={gradient.startColor} />
                      <stop offset="100%" stopColor={gradient.endColor} />
                    </linearGradient>
                  )}
                  <pattern
                    id="cs-modal-pat"
                    width={patternFill.spacing ?? 12}
                    height={patternFill.spacing ?? 12}
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="100%" height="100%" fill={patternFill.backgroundColor || '#eff6ff'} />
                    {patternFill.pattern === 'dots' ? (
                      <circle cx="4" cy="4" r="2" fill={patternFill.color} />
                    ) : patternFill.pattern === 'grid' ? (
                      <path
                        d={`M ${patternFill.spacing ?? 12} 0 L 0 0 0 ${patternFill.spacing ?? 12}`}
                        fill="none"
                        stroke={patternFill.color}
                        strokeWidth="1.4"
                      />
                    ) : patternFill.pattern === 'crosshatch' ? (
                      <path
                        d={`M 0 0 L ${patternFill.spacing ?? 12} ${patternFill.spacing ?? 12} M ${patternFill.spacing ?? 12} 0 L 0 ${patternFill.spacing ?? 12}`}
                        stroke={patternFill.color}
                        strokeWidth="1.2"
                      />
                    ) : (
                      <path
                        d={`M 0 ${patternFill.spacing ?? 12} L ${patternFill.spacing ?? 12} 0`}
                        stroke={patternFill.color}
                        strokeWidth="2"
                      />
                    )}
                  </pattern>
                  <filter id="cs-modal-fx" x="-30%" y="-30%" width="160%" height="160%">
                    {shadow.enabled && (
                      <feDropShadow
                        dx={shadow.offsetX}
                        dy={shadow.offsetY}
                        stdDeviation={shadow.blur / 2}
                        floodColor={shadow.color}
                      />
                    )}
                    {outerGlow.enabled && (
                      <feDropShadow dx={0} dy={0} stdDeviation={outerGlow.blur / 2} floodColor={outerGlow.color} />
                    )}
                  </filter>
                </defs>

                <rect data-pad-bg="1" width={PAD_SIZE} height={PAD_SIZE} fill="url(#cs-pad-grid)" />

                {points.length >= 2 && (
                  <g transform={`rotate(${rotation} ${PAD_SIZE / 2} ${PAD_SIZE / 2})`} opacity={opacity}>
                    <path
                      data-pad-bg="1"
                      d={previewPath}
                      fill={padFillPaint}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dashArray}
                      strokeLinecap={strokeCap}
                      strokeLinejoin={strokeJoin}
                      filter={shadow.enabled || outerGlow.enabled ? 'url(#cs-modal-fx)' : undefined}
                    />
                  </g>
                )}

                {dragState?.kind === 'freeform' && dragState.pts.length >= 2 && (
                  <path
                    d={pointsToSvgPathD(dragState.pts, false, true)}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth={2}
                    strokeDasharray="4,3"
                  />
                )}

                {/* Bezier Handles & Anchor Nodes */}
                {points.map((pt, i) => {
                  const isSel = i === selectedIdx;
                  const hIn = pt.handleIn ? { x: pt.x + pt.handleIn.x, y: pt.y + pt.handleIn.y } : null;
                  const hOut = pt.handleOut ? { x: pt.x + pt.handleOut.x, y: pt.y + pt.handleOut.y } : null;
                  const isSmoothPt = pt.smooth || pt.nodeType === 'smooth' || pt.nodeType === 'symmetric';
                  return (
                    <g key={i}>
                      {isSel && hIn && (
                        <>
                          <line x1={pt.x} y1={pt.y} x2={hIn.x} y2={hIn.y} stroke="#7c3aed" strokeWidth={1} strokeDasharray="2,2" />
                          <circle
                            cx={hIn.x}
                            cy={hIn.y}
                            r={3.8}
                            fill="#ede9fe"
                            stroke="#7c3aed"
                            strokeWidth={1.4}
                            className="cursor-grab"
                            onPointerDown={(ev) => {
                              ev.stopPropagation();
                              setDragState({ kind: 'handleIn', idx: i });
                            }}
                          />
                        </>
                      )}
                      {isSel && hOut && (
                        <>
                          <line x1={pt.x} y1={pt.y} x2={hOut.x} y2={hOut.y} stroke="#0284c7" strokeWidth={1} strokeDasharray="2,2" />
                          <circle
                            cx={hOut.x}
                            cy={hOut.y}
                            r={3.8}
                            fill="#e0f2fe"
                            stroke="#0284c7"
                            strokeWidth={1.4}
                            className="cursor-grab"
                            onPointerDown={(ev) => {
                              ev.stopPropagation();
                              setDragState({ kind: 'handleOut', idx: i });
                            }}
                          />
                        </>
                      )}

                      {isSmoothPt ? (
                        <circle
                          data-testid={`cs-anchor-${i}`}
                          cx={pt.x}
                          cy={pt.y}
                          r={isSel ? 5.2 : 4.2}
                          fill={isSel ? '#f59e0b' : i === 0 ? '#10b981' : '#2563eb'}
                          stroke="#ffffff"
                          strokeWidth={1.5}
                          className="cursor-grab"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            setSelectedIdx(i);
                            setDragState({ kind: 'point', idx: i });
                          }}
                          onDoubleClick={(ev) => {
                            ev.stopPropagation();
                            setPointNodeMode(i, 'corner');
                          }}
                        />
                      ) : (
                        <rect
                          data-testid={`cs-anchor-${i}`}
                          x={pt.x - (isSel ? 4.8 : 4)}
                          y={pt.y - (isSel ? 4.8 : 4)}
                          width={isSel ? 9.6 : 8}
                          height={isSel ? 9.6 : 8}
                          rx={1}
                          fill={isSel ? '#f59e0b' : i === 0 ? '#10b981' : '#2563eb'}
                          stroke="#ffffff"
                          strokeWidth={1.4}
                          className="cursor-grab"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            setSelectedIdx(i);
                            setDragState({ kind: 'point', idx: i });
                          }}
                          onDoubleClick={(ev) => {
                            ev.stopPropagation();
                            setPointNodeMode(i, 'smooth');
                          }}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Live Preview Swatch */}
              <div className="sm:col-span-4 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Live Preview
                </div>
                <div
                  data-testid="cs-live-preview"
                  className="aspect-square rounded-xl border border-slate-200 dark:border-slate-700 bg-[linear-gradient(45deg,#f8fafc_25%,transparent_25%),linear-gradient(-45deg,#f8fafc_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f8fafc_75%),linear-gradient(-45deg,transparent_75%,#f8fafc_75%)] bg-[length:14px_14px] bg-[position:0_0,0_7px,7px_-7px,-7px_0] dark:bg-slate-950 flex items-center justify-center p-2"
                >
                  <svg viewBox="0 0 240 240" className="w-full h-full">
                    {points.length >= 2 && (
                      <g transform={`rotate(${rotation} 120 120)`} opacity={opacity}>
                        <path
                          d={previewPath}
                          fill={padFillPaint}
                          stroke={stroke}
                          strokeWidth={strokeWidth}
                          strokeDasharray={dashArray}
                          strokeLinecap={strokeCap}
                          strokeLinejoin={strokeJoin}
                        />
                      </g>
                    )}
                  </svg>
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num">
                  Output: {targetWidth} × {targetHeight} px
                </div>
              </div>
            </div>

            {/* Numeric Point Editor Panel */}
            {selectedPoint && (
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Anchor #{selectedIdx + 1} of {points.length}
                  </span>
                  <div className="flex items-center gap-1">
                    {(['corner', 'smooth', 'symmetric'] as const).map((nt) => (
                      <button
                        key={nt}
                        type="button"
                        onClick={() => setPointNodeMode(selectedIdx, nt)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium border capitalize ${
                          (selectedPoint.nodeType ?? (selectedPoint.smooth ? 'smooth' : 'corner')) === nt
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {nt}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={points.length <= 2}
                      onClick={() => {
                        const next = points.filter((_, i) => i !== selectedIdx);
                        pushSnapshot(next, closed, smooth);
                        setSelectedIdx(Math.max(0, selectedIdx - 1));
                      }}
                      className="px-2 py-0.5 rounded border border-red-200 text-red-600 text-[10px] disabled:opacity-40"
                    >
                      Remove Pt
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px]">
                  <label className="block">
                    <span className="text-slate-500">X</span>
                    <input
                      type="number"
                      value={Math.round(selectedPoint.x * 10) / 10}
                      onChange={(e) => updateSelectedPoint({ x: Number(e.target.value) || 0 })}
                      className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-500">Y</span>
                    <input
                      type="number"
                      value={Math.round(selectedPoint.y * 10) / 10}
                      onChange={(e) => updateSelectedPoint({ y: Number(e.target.value) || 0 })}
                      className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-500">Select Pt</span>
                    <select
                      value={selectedIdx}
                      onChange={(e) => setSelectedIdx(Number(e.target.value))}
                      className="mt-0.5 w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num"
                    >
                      {points.map((_, idx) => (
                        <option key={idx} value={idx}>
                          #{idx + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        const nextPt = points[(selectedIdx + 1) % points.length];
                        const mid: Point2D = {
                          x: Math.round(((selectedPoint.x + nextPt.x) / 2) * 10) / 10,
                          y: Math.round(((selectedPoint.y + nextPt.y) / 2) * 10) / 10,
                          nodeType: 'corner',
                        };
                        const next = [
                          ...points.slice(0, selectedIdx + 1),
                          mid,
                          ...points.slice(selectedIdx + 1),
                        ];
                        pushSnapshot(next, closed, smooth);
                        setSelectedIdx(selectedIdx + 1);
                      }}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      + Insert After
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Tabbed Inspector */}
          <div className="lg:col-span-4 p-4 flex flex-col gap-3 text-xs overflow-y-auto">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: 'geometry', label: 'Geometry' },
                  { id: 'style', label: 'Fill & Stroke' },
                  { id: 'effects', label: 'Size & FX' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInspectorTab(tab.id)}
                  className={`py-1.5 rounded-md font-semibold text-[11px] transition-colors ${
                    inspectorTab === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {inspectorTab === 'geometry' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Shape Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      aria-label="Custom shape name"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Category
                    </label>
                    <select
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      aria-label="Custom shape category"
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="Custom">Custom</option>
                      <option value="Badges">Badges</option>
                      <option value="Geometric">Geometric</option>
                      <option value="Organic">Organic</option>
                      <option value="Technical">Technical</option>
                    </select>
                  </div>
                </div>

                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Vector Geometry Operations
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => pushSnapshot(smoothVectorPath(points, closed, 0.25), closed, true)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Smooth Curves
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(simplifyVectorPath(points, 8), closed, smooth)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Simplify Path
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(offsetPathPoints(points, closed, 10), closed, smooth)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Expand (+10px)
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(offsetPathPoints(points, closed, -10), closed, smooth)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Contract (-10px)
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(filletOrChamferPath(points, closed, 14, 'fillet'), closed, true)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Fillet Corners
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(filletOrChamferPath(points, closed, 14, 'chamfer'), closed, false)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Chamfer Corners
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(mirrorPathPoints(points, 'horizontal', PAD_SIZE, PAD_SIZE), closed, smooth)}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" /> Mirror H
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(mirrorPathPoints(points, 'vertical', PAD_SIZE, PAD_SIZE), closed, smooth)}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" /> Mirror V
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(reversePathDirection(points), closed, smooth)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Reverse Winding
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(breakAnchorHandles(points, selectedIdx), closed, smooth)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Break Handles
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(joinAnchorEndpoints(points), true, smooth)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Join Endpoints
                  </button>
                  <button
                    type="button"
                    onClick={() => pushSnapshot(refinePathPoints(points, closed), closed, true)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Refine + Subdivide
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cornersOnly = points.map((p) => ({
                        x: p.x,
                        y: p.y,
                        nodeType: 'corner' as const,
                        smooth: false,
                      }));
                      pushSnapshot(cornersOnly, closed, false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Reset Handles
                  </button>
                </div>

                {statusNote && (
                  <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px]">
                    {statusNote}
                  </div>
                )}
              </div>
            )}

            {inspectorTab === 'style' && (
              <div className="space-y-3">
                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Fill Mode</div>
                  <div className="grid grid-cols-5 gap-1">
                    {(['solid', 'linear', 'radial', 'pattern', 'none'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setFillMode(m)}
                        className={`px-1.5 py-1 rounded border text-[10px] font-semibold capitalize ${
                          fillMode === m
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m === 'none' ? 'Empty' : m}
                      </button>
                    ))}
                  </div>
                </div>

                {fillMode === 'solid' && (
                  <>
                    <div className="flex items-center justify-between px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
                      <span>Solid Fill Color</span>
                      <div className="flex items-center gap-1.5">
                        <TransparentSwatchButton
                          active={isTransparentColor(fill)}
                          aria-label="Custom shape transparent fill"
                          title="Transparent Fill"
                          sizeClass="w-5 h-5"
                          roundedClass="rounded"
                          onClick={() => setFillMode('none')}
                        />
                        <ColorInput
                          aria-label="Custom shape fill color"
                          value={fill}
                          fallback="#dbeafe"
                          onChange={setFill}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setFill(c)}
                          aria-label={`Fill swatch ${c}`}
                          className={`w-6 h-6 rounded-md border ${
                            fill === c ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-slate-300 dark:border-slate-700'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </>
                )}

                {(fillMode === 'linear' || fillMode === 'radial') && (
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span>Start Color</span>
                      <ColorInput
                        aria-label="Gradient start"
                        value={gradient.startColor}
                        fallback="#2563eb"
                        onChange={(c) => setGradient((g) => ({ ...g, startColor: c }))}
                        className="w-6 h-6 rounded border-0 p-0"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span>End Color</span>
                      <ColorInput
                        aria-label="Gradient end"
                        value={gradient.endColor}
                        fallback="#7c3aed"
                        onChange={(c) => setGradient((g) => ({ ...g, endColor: c }))}
                        className="w-6 h-6 rounded border-0 p-0"
                      />
                    </div>
                    {fillMode === 'linear' && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span>Angle</span>
                          <span className="font-mono-num">{gradient.angle}°</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={gradient.angle}
                          onChange={(e) => setGradient((g) => ({ ...g, angle: Number(e.target.value) }))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                    )}
                  </div>
                )}

                {fillMode === 'pattern' && (
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="grid grid-cols-4 gap-1">
                      {(['stripes', 'dots', 'grid', 'crosshatch'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPatternFill((pf) => ({ ...pf, pattern: p }))}
                          className={`py-1 rounded border text-[10px] capitalize ${
                            patternFill.pattern === p
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Pattern Ink</span>
                      <ColorInput
                        aria-label="Pattern ink color"
                        value={patternFill.color}
                        fallback="#2563eb"
                        onChange={(c) => setPatternFill((pf) => ({ ...pf, color: c }))}
                        className="w-6 h-6 rounded border-0 p-0"
                      />
                    </div>
                  </div>
                )}

                {/* Stroke */}
                <div className="flex items-center justify-between px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span>Border / Stroke</span>
                  <div className="flex items-center gap-1.5">
                    <TransparentSwatchButton
                      active={isTransparentColor(stroke)}
                      aria-label="Custom shape transparent border"
                      title="Transparent Border"
                      sizeClass="w-5 h-5"
                      roundedClass="rounded"
                      onClick={() => setStroke(isTransparentColor(stroke) ? '#2563eb' : 'none')}
                    />
                    <ColorInput
                      aria-label="Custom shape border color"
                      value={stroke}
                      fallback="#2563eb"
                      onChange={setStroke}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Stroke Width</span>
                    <span className="font-mono-num">{strokeWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-slate-500">Dash</span>
                    <select
                      value={strokeStyle}
                      onChange={(e) => setStrokeStyle(e.target.value as StrokeStyle)}
                      className="mt-0.5 w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-500">Cap</span>
                    <select
                      value={strokeCap}
                      onChange={(e) => setStrokeCap(e.target.value as StrokeCap)}
                      className="mt-0.5 w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="round">Round</option>
                      <option value="butt">Butt</option>
                      <option value="square">Square</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-500">Join</span>
                    <select
                      value={strokeJoin}
                      onChange={(e) => setStrokeJoin(e.target.value as StrokeJoin)}
                      className="mt-0.5 w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="round">Round</option>
                      <option value="miter">Miter</option>
                      <option value="bevel">Bevel</option>
                    </select>
                  </label>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">Stroke Alignment</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['center', 'inside', 'outside'] as const).map((al) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => setStrokeAlign(al)}
                        className={`py-1 rounded border text-[10px] capitalize ${
                          strokeAlign === al
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {al}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {inspectorTab === 'effects' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-slate-500">Target Width (px)</span>
                    <input
                      type="number"
                      min={16}
                      max={1600}
                      value={targetWidth}
                      onChange={(e) => {
                        const nw = Math.max(16, Number(e.target.value) || 16);
                        if (lockAspect && targetWidth > 0) {
                          setTargetHeight(Math.max(16, Math.round((nw / targetWidth) * targetHeight)));
                        }
                        setTargetWidth(nw);
                      }}
                      className="mt-0.5 w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-500">Target Height (px)</span>
                    <input
                      type="number"
                      min={16}
                      max={1600}
                      value={targetHeight}
                      onChange={(e) => {
                        const nh = Math.max(16, Number(e.target.value) || 16);
                        if (lockAspect && targetHeight > 0) {
                          setTargetWidth(Math.max(16, Math.round((nh / targetHeight) * targetWidth)));
                        }
                        setTargetHeight(nh);
                      }}
                      className="mt-0.5 w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between">
                  <span>Lock Aspect Ratio</span>
                  <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} />
                </label>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Rotation</span>
                    <span className="font-mono-num">{rotation}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={rotation}
                    onChange={(e) => setRotation(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Opacity</span>
                    <span className="font-mono-num">{Math.round(opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(opacity * 100)}
                    onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                  <label className="flex items-center justify-between font-semibold">
                    <span>Drop Shadow</span>
                    <input
                      type="checkbox"
                      checked={shadow.enabled}
                      onChange={(e) => setShadow((s) => ({ ...s, enabled: e.target.checked }))}
                    />
                  </label>
                  {shadow.enabled && (
                    <div className="grid grid-cols-2 gap-2">
                      <label>
                        <span className="text-[10px] text-slate-500">Blur</span>
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={shadow.blur}
                          onChange={(e) => setShadow((s) => ({ ...s, blur: Number(e.target.value) || 0 }))}
                          className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-slate-500">Y Offset</span>
                        <input
                          type="number"
                          min={-30}
                          max={30}
                          value={shadow.offsetY}
                          onChange={(e) => setShadow((s) => ({ ...s, offsetY: Number(e.target.value) || 0 }))}
                          className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                  <label className="flex items-center justify-between font-semibold">
                    <span>Outer Glow</span>
                    <input
                      type="checkbox"
                      checked={outerGlow.enabled}
                      onChange={(e) => setOuterGlow((g) => ({ ...g, enabled: e.target.checked }))}
                    />
                  </label>
                  {outerGlow.enabled && (
                    <div className="flex items-center justify-between">
                      <span>Glow Color</span>
                      <ColorInput
                        aria-label="Outer glow color"
                        value={outerGlow.color}
                        fallback="#38bdf8"
                        onChange={(c) => setOuterGlow((g) => ({ ...g, color: c }))}
                        className="w-6 h-6 rounded border-0 p-0"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingSymbolId(null);
                setName(STARTER_SILHOUETTES[0].label);
                pushSnapshot(JSON.parse(JSON.stringify(STARTER_SILHOUETTES[0].points)), true, false);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={points.length < 2}
              onClick={() => {
                const { def } = buildCustomObjects(false);
                saveDefToLibrary(def);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingSymbolId ? 'Update in Library' : 'Save to Library'}</span>
            </button>

            <button
              type="button"
              disabled={points.length < 2}
              onClick={() => {
                const { def, canvasObj } = buildCustomObjects(false);
                saveDefToLibrary(def);
                onInsertDirectly(canvasObj, activeLayerId);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-xs font-semibold disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply to Canvas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
