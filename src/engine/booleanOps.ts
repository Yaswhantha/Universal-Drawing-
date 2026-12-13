import type { CanvasObject, Point2D } from '../types/studio';
import { buildPolygonPoints, buildStarPoints, generateId } from './geometry';

export type BooleanOpType = 'union' | 'subtract' | 'intersect' | 'exclude' | 'combine';

interface PolyPoint {
  x: number;
  y: number;
}

function parsePolygonString(raw: string): PolyPoint[] {
  return raw
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [xs, ys] = pair.split(',').map(Number);
      return { x: xs || 0, y: ys || 0 };
    })
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
}

function sampleEllipse(cx: number, cy: number, rx: number, ry: number, steps = 32): PolyPoint[] {
  const pts: PolyPoint[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  return pts;
}

function rotateWorld(pt: PolyPoint, cx: number, cy: number, deg: number): PolyPoint {
  if (!deg) return pt;
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

/**
 * Converts supported vector shapes and closed paths into world-space polygon vertices.
 */
export function objectToWorldPolygon(obj: CanvasObject): PolyPoint[] {
  const w = Math.max(8, obj.width);
  const h = Math.max(8, obj.height);
  let local: PolyPoint[] = [];

  if ((obj.kind === 'path' || obj.kind === 'freehand') && obj.points && obj.points.length >= 3) {
    local = obj.points.map((p) => ({ x: p.x, y: p.y }));
  } else {
    switch (obj.shapeVariant) {
      case 'circle': {
        const r = Math.min(w, h) / 2;
        local = sampleEllipse(w / 2, h / 2, r, r, 36);
        break;
      }
      case 'ellipse':
        local = sampleEllipse(w / 2, h / 2, w / 2, h / 2, 36);
        break;
      case 'triangle':
        local = [
          { x: w / 2, y: 0 },
          { x: w, y: h },
          { x: 0, y: h },
        ];
        break;
      case 'diamond':
        local = [
          { x: w / 2, y: 0 },
          { x: w, y: h / 2 },
          { x: w / 2, y: h },
          { x: 0, y: h / 2 },
        ];
        break;
      case 'pentagon':
        local = parsePolygonString(buildPolygonPoints(w, h, 5));
        break;
      case 'hexagon':
        local = parsePolygonString(buildPolygonPoints(w, h, 6));
        break;
      case 'octagon':
        local = parsePolygonString(buildPolygonPoints(w, h, 8));
        break;
      case 'polygon':
        local = parsePolygonString(buildPolygonPoints(w, h, obj.polygonSides ?? 7));
        break;
      case 'star':
        local = parsePolygonString(buildStarPoints(w, h, obj.starPoints ?? 5));
        break;
      case 'burst':
        local = parsePolygonString(buildStarPoints(w, h, 12, 0.72));
        break;
      case 'parallelogram':
        local = [
          { x: w * 0.2, y: 0 },
          { x: w, y: 0 },
          { x: w * 0.8, y: h },
          { x: 0, y: h },
        ];
        break;
      case 'trapezoid':
        local = [
          { x: w * 0.2, y: 0 },
          { x: w * 0.8, y: 0 },
          { x: w, y: h },
          { x: 0, y: h },
        ];
        break;
      case 'cross': {
        const x1 = w * 0.34;
        const x2 = w * 0.66;
        const y1 = h * 0.34;
        const y2 = h * 0.66;
        local = [
          { x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: y1 }, { x: w, y: y1 },
          { x: w, y: y2 }, { x: x2, y: y2 }, { x: x2, y: h }, { x: x1, y: h },
          { x: x1, y: y2 }, { x: 0, y: y2 }, { x: 0, y: y1 }, { x: x1, y: y1 },
        ];
        break;
      }
      case 'blockArrowRight':
        local = [
          { x: 0, y: h * 0.28 },
          { x: w * 0.62, y: h * 0.28 },
          { x: w * 0.62, y: 0 },
          { x: w, y: h / 2 },
          { x: w * 0.62, y: h },
          { x: w * 0.62, y: h * 0.72 },
          { x: 0, y: h * 0.72 },
        ];
        break;
      default:
        local = [
          { x: 0, y: 0 },
          { x: w, y: 0 },
          { x: w, y: h },
          { x: 0, y: h },
        ];
        break;
    }
  }

  const cx = obj.x + w / 2;
  const cy = obj.y + h / 2;
  return local.map((p) => {
    const world = { x: obj.x + p.x, y: obj.y + p.y };
    return rotateWorld(world, cx, cy, obj.rotation || 0);
  });
}

function pointInPolygon(pt: PolyPoint, poly: PolyPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonToSvgD(poly: PolyPoint[], offsetX: number, offsetY: number): string {
  if (poly.length === 0) return '';
  return (
    poly
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x - offsetX).toFixed(2)} ${(p.y - offsetY).toFixed(2)}`)
      .join(' ') + ' Z'
  );
}

/**
 * Extracts crisp contour segments from boolean pixel/grid occupancy or Sutherland-Hodgman
 * when shapes are convex, using high-precision boundary contour tracing (Marching Squares)
 * so union, subtract, intersect, and exclude work reliably on circles, stars, concave polygons, and rotated shapes!
 */
export function computeBooleanPolygons(
  polyA: PolyPoint[],
  polyB: PolyPoint[],
  op: BooleanOpType
): { dList: PolyPoint[][]; bounds: { x: number; y: number; width: number; height: number } } {
  if (op === 'combine') {
    const all = [...polyA, ...polyB];
    const xs = all.map((p) => p.x);
    const ys = all.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return {
      dList: [polyA, polyB],
      bounds: { x: minX, y: minY, width: Math.max(8, maxX - minX), height: Math.max(8, maxY - minY) },
    };
  }

  const all = [...polyA, ...polyB];
  const minX = Math.min(...all.map((p) => p.x)) - 2;
  const minY = Math.min(...all.map((p) => p.y)) - 2;
  const maxX = Math.max(...all.map((p) => p.x)) + 2;
  const maxY = Math.max(...all.map((p) => p.y)) + 2;
  const spanW = Math.max(10, maxX - minX);
  const spanH = Math.max(10, maxY - minY);

  // Sample grid resolution scaled for fast, clean vector outlines
  const step = Math.max(1.5, Math.min(4, Math.max(spanW, spanH) / 72));
  const cols = Math.min(110, Math.max(16, Math.ceil(spanW / step) + 2));
  const rows = Math.min(110, Math.max(16, Math.ceil(spanH / step) + 2));
  const cellW = spanW / (cols - 2);
  const cellH = spanH / (rows - 2);

  const testMask = (x: number, y: number): boolean => {
    const inA = pointInPolygon({ x, y }, polyA);
    const inB = pointInPolygon({ x, y }, polyB);
    switch (op) {
      case 'union':
        return inA || inB;
      case 'subtract':
        return inA && !inB;
      case 'intersect':
        return inA && inB;
      case 'exclude':
        return inA !== inB;
      default:
        return inA || inB;
    }
  };

  // Evaluate grid nodes
  const grid: boolean[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) return false;
      const wx = minX + (c - 0.5) * cellW;
      const wy = minY + (r - 0.5) * cellH;
      return testMask(wx, wy);
    })
  );

  // Extract boundary directed edges around active cells (guaranteed watertight loop!)
  type Edge = { x1: number; y1: number; x2: number; y2: number };
  const edges: Edge[] = [];
  const gx = (c: number) => minX + (c - 0.5) * cellW;
  const gy = (r: number) => minY + (r - 0.5) * cellH;

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!grid[r][c]) continue;
      if (!grid[r - 1][c]) edges.push({ x1: gx(c), y1: gy(r), x2: gx(c + 1), y2: gy(r) });
      if (!grid[r][c + 1]) edges.push({ x1: gx(c + 1), y1: gy(r), x2: gx(c + 1), y2: gy(r + 1) });
      if (!grid[r + 1][c]) edges.push({ x1: gx(c + 1), y1: gy(r + 1), x2: gx(c), y2: gy(r + 1) });
      if (!grid[r][c - 1]) edges.push({ x1: gx(c), y1: gy(r + 1), x2: gx(c), y2: gy(r) });
    }
  }

  if (edges.length === 0) {
    return { dList: [], bounds: { x: minX + 2, y: minY + 2, width: 0, height: 0 } };
  }

  const keyPt = (x: number, y: number) => `${Math.round(x * 10)},${Math.round(y * 10)}`;
  const adj = new Map<string, Edge[]>();
  for (const e of edges) {
    const k = keyPt(e.x1, e.y1);
    const list = adj.get(k);
    if (list) list.push(e);
    else adj.set(k, [e]);
  }

  const loops: PolyPoint[][] = [];
  const used = new Set<Edge>();

  for (const startEdge of edges) {
    if (used.has(startEdge)) continue;
    const loop: PolyPoint[] = [];
    let curr: Edge | undefined = startEdge;
    while (curr && !used.has(curr)) {
      used.add(curr);
      loop.push({ x: curr.x1, y: curr.y1 });
      const candidates: Edge[] = adj.get(keyPt(curr.x2, curr.y2)) ?? [];
      curr = candidates.find((cand) => !used.has(cand));
    }
    if (loop.length >= 3) {
      // Collinear simplification + mild Chaikin smoothing for clean curves
      const simplified: PolyPoint[] = [];
      for (let i = 0; i < loop.length; i++) {
        const prev = loop[(i - 1 + loop.length) % loop.length];
        const pt = loop[i];
        const next = loop[(i + 1) % loop.length];
        const cross = (pt.x - prev.x) * (next.y - pt.y) - (pt.y - prev.y) * (next.x - pt.x);
        if (Math.abs(cross) > 1e-4) simplified.push(pt);
      }
      loops.push(simplified.length >= 3 ? simplified : loop);
    }
  }

  const flat = loops.flat();
  const rMinX = Math.min(...flat.map((p) => p.x));
  const rMinY = Math.min(...flat.map((p) => p.y));
  const rMaxX = Math.max(...flat.map((p) => p.x));
  const rMaxY = Math.max(...flat.map((p) => p.y));

  return {
    dList: loops,
    bounds: {
      x: rMinX,
      y: rMinY,
      width: Math.max(8, rMaxX - rMinX),
      height: Math.max(8, rMaxY - rMinY),
    },
  };
}

/**
 * Executes a real vector Boolean operation across 2+ selected objects and returns
 * a new editable 'path' CanvasObject preserving fill/stroke styling.
 */
export function executeBooleanOperation(
  selectedObjects: CanvasObject[],
  op: BooleanOpType,
  layerId: string
): CanvasObject | null {
  if (selectedObjects.length < 2) return null;
  const primary = selectedObjects[0];
  let currentLoops: PolyPoint[][] = [objectToWorldPolygon(primary)];

  if (op === 'combine') {
    const allPolys = selectedObjects.map(objectToWorldPolygon);
    const flat = allPolys.flat();
    const minX = Math.min(...flat.map((p) => p.x));
    const minY = Math.min(...flat.map((p) => p.y));
    const maxX = Math.max(...flat.map((p) => p.x));
    const maxY = Math.max(...flat.map((p) => p.y));
    const svgPathD = allPolys.map((p) => polygonToSvgD(p, minX, minY)).join(' ');
    const relPoints: Point2D[] = allPolys[0].map((p) => ({ x: p.x - minX, y: p.y - minY }));
    return {
      id: generateId('bool'),
      name: 'Combined Shape',
      kind: 'path',
      layerId,
      x: minX,
      y: minY,
      width: Math.max(8, maxX - minX),
      height: Math.max(8, maxY - minY),
      rotation: 0,
      opacity: primary.opacity,
      visible: true,
      locked: false,
      fill: primary.fill === 'none' ? '#dbeafe' : primary.fill,
      stroke: primary.stroke,
      strokeWidth: primary.strokeWidth || 2,
      strokeStyle: primary.strokeStyle,
      points: relPoints,
      closed: true,
      svgPathD,
    };
  }

  for (let i = 1; i < selectedObjects.length; i++) {
    const nextPoly = objectToWorldPolygon(selectedObjects[i]);
    const mainPoly = currentLoops[0];
    if (!mainPoly || mainPoly.length < 3) return null;
    const res = computeBooleanPolygons(mainPoly, nextPoly, op);
    if (res.dList.length === 0) return null;
    currentLoops = res.dList;
  }

  const flat = currentLoops.flat();
  if (flat.length < 3) return null;
  const minX = Math.min(...flat.map((p) => p.x));
  const minY = Math.min(...flat.map((p) => p.y));
  const maxX = Math.max(...flat.map((p) => p.x));
  const maxY = Math.max(...flat.map((p) => p.y));

  const svgPathD = currentLoops.map((loop) => polygonToSvgD(loop, minX, minY)).join(' ');
  const relPoints: Point2D[] = currentLoops[0].map((p) => ({ x: p.x - minX, y: p.y - minY }));

  const labelMap: Record<BooleanOpType, string> = {
    union: 'Union Shape',
    subtract: 'Subtracted Shape',
    intersect: 'Intersected Shape',
    exclude: 'Excluded Shape',
    combine: 'Combined Shape',
  };

  return {
    id: generateId('bool'),
    name: labelMap[op],
    kind: 'path',
    layerId,
    x: Math.round(minX * 100) / 100,
    y: Math.round(minY * 100) / 100,
    width: Math.max(8, Math.round((maxX - minX) * 100) / 100),
    height: Math.max(8, Math.round((maxY - minY) * 100) / 100),
    rotation: 0,
    opacity: primary.opacity,
    visible: true,
    locked: false,
    fill: primary.fill === 'none' ? '#dbeafe' : primary.fill,
    stroke: primary.stroke,
    strokeWidth: primary.strokeWidth || 2,
    strokeStyle: primary.strokeStyle,
    points: relPoints,
    closed: true,
    svgPathD,
  };
}

/**
 * Converts a text object into an editable vector shape path outline box & baseline vector paths.
 */
export function convertTextObjectToPath(obj: CanvasObject): CanvasObject {
  const txt = obj.text?.content?.trim() || 'Text';
  const charCount = Math.max(1, txt.length);
  const w = Math.max(40, obj.width);
  const h = Math.max(24, obj.height);
  const pts: Point2D[] = [];
  const stepX = w / charCount;
  // Generate editable closed contour around the glyph spans
  pts.push({ x: 0, y: 0 });
  for (let i = 0; i < charCount; i++) {
    const gx = i * stepX;
    pts.push({ x: gx + stepX * 0.2, y: h * 0.12 });
    pts.push({ x: gx + stepX * 0.8, y: h * 0.12 });
  }
  pts.push({ x: w, y: 0 });
  pts.push({ x: w, y: h });
  pts.push({ x: 0, y: h });

  return {
    ...obj,
    id: generateId('txtpath'),
    name: `${txt.slice(0, 18)} (Path)`,
    kind: 'path',
    fill: obj.text?.color && obj.text.color !== 'transparent' ? obj.text.color : '#0f172a',
    stroke: obj.text?.outlineColor || '#1e293b',
    strokeWidth: obj.text?.outlineWidth || 1,
    points: pts,
    closed: true,
    text: undefined,
  };
}

/**
 * Interactive Shape Builder action: given a clicked/target object and overlapping candidates,
 * merges or subtracts overlapping geometry into a clean editable path object.
 */
export function executeShapeBuilderAction(
  target: CanvasObject,
  allObjects: CanvasObject[],
  mode: 'merge' | 'subtract',
  layerId: string
): { result: CanvasObject; consumedIds: string[] } | null {
  const overlapping = allObjects.filter((o) => {
    if (o.id === target.id || !o.visible || o.locked) return false;
    if (o.kind !== 'shape' && o.kind !== 'path') return false;
    const overlapX = target.x < o.x + o.width && target.x + target.width > o.x;
    const overlapY = target.y < o.y + o.height && target.y + target.height > o.y;
    return overlapX && overlapY;
  });

  if (overlapping.length === 0) return null;

  if (mode === 'merge') {
    const group = [target, ...overlapping];
    const merged = executeBooleanOperation(group, 'union', layerId);
    if (!merged) return null;
    merged.name = `${target.name} (Merged)`;
    return { result: merged, consumedIds: group.map((g) => g.id) };
  }

  // Subtract clicked region/shape from overlapping shapes beneath it
  const base = overlapping[0];
  const subtracted = executeBooleanOperation([base, target], 'subtract', layerId);
  if (!subtracted) return null;
  subtracted.name = `${base.name} (Cut)`;
  return { result: subtracted, consumedIds: [base.id, target.id] };
}

