import type {
  CanvasObject,
  ConnectionPort,
  MeasurementUnit,
  Point2D,
  SnapGuideMatch,
} from '../types/studio';

export interface RectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function generateId(prefix = 'obj'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-4);
  return `${prefix}_${time}${rand}`;
}

export function snapValue(value: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 0) return Math.round(value * 100) / 100;
  return Math.round(value / gridSize) * gridSize;
}

export function snapPoint(
  point: Point2D,
  gridSize: number,
  enabled: boolean
): Point2D {
  return {
    x: snapValue(point.x, gridSize, enabled),
    y: snapValue(point.y, gridSize, enabled),
    pressure: point.pressure,
  };
}

export function pxToUnit(
  px: number,
  unit: MeasurementUnit = 'in',
  dpi = 96
): number {
  const safeDpi = Math.max(12, dpi);
  switch (unit) {
    case 'in':
      return px / safeDpi;
    case 'ft':
      return px / (safeDpi * 12);
    case 'm':
      return (px / safeDpi) * 0.0254;
    case 'pt':
      return (px / safeDpi) * 72;
    case 'mm':
      return (px / safeDpi) * 25.4;
    case 'cm':
      return (px / safeDpi) * 2.54;
    case 'px':
    default:
      return px;
  }
}

export function unitToPx(
  value: number,
  unit: MeasurementUnit = 'in',
  dpi = 96
): number {
  const safeDpi = Math.max(12, dpi);
  switch (unit) {
    case 'in':
      return value * safeDpi;
    case 'ft':
      return value * safeDpi * 12;
    case 'm':
      return (value / 0.0254) * safeDpi;
    case 'pt':
      return (value / 72) * safeDpi;
    case 'mm':
      return (value / 25.4) * safeDpi;
    case 'cm':
      return (value / 2.54) * safeDpi;
    case 'px':
    default:
      return value;
  }
}

export function formatUnitValue(
  px: number,
  unit: MeasurementUnit = 'in',
  dpi = 96,
  precision?: number
): string {
  const val = pxToUnit(px, unit, dpi);
  if (unit === 'px') return `${Math.round(val)}`;
  if (unit === 'pt') return `${val.toFixed(precision ?? 1)}`;
  if (unit === 'mm') return `${val.toFixed(precision ?? 1)}`;
  if (unit === 'cm') return `${val.toFixed(precision ?? 2)}`;
  if (unit === 'ft') return `${val.toFixed(precision ?? 3)}`;
  if (unit === 'm') return `${val.toFixed(precision ?? 3)}`;
  return `${val.toFixed(precision ?? 2)}`;
}

export interface RulerTick {
  px: number;
  major: boolean;
  mid: boolean;
  label?: string;
}

export function getRulerTicks(
  viewStartPx: number,
  viewEndPx: number,
  zoom: number,
  unit: MeasurementUnit = 'in',
  dpi = 96,
  originPx = 0
): RulerTick[] {
  const unitPx = Math.max(0.01, unitToPx(1, unit, dpi));
  const minScreenMajorPx = 64;
  const candidateSteps =
    unit === 'in'
      ? [0.25, 0.5, 1, 2, 4, 6, 12, 24, 48, 96]
      : unit === 'ft'
      ? [0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50]
      : unit === 'm'
      ? [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10]
      : unit === 'px' || unit === 'pt'
      ? [10, 25, 50, 100, 200, 500, 1000, 2000]
      : [0.5, 1, 2, 5, 10, 20, 50, 100, 250];

  let majorStepUnits = candidateSteps[candidateSteps.length - 1];
  for (const cand of candidateSteps) {
    if (cand * unitPx * zoom >= minScreenMajorPx) {
      majorStepUnits = cand;
      break;
    }
  }

  const subdivisions = unit === 'in' || unit === 'ft' ? 8 : 5;
  const minorStepUnits = majorStepUnits / subdivisions;
  const minorStepPx = minorStepUnits * unitPx;
  if (minorStepPx * zoom < 4) {
    // Coarsen subdivisions if very zoomed out
    const coarseSub = 2;
    const stepPx = (majorStepUnits / coarseSub) * unitPx;
    const startIdx = Math.floor((viewStartPx - originPx) / stepPx);
    const endIdx = Math.ceil((viewEndPx - originPx) / stepPx);
    const out: RulerTick[] = [];
    for (let i = startIdx; i <= endIdx && out.length < 400; i++) {
      const px = originPx + i * stepPx;
      const major = i % coarseSub === 0;
      const uVal = (i * majorStepUnits) / coarseSub;
      out.push({
        px,
        major,
        mid: !major,
        label: major ? `${Number(uVal.toFixed(2))}` : undefined,
      });
    }
    return out;
  }

  const startIdx = Math.floor((viewStartPx - originPx) / minorStepPx);
  const endIdx = Math.ceil((viewEndPx - originPx) / minorStepPx);
  const ticks: RulerTick[] = [];
  for (let i = startIdx; i <= endIdx && ticks.length < 600; i++) {
    const px = originPx + i * minorStepPx;
    const mod = ((i % subdivisions) + subdivisions) % subdivisions;
    const major = mod === 0;
    const mid = subdivisions % 2 === 0 && mod === subdivisions / 2;
    const uVal = i * minorStepUnits;
    ticks.push({
      px,
      major,
      mid,
      label: major ? `${Number(uVal.toFixed(2))}` : undefined,
    });
  }
  return ticks;
}

