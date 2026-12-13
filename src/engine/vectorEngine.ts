import type { AnchorNodeType, CanvasObject, Point2D, SymbolDefinition } from '../types/studio';
import {
  buildSmoothSvgPath,
  generateId,
  getObjectBounds,
  objectLocalToWorld,
  worldToObjectLocal,
} from './geometry';

/**
 * NOTE ON BEZIER HANDLES:
 * `pt.handleIn` and `pt.handleOut` are stored as offset deltas relative to `(pt.x, pt.y)`.
 * Control point coordinates in the same local space are `(pt.x + handle.x, pt.y + handle.y)`.
 */

export function pointsToSvgPathD(
  points: Point2D[],
  closed = false,
  smoothBezier = false
): string {
  if (!points || points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  }

  const hasExplicitBezier = points.some(
    (p) =>
      (p.handleIn && (Math.abs(p.handleIn.x) > 0.01 || Math.abs(p.handleIn.y) > 0.01)) ||
      (p.handleOut && (Math.abs(p.handleOut.x) > 0.01 || Math.abs(p.handleOut.y) > 0.01))
  );

  if (!hasExplicitBezier && smoothBezier) {
    return buildSmoothSvgPath(points, closed, 0, 0);
  }

  if (!hasExplicitBezier) {
    const segs = points.map(
      (p, idx) => `${idx === 0 ? 'M' : 'L'} ${Number(p.x.toFixed(2))} ${Number(p.y.toFixed(2))}`
    );
    return segs.join(' ') + (closed ? ' Z' : '');
  }

  const parts: string[] = [`M ${Number(points[0].x.toFixed(2))} ${Number(points[0].y.toFixed(2))}`];
  const segCount = closed ? points.length : points.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const hasOut = a.handleOut && (Math.abs(a.handleOut.x) > 0.01 || Math.abs(a.handleOut.y) > 0.01);
    const hasIn = b.handleIn && (Math.abs(b.handleIn.x) > 0.01 || Math.abs(b.handleIn.y) > 0.01);

    if (hasOut || hasIn) {
      const c1x = a.x + (a.handleOut?.x ?? 0);
      const c1y = a.y + (a.handleOut?.y ?? 0);
      const c2x = b.x + (b.handleIn?.x ?? 0);
      const c2y = b.y + (b.handleIn?.y ?? 0);
      parts.push(
        `C ${Number(c1x.toFixed(2))} ${Number(c1y.toFixed(2))}, ${Number(c2x.toFixed(2))} ${Number(c2y.toFixed(2))}, ${Number(b.x.toFixed(2))} ${Number(b.y.toFixed(2))}`
      );
    } else {
      parts.push(`L ${Number(b.x.toFixed(2))} ${Number(b.y.toFixed(2))}`);
    }
  }
  if (closed) parts.push('Z');
  return parts.join(' ');
}

export function svgPathDToPoints(d: string): { points: Point2D[]; closed: boolean } {
  if (!d) return { points: [], closed: false };
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return { points: [], closed: false };

  const points: Point2D[] = [];
  let closed = false;
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let lastCmd = '';
  let lastC2x = 0;
  let lastC2y = 0;
  let i = 0;

  const nextNum = () => {
    const v = Number.parseFloat(tokens[i++] ?? '0');
    return Number.isFinite(v) ? v : 0;
  };
  const hasNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);

  while (i < tokens.length) {
    let tok = tokens[i];
    if (/^[a-zA-Z]$/.test(tok)) {
      lastCmd = tok;
      i++;
    }
    const cmd = lastCmd;
    const isRel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();

    if (upper === 'Z') {
      closed = true;
      cx = startX;
      cy = startY;
      continue;
    }

    if (upper === 'M') {
      let first = true;
      while (hasNum()) {
        const nx = nextNum() + (isRel ? cx : 0);
        const ny = nextNum() + (isRel ? cy : 0);
        cx = nx;
        cy = ny;
        if (first) {
          startX = nx;
          startY = ny;
          first = false;
          // For multi-subpath inputs, only append distinct points cleanly
          points.push({ x: nx, y: ny, nodeType: 'corner' });
        } else {
          points.push({ x: nx, y: ny, nodeType: 'corner' });
        }
      }
      continue;
    }

    if (upper === 'L') {
      while (hasNum()) {
        const nx = nextNum() + (isRel ? cx : 0);
        const ny = nextNum() + (isRel ? cy : 0);
        cx = nx;
        cy = ny;
        points.push({ x: nx, y: ny, nodeType: 'corner' });
      }
      continue;
    }

    if (upper === 'H') {
      while (hasNum()) {
        const nx = nextNum() + (isRel ? cx : 0);
        cx = nx;
        points.push({ x: cx, y: cy, nodeType: 'corner' });
      }
      continue;
    }

    if (upper === 'V') {
      while (hasNum()) {
        const ny = nextNum() + (isRel ? cy : 0);
        cy = ny;
        points.push({ x: cx, y: cy, nodeType: 'corner' });
      }
      continue;
    }

    if (upper === 'C') {
      while (hasNum()) {
        const x1 = nextNum() + (isRel ? cx : 0);
        const y1 = nextNum() + (isRel ? cy : 0);
        const x2 = nextNum() + (isRel ? cx : 0);
        const y2 = nextNum() + (isRel ? cy : 0);
        const nx = nextNum() + (isRel ? cx : 0);
        const ny = nextNum() + (isRel ? cy : 0);
        if (points.length > 0) {
          const prev = points[points.length - 1];
          prev.handleOut = { x: x1 - prev.x, y: y1 - prev.y };
        }
        points.push({
          x: nx,
          y: ny,
          smooth: true,
          nodeType: 'smooth',
          handleIn: { x: x2 - nx, y: y2 - ny },
        });
        lastC2x = x2;
        lastC2y = y2;
        cx = nx;
        cy = ny;
      }
      continue;
    }

    if (upper === 'S') {
      while (hasNum()) {
        const x1 = 2 * cx - lastC2x;
        const y1 = 2 * cy - lastC2y;
        const x2 = nextNum() + (isRel ? cx : 0);
        const y2 = nextNum() + (isRel ? cy : 0);
        const nx = nextNum() + (isRel ? cx : 0);
        const ny = nextNum() + (isRel ? cy : 0);
        if (points.length > 0) {
          const prev = points[points.length - 1];
          prev.handleOut = { x: x1 - prev.x, y: y1 - prev.y };
        }
        points.push({
          x: nx,
          y: ny,
          smooth: true,
          nodeType: 'smooth',
          handleIn: { x: x2 - nx, y: y2 - ny },
        });
        lastC2x = x2;
        lastC2y = y2;
        cx = nx;
        cy = ny;
      }
      continue;
    }

    if (upper === 'Q') {
      while (hasNum()) {
        const qx = nextNum() + (isRel ? cx : 0);
        const qy = nextNum() + (isRel ? cy : 0);
        const nx = nextNum() + (isRel ? cx : 0);
        const ny = nextNum() + (isRel ? cy : 0);
        // Convert quadratic control (qx, qy) to cubic handles
        if (points.length > 0) {
          const prev = points[points.length - 1];
          prev.handleOut = {
            x: ((2 / 3) * (qx - prev.x)),
            y: ((2 / 3) * (qy - prev.y)),
          };
        }
        points.push({
          x: nx,
          y: ny,
          smooth: true,
          nodeType: 'smooth',
          handleIn: {
            x: (2 / 3) * (qx - nx),
            y: (2 / 3) * (qy - ny),
          },
        });
        cx = nx;
        cy = ny;
      }
      continue;
    }

    if (upper === 'A') {
      while (hasNum()) {
        nextNum();
        nextNum();
        nextNum();
        nextNum();
        nextNum();
        const nx = nextNum() + (isRel ? cx : 0);
        const ny = nextNum() + (isRel ? cy : 0);
        cx = nx;
        cy = ny;
        points.push({ x: nx, y: ny, smooth: true, nodeType: 'smooth' });
      }
      continue;
    }

    // Consume unexpected token to prevent infinite loop
    i++;
  }

  // Merge closing duplicate if last point equals first point
  if (
    closed &&
    points.length >= 3 &&
    Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y) < 0.25
  ) {
    const last = points.pop()!;
    if (last.handleIn) {
      points[0].handleIn = last.handleIn;
    }
  }

  return { points, closed };
}

