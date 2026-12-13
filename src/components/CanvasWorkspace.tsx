import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Artboard,
  BrushKind,
  BrushSettings,
  CadRefAnchor,
  CanvasObject,
  CanvasSettings,
  DocumentPage,
  Layer,
  Point2D,
  ShapeVariant,
  SnapGuideMatch,
  SymbolDefinition,
  ToolType,
} from '../types/studio';
import {
  calculateSmartSnapGuides,
  findNearestPort,
  generateId,
  getAdaptiveGridStep,
  getObjectBounds,
  getObjectPorts,
  getPortWorldPosition,
  getRulerTicks,
  getSelectionBounds,
  hitTestObject,
  normalizeFreehandPoints,
  normalizeRect,
  pointInPolygon,
  rectsIntersect,
  rotatePoint,
  scalePathObjectToSize,
  selectSimilarObjects,
  simplifyStrokePoints,
  snapPoint,
  snapValue,
} from '../engine/geometry';
import {
  applyOrthoAndPolarConstraint,
  computeCadDistanceAndAngle,
  convertPxToUnit,
  createCadDimensionObject,
  createCadObjectFromPoints,
  createGuidedCadLine,
  extendCadLineToBoundary,
  findCadSnapPoint,
  formatCadMeasurement,
  trimCadLineToNearestIntersection,
  type CadSnapResult,
  type CadToolKind,
} from '../engine/cadEngine';
import {
  addAnchorPoint,
  breakAnchorHandles,
  convertShapeToPath,
  erasePathSegment,
  moveAnchorHandle,
  moveAnchorPoint,
  removeAnchorPoint,
  splitPathAtPoint,
  toggleAnchorSmooth,
} from '../engine/vectorEngine';
import { executeShapeBuilderAction } from '../engine/booleanOps';
import {
  moveCropRect,
  resizeCropRectByHandle,
  type CropAspectPreset,
  type CropHandleId,
  type CropSession,
} from '../engine/crop';
import { instantiateSymbol } from '../engine/libraryCatalog';
import { getCanvaShapeDefaults } from '../engine/templates';
import { CanvasObjectSvg } from './SymbolRenderer';

export interface ViewportState {
  panX: number;
  panY: number;
  zoom: number;
}

interface CanvasWorkspaceProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  objects: CanvasObject[];
  layers: Layer[];
  activeLayerId: string;
  selectedIds: string[];
  activeTool: ToolType;
  brushSettings: BrushSettings;
  canvasSettings: CanvasSettings;
  viewport: ViewportState;
  pendingSymbol: SymbolDefinition | null;
  cropSession: CropSession | null;
  artboards?: Artboard[];
  activeArtboardId?: string;
  activePage?: DocumentPage;
  cadLastPoint?: Point2D | null;
  onCadLastPointChange?: (pt: Point2D) => void;
  onUpdateBrushSettings?: (patch: Partial<BrushSettings>) => void;
  onSelectArtboard?: (id: string) => void;
  onChangeCropSession: (next: CropSession) => void;
  onApplyCropMode: () => void;
  onCancelCropMode: () => void;
  onViewportChange: (next: ViewportState) => void;
  onSelectIds: (ids: string[]) => void;
  onCommitObjects: (nextObjects: CanvasObject[], label?: string) => void;
  onTransientObjects: (nextObjects: CanvasObject[]) => void;
  onCropToRect: (rect: { x: number; y: number; width: number; height: number }) => void;
  onUpdateCanvasSettings?: (patch: Partial<CanvasSettings>) => void;
  onDropSymbol: (def: SymbolDefinition, wx: number, wy: number) => void;
  onDropShape?: (variant: ShapeVariant, wx: number, wy: number) => void;
  onDropFiles: (files: FileList, wx: number, wy: number) => void;
  onCursorMove: (pt: Point2D) => void;
  onSwitchToSelect: () => void;
}

