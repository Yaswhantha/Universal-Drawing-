import type {
  CanvasObject,
  CanvasSettings,
  MeasurementUnit,
  Point2D,
  ToolType,
} from '../types/studio';
import {
  alignObjects,
  generateId,
  getObjectBounds,
  getSelectionBounds,
  rotatePoint,
  scalePathObjectToSize,
} from './geometry';
import {
  convertPxToUnit,
  convertUnitToPx,
  createCadArrayObjects,
  createCadCornerFilletOrChamfer,
  createCadObjectFromPoints,
  createHatchForObject,
  createOffsetCadObject,
  extendCadLineToBoundary,
  formatCadMeasurement,
  mirrorCadObjects,
  recomputeAssociativeDimensions,
  trimCadLineToNearestIntersection,
} from './cadEngine';
import { breakPathAtAnchor, convertShapeToPath, joinPaths } from './vectorEngine';

export interface CadCommandResult {
  ok: boolean;
  message: string;
  nextObjects?: CanvasObject[];
  selectIds?: string[];
  activateTool?: ToolType;
  lastPoint?: Point2D;
}

export const CAD_COMMAND_CATALOG: Array<{
  command: string;
  aliases: string[];
  syntax: string;
  description: string;
}> = [
  { command: 'LINE', aliases: ['L'], syntax: 'LINE x1,y1 x2,y2 | LINE @dx,dy | LINE @dist<angle', description: 'Draw CAD line segment with exact coordinates' },
  { command: 'PLINE', aliases: ['PL'], syntax: 'PLINE x1,y1 x2,y2 x3,y3 [C]', description: 'Draw multi-segment CAD polyline' },
  { command: 'CIRCLE', aliases: ['C'], syntax: 'CIRCLE cx,cy radius', description: 'Draw precision CAD circle' },
  { command: 'ARC', aliases: ['A'], syntax: 'ARC cx,cy radius', description: 'Draw CAD arc' },
  { command: 'RECTANGLE', aliases: ['REC', 'RECT'], syntax: 'RECTANGLE x,y width,height', description: 'Draw CAD rectangle' },
  { command: 'POLYGON', aliases: ['POL'], syntax: 'POLYGON sides cx,cy radius', description: 'Draw regular N-sided CAD polygon' },
  { command: 'MOVE', aliases: ['M'], syntax: 'MOVE dx,dy | MOVE @dx,dy', description: 'Move selected objects by vector' },
  { command: 'COPY', aliases: ['CO', 'CP'], syntax: 'COPY dx,dy', description: 'Duplicate selected objects with offset' },
  { command: 'ROTATE', aliases: ['RO'], syntax: 'ROTATE angleDeg', description: 'Rotate selected objects around selection center' },
  { command: 'SCALE', aliases: ['SC'], syntax: 'SCALE factor', description: 'Scale selected objects proportionally' },
  { command: 'MIRROR', aliases: ['MI'], syntax: 'MIRROR H|V', description: 'Mirror selected objects horizontally or vertically' },
  { command: 'OFFSET', aliases: ['O'], syntax: 'OFFSET distance', description: 'Offset selected shape or path' },
  { command: 'TRIM', aliases: ['TR'], syntax: 'TRIM', description: 'Trim selected CAD line at nearest intersection or activate Trim tool' },
  { command: 'EXTEND', aliases: ['EX'], syntax: 'EXTEND', description: 'Extend selected CAD line to boundary or activate Extend tool' },
  { command: 'FILLET', aliases: ['F'], syntax: 'FILLET [radius]', description: 'Fillet two selected CAD lines' },
  { command: 'CHAMFER', aliases: ['CHA'], syntax: 'CHAMFER [size]', description: 'Chamfer two selected CAD lines' },
  { command: 'STRETCH', aliases: ['S'], syntax: 'STRETCH dx,dy', description: 'Stretch width/height or endpoint of selected objects' },
  { command: 'BREAK', aliases: ['BR'], syntax: 'BREAK', description: 'Break selected path at midpoint anchor' },
  { command: 'JOIN', aliases: ['J'], syntax: 'JOIN', description: 'Join 2 selected open paths' },
  { command: 'EXPLODE', aliases: ['X'], syntax: 'EXPLODE', description: 'Convert shape/group/block into editable primitives' },
  { command: 'ARRAY', aliases: ['AR'], syntax: 'ARRAY cols rows spacingX spacingY | ARRAY POLAR count radius', description: 'Create rectangular or polar array' },
  { command: 'ALIGN', aliases: ['AL'], syntax: 'ALIGN left|center|right|top|middle|bottom', description: 'Align selected objects' },
  { command: 'MEASURE', aliases: ['ME'], syntax: 'MEASURE', description: 'Measure selected object perimeter & bounds' },
  { command: 'DIVIDE', aliases: ['DIV'], syntax: 'DIVIDE segments', description: 'Place evenly spaced point markers along selected line/path' },
  { command: 'HATCH', aliases: ['H'], syntax: 'HATCH [diagonal|cross|dots|brick]', description: 'Apply CAD hatch fill to selected closed object' },
  { command: 'DISTANCE', aliases: ['DI', 'DIST'], syntax: 'DISTANCE [x1,y1 x2,y2]', description: 'Measure distance & angle between points or 2 selected objects' },
  { command: 'AREA', aliases: ['AA'], syntax: 'AREA', description: 'Compute area & perimeter of selected shape' },
];