export function buildShapeVariantPoints(
  variant: string,
  w: number,
  h: number,
  options?: { cornerRadius?: number; polygonSides?: number; starPoints?: number }
): { points: Point2D[]; closed: boolean } {
  let pts: Point2D[] = [];
  let closed = true;

  if (variant === 'triangle') {
    pts = [
      { x: w / 2, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
  } else if (variant === 'diamond') {
    pts = [
      { x: w / 2, y: 0 },
      { x: w, y: h / 2 },
      { x: w / 2, y: h },
      { x: 0, y: h / 2 },
    ];
  } else if (variant === 'pentagon' || variant === 'hexagon' || variant === 'octagon' || variant === 'polygon') {
    const sides =
      variant === 'pentagon' ? 5 : variant === 'hexagon' ? 6 : variant === 'octagon' ? 8 : options?.polygonSides ?? 7;
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
      pts.push({
        x: Math.round((w / 2 + (w / 2) * Math.cos(angle)) * 100) / 100,
        y: Math.round((h / 2 + (h / 2) * Math.sin(angle)) * 100) / 100,
      });
    }
  } else if (variant === 'star' || variant === 'burst') {
    const count = variant === 'burst' ? 12 : options?.starPoints ?? 5;
    const inner = variant === 'burst' ? 0.72 : 0.45;
    for (let i = 0; i < count * 2; i++) {
      const angle = (i * Math.PI) / count - Math.PI / 2;
      const r = i % 2 === 0 ? 1 : inner;
      pts.push({
        x: Math.round((w / 2 + (w / 2) * r * Math.cos(angle)) * 100) / 100,
        y: Math.round((h / 2 + (h / 2) * r * Math.sin(angle)) * 100) / 100,
      });
    }
  } else if (variant === 'circle' || variant === 'ellipse') {
    // 4-point symmetric cubic Bezier circle/ellipse approximation (kappa = 0.5522847)
    const k = 0.5522847;
    const rx = w / 2;
    const ry = h / 2;
    pts = [
      {
        x: rx,
        y: 0,
        smooth: true,
        nodeType: 'symmetric',
        handleIn: { x: -rx * k, y: 0 },
        handleOut: { x: rx * k, y: 0 },
      },
      {
        x: w,
        y: ry,
        smooth: true,
        nodeType: 'symmetric',
        handleIn: { x: 0, y: -ry * k },
        handleOut: { x: 0, y: ry * k },
      },
      {
        x: rx,
        y: h,
        smooth: true,
        nodeType: 'symmetric',
        handleIn: { x: rx * k, y: 0 },
        handleOut: { x: -rx * k, y: 0 },
      },
      {
        x: 0,
        y: ry,
        smooth: true,
        nodeType: 'symmetric',
        handleIn: { x: 0, y: ry * k },
        handleOut: { x: 0, y: -ry * k },
      },
    ];
  } else if (variant === 'roundedRect' || variant === 'pill') {
    const r = variant === 'pill' ? Math.min(w, h) / 2 : Math.min(options?.cornerRadius ?? 16, w / 2, h / 2);
    const k = 0.5522847 * r;
    if (r <= 0.5) {
      pts = [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
      ];
    } else {
      pts = [
        { x: r, y: 0, handleIn: { x: -k, y: 0 }, nodeType: 'smooth', smooth: true },
        { x: w - r, y: 0, handleOut: { x: k, y: 0 }, nodeType: 'smooth', smooth: true },
        { x: w, y: r, handleIn: { x: 0, y: -k }, nodeType: 'smooth', smooth: true },
        { x: w, y: h - r, handleOut: { x: 0, y: k }, nodeType: 'smooth', smooth: true },
        { x: w - r, y: h, handleIn: { x: k, y: 0 }, nodeType: 'smooth', smooth: true },
        { x: r, y: h, handleOut: { x: -k, y: 0 }, nodeType: 'smooth', smooth: true },
        { x: 0, y: h - r, handleIn: { x: 0, y: k }, nodeType: 'smooth', smooth: true },
        { x: 0, y: r, handleOut: { x: 0, y: -k }, nodeType: 'smooth', smooth: true },
      ];
    }
  } else if (variant === 'parallelogram') {
    const skew = w * 0.18;
    pts = [
      { x: skew, y: 0 },
      { x: w, y: 0 },
      { x: w - skew, y: h },
      { x: 0, y: h },
    ];
  } else if (variant === 'trapezoid') {
    const inset = w * 0.18;
    pts = [
      { x: inset, y: 0 },
      { x: w - inset, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
  } else if (variant === 'cross') {
    const t = 0.34;
    const l = w * t;
    const r = w * (1 - t);
    const tp = h * t;
    const b = h * (1 - t);
    pts = [
      { x: l, y: 0 },
      { x: r, y: 0 },
      { x: r, y: tp },
      { x: w, y: tp },
      { x: w, y: b },
      { x: r, y: b },
      { x: r, y: h },
      { x: l, y: h },
      { x: l, y: b },
      { x: 0, y: b },
      { x: 0, y: tp },
      { x: l, y: tp },
    ];
  } else if (variant === 'blockArrowRight') {
    const shaftTop = h * 0.28;
    const shaftBot = h * 0.72;
    const headX = w * 0.62;
    pts = [
      { x: 0, y: shaftTop },
      { x: headX, y: shaftTop },
      { x: headX, y: 0 },
      { x: w, y: h / 2 },
      { x: headX, y: h },
      { x: headX, y: shaftBot },
      { x: 0, y: shaftBot },
    ];
  } else if (variant === 'badge') {
    const notch = w * 0.14;
    pts = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w - notch, y: h / 2 },
      { x: w, y: h },
      { x: 0, y: h },
      { x: notch, y: h / 2 },
    ];
  } else if (variant === 'speechBubble') {
    pts = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h * 0.78 },
      { x: w * 0.42, y: h * 0.78 },
      { x: w * 0.22, y: h },
      { x: w * 0.24, y: h * 0.78 },
      { x: 0, y: h * 0.78 },
    ];
  } else if (variant === 'heart') {
    pts = [
      {
        x: w / 2,
        y: h * 0.26,
        handleIn: { x: -w * 0.16, y: -h * 0.26 },
        handleOut: { x: w * 0.16, y: -h * 0.26 },
      },
      {
        x: w * 0.94,
        y: h * 0.34,
        smooth: true,
        nodeType: 'smooth',
        handleIn: { x: -w * 0.04, y: -h * 0.24 },
        handleOut: { x: -w * 0.04, y: h * 0.26 },
      },
      { x: w / 2, y: h },
      {
        x: w * 0.06,
        y: h * 0.34,
        smooth: true,
        nodeType: 'smooth',
        handleIn: { x: w * 0.04, y: h * 0.26 },
        handleOut: { x: w * 0.04, y: -h * 0.24 },
      },
    ];
  } else if (variant === 'cloudShape') {
    pts = [
      { x: w * 0.2, y: h * 0.85 },
      { x: w * 0.82, y: h * 0.85 },
      { x: w * 0.96, y: h * 0.62, smooth: true, nodeType: 'smooth' },
      { x: w * 0.8, y: h * 0.35, smooth: true, nodeType: 'smooth' },
      { x: w * 0.56, y: h * 0.14, smooth: true, nodeType: 'smooth' },
      { x: w * 0.28, y: h * 0.25, smooth: true, nodeType: 'smooth' },
      { x: w * 0.08, y: h * 0.52, smooth: true, nodeType: 'smooth' },
    ];
  } else if (variant === 'curvedLine') {
    pts = [
      { x: 0, y: h, handleOut: { x: w * 0.33, y: -h * 0.95 } },
      { x: w, y: h * 0.3, handleIn: { x: -w * 0.33, y: -h * 0.45 } },
    ];
    closed = false;
  } else if (variant === 'arc') {
    pts = [
      { x: 0, y: h, handleOut: { x: 0, y: -h * 0.72 } },
      { x: w / 2, y: 0, smooth: true, nodeType: 'symmetric', handleIn: { x: -w * 0.27, y: 0 }, handleOut: { x: w * 0.27, y: 0 } },
      { x: w, y: h, handleIn: { x: 0, y: -h * 0.72 } },
    ];
    closed = false;
  } else if (variant === 'line' || variant === 'arrow' || variant === 'doubleArrow') {
    pts = [
      { x: 0, y: h / 2 },
      { x: w, y: h / 2 },
    ];
    closed = false;
  } else {
    pts = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
  }

  return { points: pts, closed };
}