type InteractionMode =
  | { kind: 'idle' }
  | { kind: 'pan'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
  | { kind: 'marquee'; ellipse?: boolean; startX: number; startY: number; currentX: number; currentY: number }
  | { kind: 'lasso'; points: Point2D[] }
  | { kind: 'move'; startX: number; startY: number; initialMap: Map<string, CanvasObject> }
  | { kind: 'moveAnchor'; objId: string; pointIndex: number; initialObj: CanvasObject }
  | { kind: 'moveHandle'; objId: string; pointIndex: number; handleKind: 'in' | 'out'; initialObj: CanvasObject }
  | { kind: 'resize'; handle: string; startX: number; startY: number; initialObj: CanvasObject }
  | { kind: 'rotate'; cx: number; cy: number; startAngle: number; initialRot: number; objId: string }
  | { kind: 'drawShape'; variant: ShapeVariant; startX: number; startY: number; currentX: number; currentY: number }
  | {
      kind: 'drawCad';
      cadKind: CadToolKind;
      cadToolType: ToolType;
      startX: number;
      startY: number;
      currentX: number;
      currentY: number;
      startSnapObjectId?: string;
      startSnapAnchor?: CadRefAnchor;
      endSnapObjectId?: string;
      endSnapAnchor?: CadRefAnchor;
    }
  | { kind: 'drawSymbol'; symbol: SymbolDefinition; startX: number; startY: number; currentX: number; currentY: number }
  | { kind: 'drawFreehand'; brush: BrushKind; points: Point2D[] }
  | { kind: 'drawConnector'; isWire: boolean; startX: number; startY: number; currentX: number; currentY: number; startObjectId?: string; startPortId?: string }
  | { kind: 'erase'; erasedIds: Set<string> }
  | { kind: 'crop'; startX: number; startY: number; currentX: number; currentY: number }
  | {
      kind: 'cropMove';
      startLocalX: number;
      startLocalY: number;
      initialRect: { x: number; y: number; width: number; height: number };
      targetObj: CanvasObject;
    }
  | {
      kind: 'cropResize';
      handle: CropHandleId;
      startLocalX: number;
      startLocalY: number;
      initialRect: { x: number; y: number; width: number; height: number };
      targetObj: CanvasObject;
      aspect: CropAspectPreset;
    }
  | { kind: 'blur'; startX: number; startY: number; currentX: number; currentY: number };

const BRUSH_TOOLS = new Set<ToolType>([
  'pencil',
  'pen',
  'brush',
  'marker',
  'highlighter',
  'calligraphy',
  'airbrush',
  'pixelBrush',
  'smudge',
  'blurBrush',
  'gradientBrush',
  'retouchClone',
  'retouchHeal',
  'retouchDodge',
  'retouchBurn',
]);

const CAD_TOOLS_MAP: Record<string, CadToolKind> = {
  cadLine: 'line',
  cadDimension: 'dimension',
  cadLinear: 'dimension',
  cadHorizontal: 'dimension',
  cadVertical: 'dimension',
  cadAligned: 'dimension',
  cadAngular: 'angle',
  cadAngle: 'angle',
  cadRadius: 'dimension',
  cadDiameter: 'dimension',
  cadArcLength: 'dimension',
  cadOrdinate: 'dimension',
  cadBaseline: 'dimension',
  cadContinuous: 'dimension',
  cadLeader: 'leader',
  cadMultileader: 'leader',
  cadCenterMark: 'centerMark',
  cadCircle: 'circle',
  cadArc: 'arc',
  cadEllipse: 'circle',
  cadPolygon: 'line',
  cadSpline: 'line',
  cadRay: 'construction',
  cadPoint: 'centerMark',
  cadHatch: 'hatch',
  cadConstruction: 'construction',
  cadCenterLine: 'centerLine',
  cadParallel: 'parallel',
  cadPerpendicular: 'perpendicular',
};

const VECTOR_NODE_TOOLS = new Set<ToolType>([
  'editPath',
  'addAnchor',
  'removeAnchor',
  'convertAnchor',
]);

const SHAPE_TOOLS = new Set<ToolType>([
  'rect',
  'roundedRect',
  'square',
  'circle',
  'ellipse',
  'triangle',
  'polygon',
  'star',
  'line',
  'arrow',
  'doubleArrow',
  'curvedLine',
  'arc',
  'diamond',
  'pentagon',
  'hexagon',
  'octagon',
  'parallelogram',
  'trapezoid',
  'cross',
  'heart',
  'cloudShape',
  'speechBubble',
  'badge',
  'pill',
  'burst',
  'blockArrowRight',
  'frame',
]);

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  svgRef,
  objects,
  layers,
  activeLayerId,
  selectedIds,
  activeTool,
  brushSettings,
  canvasSettings,
  viewport,
  pendingSymbol,
  cropSession,
  artboards = [],
  activeArtboardId,
  activePage,
  cadLastPoint,
  onCadLastPointChange,
  onUpdateBrushSettings,
  onSelectArtboard,
  onChangeCropSession,
  onApplyCropMode,
  onCancelCropMode,
  onViewportChange,
  onSelectIds,
  onCommitObjects,
  onTransientObjects,
  onCropToRect,
  onUpdateCanvasSettings,
  onDropSymbol,
  onDropShape,
  onDropFiles,
  onCursorMove,
  onSwitchToSelect,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<InteractionMode>({ kind: 'idle' });
  const [polyPoints, setPolyPoints] = useState<Point2D[]>([]);
  const [polyPreview, setPolyPreview] = useState<Point2D | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuideMatch[]>([]);
  const [cadSnapOverlay, setCadSnapOverlay] = useState<CadSnapResult | null>(null);
  const [hoverPort, setHoverPort] = useState<{ x: number; y: number } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<string>('');
  const [spacePressed, setSpacePressed] = useState(false);

  // Multi-touch pinch zoom & two-finger pan tracker
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    viewport: ViewportState;
  } | null>(null);

  const visibleLayerMap = useMemo(() => {
    const map = new Map<string, Layer>();
    for (const l of layers) map.set(l.id, l);
    return map;
  }, [layers]);

  const visibleObjects = useMemo(() => {
    return objects.filter((o) => {
      const layer = visibleLayerMap.get(o.layerId);
      return o.visible && (layer ? layer.visible && !layer.frozen : true);
    });
  }, [objects, visibleLayerMap]);

  const cropTargetObj = useMemo(
    () => (cropSession ? visibleObjects.find((o) => o.id === cropSession.objectId) ?? null : null),
    [cropSession, visibleObjects]
  );

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Point2D => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - viewport.panX) / viewport.zoom,
        y: (sy - viewport.panY) / viewport.zoom,
      };
    },
    [viewport]
  );

  const worldToObjectLocal = useCallback((pt: Point2D, obj: CanvasObject): Point2D => {
    const cx = obj.x + obj.width / 2;
    const cy = obj.y + obj.height / 2;
    const unrot = obj.rotation ? rotatePoint(pt.x, pt.y, cx, cy, -obj.rotation) : pt;
    return { x: unrot.x - obj.x, y: unrot.y - obj.y };
  }, []);

  // Spacebar temporary hand pan + Crop Enter/Escape shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const inField = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.code === 'Space' && !editingTextId && !inField) {
        setSpacePressed(true);
      }
      if (cropSession && !editingTextId && !inField) {
        if (e.key === 'Enter') {
          e.preventDefault();
          setMode({ kind: 'idle' });
          onApplyCropMode();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setMode({ kind: 'idle' });
          onCancelCropMode();
          return;
        }
      }
      if (e.key === 'Escape') {
        setPolyPoints([]);
        setPolyPreview(null);
        setEditingTextId(null);
        setMode({ kind: 'idle' });
        if (activeTool !== 'select') {
          onSwitchToSelect();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTool, cropSession, editingTextId, onApplyCropMode, onCancelCropMode, onSwitchToSelect]);

  const finishPolygon = useCallback(
    (pts: Point2D[], isBezier: boolean) => {
      if (pts.length < 2) {
        setPolyPoints([]);
        setPolyPreview(null);
        return;
      }
      const norm = normalizeFreehandPoints(pts);
      const newObj: CanvasObject = {
        id: generateId('path'),
        name: isBezier ? 'Bezier Curve' : 'Freeform Polygon',
        kind: 'path',
        layerId: activeLayerId,
        x: norm.x,
        y: norm.y,
        width: norm.width,
        height: norm.height,
        rotation: 0,
        opacity: brushSettings.opacity,
        visible: true,
        locked: false,
        fill: isBezier ? 'none' : 'rgba(37, 99, 235, 0.12)',
        stroke: brushSettings.color,
        strokeWidth: Math.max(2, brushSettings.size),
        strokeStyle: 'solid',
        points: norm.points,
        closed: !isBezier,
        smoothBezier: isBezier,
      };
      onCommitObjects([...objects, newObj]);
      onSelectIds([newObj.id]);
      setPolyPoints([]);
      setPolyPreview(null);
    },
    [activeLayerId, brushSettings, objects, onCommitObjects, onSelectIds]
  );

  const openTextEditor = useCallback((obj: CanvasObject) => {
    setEditingTextId(obj.id);
    setEditingDraft(obj.text?.content ?? obj.name ?? '');
  }, []);

  const commitTextEdit = useCallback(() => {
    if (!editingTextId) return;
    const next = objects.map((o) => {
      if (o.id !== editingTextId) return o;
      return {
        ...o,
        text: o.text
          ? { ...o.text, content: editingDraft }
          : {
              content: editingDraft,
              fontFamily: 'Plus Jakarta Sans',
              fontSize: 14,
              bold: false,
              italic: false,
              underline: false,
              align: 'center' as const,
              color: '#0f172a',
              backgroundColor: 'transparent',
              bulleted: false,
              boxBorder: false,
            },
      };
    });
    onCommitObjects(next);
    setEditingTextId(null);
  }, [editingDraft, editingTextId, objects, onCommitObjects]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      const nextZoom = Math.min(10, Math.max(0.1, viewport.zoom * factor));
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wx = (sx - viewport.panX) / viewport.zoom;
      const wy = (sy - viewport.panY) / viewport.zoom;
      onViewportChange({
        zoom: nextZoom,
        panX: sx - wx * nextZoom,
        panY: sy - wy * nextZoom,
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editingTextId) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-text-editor="true"]')) return;

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    // Two-finger pinch/pan gesture detection on touchscreens
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pinchStartRef.current = { dist: Math.max(10, dist), midX, midY, viewport: { ...viewport } };
      setMode({ kind: 'idle' });
      return;
    }

    const rawWorld = screenToWorld(e.clientX, e.clientY);
    const snapped = snapPoint(rawWorld, canvasSettings.gridSize, canvasSettings.snapToGrid);

    // Right-click drag in blank canvas space pans smoothly
    if (e.button === 2) {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => hitTestObject(o, rawWorld.x, rawWorld.y, 8));
      if (!hit) {
        setMode({
          kind: 'pan',
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: viewport.panX,
          startPanY: viewport.panY,
        });
      }
      return;
    }

    // Middle mouse or Hand tool or Spacebar
    if (e.button === 1 || activeTool === 'hand' || spacePressed) {
      setMode({
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: viewport.panX,
        startPanY: viewport.panY,
      });
      return;
    }

    // Pending Symbol click-or-drag placement
    if (activeTool === 'symbol' && pendingSymbol) {
      setMode({
        kind: 'drawSymbol',
        symbol: pendingSymbol,
        startX: snapped.x,
        startY: snapped.y,
        currentX: snapped.x,
        currentY: snapped.y,
      });
      return;
    }

    // Text tool: click to insert editable text box
    if (activeTool === 'text') {
      const textObj: CanvasObject = {
        id: generateId('txt'),
        name: 'Text Box',
        kind: 'text',
        layerId: activeLayerId,
        x: snapped.x - 80,
        y: snapped.y - 24,
        width: 180,
        height: 56,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'transparent',
        stroke: '#cbd5e1',
        strokeWidth: 1.5,
        strokeStyle: 'solid',
        text: {
          content: 'Double-click to edit',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 16,
          bold: false,
          italic: false,
          underline: false,
          align: 'left',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      onCommitObjects([...objects, textObj]);
      onSelectIds([textObj.id]);
      openTextEditor(textObj);
      onSwitchToSelect();
      return;
    }

    // Freeform polygon / Bezier curve multi-click
    if (activeTool === 'freeformPolygon' || activeTool === 'bezier') {
      if (polyPoints.length >= 3 && Math.hypot(snapped.x - polyPoints[0].x, snapped.y - polyPoints[0].y) < 14) {
        finishPolygon(polyPoints, activeTool === 'bezier');
        return;
      }
      setPolyPoints((prev) => [...prev, snapped]);
      return;
    }

    // Wire / Connector tool
    if (activeTool === 'wire' || activeTool === 'connector') {
      const portMatch = findNearestPort(visibleObjects, rawWorld.x, rawWorld.y, 20);
      const sx = portMatch ? portMatch.point.x : snapped.x;
      const sy = portMatch ? portMatch.point.y : snapped.y;
      setMode({
        kind: 'drawConnector',
        isWire: activeTool === 'wire',
        startX: sx,
        startY: sy,
        currentX: sx,
        currentY: sy,
        startObjectId: portMatch?.objectId,
        startPortId: portMatch?.portId,
      });
      return;
    }

    // Brushes / Freehand / Image Retouch Brushes
    if (BRUSH_TOOLS.has(activeTool)) {
      const brushMode: BrushKind =
        activeTool === 'retouchClone' || activeTool === 'retouchHeal'
          ? 'smudge'
          : activeTool === 'retouchDodge'
          ? 'highlighter'
          : activeTool === 'retouchBurn'
          ? 'marker'
          : (activeTool as BrushKind);
      setMode({
        kind: 'drawFreehand',
        brush: brushMode,
        points: [{ x: rawWorld.x, y: rawWorld.y, pressure: e.pressure || 0.5 }],
      });
      return;
    }

    // Eyedropper color sampling tool
    if (activeTool === 'eyedropper') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => hitTestObject(o, rawWorld.x, rawWorld.y, 10));
      if (hit) {
        const sampled =
          hit.fill && hit.fill !== 'none' && hit.fill !== 'transparent'
            ? hit.fill
            : hit.stroke && hit.stroke !== 'none' && hit.stroke !== 'transparent'
            ? hit.stroke
            : brushSettings.color;
        onUpdateBrushSettings?.({ color: sampled });
        if (e.shiftKey && selectedIds.length > 0) {
          onCommitObjects(
            objects.map((o) => (selectedIds.includes(o.id) && !o.locked ? { ...o, fill: sampled } : o)),
            'Eyedropper Fill'
          );
        } else {
          onSelectIds([hit.id]);
        }
      }
      return;
    }

    // Knife / Scissors path splitting tool
    if (activeTool === 'knife' || activeTool === 'scissors') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => !o.locked && hitTestObject(o, rawWorld.x, rawWorld.y, 12));
      if (hit) {
        const split = splitPathAtPoint(hit, rawWorld, activeLayerId);
        if (split) {
          const nextObjs = objects.flatMap((o) => (o.id === hit.id ? split : [o]));
          onCommitObjects(nextObjs, 'Split Path');
          onSelectIds([split[0].id, split[1].id]);
        }
      }
      return;
    }

    // Path Eraser tool
    if (activeTool === 'pathEraser') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => !o.locked && hitTestObject(o, rawWorld.x, rawWorld.y, 14));
      if (hit) {
        const nextPath = erasePathSegment(hit, rawWorld, 18);
        const nextObjs = nextPath
          ? objects.map((o) => (o.id === hit.id ? nextPath : o))
          : objects.filter((o) => o.id !== hit.id);
        onCommitObjects(nextObjs, 'Erase Path Segment');
      }
      return;
    }

    // Interactive Shape Builder (click to merge overlapping shapes; Alt+click to subtract)
    if (activeTool === 'shapeBuilder') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => !o.locked && hitTestObject(o, rawWorld.x, rawWorld.y, 10));
      if (hit) {
        const res = executeShapeBuilderAction(
          hit,
          visibleObjects,
          e.altKey ? 'subtract' : 'merge',
          activeLayerId
        );
        if (res) {
          const consumed = new Set(res.consumedIds);
          onCommitObjects(
            [...objects.filter((o) => !consumed.has(o.id)), res.result],
            e.altKey ? 'Shape Builder Cut' : 'Shape Builder Merge'
          );
          onSelectIds([res.result.id]);
        }
      }
      return;
    }

    // Stroke Width Tool (click to widen stroke, Alt+click to narrow)
    if (activeTool === 'widthTool') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => !o.locked && hitTestObject(o, rawWorld.x, rawWorld.y, 12));
      if (hit) {
        const nextSw = Math.max(0.5, Math.min(36, (hit.strokeWidth || 2) + (e.altKey ? -1.5 : 1.5)));
        onCommitObjects(
          objects.map((o) => (o.id === hit.id ? { ...o, strokeWidth: nextSw } : o)),
          'Adjust Stroke Width'
        );
        onSelectIds([hit.id]);
      }
      return;
    }

    // CAD Trim / Extend one-click line editing tools
    if (activeTool === 'cadTrim' || activeTool === 'cadExtend') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => !o.locked && hitTestObject(o, rawWorld.x, rawWorld.y, 14));
      if (hit) {
        const edited =
          activeTool === 'cadTrim'
            ? trimCadLineToNearestIntersection(hit, rawWorld, visibleObjects)
            : extendCadLineToBoundary(hit, rawWorld, visibleObjects);
        if (edited) {
          onCommitObjects(
            objects.map((o) => (o.id === hit.id ? edited : o)),
            activeTool === 'cadTrim' ? 'CAD Trim' : 'CAD Extend'
          );
          onSelectIds([edited.id]);
        }
      }
      return;
    }

    // Eraser
    if (activeTool === 'eraser') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => !o.locked && hitTestObject(o, rawWorld.x, rawWorld.y, 12));
      const erasedIds = new Set<string>();
      if (hit) {
        erasedIds.add(hit.id);
        onTransientObjects(objects.filter((o) => o.id !== hit.id));
      }
      setMode({ kind: 'erase', erasedIds });
      return;
    }

    // Crop tool (interactive object crop overlay is handled directly by crop rects/handles; empty canvas fallback drags region)
    if (activeTool === 'crop') {
      if (cropSession && cropTargetObj) {
        return;
      }
      setMode({
        kind: 'crop',
        startX: snapped.x,
        startY: snapped.y,
        currentX: snapped.x,
        currentY: snapped.y,
      });
      return;
    }

    // Blur / Redact region tool
    if (activeTool === 'blur') {
      setMode({
        kind: 'blur',
        startX: snapped.x,
        startY: snapped.y,
        currentX: snapped.x,
        currentY: snapped.y,
      });
      return;
    }

    // Basic Shape drag-to-draw
    if (SHAPE_TOOLS.has(activeTool)) {
      setMode({
        kind: 'drawShape',
        variant: activeTool as ShapeVariant,
        startX: snapped.x,
        startY: snapped.y,
        currentX: snapped.x,
        currentY: snapped.y,
      });
      return;
    }

    // CAD Precision Tools (OSnap-aware)
    const cadKind = CAD_TOOLS_MAP[activeTool];
    if (cadKind) {
      const osnap = findCadSnapPoint(rawWorld, visibleObjects, canvasSettings, undefined, cadLastPoint);
      const startPt = osnap ? osnap.point : snapped;
      if (activeTool === 'cadPoint') {
        const ptObj: CanvasObject = {
          id: generateId('cadpt'),
          name: 'CAD Point',
          kind: 'shape',
          shapeVariant: 'circle',
          layerId: activeLayerId,
          x: startPt.x - 4,
          y: startPt.y - 4,
          width: 8,
          height: 8,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: '#0284c7',
          stroke: '#0f172a',
          strokeWidth: 1.5,
          strokeStyle: 'solid',
          cad: {
            kind: 'point',
            unit: canvasSettings.unit,
            annotation: `(${Math.round(startPt.x)}, ${Math.round(startPt.y)})`,
          },
        };
        onCadLastPointChange?.(startPt);
        onCommitObjects([...objects, ptObj], 'CAD Point');
        onSelectIds([ptObj.id]);
        return;
      }
      onCadLastPointChange?.(startPt);
      setMode({
        kind: 'drawCad',
        cadKind,
        cadToolType: activeTool,
        startX: startPt.x,
        startY: startPt.y,
        currentX: startPt.x,
        currentY: startPt.y,
        startSnapObjectId: osnap?.objectId,
        startSnapAnchor: osnap?.anchor,
      });
      return;
    }

    // Magic Selection (select similar objects by kind/fill/stroke)
    if (activeTool === 'magicSelect') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => hitTestObject(o, rawWorld.x, rawWorld.y, 8));
      if (hit) {
        const similar = selectSimilarObjects(visibleObjects, hit);
        onSelectIds(similar.length ? similar : [hit.id]);
      } else if (!e.shiftKey) {
        onSelectIds([]);
      }
      return;
    }

    // Vector Node Tools (editPath, addAnchor, removeAnchor, convertAnchor)
    if (VECTOR_NODE_TOOLS.has(activeTool)) {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => hitTestObject(o, rawWorld.x, rawWorld.y, 8));
      if (hit) {
        onSelectIds([hit.id]);
        if (hit.kind === 'shape' && (!hit.points || hit.points.length === 0) && !hit.locked) {
          const pathVersion = convertShapeToPath(hit);
          if (activeTool === 'addAnchor' && pathVersion.points) {
            const localPt = { x: rawWorld.x - pathVersion.x, y: rawWorld.y - pathVersion.y };
            const withAdded = addAnchorPoint(pathVersion, pathVersion.points.length - 1, localPt);
            onCommitObjects(objects.map((o) => (o.id === hit.id ? withAdded : o)));
          } else {
            onCommitObjects(objects.map((o) => (o.id === hit.id ? pathVersion : o)));
          }
        } else if (activeTool === 'addAnchor' && hit.points && hit.points.length >= 2 && !hit.locked) {
          const localPt = { x: rawWorld.x - hit.x, y: rawWorld.y - hit.y };
          // Find closest segment
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < hit.points.length - (hit.closed ? 0 : 1); i++) {
            const a = hit.points[i];
            const b = hit.points[(i + 1) % hit.points.length];
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            const d = Math.hypot(localPt.x - mx, localPt.y - my);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          const nextObj = addAnchorPoint(hit, bestIdx, localPt);
          onCommitObjects(objects.map((o) => (o.id === hit.id ? nextObj : o)));
        }
      } else if (!e.shiftKey) {
        onSelectIds([]);
      }
      return;
    }

    // Lasso Freeform Selection
    if (activeTool === 'lasso') {
      if (!e.shiftKey) onSelectIds([]);
      setMode({ kind: 'lasso', points: [rawWorld] });
      return;
    }

    // Rect or Ellipse Marquee Selection
    if (activeTool === 'rectSelect' || activeTool === 'ellipseSelect') {
      if (!e.shiftKey) onSelectIds([]);
      setMode({
        kind: 'marquee',
        ellipse: activeTool === 'ellipseSelect',
        startX: rawWorld.x,
        startY: rawWorld.y,
        currentX: rawWorld.x,
        currentY: rawWorld.y,
      });
      return;
    }

    // Select tool: check if clicked directly on object or empty space (marquee)
    if (activeTool === 'select') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => hitTestObject(o, rawWorld.x, rawWorld.y, 8));

      if (hit) {
        const layerLocked = visibleLayerMap.get(hit.layerId)?.locked;
        let nextSel = selectedIds;
        if (e.shiftKey) {
          nextSel = selectedIds.includes(hit.id)
            ? selectedIds.filter((id) => id !== hit.id)
            : [...selectedIds, hit.id];
        } else if (!selectedIds.includes(hit.id)) {
          nextSel = [hit.id];
        }
        onSelectIds(nextSel);

        if (!hit.locked && !layerLocked) {
          const initialMap = new Map<string, CanvasObject>();
          for (const o of objects) {
            if (nextSel.includes(o.id) && !o.locked) {
              initialMap.set(o.id, JSON.parse(JSON.stringify(o)));
            }
          }
          setMode({
            kind: 'move',
            startX: rawWorld.x,
            startY: rawWorld.y,
            initialMap,
          });
        }
      } else {
        if (!e.shiftKey) onSelectIds([]);
        setMode({
          kind: 'marquee',
          startX: rawWorld.x,
          startY: rawWorld.y,
          currentX: rawWorld.x,
          currentY: rawWorld.y,
        });
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Pinch-to-zoom & 2-finger pan
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const ratio = dist / pinchStartRef.current.dist;
        const baseVp = pinchStartRef.current.viewport;
        const nextZoom = Math.min(10, Math.max(0.1, baseVp.zoom * ratio));
        const dx = midX - pinchStartRef.current.midX;
        const dy = midY - pinchStartRef.current.midY;
        const originX = pinchStartRef.current.midX - rect.left;
        const originY = pinchStartRef.current.midY - rect.top;
        const wx = (originX - baseVp.panX) / baseVp.zoom;
        const wy = (originY - baseVp.panY) / baseVp.zoom;
        onViewportChange({
          zoom: nextZoom,
          panX: originX - wx * nextZoom + dx,
          panY: originY - wy * nextZoom + dy,
        });
      }
      return;
    }

    const rawWorld = screenToWorld(e.clientX, e.clientY);
    onCursorMove({ x: Math.round(rawWorld.x), y: Math.round(rawWorld.y) });
    const snapped = snapPoint(rawWorld, canvasSettings.gridSize, canvasSettings.snapToGrid);

    if (activeTool === 'wire' || activeTool === 'connector') {
      const match = findNearestPort(visibleObjects, rawWorld.x, rawWorld.y, 20);
      setHoverPort(match ? match.point : null);
    } else if (hoverPort) {
      setHoverPort(null);
    }

    if (activeTool === 'freeformPolygon' || activeTool === 'bezier') {
      setPolyPreview(snapped);
    }

    if (CAD_TOOLS_MAP[activeTool] || activeTool === 'cadTrim' || activeTool === 'cadExtend') {
      const osnap = findCadSnapPoint(rawWorld, visibleObjects, canvasSettings, undefined, cadLastPoint);
      setCadSnapOverlay(osnap);
    } else if (cadSnapOverlay) {
      setCadSnapOverlay(null);
    }

    if (mode.kind === 'pan') {
      const dx = e.clientX - mode.startClientX;
      const dy = e.clientY - mode.startClientY;
      onViewportChange({
        ...viewport,
        panX: mode.startPanX + dx,
        panY: mode.startPanY + dy,
      });
      return;
    }

    if (mode.kind === 'cropMove' && cropSession) {
      const localPt = worldToObjectLocal(rawWorld, mode.targetObj);
      const dx = localPt.x - mode.startLocalX;
      const dy = localPt.y - mode.startLocalY;
      const nextRect = moveCropRect(
        mode.initialRect,
        dx,
        dy,
        mode.targetObj.width,
        mode.targetObj.height
      );
      onChangeCropSession({ ...cropSession, localRect: nextRect });
      return;
    }

    if (mode.kind === 'cropResize' && cropSession) {
      const localPt = worldToObjectLocal(rawWorld, mode.targetObj);
      const dx = localPt.x - mode.startLocalX;
      const dy = localPt.y - mode.startLocalY;
      const nextRect = resizeCropRectByHandle(
        mode.initialRect,
        mode.handle,
        dx,
        dy,
        mode.targetObj.width,
        mode.targetObj.height,
        mode.aspect
      );
      onChangeCropSession({ ...cropSession, localRect: nextRect });
      return;
    }

    if (mode.kind === 'marquee') {
      setMode({ ...mode, currentX: rawWorld.x, currentY: rawWorld.y });
      return;
    }

    if (mode.kind === 'lasso') {
      const last = mode.points[mode.points.length - 1];
      if (!last || Math.hypot(rawWorld.x - last.x, rawWorld.y - last.y) >= 4) {
        setMode({ kind: 'lasso', points: [...mode.points, rawWorld] });
      }
      return;
    }

    if (mode.kind === 'moveAnchor') {
      const targetPt = canvasSettings.snapToGrid ? snapped : rawWorld;
      const updatedAnchorObj = moveAnchorPoint(
        mode.initialObj,
        mode.pointIndex,
        targetPt.x,
        targetPt.y
      );
      onTransientObjects(
        objects.map((o) => (o.id === mode.objId ? updatedAnchorObj : o))
      );
      return;
    }

    if (mode.kind === 'moveHandle') {
      const targetPt = canvasSettings.snapToGrid ? snapped : rawWorld;
      const updatedHandleObj = moveAnchorHandle(
        mode.initialObj,
        mode.pointIndex,
        mode.handleKind,
        targetPt.x,
        targetPt.y
      );
      onTransientObjects(
        objects.map((o) => (o.id === mode.objId ? updatedHandleObj : o))
      );
      return;
    }

    if (mode.kind === 'move') {
      let dx = rawWorld.x - mode.startX;
      let dy = rawWorld.y - mode.startY;
      if (canvasSettings.snapToGrid) {
        dx = snapValue(dx, canvasSettings.gridSize, true);
        dy = snapValue(dy, canvasSettings.gridSize, true);
      }

      const movingList = Array.from(mode.initialMap.values()).map((o) => ({
        ...o,
        x: o.x + dx,
        y: o.y + dy,
      }));
      const movingBounds = getSelectionBounds(movingList);
      let smartDx = 0;
      let smartDy = 0;
      if (movingBounds && canvasSettings.smartSnap) {
        const others = visibleObjects.filter((o) => !mode.initialMap.has(o.id));
        const res = calculateSmartSnapGuides(movingBounds, others, 6);
        smartDx = res.dx;
        smartDy = res.dy;
        setSnapGuides(res.guides);
      } else {
        setSnapGuides([]);
      }

      const finalDx = dx + smartDx;
      const finalDy = dy + smartDy;

      const updated = objects.map((obj) => {
        const init = mode.initialMap.get(obj.id);
        if (!init) return obj;
        if (obj.kind === 'connector') {
          return {
            ...obj,
            startX: (init.startX ?? 0) + finalDx,
            startY: (init.startY ?? 0) + finalDy,
            endX: (init.endX ?? 0) + finalDx,
            endY: (init.endY ?? 0) + finalDy,
          };
        }
        return {
          ...obj,
          x: init.x + finalDx,
          y: init.y + finalDy,
        };
      });
      onTransientObjects(updated);
      return;
    }

    if (mode.kind === 'resize') {
      const dx = snapped.x - mode.startX;
      const dy = snapped.y - mode.startY;
      const init = mode.initialObj;
      let nx = init.x;
      let ny = init.y;
      let nw = init.width;
      let nh = init.height;

      if (mode.handle.includes('e')) nw = Math.max(16, init.width + dx);
      if (mode.handle.includes('s')) nh = Math.max(16, init.height + dy);
      if (mode.handle.includes('w')) {
        const nextW = Math.max(16, init.width - dx);
        nx = init.x + (init.width - nextW);
        nw = nextW;
      }
      if (mode.handle.includes('n')) {
        const nextH = Math.max(16, init.height - dy);
        ny = init.y + (init.height - nextH);
        nh = nextH;
      }

      if (init.shapeVariant === 'square' || init.shapeVariant === 'circle' || e.shiftKey) {
        const side = Math.max(nw, nh);
        nw = side;
        nh = side;
      }

      onTransientObjects(
        objects.map((o) => {
          if (o.id !== init.id) return o;
          if (init.points || init.svgPathD) {
            return {
              ...o,
              x: nx,
              y: ny,
              ...scalePathObjectToSize(init, nw, nh),
            };
          }
          return { ...o, x: nx, y: ny, width: nw, height: nh };
        })
      );
      return;
    }

    if (mode.kind === 'rotate') {
      const ang = (Math.atan2(rawWorld.y - mode.cy, rawWorld.x - mode.cx) * 180) / Math.PI;
      let nextRot = Math.round(mode.initialRot + (ang - mode.startAngle));
      if (e.shiftKey) nextRot = Math.round(nextRot / 15) * 15;
      onTransientObjects(
        objects.map((o) => (o.id === mode.objId ? { ...o, rotation: nextRot } : o))
      );
      return;
    }

    if (mode.kind === 'drawCad') {
      const osnap = findCadSnapPoint(rawWorld, visibleObjects, canvasSettings, undefined, {
        x: mode.startX,
        y: mode.startY,
      });
      const basePt = osnap ? osnap.point : snapped;
      const constrained = applyOrthoAndPolarConstraint(
        { x: mode.startX, y: mode.startY },
        basePt,
        {
          orthoMode: canvasSettings.orthoMode,
          polarTracking: canvasSettings.polarTracking,
          polarAngleStep: canvasSettings.polarAngleStep,
        }
      );
      setMode({
        ...mode,
        currentX: constrained.point.x,
        currentY: constrained.point.y,
        endSnapObjectId: osnap?.objectId,
        endSnapAnchor: osnap?.anchor,
      });
      return;
    }

    if (
      mode.kind === 'drawShape' ||
      mode.kind === 'drawSymbol' ||
      mode.kind === 'crop' ||
      mode.kind === 'blur'
    ) {
      setMode({ ...mode, currentX: snapped.x, currentY: snapped.y });
      return;
    }

    if (mode.kind === 'drawFreehand') {
      setMode({
        ...mode,
        points: [
          ...mode.points,
          { x: rawWorld.x, y: rawWorld.y, pressure: e.pressure || 0.5 },
        ],
      });
      return;
    }

    if (mode.kind === 'drawConnector') {
      const portMatch = findNearestPort(visibleObjects, rawWorld.x, rawWorld.y, 20, mode.startObjectId);
      const ex = portMatch ? portMatch.point.x : snapped.x;
      const ey = portMatch ? portMatch.point.y : snapped.y;
      setHoverPort(portMatch ? portMatch.point : null);
      setMode({ ...mode, currentX: ex, currentY: ey });
      return;
    }

    if (mode.kind === 'erase') {
      const hit = [...visibleObjects]
        .reverse()
        .find((o) => !o.locked && !mode.erasedIds.has(o.id) && hitTestObject(o, rawWorld.x, rawWorld.y, 12));
      if (hit) {
        mode.erasedIds.add(hit.id);
        onTransientObjects(objects.filter((o) => !mode.erasedIds.has(o.id)));
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (mode.kind === 'pan' || mode.kind === 'cropMove' || mode.kind === 'cropResize') {
      setMode({ kind: 'idle' });
      return;
    }

    if (mode.kind === 'marquee') {
      const rect = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
      if (rect.width > 4 || rect.height > 4) {
        const hits = visibleObjects
          .filter((o) => {
            const b = getObjectBounds(o);
            if (!rectsIntersect(b, rect)) return false;
            if (!mode.ellipse) return true;
            const ecx = rect.x + rect.width / 2;
            const ecy = rect.y + rect.height / 2;
            const rx = Math.max(1, rect.width / 2);
            const ry = Math.max(1, rect.height / 2);
            const ocx = b.x + b.width / 2;
            const ocy = b.y + b.height / 2;
            return ((ocx - ecx) / rx) ** 2 + ((ocy - ecy) / ry) ** 2 <= 1.2;
          })
          .map((o) => o.id);
        onSelectIds(hits);
      }
      setMode({ kind: 'idle' });
      return;
    }

    if (mode.kind === 'lasso') {
      if (mode.points.length >= 3) {
        const hits = visibleObjects
          .filter((o) => {
            const b = getObjectBounds(o);
            const cx = b.x + b.width / 2;
            const cy = b.y + b.height / 2;
            return pointInPolygon(cx, cy, mode.points);
          })
          .map((o) => o.id);
        onSelectIds(hits);
      }
      setMode({ kind: 'idle' });
      onSwitchToSelect();
      return;
    }

    if (mode.kind === 'drawCad') {
      const p1 = { x: mode.startX, y: mode.startY };
      const p2 = { x: mode.currentX, y: mode.currentY };
      if (Math.hypot(p2.x - p1.x, p2.y - p1.y) >= 8) {
        let cadObj: CanvasObject;
        const unit = canvasSettings.unit;
        const scaleRatio = canvasSettings.cadScaleRatio ?? 1;
        const dpi = canvasSettings.dpi ?? 96;
        const decPrec = canvasSettings.cadDecimalPrecision ?? 2;
        const angPrec = canvasSettings.cadAnglePrecision ?? 1;

        if (
          mode.cadToolType === 'cadDimension' ||
          mode.cadToolType === 'cadLinear' ||
          mode.cadToolType === 'cadHorizontal' ||
          mode.cadToolType === 'cadVertical' ||
          mode.cadToolType === 'cadAligned' ||
          mode.cadToolType === 'cadRadius' ||
          mode.cadToolType === 'cadDiameter' ||
          mode.cadToolType === 'cadArcLength' ||
          mode.cadToolType === 'cadOrdinate' ||
          mode.cadToolType === 'cadBaseline' ||
          mode.cadToolType === 'cadContinuous' ||
          mode.cadToolType === 'cadMultileader'
        ) {
          const dimMap: Record<string, Parameters<typeof createCadDimensionObject>[0]['dimensionType']> = {
            cadDimension: 'linear',
            cadLinear: 'linear',
            cadHorizontal: 'horizontal',
            cadVertical: 'vertical',
            cadAligned: 'aligned',
            cadRadius: 'radius',
            cadDiameter: 'diameter',
            cadArcLength: 'arcLength',
            cadOrdinate: 'ordinate',
            cadBaseline: 'baseline',
            cadContinuous: 'continuous',
            cadMultileader: 'multileader',
          };
          const ref1 = mode.startSnapObjectId ?? mode.endSnapObjectId;
          const ref2 =
            mode.startSnapObjectId && mode.endSnapObjectId
              ? mode.endSnapObjectId
              : undefined;
          cadObj = createCadDimensionObject({
            dimensionType: dimMap[mode.cadToolType] ?? 'linear',
            points: mode.cadToolType === 'cadArcLength' ? [{ x: (p1.x + p2.x) / 2, y: Math.max(p1.y, p2.y) + 40 }, p1, p2] : [p1, p2],
            layerId: activeLayerId,
            unit,
            scaleRatio,
            dpi,
            decimalPrecision: decPrec,
            anglePrecision: angPrec,
            annotation: mode.cadToolType === 'cadMultileader' ? 'CALLOUT NOTE' : undefined,
            style: canvasSettings.cadDimStyle,
            refObjectId: ref1,
            refObjectId2: ref2,
            refAnchor: mode.startSnapAnchor ?? mode.endSnapAnchor,
            refAnchor2: ref2 ? mode.endSnapAnchor : undefined,
          });
        } else if (mode.cadToolType === 'cadParallel' || mode.cadToolType === 'cadPerpendicular') {
          cadObj = createGuidedCadLine(
            mode.cadToolType === 'cadParallel' ? 'parallel' : 'perpendicular',
            p1,
            p2,
            visibleObjects,
            activeLayerId,
            unit,
            scaleRatio,
            brushSettings.color,
            dpi
          );
        } else if (mode.cadToolType === 'cadEllipse') {
          const r = normalizeRect(p1.x, p1.y, p2.x, p2.y);
          cadObj = {
            id: generateId('cad'),
            name: 'CAD Ellipse',
            kind: 'shape',
            shapeVariant: 'ellipse',
            layerId: activeLayerId,
            x: r.x,
            y: r.y,
            width: Math.max(12, r.width),
            height: Math.max(12, r.height),
            rotation: 0,
            opacity: 1,
            visible: true,
            locked: false,
            fill: 'none',
            stroke: brushSettings.color,
            strokeWidth: 1.8,
            strokeStyle: 'solid',
            cad: {
              kind: 'ellipse',
              unit,
              scaleRatio,
              measuredValue: convertPxToUnit(Math.max(12, r.width), unit, scaleRatio, dpi),
              annotation: `${formatCadMeasurement(Math.max(12, r.width), unit, scaleRatio, dpi, decPrec)} × ${formatCadMeasurement(Math.max(12, r.height), unit, scaleRatio, dpi, decPrec)}`,
            },
          };
        } else if (mode.cadToolType === 'cadPolygon') {
          const r = normalizeRect(p1.x, p1.y, p2.x, p2.y);
          const side = Math.max(16, Math.max(r.width, r.height));
          cadObj = {
            id: generateId('cad'),
            name: 'CAD Polygon (6)',
            kind: 'shape',
            shapeVariant: 'polygon',
            polygonSides: 6,
            layerId: activeLayerId,
            x: r.x,
            y: r.y,
            width: side,
            height: side,
            rotation: 0,
            opacity: 1,
            visible: true,
            locked: false,
            fill: 'none',
            stroke: brushSettings.color,
            strokeWidth: 1.8,
            strokeStyle: 'solid',
            cad: { kind: 'polygon', unit, scaleRatio },
          };
        } else if (mode.cadToolType === 'cadSpline') {
          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2 - 36;
          const norm = normalizeFreehandPoints([p1, { x: midX, y: midY }, p2]);
          cadObj = {
            id: generateId('cad'),
            name: 'CAD Spline',
            kind: 'path',
            layerId: activeLayerId,
            x: norm.x,
            y: norm.y,
            width: norm.width,
            height: norm.height,
            rotation: 0,
            opacity: 1,
            visible: true,
            locked: false,
            fill: 'none',
            stroke: brushSettings.color,
            strokeWidth: 1.8,
            strokeStyle: 'solid',
            points: norm.points,
            closed: false,
            smoothBezier: true,
            cad: { kind: 'spline', unit, scaleRatio },
          };
        } else if (mode.cadToolType === 'cadRay') {
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const farP2 = { x: p1.x + (dx / len) * 1400, y: p1.y + (dy / len) * 1400 };
          cadObj = createCadObjectFromPoints('construction', p1, farP2, activeLayerId, unit, scaleRatio, brushSettings.color, dpi, decPrec, angPrec);
          cadObj.name = 'CAD Ray';
          if (cadObj.cad) cadObj.cad.kind = 'ray';
        } else {
          cadObj = createCadObjectFromPoints(
            mode.cadKind,
            p1,
            p2,
            activeLayerId,
            unit,
            scaleRatio,
            brushSettings.color,
            dpi,
            decPrec,
            angPrec
          );
        }

        onCadLastPointChange?.(p2);
        onCommitObjects([...objects, cadObj]);
        onSelectIds([cadObj.id]);
      }
      setMode({ kind: 'idle' });
      onSwitchToSelect();
      return;
    }

    if (mode.kind === 'move' || mode.kind === 'moveAnchor' || mode.kind === 'moveHandle' || mode.kind === 'resize' || mode.kind === 'rotate') {
      setSnapGuides([]);
      onCommitObjects(objects);
      setMode({ kind: 'idle' });
      return;
    }

    if (mode.kind === 'erase') {
      if (mode.erasedIds.size > 0) {
        onCommitObjects(objects);
      }
      setMode({ kind: 'idle' });
      return;
    }

    if (mode.kind === 'crop') {
      const rect = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
      if (rect.width >= 30 && rect.height >= 30) {
        onCropToRect(rect);
      }
      setMode({ kind: 'idle' });
      onSwitchToSelect();
      return;
    }

    if (mode.kind === 'blur') {
      const rect = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
      if (rect.width >= 16 && rect.height >= 12) {
        const blurObj: CanvasObject = {
          id: generateId('blur'),
          name: 'Blur Region',
          kind: 'blur',
          layerId: activeLayerId,
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          rotation: 0,
          opacity: 0.95,
          visible: true,
          locked: false,
          fill: 'rgba(148, 163, 184, 0.5)',
          stroke: '#94a3b8',
          strokeWidth: 1,
          strokeStyle: 'dashed',
        };
        onCommitObjects([...objects, blurObj]);
        onSelectIds([blurObj.id]);
      }
      setMode({ kind: 'idle' });
      onSwitchToSelect();
      return;
    }

    if (mode.kind === 'drawSymbol') {
      const rect = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
      let inst = instantiateSymbol(mode.symbol, mode.startX, mode.startY, activeLayerId);
      if (rect.width >= 16 || rect.height >= 16) {
        const w = Math.max(24, rect.width);
        const h = Math.max(24, rect.height);
        if (inst.kind === 'group' && inst.children && inst.children.length > 0 && inst.width > 0 && inst.height > 0) {
          const sx = w / inst.width;
          const sy = h / inst.height;
          inst = {
            ...inst,
            x: rect.x,
            y: rect.y,
            width: w,
            height: h,
            children: inst.children.map((child) => ({
              ...child,
              x: child.x * sx,
              y: child.y * sy,
              width: Math.max(8, child.width * sx),
              height: Math.max(8, child.height * sy),
            })),
          };
        } else {
          inst = {
            ...inst,
            x: rect.x,
            y: rect.y,
            width: w,
            height: h,
          };
        }
      }
      onCommitObjects([...objects, inst]);
      onSelectIds([inst.id]);
      setMode({ kind: 'idle' });
      onSwitchToSelect();
      return;
    }

    if (mode.kind === 'drawShape') {
      const defaults = getCanvaShapeDefaults(mode.variant);
      let rect = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
      if (rect.width < 8 && rect.height < 8) {
        rect = {
          x: Math.round(mode.startX - defaults.width / 2),
          y: Math.round(mode.startY - defaults.height / 2),
          width: defaults.width,
          height: defaults.height,
        };
      }
      if (mode.variant === 'square' || mode.variant === 'circle') {
        const s = Math.max(rect.width, rect.height);
        rect.width = s;
        rect.height = s;
      }
      const newObj: CanvasObject = {
        id: generateId('shp'),
        name: mode.variant.charAt(0).toUpperCase() + mode.variant.slice(1),
        kind: 'shape',
        shapeVariant: mode.variant,
        layerId: activeLayerId,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: defaults.isLineLike ? Math.max(24, rect.height) : rect.height,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: defaults.fill,
        stroke: defaults.stroke,
        strokeWidth: 2,
        strokeStyle: 'solid',
        cornerRadius: defaults.cornerRadius,
        polygonSides: defaults.polygonSides,
        starPoints: defaults.starPoints,
      };
      onCommitObjects([...objects, newObj]);
      onSelectIds([newObj.id]);
      setMode({ kind: 'idle' });
      onSwitchToSelect();
      return;
    }

    if (mode.kind === 'drawFreehand') {
      const simplified = simplifyStrokePoints(mode.points, 2);
      if (simplified.length >= 2) {
        const norm = normalizeFreehandPoints(simplified);
        const newObj: CanvasObject = {
          id: generateId('stk'),
          name: `${mode.brush.charAt(0).toUpperCase() + mode.brush.slice(1)} Stroke`,
          kind: 'freehand',
          brushKind: mode.brush,
          layerId: activeLayerId,
          x: norm.x,
          y: norm.y,
          width: norm.width,
          height: norm.height,
          rotation: 0,
          opacity: brushSettings.opacity,
          visible: true,
          locked: false,
          fill: 'none',
          stroke: brushSettings.color,
          strokeWidth: brushSettings.size,
          strokeStyle: 'solid',
          points: norm.points,
        };
        onCommitObjects([...objects, newObj]);
      }
      setMode({ kind: 'idle' });
      return;
    }

    if (mode.kind === 'drawConnector') {
      const rawWorld = screenToWorld(e.clientX, e.clientY);
      const portMatch = findNearestPort(visibleObjects, rawWorld.x, rawWorld.y, 20, mode.startObjectId);
      const endX = portMatch ? portMatch.point.x : mode.currentX;
      const endY = portMatch ? portMatch.point.y : mode.currentY;
      if (Math.hypot(endX - mode.startX, endY - mode.startY) >= 12) {
        const connObj: CanvasObject = {
          id: generateId('conn'),
          name: mode.isWire ? 'Electrical Wire' : 'Connector',
          kind: 'connector',
          layerId: activeLayerId,
          x: Math.min(mode.startX, endX),
          y: Math.min(mode.startY, endY),
          width: Math.max(10, Math.abs(endX - mode.startX)),
          height: Math.max(10, Math.abs(endY - mode.startY)),
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: 'none',
          stroke: mode.isWire ? '#0f172a' : brushSettings.color,
          strokeWidth: 2.2,
          strokeStyle: 'solid',
          startX: mode.startX,
          startY: mode.startY,
          endX,
          endY,
          startObjectId: mode.startObjectId,
          startPortId: mode.startPortId,
          endObjectId: portMatch?.objectId,
          endPortId: portMatch?.portId,
          routing: 'orthogonal',
          startHead: 'none',
          endHead: mode.isWire ? 'none' : 'triangle',
          isWire: mode.isWire,
        };
        onCommitObjects([...objects, connObj]);
        onSelectIds([connObj.id]);
      }
      setMode({ kind: 'idle' });
      return;
    }

    setMode({ kind: 'idle' });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const world = screenToWorld(e.clientX, e.clientY);
    const snapped = snapPoint(world, canvasSettings.gridSize, canvasSettings.snapToGrid);

    const symData = e.dataTransfer.getData('application/uds-symbol');
    if (symData) {
      try {
        const def = JSON.parse(symData) as SymbolDefinition;
        onDropSymbol(def, snapped.x, snapped.y);
      } catch {
        // ignore invalid payload
      }
      return;
    }

    const shapeData = e.dataTransfer.getData('application/uds-shape');
    if (shapeData && onDropShape) {
      onDropShape(shapeData as ShapeVariant, snapped.x, snapped.y);
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files, snapped.x, snapped.y);
    }
  };

  const selectedObjects = useMemo(
    () => visibleObjects.filter((o) => selectedIds.includes(o.id)),
    [selectedIds, visibleObjects]
  );

  const selectionBounds = useMemo(
    () => getSelectionBounds(selectedObjects),
    [selectedObjects]
  );

  const singleSelected = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const editingObj = editingTextId ? objects.find((o) => o.id === editingTextId) : null;

  // Background style based on canvas preset & Show Canvas Background visibility
  const showCanvasBg = canvasSettings.showCanvasBackground ?? true;
  const bgStyle = useMemo(() => {
    if (!showCanvasBg) {
      return { backgroundColor: 'transparent' };
    }
    switch (canvasSettings.backgroundPreset) {
      case 'paper':
        return { backgroundColor: '#fafaf9' };
      case 'blueprint':
        return { backgroundColor: '#0c2340' };
      case 'slate':
        return { backgroundColor: '#0f172a' };
      case 'transparent':
        return {
          backgroundImage:
            'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
          backgroundColor: '#ffffff',
        };
      case 'custom':
        return { backgroundColor: canvasSettings.backgroundColor || '#ffffff' };
      default:
        return { backgroundColor: '#ffffff' };
    }
  }, [canvasSettings.backgroundColor, canvasSettings.backgroundPreset, showCanvasBg]);

  const adaptiveStep = useMemo(
    () => getAdaptiveGridStep(canvasSettings.gridSize, viewport.zoom),
    [canvasSettings.gridSize, viewport.zoom]
  );

  const gridOpacity = canvasSettings.gridOpacity ?? 0.28;
  const gridLineColor = useMemo(() => {
    if (canvasSettings.gridColor) {
      const hex = canvasSettings.gridColor;
      if (hex.startsWith('#') && hex.length === 7) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${gridOpacity})`;
      }
    }
    return canvasSettings.backgroundPreset === 'blueprint'
      ? `rgba(125, 211, 252, ${Math.min(1, gridOpacity * 0.8)})`
      : canvasSettings.backgroundPreset === 'slate'
      ? `rgba(148, 163, 184, ${Math.min(1, gridOpacity * 0.7)})`
      : `rgba(148, 163, 184, ${gridOpacity})`;
  }, [canvasSettings.backgroundPreset, canvasSettings.gridColor, gridOpacity]);

  const gridMajorColor = useMemo(() => {
    if (canvasSettings.gridColor) {
      const hex = canvasSettings.gridColor;
      if (hex.startsWith('#') && hex.length === 7) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${Math.min(0.9, gridOpacity * 1.75)})`;
      }
    }
    return canvasSettings.backgroundPreset === 'blueprint'
      ? `rgba(125, 211, 252, ${Math.min(0.8, gridOpacity * 1.5)})`
      : `rgba(100, 116, 139, ${Math.min(0.85, gridOpacity * 1.65)})`;
  }, [canvasSettings.backgroundPreset, canvasSettings.gridColor, gridOpacity]);

  const dpi = canvasSettings.dpi ?? 96;
  const rulerOriginX = canvasSettings.rulerOriginX ?? 0;
  const rulerOriginY = canvasSettings.rulerOriginY ?? 0;

  const rulerTicksX = useMemo(() => {
    const viewStart = -viewport.panX / viewport.zoom - 100;
    const viewEnd = (2400 - viewport.panX) / viewport.zoom;
    return getRulerTicks(viewStart, viewEnd, viewport.zoom, canvasSettings.unit, dpi, rulerOriginX);
  }, [canvasSettings.unit, dpi, rulerOriginX, viewport.panX, viewport.zoom]);

  const rulerTicksY = useMemo(() => {
    const viewStart = -viewport.panY / viewport.zoom - 100;
    const viewEnd = (1800 - viewport.panY) / viewport.zoom;
    return getRulerTicks(viewStart, viewEnd, viewport.zoom, canvasSettings.unit, dpi, rulerOriginY);
  }, [canvasSettings.unit, dpi, rulerOriginY, viewport.panY, viewport.zoom]);

  const layerBoundaryBoxes = useMemo(() => {
    if (!canvasSettings.showLayerBoundaries) return [];
    return layers
      .filter((l) => l.visible)
      .map((l) => {
        const objs = visibleObjects.filter((o) => o.layerId === l.id);
        const b = getSelectionBounds(objs);
        if (!b) return null;
        return { layer: l, bounds: b };
      })
      .filter((x): x is { layer: Layer; bounds: { x: number; y: number; width: number; height: number } } => Boolean(x));
  }, [canvasSettings.showLayerBoundaries, layers, visibleObjects]);

  const addGuideAtRuler = (axis: 'x' | 'y', clientCoord: number) => {
    if (!onUpdateCanvasSettings) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pos =
      axis === 'x'
        ? Math.round((clientCoord - rect.left - viewport.panX) / viewport.zoom)
        : Math.round((clientCoord - rect.top - viewport.panY) / viewport.zoom);
    onUpdateCanvasSettings({
      guides: [...(canvasSettings.guides ?? []), { id: generateId('guide'), axis, position: pos }],
    });
  };

  const cursorStyle =
    mode.kind === 'pan'
      ? 'grabbing'
      : mode.kind === 'cropMove'
      ? 'move'
      : mode.kind === 'cropResize'
      ? 'crosshair'
      : activeTool === 'hand' || spacePressed
      ? 'grab'
      : activeTool === 'select'
      ? 'default'
      : activeTool === 'text'
      ? 'text'
      : 'crosshair';

  return (
    <div
      ref={containerRef}
      data-testid="uds-canvas-workspace"
      className="relative flex-1 h-full overflow-hidden select-none"
      style={{ ...bgStyle, cursor: cursorStyle, touchAction: 'none' }}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-text-editor="true"]')) {
          e.preventDefault();
        }
      }}
      onDoubleClick={() => {
        if (activeTool === 'freeformPolygon' || activeTool === 'bezier') {
          finishPolygon(polyPoints, activeTool === 'bezier');
        }
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {/* Dynamic Rulers (Click ruler to add a guide, double-click corner to reset 0,0) */}
      {canvasSettings.rulersEnabled && (
        <div data-ui-overlay="true" data-ruler-overlay="true">
          <div
            onClick={(e) => {
              e.stopPropagation();
              addGuideAtRuler('x', e.clientX);
            }}
            title="Click horizontal ruler to add vertical guide"
            className="hidden md:block absolute top-0 left-5 right-0 h-5 z-20 bg-slate-100/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 cursor-crosshair overflow-hidden"
          >
            {rulerTicksX.map((tick, idx) => {
              const sx = tick.px * viewport.zoom + viewport.panX - 20;
              return (
                <div
                  key={`${tick.px}_${idx}`}
                  className={`absolute bottom-0 border-l pointer-events-none font-mono-num text-[9px] text-slate-500 dark:text-slate-400 ${
                    tick.major
                      ? 'top-0 border-slate-400 dark:border-slate-600 pl-1'
                      : tick.mid
                      ? 'top-2.5 border-slate-300 dark:border-slate-700'
                      : 'top-3.5 border-slate-300/70 dark:border-slate-700/70'
                  }`}
                  style={{ left: sx }}
                >
                  {tick.label}
                </div>
              );
            })}
          </div>
          <div
            onClick={(e) => {
              e.stopPropagation();
              addGuideAtRuler('y', e.clientY);
            }}
            title="Click vertical ruler to add horizontal guide"
            className="hidden md:block absolute top-5 left-0 bottom-0 w-5 z-20 bg-slate-100/95 dark:bg-slate-900/95 border-r border-slate-200 dark:border-slate-800 cursor-crosshair overflow-hidden"
          >
            {rulerTicksY.map((tick, idx) => {
              const sy = tick.px * viewport.zoom + viewport.panY - 20;
              return (
                <div
                  key={`${tick.px}_${idx}`}
                  className={`absolute right-0 border-t pointer-events-none font-mono-num text-[8px] text-slate-500 dark:text-slate-400 text-center ${
                    tick.major
                      ? 'left-0 border-slate-400 dark:border-slate-600 pt-0.5'
                      : tick.mid
                      ? 'left-2.5 border-slate-300 dark:border-slate-700'
                      : 'left-3.5 border-slate-300/70 dark:border-slate-700/70'
                  }`}
                  style={{ top: sy }}
                >
                  {tick.label}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onUpdateCanvasSettings?.({ rulerOriginX: 0, rulerOriginY: 0 });
            }}
            title="Ruler unit & origin (Double-click to reset 0, 0)"
            className="hidden md:flex items-center justify-center absolute top-0 left-0 w-5 h-5 z-30 bg-slate-200 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 text-[7px] font-mono-num font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {canvasSettings.unit}
          </button>
        </div>
      )}

      {/* Main SVG Vector + Freehand Surface */}
      <svg
        ref={svgRef}
        id="uds-print-surface"
        data-testid="uds-canvas-svg"
        className="w-full h-full block"
      >
        <defs>
          {canvasSettings.gridEnabled && (() => {
            const minorPx = adaptiveStep * viewport.zoom;
            const majorInterval = Math.max(2, canvasSettings.gridMajorInterval ?? 5);
            const majorPx = minorPx * majorInterval;
            const thinSw = canvasSettings.gridLineThickness ?? 1;
            const majorSw = canvasSettings.gridMajorLineThickness ?? 1.5;

            return (
              <>
                <pattern
                  id="uds-grid-pattern"
                  width={minorPx}
                  height={minorPx}
                  patternUnits="userSpaceOnUse"
                  x={viewport.panX % minorPx}
                  y={viewport.panY % minorPx}
                >
                  {canvasSettings.gridStyle === 'dot' ? (
                    <circle cx={1.5} cy={1.5} r={Math.max(0.8, thinSw)} fill={gridLineColor} />
                  ) : canvasSettings.gridStyle === 'cross' ? (
                    <path
                      d={`M 0 3 L 6 3 M 3 0 L 3 6`}
                      fill="none"
                      stroke={gridLineColor}
                      strokeWidth={thinSw}
                    />
                  ) : (
                    <path
                      d={`M ${minorPx} 0 L 0 0 0 ${minorPx}`}
                      fill="none"
                      stroke={gridLineColor}
                      strokeWidth={thinSw}
                    />
                  )}
                </pattern>
                {canvasSettings.gridStyle !== 'dot' && (
                  <pattern
                    id="uds-grid-major-pattern"
                    width={majorPx}
                    height={majorPx}
                    patternUnits="userSpaceOnUse"
                    x={viewport.panX % majorPx}
                    y={viewport.panY % majorPx}
                  >
                    <path
                      d={`M ${majorPx} 0 L 0 0 0 ${majorPx}`}
                      fill="none"
                      stroke={gridMajorColor}
                      strokeWidth={majorSw}
                    />
                  </pattern>
                )}
              </>
            );
          })()}
        </defs>

        {canvasSettings.gridEnabled && (
          <g data-ui-overlay="true" data-grid-overlay="true" pointerEvents="none">
            <rect
              width="100%"
              height="100%"
              fill="url(#uds-grid-pattern)"
            />
            {canvasSettings.gridStyle !== 'dot' && (
              <rect
                width="100%"
                height="100%"
                fill="url(#uds-grid-major-pattern)"
              />
            )}
          </g>
        )}

        {/* World Space Transform */}
        <g
          data-export-world="true"
          transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})${
            canvasSettings.canvasRotation
              ? ` rotate(${canvasSettings.canvasRotation}, ${canvasSettings.width / 2}, ${canvasSettings.height / 2})`
              : ''
          }`}
        >
          {/* Optional Page Artboard Frame when not in infinite mode */}
          {!canvasSettings.infiniteMode && artboards.length <= 1 && (
            <rect
              data-ui-overlay="true"
              x={0}
              y={0}
              width={canvasSettings.width}
              height={canvasSettings.height}
              fill="none"
              stroke="#94a3b8"
              strokeWidth={1.5 / viewport.zoom}
              strokeDasharray="8 6"
              pointerEvents="none"
            />
          )}

          {/* Multiple Artboard Outlines */}
          {artboards.length > 0 && (
            <g data-ui-overlay="true">
              {artboards.map((ab) => {
                const isActiveAb = ab.id === activeArtboardId;
                return (
                  <g key={ab.id} onClick={() => onSelectArtboard?.(ab.id)}>
                    <rect
                      x={ab.x}
                      y={ab.y}
                      width={ab.width}
                      height={ab.height}
                      fill={ab.backgroundColor || 'none'}
                      fillOpacity={ab.backgroundColor ? 0.25 : 0}
                      stroke={isActiveAb ? '#2563eb' : '#94a3b8'}
                      strokeWidth={(isActiveAb ? 2 : 1.2) / viewport.zoom}
                      strokeDasharray={isActiveAb ? undefined : '6 4'}
                    />
                    <text
                      x={ab.x + 6}
                      y={ab.y - 6 / viewport.zoom}
                      fontSize={11 / viewport.zoom}
                      fontWeight={600}
                      fill={isActiveAb ? '#2563eb' : '#64748b'}
                      fontFamily="DM Sans"
                    >
                      {ab.name}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Document Page Trim / Bleed / Margin / Column Preview Overlay */}
          {canvasSettings.showPrintPreview && activePage && (() => {
            const bleed = Math.max(0, activePage.bleedPx);
            const innerW = Math.max(20, activePage.widthPx - activePage.marginLeftPx - activePage.marginRightPx);
            const innerH = Math.max(20, activePage.heightPx - activePage.marginTopPx - activePage.marginBottomPx);
            const cols = Math.max(1, activePage.columns);
            const gap = Math.max(0, activePage.columnGapPx);
            const colW = cols > 1 ? Math.max(8, (innerW - gap * (cols - 1)) / cols) : innerW;
            return (
              <g data-ui-overlay="true" data-testid="uds-page-print-preview" pointerEvents="none">
                {bleed > 0 && (
                  <rect
                    x={-bleed}
                    y={-bleed}
                    width={activePage.widthPx + bleed * 2}
                    height={activePage.heightPx + bleed * 2}
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth={1.3 / viewport.zoom}
                    strokeDasharray="6 4"
                  />
                )}
                <rect
                  x={0}
                  y={0}
                  width={activePage.widthPx}
                  height={activePage.heightPx}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth={1.6 / viewport.zoom}
                />
                <rect
                  x={activePage.marginLeftPx}
                  y={activePage.marginTopPx}
                  width={innerW}
                  height={innerH}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth={1.1 / viewport.zoom}
                  strokeDasharray="4 4"
                />
                {cols > 1 && Array.from({ length: cols }).map((_, idx) => (
                  <rect
                    key={idx}
                    x={activePage.marginLeftPx + idx * (colW + gap)}
                    y={activePage.marginTopPx}
                    width={colW}
                    height={innerH}
                    fill="rgba(99, 102, 241, 0.04)"
                    stroke="#818cf8"
                    strokeWidth={0.9 / viewport.zoom}
                    strokeDasharray="3 3"
                  />
                ))}
              </g>
            );
          })()}

          {/* Layer Boundaries Overlay */}
          {layerBoundaryBoxes.length > 0 && (
            <g data-ui-overlay="true" data-layer-boundary="true" pointerEvents="none">
              {layerBoundaryBoxes.map(({ layer, bounds }) => (
                <g key={layer.id}>
                  <rect
                    x={bounds.x - 4 / viewport.zoom}
                    y={bounds.y - 4 / viewport.zoom}
                    width={bounds.width + 8 / viewport.zoom}
                    height={bounds.height + 8 / viewport.zoom}
                    fill="none"
                    stroke={layer.colorTag || '#8b5cf6'}
                    strokeWidth={1.3 / viewport.zoom}
                    strokeDasharray="5 3"
                  />
                  <text
                    x={bounds.x}
                    y={bounds.y - 7 / viewport.zoom}
                    fontSize={10 / viewport.zoom}
                    fontWeight={600}
                    fill={layer.colorTag || '#8b5cf6'}
                    fontFamily="DM Sans"
                  >
                    {layer.name}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Render All Objects in Z-Order */}
          {visibleObjects.map((obj) => (
            <CanvasObjectSvg
              key={obj.id}
              obj={obj}
              allObjects={visibleObjects}
              isSelected={selectedIds.includes(obj.id)}
              wireframeOutline={Boolean(canvasSettings.showObjectOutlines)}
              onDoubleClick={(ev, targetObj) => {
                ev.stopPropagation();
                openTextEditor(targetObj);
              }}
            />
          ))}

          {/* Live Shape Drawing Preview */}
          {mode.kind === 'drawShape' && (() => {
            const defaults = getCanvaShapeDefaults(mode.variant);
            const rect = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
            const previewObj: CanvasObject = {
              id: 'preview_shape',
              name: 'Preview',
              kind: 'shape',
              shapeVariant: mode.variant,
              layerId: activeLayerId,
              x: rect.x,
              y: rect.y,
              width: Math.max(4, rect.width),
              height: Math.max(4, rect.height),
              rotation: 0,
              opacity: 0.78,
              visible: true,
              locked: false,
              fill: defaults.fill,
              stroke: defaults.stroke,
              strokeWidth: 2,
              strokeStyle: 'dashed',
              cornerRadius: defaults.cornerRadius,
              polygonSides: defaults.polygonSides,
              starPoints: defaults.starPoints,
            };
            return <CanvasObjectSvg obj={previewObj} allObjects={[]} />;
          })()}

          {/* Live Symbol / Custom Shape Drag-Size Preview */}
          {mode.kind === 'drawSymbol' && (() => {
            const rect = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
            if (rect.width < 6 && rect.height < 6) return null;
            return (
              <g data-ui-overlay="true" pointerEvents="none">
                <rect
                  x={rect.x}
                  y={rect.y}
                  width={Math.max(12, rect.width)}
                  height={Math.max(12, rect.height)}
                  fill="rgba(124, 58, 237, 0.1)"
                  stroke="#7c3aed"
                  strokeWidth={1.8 / viewport.zoom}
                  strokeDasharray="6 4"
                  rx={4}
                />
              </g>
            );
          })()}

          {/* Live Freehand Stroke Preview */}
          {mode.kind === 'drawFreehand' && mode.points.length > 0 && (() => {
            const norm = normalizeFreehandPoints(mode.points);
            const previewStroke: CanvasObject = {
              id: 'preview_freehand',
              name: 'Stroke',
              kind: 'freehand',
              brushKind: mode.brush,
              layerId: activeLayerId,
              x: norm.x,
              y: norm.y,
              width: norm.width,
              height: norm.height,
              rotation: 0,
              opacity: brushSettings.opacity,
              visible: true,
              locked: false,
              fill: 'none',
              stroke: brushSettings.color,
              strokeWidth: brushSettings.size,
              strokeStyle: 'solid',
              points: norm.points,
            };
            return <CanvasObjectSvg obj={previewStroke} allObjects={[]} />;
          })()}

          {/* Live Polygon / Bezier Preview */}
          {(activeTool === 'freeformPolygon' || activeTool === 'bezier') && polyPoints.length > 0 && (
            <g data-ui-overlay="true" pointerEvents="none">
              <polyline
                points={[...polyPoints, ...(polyPreview ? [polyPreview] : [])]
                  .map((p) => `${p.x},${p.y}`)
                  .join(' ')}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2 / viewport.zoom}
                strokeDasharray="5 4"
              />
              {polyPoints.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r={4 / viewport.zoom}
                  fill={idx === 0 ? '#16a34a' : '#2563eb'}
                />
              ))}
            </g>
          )}

          {/* Live Connector / Wire Preview */}
          {mode.kind === 'drawConnector' && (
            <g data-ui-overlay="true" pointerEvents="none">
              <line
                x1={mode.startX}
                y1={mode.startY}
                x2={mode.currentX}
                y2={mode.currentY}
                stroke="#2563eb"
                strokeWidth={2.2 / viewport.zoom}
                strokeDasharray="6 4"
              />
            </g>
          )}

          {/* Port Snap Targets when drawing Wire / Connector */}
          {(activeTool === 'wire' || activeTool === 'connector') && (
            <g data-ui-overlay="true" pointerEvents="none">
              {visibleObjects
                .filter((o) => o.kind !== 'connector')
                .map((o) =>
                  getObjectPorts(o).map((port) => {
                    const pt = getPortWorldPosition(o, port);
                    return (
                      <circle
                        key={`${o.id}_${port.id}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={3.5 / viewport.zoom}
                        fill="#ffffff"
                        stroke="#2563eb"
                        strokeWidth={1.5 / viewport.zoom}
                        opacity={0.75}
                      />
                    );
                  })
                )}
              {hoverPort && (
                <circle
                  cx={hoverPort.x}
                  cy={hoverPort.y}
                  r={7 / viewport.zoom}
                  fill="rgba(37, 99, 235, 0.25)"
                  stroke="#2563eb"
                  strokeWidth={2 / viewport.zoom}
                />
              )}
            </g>
          )}

          {/* Marquee Selection Overlay (Rect or Ellipse) */}
          {mode.kind === 'marquee' && (() => {
            const r = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
            return mode.ellipse ? (
              <ellipse
                data-ui-overlay="true"
                cx={r.x + r.width / 2}
                cy={r.y + r.height / 2}
                rx={Math.max(1, r.width / 2)}
                ry={Math.max(1, r.height / 2)}
                fill="rgba(37, 99, 235, 0.1)"
                stroke="#2563eb"
                strokeWidth={1.5 / viewport.zoom}
                strokeDasharray="4 4"
              />
            ) : (
              <rect
                data-ui-overlay="true"
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                fill="rgba(37, 99, 235, 0.1)"
                stroke="#2563eb"
                strokeWidth={1.5 / viewport.zoom}
                strokeDasharray="4 4"
              />
            );
          })()}

          {/* Lasso Freeform Selection Overlay */}
          {mode.kind === 'lasso' && mode.points.length > 1 && (
            <polygon
              data-ui-overlay="true"
              points={mode.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="rgba(37, 99, 235, 0.12)"
              stroke="#2563eb"
              strokeWidth={1.6 / viewport.zoom}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}

          {/* CAD Live Drawing & Dimension Callout Overlay */}
          {mode.kind === 'drawCad' && (() => {
            const { distancePx, angleDeg } = computeCadDistanceAndAngle(
              { x: mode.startX, y: mode.startY },
              { x: mode.currentX, y: mode.currentY }
            );
            const label = `${formatCadMeasurement(
              distancePx,
              canvasSettings.unit,
              canvasSettings.cadScaleRatio ?? 1
            )} · ${angleDeg.toFixed(1)}°`;
            const midX = (mode.startX + mode.currentX) / 2;
            const midY = (mode.startY + mode.currentY) / 2;
            return (
              <g data-ui-overlay="true" pointerEvents="none">
                {mode.cadToolType === 'cadEllipse' ? (
                  <ellipse
                    cx={mode.startX}
                    cy={mode.startY}
                    rx={Math.max(4, Math.abs(mode.currentX - mode.startX))}
                    ry={Math.max(4, Math.abs(mode.currentY - mode.startY))}
                    fill="rgba(2, 132, 199, 0.08)"
                    stroke="#0284c7"
                    strokeWidth={2 / viewport.zoom}
                    strokeDasharray="5 3"
                  />
                ) : mode.cadKind === 'circle' ? (
                  <circle
                    cx={mode.startX}
                    cy={mode.startY}
                    r={Math.max(4, distancePx)}
                    fill="rgba(2, 132, 199, 0.08)"
                    stroke="#0284c7"
                    strokeWidth={2 / viewport.zoom}
                    strokeDasharray="5 3"
                  />
                ) : (
                  <line
                    x1={mode.startX}
                    y1={mode.startY}
                    x2={mode.currentX}
                    y2={mode.currentY}
                    stroke="#0284c7"
                    strokeWidth={2 / viewport.zoom}
                    strokeDasharray="5 3"
                  />
                )}
                <rect
                  x={midX - 48 / viewport.zoom}
                  y={midY - 22 / viewport.zoom}
                  width={96 / viewport.zoom}
                  height={18 / viewport.zoom}
                  rx={4 / viewport.zoom}
                  fill="#0f172a"
                />
                <text
                  x={midX}
                  y={midY - 9 / viewport.zoom}
                  textAnchor="middle"
                  fontSize={10 / viewport.zoom}
                  fill="#f8fafc"
                  fontFamily="JetBrains Mono"
                >
                  {label}
                </text>
              </g>
            );
          })()}

          {/* Crop Region Overlay */}
          {mode.kind === 'crop' && (() => {
            const r = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
            return (
              <rect
                data-ui-overlay="true"
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                fill="rgba(217, 119, 6, 0.12)"
                stroke="#d97706"
                strokeWidth={2 / viewport.zoom}
                strokeDasharray="6 4"
              />
            );
          })()}

          {/* Blur Region Preview */}
          {mode.kind === 'blur' && (() => {
            const r = normalizeRect(mode.startX, mode.startY, mode.currentX, mode.currentY);
            return (
              <rect
                data-ui-overlay="true"
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                fill="rgba(148, 163, 184, 0.35)"
                stroke="#475569"
                strokeWidth={1.5 / viewport.zoom}
                strokeDasharray="4 4"
              />
            );
          })()}

          {/* CAD OSnap Indicator Overlay */}
          {cadSnapOverlay && (
            <g data-ui-overlay="true" pointerEvents="none">
              <rect
                x={cadSnapOverlay.point.x - 5 / viewport.zoom}
                y={cadSnapOverlay.point.y - 5 / viewport.zoom}
                width={10 / viewport.zoom}
                height={10 / viewport.zoom}
                fill="none"
                stroke="#10b981"
                strokeWidth={2 / viewport.zoom}
              />
              <rect
                x={cadSnapOverlay.point.x + 8 / viewport.zoom}
                y={cadSnapOverlay.point.y - 18 / viewport.zoom}
                width={(cadSnapOverlay.label.length * 6.5 + 10) / viewport.zoom}
                height={16 / viewport.zoom}
                rx={3 / viewport.zoom}
                fill="#065f46"
              />
              <text
                x={cadSnapOverlay.point.x + 13 / viewport.zoom}
                y={cadSnapOverlay.point.y - 7 / viewport.zoom}
                fontSize={10 / viewport.zoom}
                fontWeight={600}
                fill="#ecfdf5"
                fontFamily="JetBrains Mono"
              >
                {cadSnapOverlay.label}
              </text>
            </g>
          )}

          {/* User Ruler Guides (Double-click guide to remove) */}
          {(canvasSettings.guidesEnabled ?? false) && (canvasSettings.guides ?? []).map((g) =>
            g.axis === 'x' ? (
              <line
                key={g.id}
                data-ui-overlay="true"
                x1={g.position}
                y1={-5000}
                x2={g.position}
                y2={5000}
                stroke="#06b6d4"
                strokeWidth={1.3 / viewport.zoom}
                strokeDasharray="6 3"
                style={{ cursor: 'ew-resize' }}
                onDoubleClick={(ev) => {
                  ev.stopPropagation();
                  onUpdateCanvasSettings?.({
                    guides: canvasSettings.guides.filter((item) => item.id !== g.id),
                  });
                }}
              />
            ) : (
              <line
                key={g.id}
                data-ui-overlay="true"
                x1={-5000}
                y1={g.position}
                x2={5000}
                y2={g.position}
                stroke="#06b6d4"
                strokeWidth={1.3 / viewport.zoom}
                strokeDasharray="6 3"
                style={{ cursor: 'ns-resize' }}
                onDoubleClick={(ev) => {
                  ev.stopPropagation();
                  onUpdateCanvasSettings?.({
                    guides: canvasSettings.guides.filter((item) => item.id !== g.id),
                  });
                }}
              />
            )
          )}

          {/* Smart Snap Guides */}
          {(canvasSettings.showSmartGuides ?? true) && snapGuides.map((g, idx) =>
            g.axis === 'x' ? (
              <line
                key={idx}
                data-ui-overlay="true"
                x1={g.position}
                y1={-5000}
                x2={g.position}
                y2={5000}
                stroke="#ec4899"
                strokeWidth={1.2 / viewport.zoom}
                strokeDasharray="4 4"
              />
            ) : (
              <line
                key={idx}
                data-ui-overlay="true"
                x1={-5000}
                y1={g.position}
                x2={5000}
                y2={g.position}
                stroke="#ec4899"
                strokeWidth={1.2 / viewport.zoom}
                strokeDasharray="4 4"
              />
            )
          )}

          {/* Interactive Object Crop Boundary + 8 Handles */}
          {cropTargetObj && cropSession && (() => {
            const { x: lx, y: ly, width: lw, height: lh } = cropSession.localRect;
            const w = cropTargetObj.width;
            const h = cropTargetObj.height;
            const invZ = 1 / viewport.zoom;
            const hs = 10 * invZ;
            const handles: { id: CropHandleId; x: number; y: number; cur: string }[] = [
              { id: 'nw', x: lx, y: ly, cur: 'nwse-resize' },
              { id: 'n', x: lx + lw / 2, y: ly, cur: 'ns-resize' },
              { id: 'ne', x: lx + lw, y: ly, cur: 'nesw-resize' },
              { id: 'e', x: lx + lw, y: ly + lh / 2, cur: 'ew-resize' },
              { id: 'se', x: lx + lw, y: ly + lh, cur: 'nwse-resize' },
              { id: 's', x: lx + lw / 2, y: ly + lh, cur: 'ns-resize' },
              { id: 'sw', x: lx, y: ly + lh, cur: 'nesw-resize' },
              { id: 'w', x: lx, y: ly + lh / 2, cur: 'ew-resize' },
            ];

            return (
              <g
                data-ui-overlay="true"
                data-testid="uds-crop-overlay"
                transform={`translate(${cropTargetObj.x}, ${cropTargetObj.y}) rotate(${cropTargetObj.rotation}, ${w / 2}, ${h / 2})`}
              >
                {/* Dimmed excluded areas outside crop selection */}
                <path
                  d={`M 0 0 H ${w} V ${h} H 0 Z M ${lx} ${ly} H ${lx + lw} V ${ly + lh} H ${lx} Z`}
                  fill="rgba(15, 23, 42, 0.58)"
                  fillRule="evenodd"
                  pointerEvents="none"
                />
                {/* Rule-of-thirds composition guides */}
                <line x1={lx + lw / 3} y1={ly} x2={lx + lw / 3} y2={ly + lh} stroke="rgba(255,255,255,0.55)" strokeWidth={1 * invZ} pointerEvents="none" />
                <line x1={lx + (lw * 2) / 3} y1={ly} x2={lx + (lw * 2) / 3} y2={ly + lh} stroke="rgba(255,255,255,0.55)" strokeWidth={1 * invZ} pointerEvents="none" />
                <line x1={lx} y1={ly + lh / 3} x2={lx + lw} y2={ly + lh / 3} stroke="rgba(255,255,255,0.55)" strokeWidth={1 * invZ} pointerEvents="none" />
                <line x1={lx} y1={ly + (lh * 2) / 3} x2={lx + lw} y2={ly + (lh * 2) / 3} stroke="rgba(255,255,255,0.55)" strokeWidth={1 * invZ} pointerEvents="none" />

                {/* Draggable crop interior */}
                <rect
                  data-testid="uds-crop-rect"
                  x={lx}
                  y={ly}
                  width={lw}
                  height={lh}
                  fill="rgba(255,255,255,0.01)"
                  stroke="#f59e0b"
                  strokeWidth={2 * invZ}
                  style={{ cursor: 'move' }}
                  onPointerDown={(ev) => {
                    if (ev.button === 2) return;
                    ev.stopPropagation();
                    try {
                      containerRef.current?.setPointerCapture(ev.pointerId);
                    } catch {
                      // ignore
                    }
                    const wPt = screenToWorld(ev.clientX, ev.clientY);
                    const localPt = worldToObjectLocal(wPt, cropTargetObj);
                    setMode({
                      kind: 'cropMove',
                      startLocalX: localPt.x,
                      startLocalY: localPt.y,
                      initialRect: { ...cropSession.localRect },
                      targetObj: cropTargetObj,
                    });
                  }}
                />

                {/* 8 Draggable Crop Handles */}
                {handles.map((hItem) => (
                  <rect
                    key={hItem.id}
                    data-crop-handle={hItem.id}
                    x={hItem.x - hs / 2}
                    y={hItem.y - hs / 2}
                    width={hs}
                    height={hs}
                    rx={2 * invZ}
                    fill="#ffffff"
                    stroke="#d97706"
                    strokeWidth={2 * invZ}
                    style={{ cursor: hItem.cur }}
                    onPointerDown={(ev) => {
                      if (ev.button === 2) return;
                      ev.stopPropagation();
                      try {
                        containerRef.current?.setPointerCapture(ev.pointerId);
                      } catch {
                        // ignore
                      }
                      const wPt = screenToWorld(ev.clientX, ev.clientY);
                      const localPt = worldToObjectLocal(wPt, cropTargetObj);
                      setMode({
                        kind: 'cropResize',
                        handle: hItem.id,
                        startLocalX: localPt.x,
                        startLocalY: localPt.y,
                        initialRect: { ...cropSession.localRect },
                        targetObj: cropTargetObj,
                        aspect: cropSession.aspect,
                      });
                    }}
                  />
                ))}
              </g>
            );
          })()}

          {/* Vector Node Anchor + Bezier Handle Editing */}
          {VECTOR_NODE_TOOLS.has(activeTool) && singleSelected && !singleSelected.locked && singleSelected.points && singleSelected.points.length > 0 && (() => {
            const pts = singleSelected.points;
            const invZ = 1 / viewport.zoom;
            return (
              <g data-ui-overlay="true">
                {pts.map((pt, idx) => {
                  const wx = singleSelected.x + pt.x;
                  const wy = singleSelected.y + pt.y;
                  const nextPt = pts[(idx + 1) % pts.length];
                  const showMid = activeTool === 'addAnchor' && (singleSelected.closed || idx < pts.length - 1);
                  const mx = singleSelected.x + (pt.x + nextPt.x) / 2;
                  const my = singleSelected.y + (pt.y + nextPt.y) / 2;
                  const hasIn = pt.handleIn && (Math.abs(pt.handleIn.x) > 0.2 || Math.abs(pt.handleIn.y) > 0.2);
                  const hasOut = pt.handleOut && (Math.abs(pt.handleOut.x) > 0.2 || Math.abs(pt.handleOut.y) > 0.2);
                  return (
                    <React.Fragment key={idx}>
                      {hasIn && pt.handleIn && (
                        <>
                          <line
                            x1={wx}
                            y1={wy}
                            x2={wx + pt.handleIn.x}
                            y2={wy + pt.handleIn.y}
                            stroke="#7c3aed"
                            strokeWidth={1.1 * invZ}
                          />
                          <circle
                            cx={wx + pt.handleIn.x}
                            cy={wy + pt.handleIn.y}
                            r={3.8 * invZ}
                            fill="#ede9fe"
                            stroke="#7c3aed"
                            strokeWidth={1.4 * invZ}
                            style={{ cursor: 'grab' }}
                            onPointerDown={(ev) => {
                              ev.stopPropagation();
                              setMode({
                                kind: 'moveHandle',
                                objId: singleSelected.id,
                                pointIndex: idx,
                                handleKind: 'in',
                                initialObj: JSON.parse(JSON.stringify(singleSelected)),
                              });
                            }}
                          />
                        </>
                      )}
                      {hasOut && pt.handleOut && (
                        <>
                          <line
                            x1={wx}
                            y1={wy}
                            x2={wx + pt.handleOut.x}
                            y2={wy + pt.handleOut.y}
                            stroke="#7c3aed"
                            strokeWidth={1.1 * invZ}
                          />
                          <circle
                            cx={wx + pt.handleOut.x}
                            cy={wy + pt.handleOut.y}
                            r={3.8 * invZ}
                            fill="#ede9fe"
                            stroke="#7c3aed"
                            strokeWidth={1.4 * invZ}
                            style={{ cursor: 'grab' }}
                            onPointerDown={(ev) => {
                              ev.stopPropagation();
                              setMode({
                                kind: 'moveHandle',
                                objId: singleSelected.id,
                                pointIndex: idx,
                                handleKind: 'out',
                                initialObj: JSON.parse(JSON.stringify(singleSelected)),
                              });
                            }}
                          />
                        </>
                      )}
                      {showMid && (
                        <rect
                          x={mx - 4 * invZ}
                          y={my - 4 * invZ}
                          width={8 * invZ}
                          height={8 * invZ}
                          rx={1.5 * invZ}
                          fill="#fef08a"
                          stroke="#ca8a04"
                          strokeWidth={1.4 * invZ}
                          style={{ cursor: 'cell' }}
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            const added = addAnchorPoint(singleSelected, idx, {
                              x: (pt.x + nextPt.x) / 2,
                              y: (pt.y + nextPt.y) / 2,
                            });
                            onCommitObjects(objects.map((o) => (o.id === singleSelected.id ? added : o)));
                          }}
                        />
                      )}
                      <circle
                        data-testid={`uds-node-handle-${idx}`}
                        cx={wx}
                        cy={wy}
                        r={5 * invZ}
                        fill={activeTool === 'removeAnchor' ? '#fecaca' : '#ffffff'}
                        stroke={activeTool === 'removeAnchor' ? '#dc2626' : '#2563eb'}
                        strokeWidth={1.8 * invZ}
                        style={{ cursor: activeTool === 'editPath' ? 'grab' : 'pointer' }}
                        onPointerDown={(ev) => {
                          ev.stopPropagation();
                          if (activeTool === 'removeAnchor') {
                            const nextObj = removeAnchorPoint(singleSelected, idx);
                            onCommitObjects(objects.map((o) => (o.id === singleSelected.id ? nextObj : o)));
                            return;
                          }
                          if (activeTool === 'convertAnchor') {
                            const nextObj = ev.altKey
                              ? breakAnchorHandles(singleSelected, idx)
                              : toggleAnchorSmooth(singleSelected, idx);
                            onCommitObjects(objects.map((o) => (o.id === singleSelected.id ? nextObj : o)));
                            return;
                          }
                          setMode({
                            kind: 'moveAnchor',
                            objId: singleSelected.id,
                            pointIndex: idx,
                            initialObj: JSON.parse(JSON.stringify(singleSelected)),
                          });
                        }}
                        onDoubleClick={(ev) => {
                          ev.stopPropagation();
                          const nextObj = toggleAnchorSmooth(singleSelected, idx);
                          onCommitObjects(objects.map((o) => (o.id === singleSelected.id ? nextObj : o)));
                        }}
                      />
                    </React.Fragment>
                  );
                })}
              </g>
            );
          })()}

          {/* Selection Bounding Box + 8 Resize Handles + Rotate Handle */}
          {selectionBounds &&
            (activeTool === 'select' ||
              activeTool === 'rectSelect' ||
              activeTool === 'ellipseSelect' ||
              activeTool === 'lasso' ||
              activeTool === 'magicSelect') &&
            !cropSession &&
            (canvasSettings.showSelectionBoundaries ?? true) && (
            <g data-ui-overlay="true">
              <rect
                x={selectionBounds.x}
                y={selectionBounds.y}
                width={selectionBounds.width}
                height={selectionBounds.height}
                fill="none"
                stroke="#2563eb"
                strokeWidth={1.5 / viewport.zoom}
                pointerEvents="none"
              />
              {singleSelected && singleSelected.kind !== 'connector' && !singleSelected.locked && (
                <>
                  {/* Rotate stem & knob */}
                  <line
                    x1={selectionBounds.x + selectionBounds.width / 2}
                    y1={selectionBounds.y}
                    x2={selectionBounds.x + selectionBounds.width / 2}
                    y2={selectionBounds.y - 24 / viewport.zoom}
                    stroke="#2563eb"
                    strokeWidth={1.4 / viewport.zoom}
                  />
                  <circle
                    cx={selectionBounds.x + selectionBounds.width / 2}
                    cy={selectionBounds.y - 24 / viewport.zoom}
                    r={5.5 / viewport.zoom}
                    fill="#ffffff"
                    stroke="#2563eb"
                    strokeWidth={1.8 / viewport.zoom}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(ev) => {
                      ev.stopPropagation();
                      const wPt = screenToWorld(ev.clientX, ev.clientY);
                      const cx = singleSelected.x + singleSelected.width / 2;
                      const cy = singleSelected.y + singleSelected.height / 2;
                      const startAngle = (Math.atan2(wPt.y - cy, wPt.x - cx) * 180) / Math.PI;
                      setMode({
                        kind: 'rotate',
                        cx,
                        cy,
                        startAngle,
                        initialRot: singleSelected.rotation,
                        objId: singleSelected.id,
                      });
                    }}
                  />
                  {/* 8 Resize Handles */}
                  {[
                    { id: 'nw', x: selectionBounds.x, y: selectionBounds.y, cur: 'nwse-resize' },
                    { id: 'n', x: selectionBounds.x + selectionBounds.width / 2, y: selectionBounds.y, cur: 'ns-resize' },
                    { id: 'ne', x: selectionBounds.x + selectionBounds.width, y: selectionBounds.y, cur: 'nesw-resize' },
                    { id: 'e', x: selectionBounds.x + selectionBounds.width, y: selectionBounds.y + selectionBounds.height / 2, cur: 'ew-resize' },
                    { id: 'se', x: selectionBounds.x + selectionBounds.width, y: selectionBounds.y + selectionBounds.height, cur: 'nwse-resize' },
                    { id: 's', x: selectionBounds.x + selectionBounds.width / 2, y: selectionBounds.y + selectionBounds.height, cur: 'ns-resize' },
                    { id: 'sw', x: selectionBounds.x, y: selectionBounds.y + selectionBounds.height, cur: 'nesw-resize' },
                    { id: 'w', x: selectionBounds.x, y: selectionBounds.y + selectionBounds.height / 2, cur: 'ew-resize' },
                  ].map((h) => {
                    const hs = 8 / viewport.zoom;
                    return (
                      <rect
                        key={h.id}
                        x={h.x - hs / 2}
                        y={h.y - hs / 2}
                        width={hs}
                        height={hs}
                        rx={1.5 / viewport.zoom}
                        fill="#ffffff"
                        stroke="#2563eb"
                        strokeWidth={1.6 / viewport.zoom}
                        style={{ cursor: h.cur }}
                        onPointerDown={(ev) => {
                          ev.stopPropagation();
                          const wPt = screenToWorld(ev.clientX, ev.clientY);
                          const snappedStart = snapPoint(wPt, canvasSettings.gridSize, canvasSettings.snapToGrid);
                          setMode({
                            kind: 'resize',
                            handle: h.id,
                            startX: snappedStart.x,
                            startY: snappedStart.y,
                            initialObj: JSON.parse(JSON.stringify(singleSelected)),
                          });
                        }}
                      />
                    );
                  })}
                </>
              )}
            </g>
          )}
        </g>
      </svg>

      {/* Inline Floating Text Editor */}
      {editingObj && (
        <div
          data-text-editor="true"
          className="absolute z-40 rounded-lg border-2 border-blue-600 bg-white dark:bg-slate-900 shadow-lg p-2 min-w-[220px]"
          style={{
            left: Math.max(12, editingObj.x * viewport.zoom + viewport.panX),
            top: Math.max(12, editingObj.y * viewport.zoom + viewport.panY),
          }}
        >
          <textarea
            autoFocus
            value={editingDraft}
            onChange={(e) => setEditingDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                commitTextEdit();
              }
            }}
            rows={3}
            className="w-full text-sm bg-transparent text-slate-900 dark:text-slate-100 outline-none resize-y"
            aria-label="Edit label or text"
          />
          <div className="flex justify-end gap-1.5 mt-1.5">
            <button
              type="button"
              onClick={() => setEditingTextId(null)}
              className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={commitTextEdit}
              className="px-2.5 py-1 text-xs font-medium rounded bg-blue-600 text-white hover:bg-blue-700"
            >
              Apply
            </button>
          </div>
        </div>
      )}

      {/* Pending Symbol / Armed Shape Placement Hint */}
      {activeTool === 'symbol' && pendingSymbol && (
        <div className="absolute top-7 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-medium shadow-md pointer-events-none whitespace-nowrap">
          Click or drag on canvas to draw {pendingSymbol.name} (Esc to cancel)
        </div>
      )}
      {SHAPE_TOOLS.has(activeTool) && (
        <div className="absolute top-7 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-medium shadow-md pointer-events-none whitespace-nowrap">
          Drag on canvas to draw shape (or click to place, Esc to cancel)
        </div>
      )}
    </div>
  );
};