export function getCadCommandSuggestions(input: string): typeof CAD_COMMAND_CATALOG {
  const clean = input.trim().toUpperCase().split(/\s+/)[0] || '';
  if (!clean) return CAD_COMMAND_CATALOG.slice(0, 10);
  return CAD_COMMAND_CATALOG.filter(
    (entry) =>
      entry.command.startsWith(clean) || entry.aliases.some((al) => al === clean || al.startsWith(clean))
  );
}

/**
 * Parses CAD coordinate syntax:
 * - Absolute: `x,y`
 * - Relative Cartesian: `@dx,dy`
 * - Relative Polar: `@dist<angleDeg`
 */
export function parseCadCoordinateToken(
  token: string,
  origin: Point2D = { x: 0, y: 0 },
  unit: MeasurementUnit = 'px',
  scaleRatio = 1,
  dpi = 96
): Point2D | null {
  const clean = token.trim();
  if (!clean) return null;

  if (clean.startsWith('@')) {
    const body = clean.slice(1);
    const polarIdx = body.indexOf('<');
    if (polarIdx > 0) {
      const distVal = Number.parseFloat(body.slice(0, polarIdx));
      const angDeg = Number.parseFloat(body.slice(polarIdx + 1));
      if (!Number.isFinite(distVal) || !Number.isFinite(angDeg)) return null;
      const distPx = unit === 'px' ? distVal : convertUnitToPx(distVal, unit, scaleRatio, dpi);
      const rad = (angDeg * Math.PI) / 180;
      return {
        x: Math.round((origin.x + distPx * Math.cos(rad)) * 100) / 100,
        y: Math.round((origin.y + distPx * Math.sin(rad)) * 100) / 100,
      };
    }
    const parts = body.split(',');
    if (parts.length !== 2) return null;
    const dx = Number.parseFloat(parts[0]);
    const dy = Number.parseFloat(parts[1]);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
    return {
      x: Math.round((origin.x + dx) * 100) / 100,
      y: Math.round((origin.y + dy) * 100) / 100,
    };
  }

  const parts = clean.split(',');
  if (parts.length !== 2) return null;
  const x = Number.parseFloat(parts[0]);
  const y = Number.parseFloat(parts[1]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

export function executeCadCommand(params: {
  rawInput: string;
  objects: CanvasObject[];
  selectedIds: string[];
  activeLayerId: string;
  settings: CanvasSettings;
  lastPoint?: Point2D;
}): CadCommandResult {
  const tokens = params.rawInput.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { ok: false, message: 'Enter a CAD command (e.g. LINE 100,100 300,100 or MOVE 40,0).' };
  }

  const cmdToken = tokens[0].toUpperCase();
  const matched = CAD_COMMAND_CATALOG.find(
    (c) => c.command === cmdToken || c.aliases.includes(cmdToken)
  );
  const cmd = matched?.command ?? cmdToken;
  const args = tokens.slice(1);
  const unit = params.settings.unit ?? 'in';
  const scaleRatio = params.settings.cadScaleRatio ?? 1;
  const dpi = params.settings.dpi ?? 96;
  const decPrec = params.settings.cadDecimalPrecision ?? 2;
  const angPrec = params.settings.cadAnglePrecision ?? 1;
  const origin = params.lastPoint ?? { x: 200, y: 200 };
  const selected = params.objects.filter((o) => params.selectedIds.includes(o.id));
  const selSet = new Set(params.selectedIds);

  const finalizeObjects = (objs: CanvasObject[]) =>
    recomputeAssociativeDimensions(objs, params.settings);

  switch (cmd) {
    case 'LINE': {
      if (args.length === 0) {
        return { ok: true, message: 'LINE tool activated.', activateTool: 'cadLine' };
      }
      if (args.length === 1) {
        const p2 = parseCadCoordinateToken(args[0], origin, 'px', scaleRatio, dpi);
        if (!p2) return { ok: false, message: 'Invalid coordinate. Syntax: LINE x1,y1 x2,y2 or LINE @dx,dy' };
        const line = createCadObjectFromPoints('line', origin, p2, params.activeLayerId, unit, scaleRatio, '#0f172a', dpi, decPrec, angPrec);
        return {
          ok: true,
          message: `Created LINE (${Math.round(origin.x)},${Math.round(origin.y)}) -> (${Math.round(p2.x)},${Math.round(p2.y)}).`,
          nextObjects: finalizeObjects([...params.objects, line]),
          selectIds: [line.id],
          lastPoint: p2,
        };
      }
      const p1 = parseCadCoordinateToken(args[0], origin, 'px', scaleRatio, dpi);
      if (!p1) return { ok: false, message: 'Invalid start coordinate for LINE.' };
      const p2 = parseCadCoordinateToken(args[1], p1, 'px', scaleRatio, dpi);
      if (!p2) return { ok: false, message: 'Invalid end coordinate for LINE.' };
      const line = createCadObjectFromPoints('line', p1, p2, params.activeLayerId, unit, scaleRatio, '#0f172a', dpi, decPrec, angPrec);
      return {
        ok: true,
        message: `Created LINE (${p1.x},${p1.y}) -> (${p2.x},${p2.y}).`,
        nextObjects: finalizeObjects([...params.objects, line]),
        selectIds: [line.id],
        lastPoint: p2,
      };
    }

    case 'PLINE': {
      const closed = args[args.length - 1]?.toUpperCase() === 'C';
      const coordTokens = closed ? args.slice(0, -1) : args;
      if (coordTokens.length < 2) {
        return { ok: false, message: 'PLINE requires at least 2 points: PLINE 100,100 220,100 220,200 [C]' };
      }
      const pts: Point2D[] = [];
      let curOrigin = origin;
      for (const tok of coordTokens) {
        const pt = parseCadCoordinateToken(tok, curOrigin, 'px', scaleRatio, dpi);
        if (!pt) return { ok: false, message: `Invalid PLINE point: ${tok}` };
        pts.push(pt);
        curOrigin = pt;
      }
      const minX = Math.min(...pts.map((p) => p.x));
      const minY = Math.min(...pts.map((p) => p.y));
      const maxX = Math.max(...pts.map((p) => p.x));
      const maxY = Math.max(...pts.map((p) => p.y));
      const pline: CanvasObject = {
        id: generateId('pline'),
        name: 'CAD Polyline',
        kind: 'path',
        layerId: params.activeLayerId,
        x: minX,
        y: minY,
        width: Math.max(8, maxX - minX),
        height: Math.max(8, maxY - minY),
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: '#0f172a',
        strokeWidth: 2,
        strokeStyle: 'solid',
        points: pts.map((p) => ({ x: p.x - minX, y: p.y - minY })),
        closed,
        cad: { kind: 'line', unit, scaleRatio, points: pts },
      };
      return {
        ok: true,
        message: `Created ${closed ? 'closed ' : ''}PLINE with ${pts.length} vertices.`,
        nextObjects: finalizeObjects([...params.objects, pline]),
        selectIds: [pline.id],
        lastPoint: pts[pts.length - 1],
      };
    }

    case 'CIRCLE': {
      if (args.length === 0) {
        return { ok: true, message: 'CIRCLE tool activated.', activateTool: 'cadCircle' };
      }
      const center = parseCadCoordinateToken(args[0], origin) ?? origin;
      const radiusPx = Math.max(8, Number.parseFloat(args[1] ?? args[0]) || 60);
      const circle = createCadObjectFromPoints(
        'circle',
        center,
        { x: center.x + radiusPx, y: center.y },
        params.activeLayerId,
        unit,
        scaleRatio,
        '#0f172a',
        dpi,
        decPrec,
        angPrec
      );
      return {
        ok: true,
        message: `Created CIRCLE at (${center.x},${center.y}) R=${radiusPx}px.`,
        nextObjects: finalizeObjects([...params.objects, circle]),
        selectIds: [circle.id],
        lastPoint: center,
      };
    }

    case 'ARC': {
      if (args.length === 0) {
        return { ok: true, message: 'ARC tool activated.', activateTool: 'cadArc' };
      }
      const center = parseCadCoordinateToken(args[0], origin) ?? origin;
      const radiusPx = Math.max(12, Number.parseFloat(args[1] ?? args[0]) || 70);
      const arc = createCadObjectFromPoints(
        'arc',
        center,
        { x: center.x + radiusPx, y: center.y },
        params.activeLayerId,
        unit,
        scaleRatio,
        '#0f172a',
        dpi,
        decPrec,
        angPrec
      );
      return {
        ok: true,
        message: `Created ARC R=${radiusPx}px.`,
        nextObjects: finalizeObjects([...params.objects, arc]),
        selectIds: [arc.id],
        lastPoint: center,
      };
    }

    case 'RECTANGLE': {
      if (args.length === 0) {
        return { ok: true, message: 'Rectangle tool activated.', activateTool: 'rect' };
      }
      const pos = parseCadCoordinateToken(args[0], origin) ?? { x: 200, y: 180 };
      const dimTokens = (args[1] ?? '160,100').split(',');
      const w = Math.max(12, Number.parseFloat(dimTokens[0]) || 160);
      const h = Math.max(12, Number.parseFloat(dimTokens[1] ?? dimTokens[0]) || 100);
      const rect: CanvasObject = {
        id: generateId('cad_rect'),
        name: `CAD Rectangle (${Math.round(w)}×${Math.round(h)})`,
        kind: 'shape',
        shapeVariant: 'rect',
        layerId: params.activeLayerId,
        x: pos.x,
        y: pos.y,
        width: w,
        height: h,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#eff6ff',
        stroke: '#0f172a',
        strokeWidth: 2,
        strokeStyle: 'solid',
      };
      return {
        ok: true,
        message: `Created RECTANGLE ${w}×${h}px at (${pos.x},${pos.y}).`,
        nextObjects: finalizeObjects([...params.objects, rect]),
        selectIds: [rect.id],
        lastPoint: { x: pos.x + w, y: pos.y + h },
      };
    }

    case 'POLYGON': {
      const sides = Math.max(3, Math.min(24, Number.parseInt(args[0] || '6', 10) || 6));
      const center = args[1] ? parseCadCoordinateToken(args[1], origin) ?? origin : origin;
      const radius = Math.max(12, Number.parseFloat(args[2] || '70') || 70);
      const poly: CanvasObject = {
        id: generateId('cad_poly'),
        name: `CAD ${sides}-Gon`,
        kind: 'shape',
        shapeVariant: 'polygon',
        polygonSides: sides,
        layerId: params.activeLayerId,
        x: center.x - radius,
        y: center.y - radius,
        width: radius * 2,
        height: radius * 2,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#f8fafc',
        stroke: '#0f172a',
        strokeWidth: 2,
        strokeStyle: 'solid',
        cad: { kind: 'polygon', unit, scaleRatio },
      };
      return {
        ok: true,
        message: `Created ${sides}-sided POLYGON at (${center.x},${center.y}).`,
        nextObjects: finalizeObjects([...params.objects, poly]),
        selectIds: [poly.id],
        lastPoint: center,
      };
    }

    case 'MOVE': {
      if (selected.length === 0) return { ok: false, message: 'Select 1+ objects before running MOVE.' };
      const delta = parseCadCoordinateToken(args[0] || '40,0', { x: 0, y: 0 });
      if (!delta) return { ok: false, message: 'Syntax: MOVE dx,dy (e.g. MOVE 50,-20)' };
      const next = params.objects.map((o) =>
        selSet.has(o.id) && !o.locked
          ? o.kind === 'connector'
            ? {
                ...o,
                startX: (o.startX ?? o.x) + delta.x,
                startY: (o.startY ?? o.y) + delta.y,
                endX: (o.endX ?? o.x + o.width) + delta.x,
                endY: (o.endY ?? o.y + o.height) + delta.y,
                x: o.x + delta.x,
                y: o.y + delta.y,
              }
            : { ...o, x: o.x + delta.x, y: o.y + delta.y }
          : o
      );
      return {
        ok: true,
        message: `Moved ${selected.length} object(s) by (${delta.x}, ${delta.y}).`,
        nextObjects: finalizeObjects(next),
      };
    }

    case 'COPY': {
      if (selected.length === 0) return { ok: false, message: 'Select 1+ objects before running COPY.' };
      const delta = parseCadCoordinateToken(args[0] || '40,40', { x: 0, y: 0 }) ?? { x: 40, y: 40 };
      const copies = selected.map((o) => {
        const c = JSON.parse(JSON.stringify(o)) as CanvasObject;
        c.id = generateId('copy');
        c.name = `${o.name} (Copy)`;
        c.x += delta.x;
        c.y += delta.y;
        return c;
      });
      return {
        ok: true,
        message: `Copied ${copies.length} object(s) by (${delta.x}, ${delta.y}).`,
        nextObjects: finalizeObjects([...params.objects, ...copies]),
        selectIds: copies.map((c) => c.id),
      };
    }

    case 'ROTATE': {
      if (selected.length === 0) return { ok: false, message: 'Select 1+ objects before running ROTATE.' };
      const deg = Number.parseFloat(args[0] || '45');
      if (!Number.isFinite(deg)) return { ok: false, message: 'Syntax: ROTATE angleDeg' };
      const bounds = getSelectionBounds(selected);
      const cx = bounds ? bounds.x + bounds.width / 2 : 0;
      const cy = bounds ? bounds.y + bounds.height / 2 : 0;
      const next = params.objects.map((o) => {
        if (!selSet.has(o.id) || o.locked) return o;
        if (selected.length === 1) {
          return { ...o, rotation: (o.rotation + deg) % 360 };
        }
        const oc = { x: o.x + o.width / 2, y: o.y + o.height / 2 };
        const rotated = rotatePoint(oc.x, oc.y, cx, cy, deg);
        return {
          ...o,
          x: rotated.x - o.width / 2,
          y: rotated.y - o.height / 2,
          rotation: (o.rotation + deg) % 360,
        };
      });
      return {
        ok: true,
        message: `Rotated ${selected.length} object(s) by ${deg}°.`,
        nextObjects: finalizeObjects(next),
      };
    }

    case 'SCALE': {
      if (selected.length === 0) return { ok: false, message: 'Select 1+ objects before running SCALE.' };
      const factor = Math.max(0.05, Math.min(20, Number.parseFloat(args[0] || '1.5') || 1.5));
      const next = params.objects.map((o) => {
        if (!selSet.has(o.id) || o.locked) return o;
        const patch = scalePathObjectToSize(o, o.width * factor, o.height * factor);
        return { ...o, ...patch };
      });
      return {
        ok: true,
        message: `Scaled ${selected.length} object(s) by ${factor}×.`,
        nextObjects: finalizeObjects(next),
      };
    }

    case 'MIRROR': {
      if (selected.length === 0) return { ok: false, message: 'Select 1+ objects before running MIRROR.' };
      const axis = args[0]?.toUpperCase().startsWith('V') ? 'vertical' : 'horizontal';
      const mirrored = mirrorCadObjects(params.objects, params.selectedIds, axis);
      return {
        ok: true,
        message: `Mirrored ${mirrored.length} object(s) (${axis}).`,
        nextObjects: finalizeObjects([...params.objects, ...mirrored]),
        selectIds: mirrored.map((m) => m.id),
      };
    }

    case 'OFFSET': {
      if (selected.length === 0) return { ok: false, message: 'Select an object before running OFFSET.' };
      const dist = Number.parseFloat(args[0] || '16') || 16;
      const offsets = selected.map((o) => createOffsetCadObject(o, dist, params.activeLayerId));
      return {
        ok: true,
        message: `Offset ${offsets.length} object(s) by ${dist}px.`,
        nextObjects: finalizeObjects([...params.objects, ...offsets]),
        selectIds: offsets.map((o) => o.id),
      };
    }

    case 'TRIM': {
      if (selected.length === 1 && selected[0].points?.length === 2) {
        const b = getObjectBounds(selected[0]);
        const trimmed = trimCadLineToNearestIntersection(selected[0], { x: b.x + b.width, y: b.y + b.height }, params.objects);
        if (trimmed) {
          return {
            ok: true,
            message: 'Trimmed selected CAD line at nearest intersection.',
            nextObjects: finalizeObjects(params.objects.map((o) => (o.id === trimmed.id ? trimmed : o))),
          };
        }
      }
      return { ok: true, message: 'TRIM tool activated — click segment end to trim.', activateTool: 'cadTrim' };
    }

    case 'EXTEND': {
      if (selected.length === 1 && selected[0].points?.length === 2) {
        const b = getObjectBounds(selected[0]);
        const extended = extendCadLineToBoundary(selected[0], { x: b.x + b.width, y: b.y + b.height }, params.objects);
        if (extended) {
          return {
            ok: true,
            message: 'Extended selected CAD line to boundary.',
            nextObjects: finalizeObjects(params.objects.map((o) => (o.id === extended.id ? extended : o))),
          };
        }
      }
      return { ok: true, message: 'EXTEND tool activated — click line end to extend.', activateTool: 'cadExtend' };
    }

    case 'FILLET':
    case 'CHAMFER': {
      if (selected.length < 2) {
        return {
          ok: true,
          message: `Select 2 lines first, or use ${cmd} tool directly on canvas.`,
          activateTool: cmd === 'FILLET' ? 'cadFillet' : 'cadChamfer',
        };
      }
      const size = Math.max(4, Number.parseFloat(args[0] || '16') || 16);
      const res = createCadCornerFilletOrChamfer(
        selected[0],
        selected[1],
        size,
        cmd === 'FILLET' ? 'fillet' : 'chamfer',
        params.activeLayerId
      );
      if (!res) return { ok: false, message: `${cmd} requires 2 intersecting/non-parallel line segments.` };
      return {
        ok: true,
        message: `Created ${cmd.toLowerCase()} corner (${size}px).`,
        nextObjects: finalizeObjects([...params.objects, res]),
        selectIds: [res.id],
      };
    }

    case 'STRETCH': {
      if (selected.length === 0) return { ok: false, message: 'Select objects before running STRETCH.' };
      const delta = parseCadCoordinateToken(args[0] || '30,0', { x: 0, y: 0 }) ?? { x: 30, y: 0 };
      const next = params.objects.map((o) => {
        if (!selSet.has(o.id) || o.locked) return o;
        if (o.points && o.points.length === 2 && !o.closed) {
          const p1 = { x: o.x + o.points[0].x, y: o.y + o.points[0].y };
          const p2 = { x: o.x + o.points[1].x + delta.x, y: o.y + o.points[1].y + delta.y };
          const minX = Math.min(p1.x, p2.x);
          const minY = Math.min(p1.y, p2.y);
          return {
            ...o,
            x: minX,
            y: minY,
            width: Math.max(8, Math.abs(p2.x - p1.x)),
            height: Math.max(8, Math.abs(p2.y - p1.y)),
            points: [
              { ...o.points[0], x: p1.x - minX, y: p1.y - minY },
              { ...o.points[1], x: p2.x - minX, y: p2.y - minY },
            ],
          };
        }
        return {
          ...o,
          ...scalePathObjectToSize(o, Math.max(8, o.width + delta.x), Math.max(8, o.height + delta.y)),
        };
      });
      return {
        ok: true,
        message: `Stretched ${selected.length} object(s) by (${delta.x}, ${delta.y}).`,
        nextObjects: finalizeObjects(next),
      };
    }

    case 'BREAK': {
      if (selected.length !== 1) return { ok: false, message: 'Select 1 multi-point path to BREAK.' };
      const pathObj = selected[0].points && selected[0].points.length >= 3 ? selected[0] : convertShapeToPath(selected[0]);
      const midIdx = Math.floor((pathObj.points?.length ?? 0) / 2);
      const broken = breakPathAtAnchor(pathObj, midIdx);
      if (!broken) return { ok: false, message: 'Path needs at least 3 anchor points to break.' };
      return {
        ok: true,
        message: 'Broke selected path into 2 editable segments.',
        nextObjects: finalizeObjects([...params.objects.filter((o) => o.id !== selected[0].id), broken[0], broken[1]]),
        selectIds: [broken[0].id, broken[1].id],
      };
    }

    case 'JOIN': {
      if (selected.length < 2) return { ok: false, message: 'Select 2 paths to JOIN.' };
      const joined = joinPaths(selected[0], selected[1], params.activeLayerId);
      const rem = new Set([selected[0].id, selected[1].id]);
      return {
        ok: true,
        message: 'Joined 2 selected paths.',
        nextObjects: finalizeObjects([...params.objects.filter((o) => !rem.has(o.id)), joined]),
        selectIds: [joined.id],
      };
    }

    case 'EXPLODE': {
      if (selected.length === 0) return { ok: false, message: 'Select an object or group to EXPLODE.' };
      const additions: CanvasObject[] = [];
      const removeIds = new Set<string>();
      for (const obj of selected) {
        if (obj.kind === 'group' && obj.children && obj.children.length > 0) {
          removeIds.add(obj.id);
          for (const child of obj.children) {
            additions.push({ ...child, id: generateId('exp'), layerId: obj.layerId, groupId: undefined });
          }
        } else if (obj.kind === 'shape') {
          removeIds.add(obj.id);
          additions.push({ ...convertShapeToPath(obj), id: generateId('exp') });
        }
      }
      if (removeIds.size === 0) return { ok: false, message: 'Nothing explodable selected (select group or shape).' };
      return {
        ok: true,
        message: `Exploded ${removeIds.size} object(s) into ${additions.length} editable elements.`,
        nextObjects: finalizeObjects([...params.objects.filter((o) => !removeIds.has(o.id)), ...additions]),
        selectIds: additions.map((a) => a.id),
      };
    }

    case 'ARRAY': {
      if (selected.length === 0) return { ok: false, message: 'Select 1+ objects before running ARRAY.' };
      const isPolar = args[0]?.toUpperCase() === 'POLAR';
      const created = isPolar
        ? createCadArrayObjects(selected, {
            mode: 'polar',
            count: Number.parseInt(args[1] || '6', 10) || 6,
            radius: Number.parseFloat(args[2] || '140') || 140,
          })
        : createCadArrayObjects(selected, {
            mode: 'linear',
            cols: Number.parseInt(args[0] || '3', 10) || 3,
            rows: Number.parseInt(args[1] || '2', 10) || 2,
            spacingX: Number.parseFloat(args[2] || '140') || 140,
            spacingY: Number.parseFloat(args[3] || '120') || 120,
          });
      return {
        ok: true,
        message: `Created ${created.length} array instance(s).`,
        nextObjects: finalizeObjects([...params.objects, ...created]),
        selectIds: created.map((c) => c.id),
      };
    }

    case 'ALIGN': {
      if (selected.length < 2) return { ok: false, message: 'Select 2+ objects to ALIGN.' };
      const modeArg = (args[0] || 'center').toLowerCase();
      const valid = ['left', 'center', 'right', 'top', 'middle', 'bottom'] as const;
      const mode = (valid as readonly string[]).includes(modeArg) ? (modeArg as (typeof valid)[number]) : 'center';
      return {
        ok: true,
        message: `Aligned ${selected.length} objects (${mode}).`,
        nextObjects: finalizeObjects(alignObjects(params.objects, params.selectedIds, mode)),
      };
    }

    case 'MEASURE': {
      if (selected.length === 0) return { ok: false, message: 'Select an object to MEASURE.' };
      const b = getObjectBounds(selected[0]);
      const wStr = formatCadMeasurement(b.width, unit, scaleRatio, dpi, decPrec);
      const hStr = formatCadMeasurement(b.height, unit, scaleRatio, dpi, decPrec);
      const diag = formatCadMeasurement(Math.hypot(b.width, b.height), unit, scaleRatio, dpi, decPrec);
      return {
        ok: true,
        message: `MEASURE "${selected[0].name}": W = ${wStr}, H = ${hStr}, Diag = ${diag}`,
      };
    }

    case 'DIVIDE': {
      if (selected.length !== 1) return { ok: false, message: 'Select 1 object to DIVIDE.' };
      const segs = Math.max(2, Math.min(24, Number.parseInt(args[0] || '4', 10) || 4));
      const target = selected[0];
      const p1 = target.points && target.points.length >= 2
        ? { x: target.x + target.points[0].x, y: target.y + target.points[0].y }
        : { x: target.x, y: target.y + target.height / 2 };
      const p2 = target.points && target.points.length >= 2
        ? { x: target.x + target.points[target.points.length - 1].x, y: target.y + target.points[target.points.length - 1].y }
        : { x: target.x + target.width, y: target.y + target.height / 2 };
      const markers: CanvasObject[] = [];
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const px = p1.x + (p2.x - p1.x) * t;
        const py = p1.y + (p2.y - p1.y) * t;
        markers.push({
          id: generateId('divpt'),
          name: `Divide Pt ${i}`,
          kind: 'shape',
          shapeVariant: 'circle',
          layerId: params.activeLayerId,
          x: px - 4,
          y: py - 4,
          width: 8,
          height: 8,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: '#dc2626',
          stroke: '#ffffff',
          strokeWidth: 1,
          strokeStyle: 'solid',
          cad: { kind: 'point', unit, scaleRatio },
        });
      }
      return {
        ok: true,
        message: `Divided object into ${segs} segments (${markers.length} division points placed).`,
        nextObjects: finalizeObjects([...params.objects, ...markers]),
      };
    }

    case 'HATCH': {
      if (selected.length === 0) return { ok: false, message: 'Select a closed object to HATCH.' };
      const patRaw = (args[0] || 'diagonal').toLowerCase();
      const pat = patRaw === 'cross' || patRaw === 'dots' || patRaw === 'brick' ? patRaw : 'diagonal';
      const hatches = selected.map((o) => createHatchForObject(o, pat, 14, params.activeLayerId));
      return {
        ok: true,
        message: `Applied ${pat} CAD hatch to ${hatches.length} object(s).`,
        nextObjects: finalizeObjects([...params.objects, ...hatches]),
        selectIds: hatches.map((h) => h.id),
      };
    }

    case 'DISTANCE': {
      let p1: Point2D | null = null;
      let p2: Point2D | null = null;
      if (args.length >= 2) {
        p1 = parseCadCoordinateToken(args[0], origin);
        if (p1) p2 = parseCadCoordinateToken(args[1], p1);
      } else if (selected.length >= 2) {
        const b1 = getObjectBounds(selected[0]);
        const b2 = getObjectBounds(selected[1]);
        p1 = { x: b1.x + b1.width / 2, y: b1.y + b1.height / 2 };
        p2 = { x: b2.x + b2.width / 2, y: b2.y + b2.height / 2 };
      } else if (selected.length === 1 && selected[0].points && selected[0].points.length >= 2) {
        p1 = { x: selected[0].x + selected[0].points[0].x, y: selected[0].y + selected[0].points[0].y };
        const last = selected[0].points[selected[0].points.length - 1];
        p2 = { x: selected[0].x + last.x, y: selected[0].y + last.y };
      }
      if (!p1 || !p2) {
        return { ok: false, message: 'Syntax: DISTANCE x1,y1 x2,y2 — or select 2 objects / 1 line.' };
      }
      const distPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const ang = (((Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI) + 360) % 360;
      return {
        ok: true,
        message: `DISTANCE = ${formatCadMeasurement(distPx, unit, scaleRatio, dpi, decPrec)} (${Math.round(distPx)} px) | Angle = ${ang.toFixed(angPrec)}°`,
      };
    }

    case 'AREA': {
      if (selected.length === 0) return { ok: false, message: 'Select 1+ shapes to compute AREA.' };
      const o = selected[0];
      const b = getObjectBounds(o);
      const wUnit = convertPxToUnit(b.width, unit, scaleRatio, dpi);
      const hUnit = convertPxToUnit(b.height, unit, scaleRatio, dpi);
      const isCircle = o.shapeVariant === 'circle';
      const areaUnit = isCircle
        ? Math.PI * Math.pow(Math.min(wUnit, hUnit) / 2, 2)
        : wUnit * hUnit;
      const perimUnit = isCircle
        ? Math.PI * Math.min(wUnit, hUnit)
        : 2 * (wUnit + hUnit);
      return {
        ok: true,
        message: `AREA "${o.name}": ${areaUnit.toFixed(decPrec)} ${unit}² | Perimeter: ${perimUnit.toFixed(decPrec)} ${unit}`,
      };
    }

    case 'HELP':
      return {
        ok: true,
        message: `Commands: ${CAD_COMMAND_CATALOG.map((c) => c.command).join(', ')}`,
      };

    default:
      return {
        ok: false,
        message: `Unknown command "${cmdToken}". Type HELP or choose from autocomplete.`,
      };
  }
}