export function convertTextObjectToVectorPath(obj: CanvasObject): CanvasObject {
  const b = getObjectBounds(obj);
  const content = (obj.text?.content || 'TEXT').trim();
  const fontSize = obj.text?.fontSize || 24;
  const charCount = Math.max(1, content.length);
  const charW = Math.min(b.width / charCount, fontSize * 0.62);
  const glyphH = Math.min(b.height * 0.85, fontSize);
  const topY = (b.height - glyphH) / 2;
  const startX =
    obj.text?.align === 'center'
      ? Math.max(4, (b.width - charCount * charW) / 2)
      : obj.text?.align === 'right'
      ? Math.max(4, b.width - charCount * charW - 4)
      : 4;

  // Build crisp rectangular glyph-block compound SVG path so text converts cleanly into scalable vector geometry
  const glyphPaths: string[] = [];
  for (let idx = 0; idx < content.length; idx++) {
    const ch = content[idx];
    if (ch === ' ' || ch === '\n') continue;
    const gx = startX + idx * charW;
    const gw = Math.max(4, charW * 0.76);
    const gh = /[a-z]/.test(ch) ? glyphH * 0.75 : glyphH;
    const gy = topY + (glyphH - gh);
    glyphPaths.push(
      `M ${gx.toFixed(1)} ${gy.toFixed(1)} L ${(gx + gw).toFixed(1)} ${gy.toFixed(1)} L ${(gx + gw).toFixed(1)} ${(gy + gh).toFixed(1)} L ${gx.toFixed(1)} ${(gy + gh).toFixed(1)} Z`
    );
  }

  const pts: Point2D[] = [
    { x: 0, y: topY },
    { x: b.width, y: topY },
    { x: b.width, y: topY + glyphH },
    { x: 0, y: topY + glyphH },
  ];

  return {
    ...obj,
    kind: 'path',
    name: `${obj.name} (Vector Text)`,
    fill: obj.text?.color && obj.text.color !== 'none' ? obj.text.color : '#0f172a',
    stroke: obj.text?.outlineColor || 'none',
    strokeWidth: obj.text?.outlineWidth || 0,
    text: undefined,
    svgPathD: glyphPaths.length > 0 ? glyphPaths.join(' ') : undefined,
    compoundPathRule: 'nonzero',
    points: pts,
    closed: true,
  };
}

export function convertShapeToPath(obj: CanvasObject): CanvasObject {
  const b = getObjectBounds(obj);
  const w = b.width;
  const h = b.height;

  if (obj.kind === 'path' && obj.points && obj.points.length >= 2) {
    return obj;
  }

  if (obj.svgPathD) {
    const parsed = svgPathDToPoints(obj.svgPathD);
    if (parsed.points.length >= 2) {
      return {
        ...obj,
        kind: 'path',
        name: `${obj.name} (Path)`,
        shapeVariant: undefined,
        points: parsed.points,
        smoothPoints: parsed.points.map((p) => Boolean(p.smooth)),
        closed: parsed.closed,
      };
    }
  }

  if (obj.kind === 'text') {
    return convertTextObjectToVectorPath(obj);
  }

  if (obj.kind === 'shape') {
    const { points: pts, closed } = buildShapeVariantPoints(obj.shapeVariant ?? 'rect', w, h, {
      cornerRadius: obj.cornerRadius,
      polygonSides: obj.polygonSides,
      starPoints: obj.starPoints,
    });
    return {
      ...obj,
      kind: 'path',
      name: `${obj.name} (Path)`,
      shapeVariant: undefined,
      svgPathD: undefined,
      points: pts,
      smoothPoints: pts.map((p) => Boolean(p.smooth)),
      closed,
    };
  }

  if (obj.kind === 'freehand' && obj.points) {
    return {
      ...obj,
      kind: 'path',
      name: `${obj.name} (Editable Path)`,
      svgPathD: undefined,
      smoothPoints: obj.points.map((p) => Boolean(p.smooth ?? true)),
    };
  }

  return obj;
}