export function getAdaptiveGridStep(baseGridSize: number, zoom: number): number {
  const base = Math.max(5, baseGridSize);
  const screenSpacing = base * zoom;
  if (screenSpacing < 8) {
    const mult = Math.pow(2, Math.ceil(Math.log2(12 / Math.max(0.5, screenSpacing))));
    return base * mult;
  }
  if (screenSpacing > 90 && base >= 10) {
    return Math.max(5, base / 2);
  }
  return base;
}

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): RectBounds {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

export function getObjectBounds(obj: CanvasObject): RectBounds {
  if (
    obj.kind === 'connector' &&
    typeof obj.startX === 'number' &&
    typeof obj.startY === 'number' &&
    typeof obj.endX === 'number' &&
    typeof obj.endY === 'number'
  ) {
    const x = Math.min(obj.startX, obj.endX);
    const y = Math.min(obj.startY, obj.endY);
    return {
      x,
      y,
      width: Math.max(8, Math.abs(obj.endX - obj.startX)),
      height: Math.max(8, Math.abs(obj.endY - obj.startY)),
    };
  }
  return {
    x: obj.x,
    y: obj.y,
    width: Math.max(4, obj.width),
    height: Math.max(4, obj.height),
  };
}

export function getSelectionBounds(objects: CanvasObject[]): RectBounds | null {
  if (objects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const obj of objects) {
    const b = getObjectBounds(obj);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function rectsIntersect(a: RectBounds, b: RectBounds): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function rotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angleDeg: number
): Point2D {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function worldToObjectLocal(pt: Point2D, obj: CanvasObject): Point2D {
  const cx = obj.x + obj.width / 2;
  const cy = obj.y + obj.height / 2;
  const unrotated = obj.rotation ? rotatePoint(pt.x, pt.y, cx, cy, -obj.rotation) : pt;
  return {
    x: unrotated.x - obj.x,
    y: unrotated.y - obj.y,
  };
}

export function objectLocalToWorld(pt: Point2D, obj: CanvasObject): Point2D {
  const wx = obj.x + pt.x;
  const wy = obj.y + pt.y;
  if (!obj.rotation) return { x: wx, y: wy };
  const cx = obj.x + obj.width / 2;
  const cy = obj.y + obj.height / 2;
  return rotatePoint(wx, wy, cx, cy, obj.rotation);
}

export function scaleSvgPathD(d: string, sx: number, sy: number): string {
  if (!d || (Math.abs(sx - 1) < 1e-6 && Math.abs(sy - 1) < 1e-6)) return d;
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return d;
  const out: string[] = [];
  let cmd = '';
  let argIdx = 0;
  const fmt = (n: number) => Number(n.toFixed(2)).toString();

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      argIdx = 0;
      out.push(tok);
      continue;
    }
    const num = Number.parseFloat(tok);
    if (Number.isNaN(num)) {
      out.push(tok);
      continue;
    }
    const upper = cmd.toUpperCase();
    if (upper === 'H') {
      out.push(fmt(num * sx));
    } else if (upper === 'V') {
      out.push(fmt(num * sy));
    } else if (upper === 'A') {
      const mod = argIdx % 7;
      if (mod === 0) out.push(fmt(Math.abs(num * sx)));
      else if (mod === 1) out.push(fmt(Math.abs(num * sy)));
      else if (mod === 2 || mod === 3 || mod === 4) out.push(tok);
      else if (mod === 5) out.push(fmt(num * sx));
      else out.push(fmt(num * sy));
    } else {
      out.push(fmt(num * (argIdx % 2 === 0 ? sx : sy)));
    }
    argIdx++;
  }
  return out.join(' ');
}

export function scalePathObjectToSize(
  obj: CanvasObject,
  nextWidth: number,
  nextHeight: number
): Partial<CanvasObject> {
  const safeW = Math.max(4, nextWidth);
  const safeH = Math.max(4, nextHeight);
  const oldW = Math.max(4, obj.width);
  const oldH = Math.max(4, obj.height);
  const sx = safeW / oldW;
  const sy = safeH / oldH;

  const patch: Partial<CanvasObject> = {
    width: safeW,
    height: safeH,
  };

  if (obj.points && obj.points.length > 0 && (Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6)) {
    patch.points = obj.points.map((pt) => ({
      ...pt,
      x: Math.round(pt.x * sx * 100) / 100,
      y: Math.round(pt.y * sy * 100) / 100,
      ...(pt.handleIn
        ? {
            handleIn: {
              x: Math.round(pt.handleIn.x * sx * 100) / 100,
              y: Math.round(pt.handleIn.y * sy * 100) / 100,
            },
          }
        : {}),
      ...(pt.handleOut
        ? {
            handleOut: {
              x: Math.round(pt.handleOut.x * sx * 100) / 100,
              y: Math.round(pt.handleOut.y * sy * 100) / 100,
            },
          }
        : {}),
    }));
  }

  if (obj.svgPathD && (Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6)) {
    patch.svgPathD = scaleSvgPathD(obj.svgPathD, sx, sy);
  }

  return patch;
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestObject(
  obj: CanvasObject,
  px: number,
  py: number,
  tolerance = 8
): boolean {
  if (!obj.visible) return false;
  if (
    obj.kind === 'connector' &&
    typeof obj.startX === 'number' &&
    typeof obj.startY === 'number' &&
    typeof obj.endX === 'number' &&
    typeof obj.endY === 'number'
  ) {
    const pts = computeConnectorPoints(obj);
    for (let i = 0; i < pts.length - 1; i++) {
      if (
        pointToSegmentDistance(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <=
        tolerance + obj.strokeWidth / 2
      ) {
        return true;
      }
    }
    return false;
  }

  const b = getObjectBounds(obj);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const local = obj.rotation
    ? rotatePoint(px, py, cx, cy, -obj.rotation)
    : { x: px, y: py };

  return (
    local.x >= b.x - tolerance &&
    local.x <= b.x + b.width + tolerance &&
    local.y >= b.y - tolerance &&
    local.y <= b.y + b.height + tolerance
  );
}

export function calculateSmartSnapGuides(
  movingBounds: RectBounds,
  otherObjects: CanvasObject[],
  threshold = 6
): { dx: number; dy: number; guides: SnapGuideMatch[] } {
  let bestDx = 0;
  let bestDy = 0;
  let minAbsDx = threshold + 1;
  let minAbsDy = threshold + 1;
  const guides: SnapGuideMatch[] = [];

  const mLeft = movingBounds.x;
  const mCenterX = movingBounds.x + movingBounds.width / 2;
  const mRight = movingBounds.x + movingBounds.width;
  const mTop = movingBounds.y;
  const mCenterY = movingBounds.y + movingBounds.height / 2;
  const mBottom = movingBounds.y + movingBounds.height;

  let matchedXPos: number | null = null;
  let matchedYPos: number | null = null;

  for (const obj of otherObjects) {
    if (!obj.visible) continue;
    const b = getObjectBounds(obj);
    const xTargets = [b.x, b.x + b.width / 2, b.x + b.width];
    const yTargets = [b.y, b.y + b.height / 2, b.y + b.height];

    for (const tx of xTargets) {
      for (const mx of [mLeft, mCenterX, mRight]) {
        const diff = tx - mx;
        if (Math.abs(diff) < minAbsDx) {
          minAbsDx = Math.abs(diff);
          bestDx = diff;
          matchedXPos = tx;
        }
      }
    }

    for (const ty of yTargets) {
      for (const my of [mTop, mCenterY, mBottom]) {
        const diff = ty - my;
        if (Math.abs(diff) < minAbsDy) {
          minAbsDy = Math.abs(diff);
          bestDy = diff;
          matchedYPos = ty;
        }
      }
    }
  }

  if (matchedXPos !== null && minAbsDx <= threshold) {
    guides.push({ axis: 'x', position: matchedXPos });
  } else {
    bestDx = 0;
  }

  if (matchedYPos !== null && minAbsDy <= threshold) {
    guides.push({ axis: 'y', position: matchedYPos });
  } else {
    bestDy = 0;
  }

  return { dx: bestDx, dy: bestDy, guides };
}

export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function alignObjects(
  objects: CanvasObject[],
  selectedIds: string[],
  mode: AlignMode
): CanvasObject[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (selected.length < 2) return objects;
  const bounds = getSelectionBounds(selected);
  if (!bounds) return objects;

  const updates = new Map<string, Partial<CanvasObject>>();

  for (const obj of selected) {
    const b = getObjectBounds(obj);
    let nx = obj.x;
    let ny = obj.y;

    if (mode === 'left') nx = bounds.x;
    if (mode === 'center') nx = bounds.x + (bounds.width - b.width) / 2;
    if (mode === 'right') nx = bounds.x + bounds.width - b.width;
    if (mode === 'top') ny = bounds.y;
    if (mode === 'middle') ny = bounds.y + (bounds.height - b.height) / 2;
    if (mode === 'bottom') ny = bounds.y + bounds.height - b.height;

    if (obj.kind === 'connector') {
      const dx = nx - b.x;
      const dy = ny - b.y;
      updates.set(obj.id, {
        startX: (obj.startX ?? 0) + dx,
        endX: (obj.endX ?? 0) + dx,
        startY: (obj.startY ?? 0) + dy,
        endY: (obj.endY ?? 0) + dy,
      });
    } else {
      updates.set(obj.id, { x: nx, y: ny });
    }
  }

  return objects.map((obj) => {
    const patch = updates.get(obj.id);
    return patch ? { ...obj, ...patch } : obj;
  });
}

export function distributeObjects(
  objects: CanvasObject[],
  selectedIds: string[],
  axis: 'horizontal' | 'vertical'
): CanvasObject[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (selected.length < 3) return objects;

  const sorted = [...selected].sort((a, b) => {
    const ba = getObjectBounds(a);
    const bb = getObjectBounds(b);
    return axis === 'horizontal' ? ba.x - bb.x : ba.y - bb.y;
  });

  const first = getObjectBounds(sorted[0]);
  const last = getObjectBounds(sorted[sorted.length - 1]);

  const totalSize = sorted.reduce((acc, o) => {
    const b = getObjectBounds(o);
    return acc + (axis === 'horizontal' ? b.width : b.height);
  }, 0);

  const totalSpan =
    axis === 'horizontal'
      ? last.x + last.width - first.x
      : last.y + last.height - first.y;

  const gap = (totalSpan - totalSize) / (sorted.length - 1);
  let cursor = axis === 'horizontal' ? first.x : first.y;

  const updates = new Map<string, Partial<CanvasObject>>();
  for (const obj of sorted) {
    const b = getObjectBounds(obj);
    if (axis === 'horizontal') {
      updates.set(obj.id, { x: Math.round(cursor * 100) / 100 });
      cursor += b.width + gap;
    } else {
      updates.set(obj.id, { y: Math.round(cursor * 100) / 100 });
      cursor += b.height + gap;
    }
  }

  return objects.map((o) => {
    const patch = updates.get(o.id);
    return patch ? { ...o, ...patch } : o;
  });
}

export type ZOrderAction = 'forward' | 'backward' | 'front' | 'back';

export function reorderObjectZ(
  objects: CanvasObject[],
  selectedIds: string[],
  action: ZOrderAction
): CanvasObject[] {
  if (selectedIds.length === 0) return objects;
  const arr = [...objects];
  const isSel = (o: CanvasObject) => selectedIds.includes(o.id);

  if (action === 'front') {
    return [...arr.filter((o) => !isSel(o)), ...arr.filter(isSel)];
  }
  if (action === 'back') {
    return [...arr.filter(isSel), ...arr.filter((o) => !isSel(o))];
  }
  if (action === 'forward') {
    for (let i = arr.length - 2; i >= 0; i--) {
      if (isSel(arr[i]) && !isSel(arr[i + 1])) {
        [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
      }
    }
    return arr;
  }
  if (action === 'backward') {
    for (let i = 1; i < arr.length; i++) {
      if (isSel(arr[i]) && !isSel(arr[i - 1])) {
        [arr[i], arr[i - 1]] = [arr[i - 1], arr[i]];
      }
    }
    return arr;
  }
  return arr;
}

export function getPortWorldPosition(
  obj: CanvasObject,
  port: ConnectionPort
): Point2D {
  const b = getObjectBounds(obj);
  const rawX = b.x + port.rx * b.width;
  const rawY = b.y + port.ry * b.height;
  if (!obj.rotation) return { x: rawX, y: rawY };
  return rotatePoint(rawX, rawY, b.x + b.width / 2, b.y + b.height / 2, obj.rotation);
}

export function getObjectPorts(obj: CanvasObject): ConnectionPort[] {
  if (obj.ports && obj.ports.length > 0) return obj.ports;
  return [
    { id: 'n', rx: 0.5, ry: 0 },
    { id: 'e', rx: 1, ry: 0.5 },
    { id: 's', rx: 0.5, ry: 1 },
    { id: 'w', rx: 0, ry: 0.5 },
  ];
}

export function findNearestPort(
  objects: CanvasObject[],
  x: number,
  y: number,
  maxDistance = 18,
  excludeId?: string
): { objectId: string; portId: string; point: Point2D } | null {
  let best: { objectId: string; portId: string; point: Point2D } | null = null;
  let bestDist = maxDistance;

  for (const obj of objects) {
    if (!obj.visible || obj.id === excludeId || obj.kind === 'connector') continue;
    const ports = getObjectPorts(obj);
    for (const port of ports) {
      const pt = getPortWorldPosition(obj, port);
      const dist = Math.hypot(pt.x - x, pt.y - y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = { objectId: obj.id, portId: port.id, point: pt };
      }
    }
  }
  return best;
}

export function resolveConnectorEndpoints(
  conn: CanvasObject,
  allObjects: CanvasObject[]
): { start: Point2D; end: Point2D } {
  let start: Point2D = { x: conn.startX ?? conn.x, y: conn.startY ?? conn.y };
  let end: Point2D = {
    x: conn.endX ?? conn.x + conn.width,
    y: conn.endY ?? conn.y + conn.height,
  };

  if (conn.startObjectId) {
    const src = allObjects.find((o) => o.id === conn.startObjectId);
    if (src) {
      const port = getObjectPorts(src).find((p) => p.id === conn.startPortId);
      if (port) start = getPortWorldPosition(src, port);
    }
  }
  if (conn.endObjectId) {
    const dst = allObjects.find((o) => o.id === conn.endObjectId);
    if (dst) {
      const port = getObjectPorts(dst).find((p) => p.id === conn.endPortId);
      if (port) end = getPortWorldPosition(dst, port);
    }
  }

  return { start, end };
}

function isVerticalConnector(
  conn: CanvasObject,
  start: Point2D,
  end: Point2D
): boolean {
  const sp = conn.startPortId ?? '';
  const ep = conn.endPortId ?? '';
  const vPorts = new Set(['n', 's', 'top', 'bot', 'p1', 'p2']);
  const startIsTB = sp === 'n' || sp === 's' || sp === 'top' || sp === 'bot';
  const endIsTB = ep === 'n' || ep === 's' || ep === 'top' || ep === 'bot';
  if (startIsTB || endIsTB) {
    if (sp === 'e' || sp === 'w' || ep === 'e' || ep === 'w') {
      return Math.abs(end.y - start.y) > Math.abs(end.x - start.x);
    }
    return true;
  }
  if (vPorts.has(sp) && vPorts.has(ep)) {
    return Math.abs(end.y - start.y) > Math.abs(end.x - start.x) * 1.4;
  }
  return Math.abs(end.y - start.y) > Math.abs(end.x - start.x) * 1.5;
}

export function computeConnectorPoints(
  conn: CanvasObject,
  allObjects: CanvasObject[] = []
): Point2D[] {
  const { start, end } = resolveConnectorEndpoints(conn, allObjects);
  const routing = conn.routing ?? 'orthogonal';
  if (routing === 'straight' || routing === 'curved') {
    return [start, end];
  }
  if (isVerticalConnector(conn, start, end)) {
    const midY = (start.y + end.y) / 2;
    return [
      start,
      { x: start.x, y: midY },
      { x: end.x, y: midY },
      end,
    ];
  }
  const midX = (start.x + end.x) / 2;
  return [
    start,
    { x: midX, y: start.y },
    { x: midX, y: end.y },
    end,
  ];
}

export function connectorPathD(
  conn: CanvasObject,
  allObjects: CanvasObject[] = []
): string {
  const { start, end } = resolveConnectorEndpoints(conn, allObjects);
  const routing = conn.routing ?? 'orthogonal';
  if (routing === 'straight') {
    return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  }
  if (routing === 'curved') {
    const dx = Math.abs(end.x - start.x) * 0.5;
    const c1x = start.x + (end.x >= start.x ? dx : -dx);
    const c2x = end.x - (end.x >= start.x ? dx : -dx);
    return `M ${start.x} ${start.y} C ${c1x} ${start.y}, ${c2x} ${end.y}, ${end.x} ${end.y}`;
  }
  const pts = computeConnectorPoints(conn, allObjects);
  return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

export function buildPolygonPoints(
  w: number,
  h: number,
  sides = 6
): string {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
    const px = cx + rx * Math.cos(angle);
    const py = cy + ry * Math.sin(angle);
    pts.push(`${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return pts.join(' ');
}

export function buildStarPoints(
  w: number,
  h: number,
  points = 5,
  innerRatio = 0.45
): string {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const pts: string[] = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const rFactor = i % 2 === 0 ? 1 : innerRatio;
    const px = cx + rx * rFactor * Math.cos(angle);
    const py = cy + ry * rFactor * Math.sin(angle);
    pts.push(`${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return pts.join(' ');
}

export function simplifyStrokePoints(
  points: Point2D[],
  minDist = 2.2
): Point2D[] {
  if (points.length <= 2) return points;
  const out: Point2D[] = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= minDist) {
      out.push(p);
      last = p;
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function buildSmoothSvgPath(
  points: Point2D[],
  closed = false,
  offsetX = 0,
  offsetY = 0
): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x + offsetX} ${p.y + offsetY} L ${p.x + offsetX + 0.1} ${p.y + offsetY + 0.1}`;
  }
  if (points.length === 2) {
    return `M ${points[0].x + offsetX} ${points[0].y + offsetY} L ${points[1].x + offsetX} ${points[1].y + offsetY}${closed ? ' Z' : ''}`;
  }

  let d = `M ${(points[0].x + offsetX).toFixed(2)} ${(points[0].y + offsetY).toFixed(2)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2 + offsetX;
    const midY = (curr.y + next.y) / 2 + offsetY;
    d += ` Q ${(curr.x + offsetX).toFixed(2)} ${(curr.y + offsetY).toFixed(2)}, ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${(last.x + offsetX).toFixed(2)} ${(last.y + offsetY).toFixed(2)}`;
  if (closed) d += ' Z';
  return d;
}

export function normalizeFreehandPoints(
  absPoints: Point2D[]
): { x: number; y: number; width: number; height: number; points: Point2D[] } {
  if (absPoints.length === 0) {
    return { x: 0, y: 0, width: 10, height: 10, points: [] };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of absPoints) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const width = Math.max(8, maxX - minX);
  const height = Math.max(8, maxY - minY);
  const relPoints = absPoints.map((p) => ({
    x: p.x - minX,
    y: p.y - minY,
    pressure: p.pressure,
  }));
  return { x: minX, y: minY, width, height, points: relPoints };
}

export function cropObjectsToRect(
  objects: CanvasObject[],
  cropRect: RectBounds
): CanvasObject[] {
  return objects
    .filter((obj) => rectsIntersect(getObjectBounds(obj), cropRect))
    .map((obj) => {
      if (obj.kind === 'connector') {
        return {
          ...obj,
          startX: (obj.startX ?? obj.x) - cropRect.x,
          startY: (obj.startY ?? obj.y) - cropRect.y,
          endX: (obj.endX ?? obj.x + obj.width) - cropRect.x,
          endY: (obj.endY ?? obj.y + obj.height) - cropRect.y,
          x: obj.x - cropRect.x,
          y: obj.y - cropRect.y,
        };
      }
      return {
        ...obj,
        x: obj.x - cropRect.x,
        y: obj.y - cropRect.y,
      };
    });
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function byteToHex(n: number): string {
  return clampByte(n).toString(16).padStart(2, '0');
}

export function normalizeHexColor(
  color: string | undefined,
  fallback = '#000000'
): string {
  const safeFallback = /^#[0-9a-f]{6}$/i.test(fallback)
    ? fallback.toLowerCase()
    : '#000000';
  if (!color) return safeFallback;
  const trimmed = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const shortHex = trimmed.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (shortHex) {
    return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`.toLowerCase();
  }
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i
  );
  if (rgbMatch) {
    return `#${byteToHex(Number(rgbMatch[1]))}${byteToHex(Number(rgbMatch[2]))}${byteToHex(Number(rgbMatch[3]))}`;
  }
  return safeFallback;
}

export function isTransparentColor(color: string | undefined): boolean {
  if (!color) return false;
  const c = color.trim().toLowerCase();
  return (
    c === 'none' ||
    c === 'transparent' ||
    c === 'rgba(0,0,0,0)' ||
    c === 'rgba(0, 0, 0, 0)'
  );
}

export function hasObjectPatchChanges(
  objects: CanvasObject[],
  ids: string[],
  patch: Partial<CanvasObject>
): boolean {
  const idSet = new Set(ids);
  const keys = Object.keys(patch) as (keyof CanvasObject)[];
  if (idSet.size === 0 || keys.length === 0) return false;

  for (const obj of objects) {
    if (!idSet.has(obj.id)) continue;
    for (const key of keys) {
      const nextVal = patch[key];
      const prevVal = obj[key];
      if (typeof nextVal === 'object' && nextVal !== null) {
        if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) return true;
      } else if (!Object.is(prevVal, nextVal)) {
        return true;
      }
    }
  }
  return false;
}

export function pointInPolygon(px: number, py: number, polygon: Point2D[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi === 0 ? 1e-9 : yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export type AlignTarget = 'selection' | 'canvas' | 'key';

export function alignObjectsToTarget(
  objects: CanvasObject[],
  selectedIds: string[],
  mode: AlignMode,
  target: AlignTarget,
  canvasWidth = 1600,
  canvasHeight = 1000,
  keyObjectId?: string
): CanvasObject[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (selected.length === 0) return objects;
  if (target === 'selection' && selected.length < 2) return objects;

  let refBounds: RectBounds | null = null;
  if (target === 'canvas') {
    refBounds = { x: 0, y: 0, width: canvasWidth, height: canvasHeight };
  } else if (target === 'key') {
    const keyObj = selected.find((o) => o.id === keyObjectId) ?? selected[0];
    refBounds = getObjectBounds(keyObj);
  } else {
    refBounds = getSelectionBounds(selected);
  }
  if (!refBounds) return objects;

  const updates = new Map<string, Partial<CanvasObject>>();
  for (const obj of selected) {
    if (target === 'key' && obj.id === (keyObjectId ?? selected[0].id)) continue;
    const b = getObjectBounds(obj);
    let nx = obj.x;
    let ny = obj.y;
    if (mode === 'left') nx = refBounds.x;
    if (mode === 'center') nx = refBounds.x + (refBounds.width - b.width) / 2;
    if (mode === 'right') nx = refBounds.x + refBounds.width - b.width;
    if (mode === 'top') ny = refBounds.y;
    if (mode === 'middle') ny = refBounds.y + (refBounds.height - b.height) / 2;
    if (mode === 'bottom') ny = refBounds.y + refBounds.height - b.height;

    if (obj.kind === 'connector') {
      const dx = nx - b.x;
      const dy = ny - b.y;
      updates.set(obj.id, {
        startX: (obj.startX ?? 0) + dx,
        endX: (obj.endX ?? 0) + dx,
        startY: (obj.startY ?? 0) + dy,
        endY: (obj.endY ?? 0) + dy,
      });
    } else {
      updates.set(obj.id, { x: nx, y: ny });
    }
  }

  return objects.map((obj) => {
    const patch = updates.get(obj.id);
    return patch ? { ...obj, ...patch } : obj;
  });
}

export function matchObjectSizes(
  objects: CanvasObject[],
  selectedIds: string[],
  dimension: 'width' | 'height' | 'both'
): CanvasObject[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id) && !o.locked && o.kind !== 'connector');
  if (selected.length < 2) return objects;
  const ref = selected[0];
  const refBounds = getObjectBounds(ref);
  const idSet = new Set(selected.slice(1).map((o) => o.id));
  return objects.map((obj) => {
    if (!idSet.has(obj.id)) return obj;
    const nextW = dimension === 'width' || dimension === 'both' ? refBounds.width : obj.width;
    const nextH = dimension === 'height' || dimension === 'both' ? refBounds.height : obj.height;
    return {
      ...obj,
      ...scalePathObjectToSize(obj, nextW, nextH),
    };
  });
}

export function selectSimilarObjects(
  objects: CanvasObject[],
  reference: CanvasObject
): string[] {
  return objects
    .filter((o) => {
      if (!o.visible) return false;
      if (o.kind !== reference.kind) return false;
      if (reference.shapeVariant && o.shapeVariant === reference.shapeVariant) return true;
      return (
        normalizeHexColor(o.fill, '#000000') === normalizeHexColor(reference.fill, '#000000') &&
        normalizeHexColor(o.stroke, '#000000') === normalizeHexColor(reference.stroke, '#000000')
      );
    })
    .map((o) => o.id);
}

export function autoLayoutDiagramTree(
  objects: CanvasObject[],
  selectedIds: string[],
  layout: 'grid' | 'row' | 'column' = 'grid'
): CanvasObject[] {
  const target =
    selectedIds.length >= 2
      ? objects.filter((o) => selectedIds.includes(o.id) && !o.locked && o.kind !== 'connector')
      : objects.filter((o) => !o.locked && o.kind !== 'connector');
  if (target.length < 2) return objects;

  const startX = Math.min(...target.map((o) => o.x));
  const startY = Math.min(...target.map((o) => o.y));
  const cols = layout === 'row' ? target.length : layout === 'column' ? 1 : Math.ceil(Math.sqrt(target.length));
  const gapX = 48;
  const gapY = 48;
  const maxW = Math.max(120, ...target.map((o) => o.width));
  const maxH = Math.max(64, ...target.map((o) => o.height));

  const posMap = new Map<string, { x: number; y: number }>();
  target.forEach((o, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    posMap.set(o.id, {
      x: Math.round(startX + col * (maxW + gapX)),
      y: Math.round(startY + row * (maxH + gapY)),
    });
  });

  return objects.map((o) => {
    const p = posMap.get(o.id);
    return p ? { ...o, x: p.x, y: p.y } : o;
  });
}
