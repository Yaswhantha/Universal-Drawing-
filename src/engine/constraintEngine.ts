import type {
  CadConstraint,
  CanvasObject,
  CanvasSettings,
  ConstraintSolveResult,
  MeasurementUnit,
} from '../types/studio';
import { getObjectBounds } from './geometry';
import { convertUnitToPx, recomputeAssociativeDimensions } from './cadEngine';

function cloneObjects(objs: CanvasObject[]): CanvasObject[] {
  return JSON.parse(JSON.stringify(objs)) as CanvasObject[];
}

function getCenter(o: CanvasObject): { x: number; y: number } {
  const b = getObjectBounds(o);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

function setCenter(o: CanvasObject, cx: number, cy: number): void {
  if (o.kind === 'connector') {
    const cur = getCenter(o);
    const dx = cx - cur.x;
    const dy = cy - cur.y;
    o.startX = (o.startX ?? o.x) + dx;
    o.startY = (o.startY ?? o.y) + dy;
    o.endX = (o.endX ?? o.x + o.width) + dx;
    o.endY = (o.endY ?? o.y + o.height) + dy;
    o.x += dx;
    o.y += dy;
    return;
  }
  o.x = cx - o.width / 2;
  o.y = cy - o.height / 2;
}

function getLineEndpoints(o: CanvasObject): { p1: { x: number; y: number }; p2: { x: number; y: number } } | null {
  if (o.points && o.points.length >= 2 && !o.closed) {
    const a = o.points[0];
    const b = o.points[o.points.length - 1];
    return {
      p1: { x: o.x + a.x, y: o.y + a.y },
      p2: { x: o.x + b.x, y: o.y + b.y },
    };
  }
  if (o.kind === 'connector') {
    return {
      p1: { x: o.startX ?? o.x, y: o.startY ?? o.y },
      p2: { x: o.endX ?? o.x + o.width, y: o.endY ?? o.y + o.height },
    };
  }
  return null;
}

function applyLineEndpoints(
  o: CanvasObject,
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): void {
  if (o.kind === 'connector') {
    o.startX = p1.x;
    o.startY = p1.y;
    o.endX = p2.x;
    o.endY = p2.y;
    o.x = Math.min(p1.x, p2.x);
    o.y = Math.min(p1.y, p2.y);
    o.width = Math.max(8, Math.abs(p2.x - p1.x));
    o.height = Math.max(8, Math.abs(p2.y - p1.y));
    return;
  }
  if (o.points && o.points.length >= 2) {
    const minX = Math.min(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y);
    o.x = minX;
    o.y = minY;
    o.width = Math.max(8, Math.abs(p2.x - p1.x));
    o.height = Math.max(8, Math.abs(p2.y - p1.y));
    o.points = [
      { ...o.points[0], x: p1.x - minX, y: p1.y - minY },
      ...o.points.slice(1, -1).map((pt) => ({ ...pt, x: pt.x, y: pt.y })),
      { ...o.points[o.points.length - 1], x: p2.x - minX, y: p2.y - minY },
    ];
  }
}

function getLineAngleRad(o: CanvasObject): number {
  const seg = getLineEndpoints(o);
  if (seg) {
    return Math.atan2(seg.p2.y - seg.p1.y, seg.p2.x - seg.p1.x);
  }
  return (o.rotation * Math.PI) / 180;
}

function rotateLineOrObjectToAngle(o: CanvasObject, targetRad: number): void {
  const seg = getLineEndpoints(o);
  if (seg) {
    const cx = (seg.p1.x + seg.p2.x) / 2;
    const cy = (seg.p1.y + seg.p2.y) / 2;
    const half = Math.hypot(seg.p2.x - seg.p1.x, seg.p2.y - seg.p1.y) / 2;
    const p1 = { x: cx - half * Math.cos(targetRad), y: cy - half * Math.sin(targetRad) };
    const p2 = { x: cx + half * Math.cos(targetRad), y: cy + half * Math.sin(targetRad) };
    applyLineEndpoints(o, p1, p2);
    return;
  }
  o.rotation = Math.round((((targetRad * 180) / Math.PI) % 360) * 100) / 100;
}

function angleDiffRad(a: number, b: number): number {
  let d = ((a - b) % Math.PI + Math.PI) % Math.PI;
  if (d > Math.PI / 2) d -= Math.PI;
  return d;
}

function computeResidualForConstraint(
  c: CadConstraint,
  byId: Map<string, CanvasObject>,
  unit: MeasurementUnit,
  scaleRatio: number,
  dpi: number
): number {
  const a = byId.get(c.objectIds[0]);
  const b = c.objectIds[1] ? byId.get(c.objectIds[1]) : undefined;
  if (!a) return 999;

  switch (c.type) {
    case 'fixed':
      return 0;
    case 'horizontal': {
      const seg = getLineEndpoints(a);
      if (seg) return Math.abs(seg.p2.y - seg.p1.y);
      return Math.abs(((a.rotation % 180) + 180) % 180 > 90 ? 180 - (((a.rotation % 180) + 180) % 180) : ((a.rotation % 180) + 180) % 180);
    }
    case 'vertical': {
      const seg = getLineEndpoints(a);
      if (seg) return Math.abs(seg.p2.x - seg.p1.x);
      return Math.abs((((a.rotation % 180) + 180) % 180) - 90);
    }
    case 'parallel': {
      if (!b) return 999;
      return Math.abs((angleDiffRad(getLineAngleRad(a), getLineAngleRad(b)) * 180) / Math.PI);
    }
    case 'perpendicular': {
      if (!b) return 999;
      const diffDeg = Math.abs(((getLineAngleRad(a) - getLineAngleRad(b)) * 180) / Math.PI);
      const norm = ((diffDeg % 180) + 180) % 180;
      return Math.abs(norm - 90);
    }
    case 'coincident':
    case 'concentric': {
      if (!b) return 999;
      const ca = getCenter(a);
      const cb = getCenter(b);
      return Math.hypot(ca.x - cb.x, ca.y - cb.y);
    }
    case 'tangent': {
      if (!b) return 999;
      const ca = getCenter(a);
      const cb = getCenter(b);
      const ra = Math.min(a.width, a.height) / 2;
      const rb = Math.min(b.width, b.height) / 2;
      return Math.abs(Math.hypot(ca.x - cb.x, ca.y - cb.y) - (ra + rb));
    }
    case 'equalLength': {
      if (!b) return 999;
      const sa = getLineEndpoints(a);
      const sb = getLineEndpoints(b);
      const la = sa ? Math.hypot(sa.p2.x - sa.p1.x, sa.p2.y - sa.p1.y) : a.width;
      const lb = sb ? Math.hypot(sb.p2.x - sb.p1.x, sb.p2.y - sb.p1.y) : b.width;
      return Math.abs(la - lb);
    }
    case 'equalRadius': {
      if (!b) return 999;
      return Math.abs(Math.min(a.width, a.height) / 2 - Math.min(b.width, b.height) / 2);
    }
    case 'symmetric': {
      if (!b) return 999;
      const ca = getCenter(a);
      const cb = getCenter(b);
      const axisY = c.axis === 'x';
      return axisY ? Math.abs(ca.x - cb.x) : Math.abs(ca.y - cb.y);
    }
    case 'distance': {
      const targetPx = Math.max(4, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
      if (b) {
        const ca = getCenter(a);
        const cb = getCenter(b);
        return Math.abs(Math.hypot(cb.x - ca.x, cb.y - ca.y) - targetPx);
      }
      const seg = getLineEndpoints(a);
      const len = seg ? Math.hypot(seg.p2.x - seg.p1.x, seg.p2.y - seg.p1.y) : a.width;
      return Math.abs(len - targetPx);
    }
    case 'horizontalDistance': {
      const targetPx = Math.max(4, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
      if (b) {
        return Math.abs(Math.abs(getCenter(b).x - getCenter(a).x) - targetPx);
      }
      return Math.abs(a.width - targetPx);
    }
    case 'verticalDistance': {
      const targetPx = Math.max(4, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
      if (b) {
        return Math.abs(Math.abs(getCenter(b).y - getCenter(a).y) - targetPx);
      }
      return Math.abs(a.height - targetPx);
    }
    case 'radius': {
      const targetR = Math.max(4, convertUnitToPx(c.targetValue ?? 1, c.unit ?? unit, scaleRatio, dpi));
      return Math.abs(Math.min(a.width, a.height) / 2 - targetR);
    }
    case 'diameter': {
      const targetD = Math.max(8, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
      return Math.abs(Math.min(a.width, a.height) - targetD);
    }
    case 'angle': {
      const targetDeg = c.targetValue ?? 45;
      if (b) {
        const deg = Math.abs((((getLineAngleRad(b) - getLineAngleRad(a)) * 180) / Math.PI + 360) % 180);
        return Math.abs(deg - (targetDeg % 180));
      }
      const deg = ((a.rotation % 360) + 360) % 360;
      return Math.abs(deg - ((targetDeg % 360) + 360) % 360);
    }
  }
}

/**
 * Iterative geometric & dimensional Gauss-Seidel constraint solver.
 * Evaluates actual residuals after relaxation to report honest convergence or conflicts.
 */
export function solveCadConstraints(
  objects: CanvasObject[],
  constraints: CadConstraint[],
  settings?: Partial<CanvasSettings>
): { objects: CanvasObject[]; result: ConstraintSolveResult } {
  const active = constraints.filter((c) => c.enabled && c.objectIds.length > 0);
  const unit = settings?.unit ?? 'in';
  const scaleRatio = settings?.cadScaleRatio ?? 1;
  const dpi = settings?.dpi ?? 96;

  if (active.length === 0) {
    return {
      objects,
      result: {
        status: 'unverified',
        solvedCount: 0,
        totalActive: 0,
        maxResidual: 0,
        degreesOfFreedom: objects.filter((o) => !o.locked).length * 3,
        conflictingIds: [],
        message: 'No active constraints defined.',
        verifiedAt: new Date().toISOString(),
      },
    };
  }

  const work = cloneObjects(objects);
  const byId = new Map<string, CanvasObject>();
  for (const obj of work) byId.set(obj.id, obj);

  const fixedIds = new Set<string>();
  for (const c of active) {
    if (c.type === 'fixed' && c.objectIds[0]) fixedIds.add(c.objectIds[0]);
  }
  const isFixed = (o: CanvasObject) => o.locked || fixedIds.has(o.id);

  const ITERATIONS = 14;
  for (let iter = 0; iter < ITERATIONS; iter++) {
    for (const c of active) {
      const a = byId.get(c.objectIds[0]);
      const b = c.objectIds[1] ? byId.get(c.objectIds[1]) : undefined;
      if (!a) continue;

      switch (c.type) {
        case 'horizontal': {
          if (isFixed(a)) break;
          const seg = getLineEndpoints(a);
          if (seg) {
            const avgY = (seg.p1.y + seg.p2.y) / 2;
            applyLineEndpoints(a, { x: seg.p1.x, y: avgY }, { x: seg.p2.x, y: avgY });
          } else {
            a.rotation = 0;
          }
          break;
        }
        case 'vertical': {
          if (isFixed(a)) break;
          const seg = getLineEndpoints(a);
          if (seg) {
            const avgX = (seg.p1.x + seg.p2.x) / 2;
            applyLineEndpoints(a, { x: avgX, y: seg.p1.y }, { x: avgX, y: seg.p2.y });
          } else {
            a.rotation = 90;
          }
          break;
        }
        case 'parallel': {
          if (!b) break;
          if (!isFixed(b)) {
            rotateLineOrObjectToAngle(b, getLineAngleRad(a));
          } else if (!isFixed(a)) {
            rotateLineOrObjectToAngle(a, getLineAngleRad(b));
          }
          break;
        }
        case 'perpendicular': {
          if (!b) break;
          if (!isFixed(b)) {
            rotateLineOrObjectToAngle(b, getLineAngleRad(a) + Math.PI / 2);
          } else if (!isFixed(a)) {
            rotateLineOrObjectToAngle(a, getLineAngleRad(b) - Math.PI / 2);
          }
          break;
        }
        case 'coincident':
        case 'concentric': {
          if (!b) break;
          const ca = getCenter(a);
          const cb = getCenter(b);
          if (!isFixed(a) && !isFixed(b)) {
            const mx = (ca.x + cb.x) / 2;
            const my = (ca.y + cb.y) / 2;
            setCenter(a, mx, my);
            setCenter(b, mx, my);
          } else if (!isFixed(b)) {
            setCenter(b, ca.x, ca.y);
          } else if (!isFixed(a)) {
            setCenter(a, cb.x, cb.y);
          }
          break;
        }
        case 'tangent': {
          if (!b) break;
          const ca = getCenter(a);
          const cb = getCenter(b);
          const ra = Math.min(a.width, a.height) / 2;
          const rb = Math.min(b.width, b.height) / 2;
          const targetDist = ra + rb;
          const dx = cb.x - ca.x;
          const dy = cb.y - ca.y;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;
          if (!isFixed(b)) {
            setCenter(b, ca.x + ux * targetDist, ca.y + uy * targetDist);
          } else if (!isFixed(a)) {
            setCenter(a, cb.x - ux * targetDist, cb.y - uy * targetDist);
          }
          break;
        }
        case 'equalLength': {
          if (!b) break;
          const sa = getLineEndpoints(a);
          const sb = getLineEndpoints(b);
          const la = sa ? Math.hypot(sa.p2.x - sa.p1.x, sa.p2.y - sa.p1.y) : a.width;
          if (!isFixed(b)) {
            if (sb) {
              const ang = Math.atan2(sb.p2.y - sb.p1.y, sb.p2.x - sb.p1.x);
              applyLineEndpoints(b, sb.p1, {
                x: sb.p1.x + la * Math.cos(ang),
                y: sb.p1.y + la * Math.sin(ang),
              });
            } else {
              b.width = la;
            }
          }
          break;
        }
        case 'equalRadius': {
          if (!b) break;
          const d = Math.min(a.width, a.height);
          if (!isFixed(b)) {
            const cb = getCenter(b);
            b.width = d;
            b.height = d;
            setCenter(b, cb.x, cb.y);
          }
          break;
        }
        case 'symmetric': {
          if (!b) break;
          const ca = getCenter(a);
          const cb = getCenter(b);
          if (!isFixed(b)) {
            if (c.axis === 'x') {
              setCenter(b, ca.x, cb.y);
            } else {
              setCenter(b, cb.x, ca.y);
            }
          }
          break;
        }
        case 'distance': {
          const targetPx = Math.max(4, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
          if (b) {
            const ca = getCenter(a);
            const cb = getCenter(b);
            const dx = cb.x - ca.x;
            const dy = cb.y - ca.y;
            const d = Math.hypot(dx, dy) || 1;
            const ux = dx / d;
            const uy = dy / d;
            if (!isFixed(b)) {
              setCenter(b, ca.x + ux * targetPx, ca.y + uy * targetPx);
            } else if (!isFixed(a)) {
              setCenter(a, cb.x - ux * targetPx, cb.y - uy * targetPx);
            }
          } else if (!isFixed(a)) {
            const seg = getLineEndpoints(a);
            if (seg) {
              const ang = Math.atan2(seg.p2.y - seg.p1.y, seg.p2.x - seg.p1.x);
              applyLineEndpoints(a, seg.p1, {
                x: seg.p1.x + targetPx * Math.cos(ang),
                y: seg.p1.y + targetPx * Math.sin(ang),
              });
            } else {
              a.width = targetPx;
            }
          }
          break;
        }
        case 'horizontalDistance': {
          const targetPx = Math.max(4, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
          if (b) {
            const ca = getCenter(a);
            const cb = getCenter(b);
            const sign = cb.x >= ca.x ? 1 : -1;
            if (!isFixed(b)) setCenter(b, ca.x + sign * targetPx, cb.y);
            else if (!isFixed(a)) setCenter(a, cb.x - sign * targetPx, ca.y);
          } else if (!isFixed(a)) {
            a.width = targetPx;
          }
          break;
        }
        case 'verticalDistance': {
          const targetPx = Math.max(4, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
          if (b) {
            const ca = getCenter(a);
            const cb = getCenter(b);
            const sign = cb.y >= ca.y ? 1 : -1;
            if (!isFixed(b)) setCenter(b, cb.x, ca.y + sign * targetPx);
            else if (!isFixed(a)) setCenter(a, ca.x, cb.y - sign * targetPx);
          } else if (!isFixed(a)) {
            a.height = targetPx;
          }
          break;
        }
        case 'radius': {
          if (isFixed(a)) break;
          const targetR = Math.max(4, convertUnitToPx(c.targetValue ?? 1, c.unit ?? unit, scaleRatio, dpi));
          const ca = getCenter(a);
          a.width = targetR * 2;
          a.height = targetR * 2;
          setCenter(a, ca.x, ca.y);
          break;
        }
        case 'diameter': {
          if (isFixed(a)) break;
          const targetD = Math.max(8, convertUnitToPx(c.targetValue ?? 2, c.unit ?? unit, scaleRatio, dpi));
          const ca = getCenter(a);
          a.width = targetD;
          a.height = targetD;
          setCenter(a, ca.x, ca.y);
          break;
        }
        case 'angle': {
          const targetRad = ((c.targetValue ?? 45) * Math.PI) / 180;
          if (b && !isFixed(b)) {
            rotateLineOrObjectToAngle(b, getLineAngleRad(a) + targetRad);
          } else if (!isFixed(a)) {
            rotateLineOrObjectToAngle(a, targetRad);
          }
          break;
        }
        case 'fixed':
          break;
      }
    }
  }

  // Verify actual residuals
  const TOLERANCE = 1.25;
  let maxResidual = 0;
  let solvedCount = 0;
  const conflictingIds: string[] = [];

  for (const c of active) {
    const res = computeResidualForConstraint(c, byId, unit, scaleRatio, dpi);
    maxResidual = Math.max(maxResidual, res);
    if (res <= TOLERANCE) {
      solvedCount++;
    } else {
      conflictingIds.push(c.id);
    }
  }

  const constrainedObjectIds = new Set<string>();
  for (const c of active) {
    for (const id of c.objectIds) constrainedObjectIds.add(id);
  }
  const freeObjectsCount = work.filter((o) => constrainedObjectIds.has(o.id) && !isFixed(o)).length;
  const estimatedTotalDof = freeObjectsCount * 3;
  const effectiveConstraints = active.filter((c) => c.type !== 'fixed').length;
  const degreesOfFreedom = Math.max(0, estimatedTotalDof - effectiveConstraints);

  const status: ConstraintSolveResult['status'] =
    conflictingIds.length > 0
      ? 'conflicting'
      : degreesOfFreedom === 0 && solvedCount === active.length
      ? 'fullyConstrained'
      : 'underConstrained';

  const message =
    status === 'conflicting'
      ? `Conflict detected in ${conflictingIds.length} constraint(s) (max error ${maxResidual.toFixed(2)}).`
      : status === 'fullyConstrained'
      ? `Verified: All ${solvedCount} constraint(s) satisfied with 0 DOF remaining.`
      : `Solved ${solvedCount}/${active.length} constraint(s). ${degreesOfFreedom} DOF remaining (Under-constrained).`;

  const synced = recomputeAssociativeDimensions(work, settings);
  return {
    objects: synced,
    result: {
      status,
      solvedCount,
      totalActive: active.length,
      maxResidual: Math.round(maxResidual * 1000) / 1000,
      degreesOfFreedom,
      conflictingIds,
      message,
      verifiedAt: new Date().toISOString(),
    },
  };
}