export function normalizePathBounds(
  obj: CanvasObject,
  absPoints: Point2D[],
  smoothFlags?: boolean[]
): CanvasObject {
  if (absPoints.length === 0) return obj;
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
  const rel: Point2D[] = absPoints.map((p, i) => ({
    ...p,
    x: Math.round((p.x - minX) * 100) / 100,
    y: Math.round((p.y - minY) * 100) / 100,
    pressure: p.pressure,
    smooth: smoothFlags ? smoothFlags[i] : p.smooth,
  }));
  return {
    ...obj,
    kind: 'path',
    svgPathD: undefined,
    x: minX,
    y: minY,
    width,
    height,
    points: rel,
    smoothPoints: rel.map((p) => Boolean(p.smooth)),
  };
}

export function moveAnchorPoint(
  obj: CanvasObject,
  pointIndex: number,
  worldX: number,
  worldY: number
): CanvasObject {
  const pathObj = obj.points && obj.points.length > 0 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pointIndex < 0 || pointIndex >= pts.length) return pathObj;

  if (pathObj.rotation) {
    const localPt = worldToObjectLocal({ x: worldX, y: worldY }, pathObj);
    const nextPts = pts.map((p, idx) => (idx === pointIndex ? { ...p, x: localPt.x, y: localPt.y } : p));
    return {
      ...pathObj,
      kind: 'path',
      svgPathD: undefined,
      points: nextPts,
    };
  }

  const abs = pts.map((p, idx) =>
    idx === pointIndex
      ? { ...p, x: worldX, y: worldY }
      : { ...p, x: pathObj.x + p.x, y: pathObj.y + p.y }
  );
  return normalizePathBounds(pathObj, abs, pathObj.smoothPoints);
}

export function moveAnchorHandle(
  obj: CanvasObject,
  pointIndex: number,
  handleKind: 'in' | 'out',
  worldX: number,
  worldY: number
): CanvasObject {
  const pathObj = obj.points && obj.points.length > 0 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pointIndex < 0 || pointIndex >= pts.length) return pathObj;

  const localPt = worldToObjectLocal({ x: worldX, y: worldY }, pathObj);
  const target = pts[pointIndex];
  const dx = Math.round((localPt.x - target.x) * 100) / 100;
  const dy = Math.round((localPt.y - target.y) * 100) / 100;
  const mode = target.nodeType ?? (target.smooth ? 'smooth' : 'corner');

  const updatedPoint: Point2D = { ...target };
  if (handleKind === 'in') {
    updatedPoint.handleIn = { x: dx, y: dy };
    if (mode === 'symmetric') {
      updatedPoint.handleOut = { x: -dx, y: -dy };
    } else if (mode === 'smooth' && target.handleOut) {
      const oppLen = Math.hypot(target.handleOut.x, target.handleOut.y);
      const curLen = Math.hypot(dx, dy);
      if (curLen > 0.01 && oppLen > 0.01) {
        updatedPoint.handleOut = {
          x: Math.round((-dx / curLen) * oppLen * 100) / 100,
          y: Math.round((-dy / curLen) * oppLen * 100) / 100,
        };
      }
    }
  } else {
    updatedPoint.handleOut = { x: dx, y: dy };
    if (mode === 'symmetric') {
      updatedPoint.handleIn = { x: -dx, y: -dy };
    } else if (mode === 'smooth' && target.handleIn) {
      const oppLen = Math.hypot(target.handleIn.x, target.handleIn.y);
      const curLen = Math.hypot(dx, dy);
      if (curLen > 0.01 && oppLen > 0.01) {
        updatedPoint.handleIn = {
          x: Math.round((-dx / curLen) * oppLen * 100) / 100,
          y: Math.round((-dy / curLen) * oppLen * 100) / 100,
        };
      }
    }
  }

  const nextPts = pts.map((p, idx) => (idx === pointIndex ? updatedPoint : p));
  return {
    ...pathObj,
    kind: 'path',
    svgPathD: undefined,
    points: nextPts,
    smoothBezier: true,
  };
}

export function addAnchorPoint(
  obj: CanvasObject,
  segmentIndex: number,
  worldPoint?: Point2D
): CanvasObject {
  const pathObj = obj.points && obj.points.length >= 2 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pts.length < 2) return pathObj;
  const i1 = ((segmentIndex % pts.length) + pts.length) % pts.length;
  const i2 = (i1 + 1) % pts.length;

  const insertedWorld = worldPoint ?? {
    x: objectLocalToWorld(
      { x: (pts[i1].x + pts[i2].x) / 2, y: (pts[i1].y + pts[i2].y) / 2 },
      pathObj
    ).x,
    y: objectLocalToWorld(
      { x: (pts[i1].x + pts[i2].x) / 2, y: (pts[i1].y + pts[i2].y) / 2 },
      pathObj
    ).y,
  };

  if (pathObj.rotation) {
    const localInserted = worldToObjectLocal(insertedWorld, pathObj);
    const nextPts = [
      ...pts.slice(0, i1 + 1),
      { x: localInserted.x, y: localInserted.y, smooth: false, nodeType: 'corner' as const },
      ...pts.slice(i1 + 1),
    ];
    return {
      ...pathObj,
      kind: 'path',
      svgPathD: undefined,
      points: nextPts,
      smoothPoints: nextPts.map((p) => Boolean(p.smooth)),
    };
  }

  const abs = pts.map((p) => ({ ...p, x: pathObj.x + p.x, y: pathObj.y + p.y }));
  const inserted: Point2D = {
    x: insertedWorld.x,
    y: insertedWorld.y,
    smooth: false,
    nodeType: 'corner',
  };
  const nextAbs = [...abs.slice(0, i1 + 1), inserted, ...abs.slice(i1 + 1)];
  const nextSmooth = [
    ...(pathObj.smoothPoints ?? abs.map((p) => Boolean(p.smooth))).slice(0, i1 + 1),
    false,
    ...(pathObj.smoothPoints ?? abs.map((p) => Boolean(p.smooth))).slice(i1 + 1),
  ];
  return normalizePathBounds(pathObj, nextAbs, nextSmooth);
}

export function removeAnchorPoint(obj: CanvasObject, pointIndex: number): CanvasObject {
  const pathObj = obj.points && obj.points.length > 0 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  const minPts = pathObj.closed ? 3 : 2;
  if (pts.length <= minPts || pointIndex < 0 || pointIndex >= pts.length) {
    return pathObj;
  }
  const abs = pts
    .filter((_, idx) => idx !== pointIndex)
    .map((p) => ({ ...p, x: pathObj.x + p.x, y: pathObj.y + p.y }));
  const nextSmooth = (pathObj.smoothPoints ?? pts.map((p) => Boolean(p.smooth))).filter(
    (_, idx) => idx !== pointIndex
  );
  return normalizePathBounds(pathObj, abs, nextSmooth);
}

export function setAnchorNodeType(
  obj: CanvasObject,
  pointIndex: number,
  nodeType: AnchorNodeType
): CanvasObject {
  const pathObj = obj.points && obj.points.length > 0 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pointIndex < 0 || pointIndex >= pts.length) return pathObj;

  const isSmooth = nodeType !== 'corner';
  const nextPoints = pts.map((p, idx) => {
    if (idx !== pointIndex) return p;
    if (!isSmooth) {
      return {
        ...p,
        smooth: false,
        nodeType: 'corner' as const,
      };
    }
    const prev = pts[(idx - 1 + pts.length) % pts.length];
    const next = pts[(idx + 1) % pts.length];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty) || 1;
    const defaultSpan = Math.min(36, Math.max(10, tLen * 0.22));
    const ux = tx / tLen;
    const uy = ty / tLen;
    return {
      ...p,
      smooth: true,
      nodeType,
      handleIn: p.handleIn ?? { x: -ux * defaultSpan, y: -uy * defaultSpan },
      handleOut: p.handleOut ?? { x: ux * defaultSpan, y: uy * defaultSpan },
    };
  });

  return {
    ...pathObj,
    kind: 'path',
    svgPathD: undefined,
    points: nextPoints,
    smoothPoints: nextPoints.map((p) => Boolean(p.smooth)),
    smoothBezier: nextPoints.some((p) => Boolean(p.smooth)),
  };
}

export function toggleAnchorSmooth(obj: CanvasObject, pointIndex: number): CanvasObject {
  const pathObj = obj.points && obj.points.length > 0 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pointIndex < 0 || pointIndex >= pts.length) return pathObj;
  const cur = pts[pointIndex];
  const nextType: AnchorNodeType = cur.smooth || cur.nodeType === 'smooth' || cur.nodeType === 'symmetric'
    ? 'corner'
    : 'smooth';
  return setAnchorNodeType(pathObj, pointIndex, nextType);
}

export function closeOrOpenPath(obj: CanvasObject, closed?: boolean): CanvasObject {
  const pathObj = obj.points && obj.points.length >= 2 ? obj : convertShapeToPath(obj);
  const nextClosed = typeof closed === 'boolean' ? closed : !pathObj.closed;
  return {
    ...pathObj,
    closed: nextClosed,
    fill: nextClosed && pathObj.fill === 'none' ? '#dbeafe' : pathObj.fill,
  };
}

export function expandStrokeToPath(obj: CanvasObject): CanvasObject {
  const pathObj = obj.points && obj.points.length >= 2 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pts.length < 2) return pathObj;

  const halfW = Math.max(2, (obj.strokeWidth || 2) / 2);
  const leftEdge: Point2D[] = [];
  const rightEdge: Point2D[] = [];

  for (let i = 0; i < pts.length; i++) {
    const prev = pathObj.closed
      ? pts[(i - 1 + pts.length) % pts.length]
      : pts[Math.max(0, i - 1)];
    const next = pathObj.closed
      ? pts[(i + 1) % pts.length]
      : pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    leftEdge.push({ x: pathObj.x + pts[i].x + nx * halfW, y: pathObj.y + pts[i].y + ny * halfW });
    rightEdge.push({ x: pathObj.x + pts[i].x - nx * halfW, y: pathObj.y + pts[i].y - ny * halfW });
  }

  const outlineAbs = [...leftEdge, ...rightEdge.reverse()];
  const normalized = normalizePathBounds(pathObj, outlineAbs, outlineAbs.map(() => false));
  return {
    ...normalized,
    name: `${obj.name} (Outlined Stroke)`,
    fill: obj.stroke && obj.stroke !== 'none' ? obj.stroke : '#0f172a',
    stroke: 'none',
    strokeWidth: 0,
    closed: true,
  };
}

export function joinPaths(a: CanvasObject, b: CanvasObject, layerId: string): CanvasObject {
  const pa = a.points && a.points.length >= 2 ? a : convertShapeToPath(a);
  const pb = b.points && b.points.length >= 2 ? b : convertShapeToPath(b);
  const absA = (pa.points ?? []).map((p) => ({ ...p, x: pa.x + p.x, y: pa.y + p.y }));
  const absB = (pb.points ?? []).map((p) => ({ ...p, x: pb.x + p.x, y: pb.y + p.y }));

  const tailA = absA[absA.length - 1];
  const headB = absB[0];
  const tailB = absB[absB.length - 1];
  const distHead = tailA && headB ? Math.hypot(tailA.x - headB.x, tailA.y - headB.y) : 0;
  const distTail = tailA && tailB ? Math.hypot(tailA.x - tailB.x, tailA.y - tailB.y) : Infinity;

  const orderedB = distTail < distHead ? reversePathDirection(absB) : absB;
  const combined = [...absA, ...orderedB];

  const base: CanvasObject = {
    ...pa,
    id: generateId('path'),
    name: 'Joined Vector Path',
    layerId,
    closed: false,
  };
  return normalizePathBounds(base, combined, combined.map((p) => Boolean(p.smooth)));
}

export function breakPathAtAnchor(obj: CanvasObject, pointIndex: number): [CanvasObject, CanvasObject] | null {
  const pathObj = obj.points && obj.points.length >= 3 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pts.length < 3 || pointIndex <= 0 || pointIndex >= pts.length - 1) {
    return null;
  }
  const abs = pts.map((p) => ({ ...p, x: pathObj.x + p.x, y: pathObj.y + p.y }));
  const firstHalf = abs.slice(0, pointIndex + 1);
  const secondHalf = abs.slice(pointIndex);

  const partA = normalizePathBounds(
    { ...pathObj, id: generateId('path'), name: `${pathObj.name} Part 1`, closed: false },
    firstHalf
  );
  const partB = normalizePathBounds(
    { ...pathObj, id: generateId('path'), name: `${pathObj.name} Part 2`, closed: false },
    secondHalf
  );
  return [partA, partB];
}

export function createCompoundPathObject(objects: CanvasObject[], layerId: string): CanvasObject | null {
  if (objects.length < 2) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const obj of objects) {
    const pObj = obj.points && obj.points.length >= 2 ? obj : convertShapeToPath(obj);
    const b = getObjectBounds(pObj);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  const localParts = objects
    .map((obj) => {
      const pObj = obj.points && obj.points.length >= 2 ? obj : convertShapeToPath(obj);
      const shifted = (pObj.points ?? []).map((pt) => ({
        ...pt,
        x: pObj.x + pt.x - minX,
        y: pObj.y + pt.y - minY,
      }));
      if (shifted.length >= 2) {
        return pointsToSvgPathD(shifted, Boolean(pObj.closed), Boolean(pObj.smoothBezier));
      }
      return '';
    })
    .filter(Boolean);

  if (localParts.length === 0) return null;
  const primary = objects[0];
  return {
    id: generateId('compound'),
    name: 'Compound Path',
    kind: 'path',
    layerId,
    x: minX,
    y: minY,
    width: Math.max(12, maxX - minX),
    height: Math.max(12, maxY - minY),
    rotation: 0,
    opacity: primary.opacity,
    visible: true,
    locked: false,
    fill: primary.fill !== 'none' ? primary.fill : '#2563eb',
    stroke: primary.stroke,
    strokeWidth: primary.strokeWidth,
    strokeStyle: primary.strokeStyle,
    svgPathD: localParts.join(' '),
    compoundPathRule: 'evenodd',
    closed: true,
  };
}

// =========================================================================
// Custom Shape Creator V2 Pure Vector Geometry Operations
// =========================================================================

export function reversePathDirection(points: Point2D[]): Point2D[] {
  return [...points].reverse().map((p) => ({
    ...p,
    handleIn: p.handleOut ? { ...p.handleOut } : undefined,
    handleOut: p.handleIn ? { ...p.handleIn } : undefined,
  }));
}

function perpDistance(pt: Point2D, lineStart: Point2D, lineEnd: Point2D): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  const t = ((pt.x - lineStart.x) * dx + (pt.y - lineStart.y) * dy) / lenSq;
  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  return Math.hypot(pt.x - projX, pt.y - projY);
}

export function simplifyVectorPath(points: Point2D[], tolerance = 4): Point2D[] {
  if (points.length <= 3) return points;
  const rdp = (pts: Point2D[], tol: number): Point2D[] => {
    if (pts.length <= 2) return pts;
    let maxDist = 0;
    let index = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = perpDistance(pts[i], pts[0], pts[pts.length - 1]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (maxDist > tol) {
      const left = rdp(pts.slice(0, index + 1), tol);
      const right = rdp(pts.slice(index), tol);
      return [...left.slice(0, -1), ...right];
    }
    return [pts[0], pts[pts.length - 1]];
  };
  return rdp(points, Math.max(0.5, tolerance));
}

export function smoothVectorPath(points: Point2D[], closed: boolean, tension = 0.25): Point2D[] {
  if (points.length < 3) return points;
  return points.map((p, i) => {
    const prev = closed ? points[(i - 1 + points.length) % points.length] : points[Math.max(0, i - 1)];
    const next = closed ? points[(i + 1) % points.length] : points[Math.min(points.length - 1, i + 1)];
    if (!closed && (i === 0 || i === points.length - 1)) {
      return { ...p, smooth: true, nodeType: 'smooth' as const, handleIn: undefined, handleOut: undefined };
    }
    const tx = (next.x - prev.x) * tension;
    const ty = (next.y - prev.y) * tension;
    return {
      ...p,
      smooth: true,
      nodeType: 'symmetric' as const,
      handleIn: { x: Math.round(-tx * 100) / 100, y: Math.round(-ty * 100) / 100 },
      handleOut: { x: Math.round(tx * 100) / 100, y: Math.round(ty * 100) / 100 },
    };
  });
}

export function computePolygonSignedArea(points: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return area / 2;
}

export function offsetPathPoints(
  points: Point2D[],
  closed: boolean,
  offsetPx: number
): Point2D[] {
  if (points.length < 2 || Math.abs(offsetPx) < 0.1) return points;
  // Ensure consistent outward orientation for closed shapes: CW screen coords => area > 0 means clockwise
  const area = closed ? computePolygonSignedArea(points) : 1;
  const sign = area >= 0 ? 1 : -1;
  const effOffset = offsetPx * sign;

  return points.map((curr, i) => {
    const hasPrev = closed || i > 0;
    const hasNext = closed || i < points.length - 1;
    const prev = points[(i - 1 + points.length) % points.length];
    const next = points[(i + 1) % points.length];

    let nx = 0;
    let ny = 0;
    let count = 0;

    if (hasPrev) {
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      // Outward normal for CW polygon in screen coords (y-down): (dy, -dx)
      nx += dy / len;
      ny += -dx / len;
      count++;
    }
    if (hasNext) {
      const dx = next.x - curr.x;
      const dy = next.y - curr.y;
      const len = Math.hypot(dx, dy) || 1;
      nx += dy / len;
      ny += -dx / len;
      count++;
    }

    if (count === 0) return curr;
    const avgLen = Math.hypot(nx, ny) || 1;
    const miterFactor = count === 2 ? Math.min(2.2, 1 / Math.max(0.45, avgLen / 2)) : 1;
    const ux = (nx / avgLen) * effOffset * miterFactor;
    const uy = (ny / avgLen) * effOffset * miterFactor;

    return {
      ...curr,
      x: Math.round((curr.x + ux) * 100) / 100,
      y: Math.round((curr.y + uy) * 100) / 100,
    };
  });
}

export function filletOrChamferPath(
  points: Point2D[],
  closed: boolean,
  radiusPx: number,
  mode: 'fillet' | 'chamfer'
): Point2D[] {
  if (points.length < 3 || radiusPx <= 0.5) return points;
  const out: Point2D[] = [];
  const count = points.length;

  for (let i = 0; i < count; i++) {
    if (!closed && (i === 0 || i === count - 1)) {
      out.push({ ...points[i] });
      continue;
    }
    const prev = points[(i - 1 + count) % count];
    const curr = points[i];
    const next = points[(i + 1) % count];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 2 || len2 < 2) {
      out.push({ ...curr });
      continue;
    }

    const trim = Math.min(radiusPx, len1 * 0.42, len2 * 0.42);
    const pStart: Point2D = {
      x: Math.round((curr.x + (v1x / len1) * trim) * 100) / 100,
      y: Math.round((curr.y + (v1y / len1) * trim) * 100) / 100,
      nodeType: mode === 'fillet' ? 'smooth' : 'corner',
      smooth: mode === 'fillet',
    };
    const pEnd: Point2D = {
      x: Math.round((curr.x + (v2x / len2) * trim) * 100) / 100,
      y: Math.round((curr.y + (v2y / len2) * trim) * 100) / 100,
      nodeType: mode === 'fillet' ? 'smooth' : 'corner',
      smooth: mode === 'fillet',
    };

    if (mode === 'fillet') {
      const k = 0.55;
      pStart.handleOut = {
        x: Math.round((curr.x - pStart.x) * k * 100) / 100,
        y: Math.round((curr.y - pStart.y) * k * 100) / 100,
      };
      pEnd.handleIn = {
        x: Math.round((curr.x - pEnd.x) * k * 100) / 100,
        y: Math.round((curr.y - pEnd.y) * k * 100) / 100,
      };
    }

    out.push(pStart, pEnd);
  }
  return out;
}

export function mirrorPathPoints(
  points: Point2D[],
  axis: 'horizontal' | 'vertical',
  boxWidth = 240,
  boxHeight = 240
): Point2D[] {
  return points.map((p) => ({
    ...p,
    x: axis === 'horizontal' ? Math.round((boxWidth - p.x) * 100) / 100 : p.x,
    y: axis === 'vertical' ? Math.round((boxHeight - p.y) * 100) / 100 : p.y,
    handleIn: p.handleIn
      ? {
          x: axis === 'horizontal' ? -p.handleIn.x : p.handleIn.x,
          y: axis === 'vertical' ? -p.handleIn.y : p.handleIn.y,
        }
      : undefined,
    handleOut: p.handleOut
      ? {
          x: axis === 'horizontal' ? -p.handleOut.x : p.handleOut.x,
          y: axis === 'vertical' ? -p.handleOut.y : p.handleOut.y,
        }
      : undefined,
  }));
}

export function exportCustomShapeToSvg(params: {
  name: string;
  points: Point2D[];
  closed: boolean;
  smoothBezier?: boolean;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  svgPathD?: string;
}): string {
  const pathD = params.svgPathD || pointsToSvgPathD(params.points, params.closed, params.smoothBezier);
  const w = Math.max(16, Math.round(params.width));
  const h = Math.max(16, Math.round(params.height));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
    `  <title>${params.name.replace(/[<>&]/g, '')}</title>`,
    `  <path d="${pathD}" fill="${params.fill}" stroke="${params.stroke}" stroke-width="${params.strokeWidth}" stroke-linejoin="round" stroke-linecap="round" />`,
    `</svg>`,
  ].join('\n');
}

export interface ImportedCustomShapeData {
  name: string;
  points: Point2D[];
  closed: boolean;
  fill: string;
  stroke: string;
  strokeWidth: number;
  svgPathD?: string;
}

export function importSvgToCustomShapeData(svgText: string, fallbackName = 'Imported Shape'): ImportedCustomShapeData | null {
  const pathMatch = svgText.match(/<path[^>]*d=["']([^"']+)["'][^>]*>/i);
  if (!pathMatch) {
    const polyMatch = svgText.match(/<polygon[^>]*points=["']([^"']+)["'][^>]*>/i);
    if (!polyMatch) return null;
    const nums = polyMatch[1].trim().split(/[\s,]+/).map(Number);
    const pts: Point2D[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      if (Number.isFinite(nums[i]) && Number.isFinite(nums[i + 1])) {
        pts.push({ x: nums[i], y: nums[i + 1], nodeType: 'corner' });
      }
    }
    if (pts.length < 2) return null;
    return { name: fallbackName, points: pts, closed: true, fill: '#dbeafe', stroke: '#2563eb', strokeWidth: 2 };
  }

  const d = pathMatch[1];
  const parsed = svgPathDToPoints(d);
  if (parsed.points.length < 2) return null;

  const tag = pathMatch[0];
  const fillMatch = tag.match(/fill=["']([^"']+)["']/i);
  const strokeMatch = tag.match(/stroke=["']([^"']+)["']/i);
  const swMatch = tag.match(/stroke-width=["']([\d.]+)["']/i);
  const titleMatch = svgText.match(/<title>([^<]+)<\/title>/i);

  // Normalize points cleanly into 240x240 pad space preserving aspect ratio
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of parsed.points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const srcW = Math.max(1, maxX - minX);
  const srcH = Math.max(1, maxY - minY);
  const scale = 180 / Math.max(srcW, srcH);
  const padX = (240 - srcW * scale) / 2;
  const padY = (240 - srcH * scale) / 2;

  const mapped: Point2D[] = parsed.points.map((p) => ({
    ...p,
    x: Math.round(((p.x - minX) * scale + padX) * 100) / 100,
    y: Math.round(((p.y - minY) * scale + padY) * 100) / 100,
    handleIn: p.handleIn
      ? { x: Math.round(p.handleIn.x * scale * 100) / 100, y: Math.round(p.handleIn.y * scale * 100) / 100 }
      : undefined,
    handleOut: p.handleOut
      ? { x: Math.round(p.handleOut.x * scale * 100) / 100, y: Math.round(p.handleOut.y * scale * 100) / 100 }
      : undefined,
  }));

  return {
    name: titleMatch?.[1]?.trim() || fallbackName,
    points: mapped,
    closed: parsed.closed,
    fill: fillMatch?.[1] || '#dbeafe',
    stroke: strokeMatch?.[1] || '#2563eb',
    strokeWidth: swMatch ? Number.parseFloat(swMatch[1]) || 2 : 2,
  };
}

export function exportCustomShapeToJson(def: SymbolDefinition): string {
  return JSON.stringify(
    {
      format: 'uds-custom-shape-v2',
      exportedAt: new Date().toISOString(),
      shape: def,
    },
    null,
    2
  );
}

export function importCustomShapeFromJson(jsonText: string): SymbolDefinition | null {
  try {
    const parsed = JSON.parse(jsonText) as { format?: string; shape?: SymbolDefinition } | SymbolDefinition;
    const candidate = 'shape' in parsed && parsed.shape ? parsed.shape : (parsed as SymbolDefinition);
    if (!candidate || !candidate.name || !candidate.customTemplate) return null;
    return {
      ...candidate,
      id: generateId('csym'),
      category: 'custom',
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

// =========================================================================
// V6.0 Vector V3 Path Tools (Break/Join Handles, Knife/Scissors, Eraser, Duplicate Along Path, Shape Builder)
// =========================================================================

export function breakAnchorHandles(obj: CanvasObject, pointIndex: number): CanvasObject;
export function breakAnchorHandles(points: Point2D[], pointIndex: number): Point2D[];
export function breakAnchorHandles(
  target: CanvasObject | Point2D[],
  pointIndex: number
): CanvasObject | Point2D[] {
  if (Array.isArray(target)) {
    return target.map((p, idx) =>
      idx === pointIndex
        ? { ...p, smooth: false, nodeType: 'corner' as const, handleIn: undefined, handleOut: undefined }
        : p
    );
  }
  const pathObj = target.points && target.points.length > 0 ? target : convertShapeToPath(target);
  const pts = pathObj.points ?? [];
  if (pointIndex < 0 || pointIndex >= pts.length) return pathObj;
  const nextPoints = pts.map((p, idx) =>
    idx === pointIndex
      ? {
          ...p,
          smooth: false,
          nodeType: 'corner' as const,
          handleIn: undefined,
          handleOut: undefined,
        }
      : p
  );
  return {
    ...pathObj,
    kind: 'path',
    points: nextPoints,
    smoothPoints: nextPoints.map((p) => Boolean(p.smooth)),
  };
}

export function joinAnchorEndpoints(obj: CanvasObject): CanvasObject;
export function joinAnchorEndpoints(points: Point2D[]): Point2D[];
export function joinAnchorEndpoints(target: CanvasObject | Point2D[]): CanvasObject | Point2D[] {
  if (Array.isArray(target)) {
    if (target.length < 2) return target;
    const first = target[0];
    const last = target[target.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 12 && target.length >= 3) {
      return target.slice(0, -1);
    }
    return target.map((p) => ({ ...p }));
  }
  const pathObj = target.points && target.points.length >= 2 ? target : convertShapeToPath(target);
  return {
    ...pathObj,
    kind: 'path',
    closed: true,
    fill: pathObj.fill === 'none' ? '#dbeafe' : pathObj.fill,
  };
}

export function refinePathPoints(
  points: Point2D[],
  closed: boolean,
  iterations = 1
): Point2D[] {
  let current = points.map((p) => ({ ...p }));
  for (let pass = 0; pass < Math.max(1, Math.min(3, iterations)); pass++) {
    if (current.length < 2) break;
    const out: Point2D[] = [];
    const segs = closed ? current.length : current.length - 1;
    if (!closed) out.push({ ...current[0] });
    for (let i = 0; i < segs; i++) {
      const a = current[i];
      const b = current[(i + 1) % current.length];
      out.push({
        x: Math.round((a.x * 0.75 + b.x * 0.25) * 100) / 100,
        y: Math.round((a.y * 0.75 + b.y * 0.25) * 100) / 100,
        smooth: true,
        nodeType: 'smooth',
      });
      out.push({
        x: Math.round((a.x * 0.25 + b.x * 0.75) * 100) / 100,
        y: Math.round((a.y * 0.25 + b.y * 0.75) * 100) / 100,
        smooth: true,
        nodeType: 'smooth',
      });
    }
    if (!closed) out.push({ ...current[current.length - 1] });
    current = out;
  }
  return current;
}

export function splitPathAtPoint(
  obj: CanvasObject,
  worldPoint: Point2D,
  layerId?: string
): [CanvasObject, CanvasObject] | null {
  const pathObj = obj.points && obj.points.length >= 2 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pts.length < 2) return null;

  const worldPts = pts.map((p) => objectLocalToWorld(p, pathObj));
  let bestSeg = 0;
  let bestDist = Infinity;
  let bestProj: Point2D = worldPoint;

  const segCount = pathObj.closed ? worldPts.length : worldPts.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = worldPts[i];
    const b = worldPts[(i + 1) % worldPts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((worldPoint.x - a.x) * dx + (worldPoint.y - a.y) * dy) / lenSq));
    const proj = { x: a.x + t * dx, y: a.y + t * dy };
    const dist = Math.hypot(worldPoint.x - proj.x, worldPoint.y - proj.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestSeg = i;
      bestProj = proj;
    }
  }

  if (pathObj.closed) {
    // Open closed loop cleanly at cut point into an open path, or split across center into two halves
    const reordered = [
      bestProj,
      ...worldPts.slice(bestSeg + 1),
      ...worldPts.slice(0, bestSeg + 1),
      bestProj,
    ];
    const mid = Math.max(1, Math.floor(reordered.length / 2));
    const partAPts = reordered.slice(0, mid + 1);
    const partBPts = reordered.slice(mid);
    if (partAPts.length < 2 || partBPts.length < 2) return null;
    const partA = normalizePathBounds(
      { ...pathObj, id: generateId('cut'), layerId: layerId ?? pathObj.layerId, name: `${pathObj.name} Split A`, closed: true, rotation: 0 },
      partAPts
    );
    const partB = normalizePathBounds(
      { ...pathObj, id: generateId('cut'), layerId: layerId ?? pathObj.layerId, name: `${pathObj.name} Split B`, closed: true, rotation: 0 },
      partBPts
    );
    return [partA, partB];
  }

  const leftPts = [...worldPts.slice(0, bestSeg + 1), bestProj];
  const rightPts = [bestProj, ...worldPts.slice(bestSeg + 1)];
  if (leftPts.length < 2 || rightPts.length < 2) return null;

  const partA = normalizePathBounds(
    { ...pathObj, id: generateId('cut'), layerId: layerId ?? pathObj.layerId, name: `${pathObj.name} Cut 1`, closed: false, rotation: 0 },
    leftPts
  );
  const partB = normalizePathBounds(
    { ...pathObj, id: generateId('cut'), layerId: layerId ?? pathObj.layerId, name: `${pathObj.name} Cut 2`, closed: false, rotation: 0 },
    rightPts
  );
  return [partA, partB];
}

export function erasePathSegment(
  obj: CanvasObject,
  worldPoint: Point2D,
  radiusPx = 18
): CanvasObject | null {
  const pathObj = obj.points && obj.points.length >= 2 ? obj : convertShapeToPath(obj);
  const pts = pathObj.points ?? [];
  if (pts.length <= 2) return null;
  const worldPts = pts.map((p) => objectLocalToWorld(p, pathObj));
  const kept = worldPts.filter((p) => Math.hypot(p.x - worldPoint.x, p.y - worldPoint.y) > radiusPx);
  if (kept.length === worldPts.length) return obj;
  if (kept.length < 2) return null;
  return normalizePathBounds({ ...pathObj, rotation: 0 }, kept);
}

export function duplicateAlongPath(
  sourceObj: CanvasObject,
  pathObj: CanvasObject,
  count = 6,
  layerId?: string
): CanvasObject[] {
  const resolved = pathObj.points && pathObj.points.length >= 2 ? pathObj : convertShapeToPath(pathObj);
  const pts = resolved.points ?? [];
  if (pts.length < 2) return [];
  const worldPts = pts.map((p) => objectLocalToWorld(p, resolved));
  if (resolved.closed && worldPts.length >= 3) {
    worldPts.push(worldPts[0]);
  }

  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < worldPts.length - 1; i++) {
    const len = Math.hypot(worldPts[i + 1].x - worldPts[i].x, worldPts[i + 1].y - worldPts[i].y);
    segLengths.push(len);
    totalLen += len;
  }
  if (totalLen < 1) return [];

  const n = Math.max(2, Math.min(32, count));
  const out: CanvasObject[] = [];
  for (let k = 0; k < n; k++) {
    const targetDist = resolved.closed ? (k / n) * totalLen : (k / Math.max(1, n - 1)) * totalLen;
    let acc = 0;
    let pt = worldPts[0];
    let angle = 0;
    for (let i = 0; i < segLengths.length; i++) {
      const segL = segLengths[i];
      if (acc + segL >= targetDist || i === segLengths.length - 1) {
        const localT = segL > 1e-6 ? Math.max(0, Math.min(1, (targetDist - acc) / segL)) : 0;
        const a = worldPts[i];
        const b = worldPts[i + 1];
        pt = { x: a.x + (b.x - a.x) * localT, y: a.y + (b.y - a.y) * localT };
        angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        break;
      }
      acc += segL;
    }

    const clone: CanvasObject = JSON.parse(JSON.stringify(sourceObj));
    clone.id = generateId('along');
    clone.name = `${sourceObj.name} #${k + 1}`;
    clone.layerId = layerId ?? sourceObj.layerId;
    clone.x = Math.round((pt.x - clone.width / 2) * 100) / 100;
    clone.y = Math.round((pt.y - clone.height / 2) * 100) / 100;
    clone.rotation = Math.round(angle * 10) / 10;
    out.push(clone);
  }
  return out;
}

