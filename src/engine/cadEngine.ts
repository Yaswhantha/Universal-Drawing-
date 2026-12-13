import type {
  CadArrowStyle,
  CadBlockDefinition,
  CadDimensionStyle,
  CadDimensionType,
  CadMetadata,
  CadNumberFormat,
  CadRefAnchor,
  CadSnapMode,
  CanvasObject,
  CanvasSettings,
  MeasurementUnit,
  Point2D,
} from '../types/studio';
import {
  generateId,
  getObjectBounds,
  objectLocalToWorld,
  rotatePoint,
  snapPoint,
} from './geometry';
import { buildShapeVariantPoints, convertShapeToPath, offsetPathPoints } from './vectorEngine';

export const DEFAULT_CAD_SNAP_MODES: Record<CadSnapMode, boolean> = {
  endpoint: true,
  midpoint: true,
  center: true,
  intersection: true,
  perpendicular: true,
  tangent: true,
  nearest: true,
  quadrant: true,
  extension: true,
  parallel: true,
  insertion: true,
  grid: true,
};

export function createDefaultCadDimStyle(
  overrides?: Partial<CadDimensionStyle>
): CadDimensionStyle {
  return {
    fontFamily: 'Plus Jakarta Sans',
    textHeight: 12,
    textColor: '#0f172a',
    textPosition: 'centered',
    textOrientation: 'horizontal',
    lineColor: '#1d4ed8',
    lineWidth: 1.5,
    lineStyle: 'solid',
    extLength: 8,
    extOffset: 4,
    dimOffset: 28,
    dimSpacing: 26,
    arrowStyle: 'filled',
    arrowSize: 8,
    numberFormat: 'decimal',
    precision: 2,
    rounding: 0,
    ...overrides,
  };
}

export function convertPxToUnit(
  px: number,
  unit: MeasurementUnit = 'in',
  scaleRatio = 1,
  dpi = 96
): number {
  const scaledPx = px * Math.max(0.01, scaleRatio);
  const safeDpi = Math.max(12, dpi);
  switch (unit) {
    case 'in':
      return scaledPx / safeDpi;
    case 'ft':
      return scaledPx / (safeDpi * 12);
    case 'm':
      return (scaledPx / safeDpi) * 0.0254;
    case 'pt':
      return (scaledPx / safeDpi) * 72;
    case 'mm':
      return (scaledPx / safeDpi) * 25.4;
    case 'cm':
      return (scaledPx / safeDpi) * 2.54;
    case 'px':
    default:
      return scaledPx;
  }
}

export function convertUnitToPx(
  value: number,
  unit: MeasurementUnit = 'in',
  scaleRatio = 1,
  dpi = 96
): number {
  const safeScale = Math.max(0.01, scaleRatio);
  const safeDpi = Math.max(12, dpi);
  let px: number;
  switch (unit) {
    case 'in':
      px = value * safeDpi;
      break;
    case 'ft':
      px = value * safeDpi * 12;
      break;
    case 'm':
      px = (value / 0.0254) * safeDpi;
      break;
    case 'pt':
      px = (value / 72) * safeDpi;
      break;
    case 'mm':
      px = (value / 25.4) * safeDpi;
      break;
    case 'cm':
      px = (value / 2.54) * safeDpi;
      break;
    case 'px':
    default:
      px = value;
  }
  return px / safeScale;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatInchesAsFraction(inches: number, denominator = 16): string {
  const sign = inches < 0 ? '-' : '';
  const abs = Math.abs(inches);
  const whole = Math.floor(abs + 1e-6);
  const fracNum = Math.round((abs - whole) * denominator);
  if (fracNum === 0) return `${sign}${whole}"`;
  if (fracNum >= denominator) return `${sign}${whole + 1}"`;
  const div = gcd(fracNum, denominator);
  const num = fracNum / div;
  const den = denominator / div;
  return whole > 0 ? `${sign}${whole} ${num}/${den}"` : `${sign}${num}/${den}"`;
}

export function formatCadNumber(
  px: number,
  unit: MeasurementUnit = 'in',
  scaleRatio = 1,
  dpi = 96,
  options?: {
    precision?: number;
    numberFormat?: CadNumberFormat;
    rounding?: number;
  }
): string {
  const format = options?.numberFormat ?? 'decimal';
  const precision = options?.precision;
  const rounding = options?.rounding ?? 0;

  let val = convertPxToUnit(px, unit, scaleRatio, dpi);
  if (rounding > 0) {
    val = Math.round(val / rounding) * rounding;
  }

  if (format === 'fractional') {
    const inches = convertPxToUnit(px, 'in', scaleRatio, dpi);
    if (unit === 'in' || unit === 'ft') {
      return formatInchesAsFraction(unit === 'ft' ? inches : inches, 16);
    }
    return formatInchesAsFraction(val, 16).replace('"', ` ${unit}`);
  }

  if (format === 'architectural') {
    const totalInches = convertPxToUnit(px, 'in', scaleRatio, dpi);
    const feet = Math.floor(Math.abs(totalInches) / 12);
    const remInches = Math.abs(totalInches) - feet * 12;
    const sign = totalInches < 0 ? '-' : '';
    const inchStr = formatInchesAsFraction(remInches, 16);
    return feet > 0 ? `${sign}${feet}'-${inchStr}` : `${sign}${inchStr}`;
  }

  if (format === 'feetInches') {
    const totalInches = convertPxToUnit(px, 'in', scaleRatio, dpi);
    const feet = Math.floor(Math.abs(totalInches) / 12);
    const remInches = Math.abs(totalInches) - feet * 12;
    const prec = precision ?? 2;
    const sign = totalInches < 0 ? '-' : '';
    return `${sign}${feet}' ${remInches.toFixed(prec)}"`;
  }

  if (format === 'engineering') {
    const prec = precision ?? 3;
    return `${val.toExponential(Math.max(1, Math.min(4, prec)))} ${unit}`;
  }

  if (unit === 'px') return `${Math.round(val)} px`;
  if (unit === 'pt') return `${val.toFixed(precision ?? 1)} pt`;
  if (unit === 'mm') return `${val.toFixed(precision ?? 1)} mm`;
  if (unit === 'cm') return `${val.toFixed(precision ?? 2)} cm`;
  if (unit === 'ft') return `${val.toFixed(precision ?? 3)} ft`;
  if (unit === 'm') return `${val.toFixed(precision ?? 3)} m`;
  return `${val.toFixed(precision ?? 2)} in`;
}

export function formatCadMeasurement(
  px: number,
  unit: MeasurementUnit = 'in',
  scaleRatio = 1,
  dpi = 96,
  decimalPrecision?: number,
  numberFormat: CadNumberFormat = 'decimal'
): string {
  return formatCadNumber(px, unit, scaleRatio, dpi, {
    precision: decimalPrecision,
    numberFormat,
  });
}

export function computeCadDistanceAndAngle(
  p1: Point2D,
  p2: Point2D
): { distancePx: number; angleDeg: number } {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const distancePx = Math.hypot(dx, dy);
  const angleDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  return { distancePx, angleDeg };
}

export function computeAngleBetweenThreePoints(
  a: Point2D,
  vertex: Point2D,
  b: Point2D
): number {
  const v1x = a.x - vertex.x;
  const v1y = a.y - vertex.y;
  const v2x = b.x - vertex.x;
  const v2y = b.y - vertex.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 < 1e-6 || mag2 < 1e-6) return 0;
  const cosTheta = Math.max(
    -1,
    Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2))
  );
  return Math.round(((Math.acos(cosTheta) * 180) / Math.PI) * 100) / 100;
}

export type CadToolKind =
  | 'line'
  | 'dimension'
  | 'angle'
  | 'circle'
  | 'arc'
  | 'construction'
  | 'centerLine'
  | 'centerMark'
  | 'leader'
  | 'hatch'
  | 'parallel'
  | 'perpendicular';

export interface ComputedDimensionGeometry {
  dimType: CadDimensionType;
  measuredPx: number;
  measuredValue: number;
  angleDeg: number;
  label: string;
  dimStart: Point2D;
  dimEnd: Point2D;
  extLines: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  dimLines: Array<{ x1: number; y1: number; x2: number; y2: number; dashed?: boolean }>;
  arcPath?: string;
  arrows: Array<{ x: number; y: number; angleRad: number; style: CadArrowStyle }>;
  labelPos: Point2D;
  labelAngleDeg: number;
  bounds: { x: number; y: number; width: number; height: number };
}

export function computeCadDimensionGeometry(
  cad: CadMetadata,
  fallbackPoints: Point2D[],
  settings?: {
    unit?: MeasurementUnit;
    scaleRatio?: number;
    dpi?: number;
    decimalPrecision?: number;
    anglePrecision?: number;
  }
): ComputedDimensionGeometry {
  const dimType: CadDimensionType =
    cad.dimensionType ?? (cad.kind === 'angle' ? 'angular' : cad.kind === 'centerMark' ? 'centerMark' : cad.kind === 'leader' ? 'leader' : cad.kind === 'centerLine' ? 'centerline' : 'linear');

  const style = createDefaultCadDimStyle(cad.style);
  const unit = cad.unit ?? settings?.unit ?? 'in';
  const scaleRatio = cad.scaleRatio ?? settings?.scaleRatio ?? 1;
  const dpi = settings?.dpi ?? 96;
  const decPrec = cad.style?.precision ?? settings?.decimalPrecision ?? (unit === 'mm' ? 1 : unit === 'ft' || unit === 'm' ? 3 : 2);
  const angPrec = settings?.anglePrecision ?? 1;
  const pts = cad.points && cad.points.length > 0 ? cad.points : fallbackPoints;

  const p1 = pts[0] ?? { x: 0, y: 0 };
  const p2 = pts[1] ?? { x: p1.x + 80, y: p1.y };
  const p3 = pts[2];
  const dimOffset = cad.dimLineOffset ?? style.dimOffset;

  let measuredPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  let measuredValue = convertPxToUnit(measuredPx, unit, scaleRatio, dpi);
  let angleDeg = ((Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI + 360) % 360;
  let dimStart = p1;
  let dimEnd = p2;
  const extLines: ComputedDimensionGeometry['extLines'] = [];
  const dimLines: ComputedDimensionGeometry['dimLines'] = [];
  const arrows: ComputedDimensionGeometry['arrows'] = [];
  let arcPath: string | undefined;
  let labelPos: Point2D = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  let labelAngleDeg = 0;
  let autoLabel = '';

  const extGap = Math.max(0, style.extOffset);
  const extOver = Math.max(0, style.extLength);

  if (dimType === 'angular') {
    const vertex = p3 ? p1 : (cad.vertexPoint ?? { x: p1.x, y: p2.y });
    const legA = p3 ? p2 : p1;
    const legB = p3 ? p3 : p2;
    angleDeg = computeAngleBetweenThreePoints(legA, vertex, legB);
    measuredPx = angleDeg;
    measuredValue = angleDeg;

    const a1 = Math.atan2(legA.y - vertex.y, legA.x - vertex.x);
    const a2 = Math.atan2(legB.y - vertex.y, legB.x - vertex.x);
    const r = Math.max(24, Math.abs(dimOffset) || 44);

    // Shortest sweep from a1 to a2
    let sweep = a2 - a1;
    while (sweep > Math.PI) sweep -= Math.PI * 2;
    while (sweep < -Math.PI) sweep += Math.PI * 2;
    const sweepFlag = sweep >= 0 ? 1 : 0;

    const arcStart = { x: vertex.x + r * Math.cos(a1), y: vertex.y + r * Math.sin(a1) };
    const arcEnd = { x: vertex.x + r * Math.cos(a2), y: vertex.y + r * Math.sin(a2) };
    dimStart = arcStart;
    dimEnd = arcEnd;
    arcPath = `M ${arcStart.x.toFixed(2)} ${arcStart.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 ${sweepFlag} ${arcEnd.x.toFixed(2)} ${arcEnd.y.toFixed(2)}`;

    extLines.push(
      {
        x1: vertex.x + extGap * Math.cos(a1),
        y1: vertex.y + extGap * Math.sin(a1),
        x2: vertex.x + (r + extOver) * Math.cos(a1),
        y2: vertex.y + (r + extOver) * Math.sin(a1),
      },
      {
        x1: vertex.x + extGap * Math.cos(a2),
        y1: vertex.y + extGap * Math.sin(a2),
        x2: vertex.x + (r + extOver) * Math.cos(a2),
        y2: vertex.y + (r + extOver) * Math.sin(a2),
      }
    );

    const tangentSign = sweep >= 0 ? 1 : -1;
    arrows.push(
      { x: arcStart.x, y: arcStart.y, angleRad: a1 - (Math.PI / 2) * tangentSign, style: style.arrowStyle },
      { x: arcEnd.x, y: arcEnd.y, angleRad: a2 + (Math.PI / 2) * tangentSign, style: style.arrowStyle }
    );

    const midAngle = a1 + sweep / 2;
    labelPos = {
      x: vertex.x + r * Math.cos(midAngle),
      y: vertex.y + r * Math.sin(midAngle),
    };
    autoLabel = `${angleDeg.toFixed(angPrec)}°`;
  } else if (dimType === 'radius' || dimType === 'diameter') {
    const center = p1;
    const rim = p2;
    const dx = rim.x - center.x;
    const dy = rim.y - center.y;
    const radiusPx = Math.max(4, Math.hypot(dx, dy));
    const ux = dx / (radiusPx || 1);
    const uy = dy / (radiusPx || 1);
    const oppRim = { x: center.x - ux * radiusPx, y: center.y - uy * radiusPx };

    dimStart = dimType === 'diameter' ? oppRim : center;
    dimEnd = rim;
    dimLines.push({ x1: dimStart.x, y1: dimStart.y, x2: dimEnd.x, y2: dimEnd.y });

    const ang = Math.atan2(uy, ux);
    arrows.push({ x: dimEnd.x, y: dimEnd.y, angleRad: ang, style: style.arrowStyle });
    if (dimType === 'diameter') {
      arrows.push({ x: dimStart.x, y: dimStart.y, angleRad: ang + Math.PI, style: style.arrowStyle });
    }

    measuredPx = dimType === 'diameter' ? radiusPx * 2 : radiusPx;
    measuredValue = convertPxToUnit(measuredPx, unit, scaleRatio, dpi);
    const formatted = formatCadNumber(measuredPx, unit, scaleRatio, dpi, {
      precision: decPrec,
      numberFormat: style.numberFormat,
      rounding: style.rounding,
    });
    autoLabel = `${dimType === 'diameter' ? 'Ø' : 'R'} ${formatted}`;
    labelPos = {
      x: (dimStart.x + dimEnd.x) / 2,
      y: (dimStart.y + dimEnd.y) / 2,
    };
    labelAngleDeg = style.textOrientation === 'aligned' ? (ang * 180) / Math.PI : 0;
  } else if (dimType === 'arcLength') {
    const vertex = p3 ? p1 : { x: (p1.x + p2.x) / 2, y: Math.max(p1.y, p2.y) + 40 };
    const aPt = p3 ? p2 : p1;
    const bPt = p3 ? p3 : p2;
    const r = Math.max(12, Math.hypot(aPt.x - vertex.x, aPt.y - vertex.y));
    const a1 = Math.atan2(aPt.y - vertex.y, aPt.x - vertex.x);
    const a2 = Math.atan2(bPt.y - vertex.y, bPt.x - vertex.x);
    let sweep = a2 - a1;
    while (sweep > Math.PI) sweep -= Math.PI * 2;
    while (sweep < -Math.PI) sweep += Math.PI * 2;
    const sweepFlag = sweep >= 0 ? 1 : 0;
    const dimR = Math.max(16, r + dimOffset);

    const arcStart = { x: vertex.x + dimR * Math.cos(a1), y: vertex.y + dimR * Math.sin(a1) };
    const arcEnd = { x: vertex.x + dimR * Math.cos(a2), y: vertex.y + dimR * Math.sin(a2) };
    dimStart = arcStart;
    dimEnd = arcEnd;
    arcPath = `M ${arcStart.x.toFixed(2)} ${arcStart.y.toFixed(2)} A ${dimR.toFixed(2)} ${dimR.toFixed(2)} 0 0 ${sweepFlag} ${arcEnd.x.toFixed(2)} ${arcEnd.y.toFixed(2)}`;

    extLines.push(
      {
        x1: aPt.x + Math.sign(dimOffset || 1) * extGap * Math.cos(a1),
        y1: aPt.y + Math.sign(dimOffset || 1) * extGap * Math.sin(a1),
        x2: vertex.x + (dimR + Math.sign(dimOffset || 1) * extOver) * Math.cos(a1),
        y2: vertex.y + (dimR + Math.sign(dimOffset || 1) * extOver) * Math.sin(a1),
      },
      {
        x1: bPt.x + Math.sign(dimOffset || 1) * extGap * Math.cos(a2),
        y1: bPt.y + Math.sign(dimOffset || 1) * extGap * Math.sin(a2),
        x2: vertex.x + (dimR + Math.sign(dimOffset || 1) * extOver) * Math.cos(a2),
        y2: vertex.y + (dimR + Math.sign(dimOffset || 1) * extOver) * Math.sin(a2),
      }
    );

    const tangentSign = sweep >= 0 ? 1 : -1;
    arrows.push(
      { x: arcStart.x, y: arcStart.y, angleRad: a1 - (Math.PI / 2) * tangentSign, style: style.arrowStyle },
      { x: arcEnd.x, y: arcEnd.y, angleRad: a2 + (Math.PI / 2) * tangentSign, style: style.arrowStyle }
    );

    measuredPx = r * Math.abs(sweep);
    measuredValue = convertPxToUnit(measuredPx, unit, scaleRatio, dpi);
    angleDeg = (Math.abs(sweep) * 180) / Math.PI;
    const midAngle = a1 + sweep / 2;
    labelPos = { x: vertex.x + dimR * Math.cos(midAngle), y: vertex.y + dimR * Math.sin(midAngle) };
    autoLabel = `⌒ ${formatCadNumber(measuredPx, unit, scaleRatio, dpi, { precision: decPrec, numberFormat: style.numberFormat, rounding: style.rounding })}`;
  } else if (dimType === 'ordinate') {
    const dx = Math.abs(p2.x - p1.x);
    const dy = Math.abs(p2.y - p1.y);
    const showY = dx >= dy;
    const elbow = showY ? { x: p2.x, y: p1.y } : { x: p1.x, y: p2.y };
    dimLines.push({ x1: p1.x, y1: p1.y, x2: elbow.x, y2: elbow.y });
    dimLines.push({ x1: elbow.x, y1: elbow.y, x2: p2.x, y2: p2.y });
    measuredPx = showY ? p1.y : p1.x;
    measuredValue = convertPxToUnit(measuredPx, unit, scaleRatio, dpi);
    autoLabel = `${showY ? 'Y' : 'X'} ${formatCadNumber(measuredPx, unit, scaleRatio, dpi, { precision: decPrec, numberFormat: style.numberFormat, rounding: style.rounding })}`;
    labelPos = { x: p2.x, y: p2.y };
  } else if (dimType === 'leader' || dimType === 'multileader') {
    const tip = p1;
    const shoulder = p2;
    const dir = shoulder.x >= tip.x ? 1 : -1;
    const landing = p3 ?? { x: shoulder.x + dir * 34, y: shoulder.y };
    dimStart = tip;
    dimEnd = landing;
    dimLines.push({ x1: tip.x, y1: tip.y, x2: shoulder.x, y2: shoulder.y });
    dimLines.push({ x1: shoulder.x, y1: shoulder.y, x2: landing.x, y2: landing.y });
    if (dimType === 'multileader' && pts.length > 3) {
      for (let extra = 3; extra < pts.length; extra++) {
        const extraTip = pts[extra];
        dimLines.push({ x1: extraTip.x, y1: extraTip.y, x2: shoulder.x, y2: shoulder.y });
        arrows.push({
          x: extraTip.x,
          y: extraTip.y,
          angleRad: Math.atan2(extraTip.y - shoulder.y, extraTip.x - shoulder.x),
          style: style.arrowStyle,
        });
      }
    }
    const ang = Math.atan2(tip.y - shoulder.y, tip.x - shoulder.x);
    arrows.push({ x: tip.x, y: tip.y, angleRad: ang, style: style.arrowStyle });
    autoLabel = cad.annotation || (dimType === 'multileader' ? 'MULTI-CALLOUT' : 'CALLOUT NOTE');
    labelPos = { x: landing.x + dir * 6, y: landing.y };
  } else if (dimType === 'centerMark') {
    const center = p1;
    const markR = Math.max(12, p2 ? Math.hypot(p2.x - p1.x, p2.y - p1.y) : 28);
    const arm = markR + 6;
    const gap = Math.min(5, markR * 0.25);
    dimLines.push(
      { x1: center.x - arm, y1: center.y, x2: center.x - gap, y2: center.y },
      { x1: center.x + gap, y1: center.y, x2: center.x + arm, y2: center.y },
      { x1: center.x - gap * 0.7, y1: center.y, x2: center.x + gap * 0.7, y2: center.y },
      { x1: center.x, y1: center.y - arm, x2: center.x, y2: center.y - gap },
      { x1: center.x, y1: center.y + gap, x2: center.x, y2: center.y + arm },
      { x1: center.x, y1: center.y - gap * 0.7, x2: center.x, y2: center.y + gap * 0.7 }
    );
    measuredPx = markR * 2;
    measuredValue = convertPxToUnit(measuredPx, unit, scaleRatio, dpi);
    autoLabel = '';
    labelPos = center;
  } else if (dimType === 'centerline') {
    dimStart = p1;
    dimEnd = p2;
    dimLines.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, dashed: true });
    measuredPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    measuredValue = convertPxToUnit(measuredPx, unit, scaleRatio, dpi);
    autoLabel = `CL ${formatCadNumber(measuredPx, unit, scaleRatio, dpi, { precision: decPrec, numberFormat: style.numberFormat })}`;
    labelPos = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 - 8 };
  } else {
    // 'linear' | 'horizontal' | 'vertical' | 'aligned' | 'baseline' | 'continuous'
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const effectiveMode: 'horizontal' | 'vertical' | 'aligned' =
      dimType === 'horizontal'
        ? 'horizontal'
        : dimType === 'vertical'
        ? 'vertical'
        : dimType === 'aligned'
        ? 'aligned'
        : Math.abs(dx) >= Math.abs(dy)
        ? 'horizontal'
        : 'vertical';

    if (effectiveMode === 'horizontal') {
      const refY = dimOffset <= 0 ? Math.min(p1.y, p2.y) : Math.max(p1.y, p2.y);
      const dimY = refY + dimOffset;
      const sign1 = dimY >= p1.y ? 1 : -1;
      const sign2 = dimY >= p2.y ? 1 : -1;
      dimStart = { x: p1.x, y: dimY };
      dimEnd = { x: p2.x, y: dimY };
      extLines.push(
        { x1: p1.x, y1: p1.y + sign1 * extGap, x2: p1.x, y2: dimY + sign1 * extOver },
        { x1: p2.x, y1: p2.y + sign2 * extGap, x2: p2.x, y2: dimY + sign2 * extOver }
      );
      dimLines.push({ x1: dimStart.x, y1: dimStart.y, x2: dimEnd.x, y2: dimEnd.y });
      const dir = p2.x >= p1.x ? 0 : Math.PI;
      arrows.push(
        { x: dimStart.x, y: dimStart.y, angleRad: dir + Math.PI, style: style.arrowStyle },
        { x: dimEnd.x, y: dimEnd.y, angleRad: dir, style: style.arrowStyle }
      );
      measuredPx = Math.abs(dx);
      labelAngleDeg = 0;
    } else if (effectiveMode === 'vertical') {
      const refX = dimOffset <= 0 ? Math.min(p1.x, p2.x) : Math.max(p1.x, p2.x);
      const dimX = refX + dimOffset;
      const sign1 = dimX >= p1.x ? 1 : -1;
      const sign2 = dimX >= p2.x ? 1 : -1;
      dimStart = { x: dimX, y: p1.y };
      dimEnd = { x: dimX, y: p2.y };
      extLines.push(
        { x1: p1.x + sign1 * extGap, y1: p1.y, x2: dimX + sign1 * extOver, y2: p1.y },
        { x1: p2.x + sign2 * extGap, y1: p2.y, x2: dimX + sign2 * extOver, y2: p2.y }
      );
      dimLines.push({ x1: dimStart.x, y1: dimStart.y, x2: dimEnd.x, y2: dimEnd.y });
      const dir = p2.y >= p1.y ? Math.PI / 2 : -Math.PI / 2;
      arrows.push(
        { x: dimStart.x, y: dimStart.y, angleRad: dir + Math.PI, style: style.arrowStyle },
        { x: dimEnd.x, y: dimEnd.y, angleRad: dir, style: style.arrowStyle }
      );
      measuredPx = Math.abs(dy);
      labelAngleDeg = style.textOrientation === 'aligned' ? -90 : 0;
    } else {
      // aligned
      const chord = Math.hypot(dx, dy) || 1;
      const ux = dx / chord;
      const uy = dy / chord;
      const nx = -uy;
      const ny = ux;
      const nSign = dimOffset >= 0 ? 1 : -1;
      dimStart = { x: p1.x + nx * dimOffset, y: p1.y + ny * dimOffset };
      dimEnd = { x: p2.x + nx * dimOffset, y: p2.y + ny * dimOffset };
      extLines.push(
        {
          x1: p1.x + nx * nSign * extGap,
          y1: p1.y + ny * nSign * extGap,
          x2: dimStart.x + nx * nSign * extOver,
          y2: dimStart.y + ny * nSign * extOver,
        },
        {
          x1: p2.x + nx * nSign * extGap,
          y1: p2.y + ny * nSign * extGap,
          x2: dimEnd.x + nx * nSign * extOver,
          y2: dimEnd.y + ny * nSign * extOver,
        }
      );
      dimLines.push({ x1: dimStart.x, y1: dimStart.y, x2: dimEnd.x, y2: dimEnd.y });
      const ang = Math.atan2(dy, dx);
      arrows.push(
        { x: dimStart.x, y: dimStart.y, angleRad: ang + Math.PI, style: style.arrowStyle },
        { x: dimEnd.x, y: dimEnd.y, angleRad: ang, style: style.arrowStyle }
      );
      measuredPx = chord;
      let deg = (ang * 180) / Math.PI;
      if (deg > 90) deg -= 180;
      if (deg < -90) deg += 180;
      labelAngleDeg = style.textOrientation === 'aligned' ? deg : 0;
    }

    measuredValue = convertPxToUnit(measuredPx, unit, scaleRatio, dpi);
    autoLabel = formatCadNumber(measuredPx, unit, scaleRatio, dpi, {
      precision: decPrec,
      numberFormat: style.numberFormat,
      rounding: style.rounding,
    });
    labelPos = {
      x: (dimStart.x + dimEnd.x) / 2,
      y: (dimStart.y + dimEnd.y) / 2,
    };
  }

  if (cad.textOffset) {
    labelPos = {
      x: labelPos.x + cad.textOffset.x,
      y: labelPos.y + cad.textOffset.y,
    };
  }

  const label = cad.isOverridden && cad.overriddenText !== undefined ? cad.overriddenText : autoLabel;

  // Compute bounding box covering all geometry points + label
  const allXs: number[] = [labelPos.x - 24, labelPos.x + 24];
  const allYs: number[] = [labelPos.y - 12, labelPos.y + 12];
  for (const p of pts) {
    allXs.push(p.x);
    allYs.push(p.y);
  }
  for (const seg of [...extLines, ...dimLines]) {
    allXs.push(seg.x1, seg.x2);
    allYs.push(seg.y1, seg.y2);
  }
  const minX = Math.min(...allXs);
  const minY = Math.min(...allYs);
  const maxX = Math.max(...allXs);
  const maxY = Math.max(...allYs);

  return {
    dimType,
    measuredPx,
    measuredValue,
    angleDeg,
    label,
    dimStart,
    dimEnd,
    extLines,
    dimLines,
    arcPath,
    arrows,
    labelPos,
    labelAngleDeg,
    bounds: {
      x: minX,
      y: minY,
      width: Math.max(16, maxX - minX),
      height: Math.max(16, maxY - minY),
    },
  };
}

export function createCadDimensionObject(params: {
  dimensionType: CadDimensionType;
  points: Point2D[];
  layerId: string;
  unit?: MeasurementUnit;
  scaleRatio?: number;
  dpi?: number;
  decimalPrecision?: number;
  anglePrecision?: number;
  dimLineOffset?: number;
  style?: Partial<CadDimensionStyle>;
  refObjectId?: string;
  refObjectId2?: string;
  refAnchor?: CadRefAnchor;
  refAnchor2?: CadRefAnchor;
  baselineRefId?: string;
  annotation?: string;
}): CanvasObject {
  const style = createDefaultCadDimStyle(params.style);
  const unit = params.unit ?? 'in';
  const scaleRatio = params.scaleRatio ?? 1;
  const dpi = params.dpi ?? 96;

  const cad: CadMetadata = {
    kind:
      params.dimensionType === 'angular'
        ? 'angle'
        : params.dimensionType === 'centerMark'
        ? 'centerMark'
        : params.dimensionType === 'leader'
        ? 'leader'
        : params.dimensionType === 'centerline'
        ? 'centerLine'
        : 'dimension',
    dimensionType: params.dimensionType,
    unit,
    scaleRatio,
    points: params.points.map((p) => ({ x: p.x, y: p.y })),
    dimLineOffset: params.dimLineOffset ?? style.dimOffset,
    refObjectId: params.refObjectId,
    refObjectId2: params.refObjectId2,
    refAnchor: params.refAnchor,
    refAnchor2: params.refAnchor2,
    baselineRefId: params.baselineRefId,
    annotation: params.annotation,
    style,
  };

  const geom = computeCadDimensionGeometry(cad, params.points, {
    unit,
    scaleRatio,
    dpi,
    decimalPrecision: params.decimalPrecision,
    anglePrecision: params.anglePrecision,
  });

  cad.measuredValue = geom.measuredValue;
  cad.angleDeg = Number(geom.angleDeg.toFixed(params.anglePrecision ?? 1));
  cad.annotation = geom.label || params.annotation;

  const titlePrefix =
    params.dimensionType === 'angular'
      ? 'Angular Dim'
      : params.dimensionType === 'radius'
      ? 'Radius Dim'
      : params.dimensionType === 'diameter'
      ? 'Diameter Dim'
      : params.dimensionType === 'arcLength'
      ? 'Arc Length Dim'
      : params.dimensionType === 'leader'
      ? 'Leader Callout'
      : params.dimensionType === 'centerMark'
      ? 'Center Mark'
      : params.dimensionType === 'ordinate'
      ? 'Ordinate Dim'
      : 'Dimension';

  return {
    id: generateId('dim'),
    name: cad.annotation ? `${titlePrefix} (${cad.annotation})` : titlePrefix,
    kind: 'path',
    layerId: params.layerId,
    x: geom.bounds.x,
    y: geom.bounds.y,
    width: geom.bounds.width,
    height: geom.bounds.height,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: style.lineColor,
    strokeWidth: style.lineWidth,
    strokeStyle: style.lineStyle,
    points: params.points.map((p) => ({
      x: p.x - geom.bounds.x,
      y: p.y - geom.bounds.y,
    })),
    closed: false,
    cad,
  };
}

export function createCadObjectFromPoints(
  kind: CadToolKind,
  p1: Point2D,
  p2: Point2D,
  layerId: string,
  unit: MeasurementUnit = 'in',
  scaleRatio = 1,
  stroke = '#0f172a',
  dpi = 96,
  decimalPrecision = 2,
  anglePrecision = 1
): CanvasObject {
  if (kind === 'dimension') {
    return createCadDimensionObject({
      dimensionType: 'linear',
      points: [p1, p2],
      layerId,
      unit,
      scaleRatio,
      dpi,
      decimalPrecision,
      anglePrecision,
      dimLineOffset: -28,
      style: { lineColor: '#1d4ed8', textColor: '#0f172a' },
    });
  }

  if (kind === 'angle') {
    return createCadDimensionObject({
      dimensionType: 'angular',
      points: [{ x: p1.x, y: p2.y }, p1, p2],
      layerId,
      unit,
      scaleRatio,
      dpi,
      decimalPrecision,
      anglePrecision,
      dimLineOffset: 44,
      style: { lineColor: '#7c3aed', textColor: '#0f172a' },
    });
  }

  if (kind === 'centerMark') {
    return createCadDimensionObject({
      dimensionType: 'centerMark',
      points: [p1, p2],
      layerId,
      unit,
      scaleRatio,
      dpi,
      style: { lineColor: '#dc2626' },
    });
  }

  if (kind === 'leader') {
    return createCadDimensionObject({
      dimensionType: 'leader',
      points: [p1, p2],
      layerId,
      unit,
      scaleRatio,
      dpi,
      annotation: 'DETAIL NOTE',
      style: { lineColor: '#0f172a', textColor: '#0f172a' },
    });
  }

  const { distancePx, angleDeg } = computeCadDistanceAndAngle(p1, p2);
  const minX = Math.min(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const width = Math.max(12, Math.abs(p2.x - p1.x));
  const height = Math.max(12, Math.abs(p2.y - p1.y));

  if (kind === 'circle') {
    const cx = p1.x;
    const cy = p1.y;
    const r = Math.max(12, distancePx);
    return {
      id: generateId('cad'),
      name: `CAD Circle (R=${formatCadMeasurement(r, unit, scaleRatio, dpi, decimalPrecision)})`,
      kind: 'shape',
      shapeVariant: 'circle',
      layerId,
      x: cx - r,
      y: cy - r,
      width: r * 2,
      height: r * 2,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fill: 'none',
      stroke,
      strokeWidth: 1.8,
      strokeStyle: 'solid',
      cad: {
        kind: 'circle',
        unit,
        scaleRatio,
        measuredValue: convertPxToUnit(r * 2, unit, scaleRatio, dpi),
        annotation: `Ø ${formatCadMeasurement(r * 2, unit, scaleRatio, dpi, decimalPrecision)}`,
      },
    };
  }

  if (kind === 'arc') {
    const r = Math.max(16, distancePx);
    return {
      id: generateId('cad'),
      name: `CAD Arc (R=${formatCadMeasurement(r, unit, scaleRatio, dpi, decimalPrecision)})`,
      kind: 'shape',
      shapeVariant: 'arc',
      layerId,
      x: p1.x - r,
      y: p1.y - r / 2,
      width: r * 2,
      height: r,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fill: 'none',
      stroke,
      strokeWidth: 1.8,
      strokeStyle: 'solid',
      cad: {
        kind: 'arc',
        unit,
        scaleRatio,
        measuredValue: convertPxToUnit(r, unit, scaleRatio, dpi),
        angleDeg: 180,
        annotation: `R ${formatCadMeasurement(r, unit, scaleRatio, dpi, decimalPrecision)}`,
      },
    };
  }

  const label =
    kind === 'construction'
      ? `Const (${angleDeg.toFixed(anglePrecision)}°)`
      : kind === 'centerLine'
      ? `CL ${formatCadMeasurement(distancePx, unit, scaleRatio, dpi, decimalPrecision)}`
      : formatCadMeasurement(distancePx, unit, scaleRatio, dpi, decimalPrecision);

  return {
    id: generateId('cad'),
    name:
      kind === 'construction'
        ? 'Construction Line'
        : kind === 'centerLine'
        ? 'Center Line'
        : kind === 'parallel'
        ? `Parallel (${label})`
        : kind === 'perpendicular'
        ? `Perpendicular (${label})`
        : `CAD Line (${label})`,
    kind: 'path',
    layerId,
    x: minX,
    y: minY,
    width,
    height,
    rotation: 0,
    opacity: kind === 'construction' ? 0.65 : 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: kind === 'construction' ? '#0284c7' : kind === 'centerLine' ? '#dc2626' : stroke,
    strokeWidth: kind === 'construction' || kind === 'centerLine' ? 1.4 : 2,
    strokeStyle: kind === 'construction' ? 'dashed' : kind === 'centerLine' ? 'dotted' : 'solid',
    points: [
      { x: p1.x - minX, y: p1.y - minY },
      { x: p2.x - minX, y: p2.y - minY },
    ],
    closed: false,
    cad: {
      kind,
      unit,
      scaleRatio,
      measuredValue: convertPxToUnit(distancePx, unit, scaleRatio, dpi),
      angleDeg: Number(angleDeg.toFixed(anglePrecision)),
      annotation: label,
      points: [p1, p2],
    },
  };
}

// =========================================================================
// Associative Dimension Engine
// =========================================================================

export function resolveObjectAnchorWorld(
  obj: CanvasObject,
  anchor: CadRefAnchor = 'c'
): Point2D {
  const b = getObjectBounds(obj);
  let rx = 0.5;
  let ry = 0.5;
  switch (anchor) {
    case 'nw':
      rx = 0;
      ry = 0;
      break;
    case 'n':
    case 'edge_top':
      rx = 0.5;
      ry = 0;
      break;
    case 'ne':
      rx = 1;
      ry = 0;
      break;
    case 'w':
    case 'edge_left':
      rx = 0;
      ry = 0.5;
      break;
    case 'e':
    case 'edge_right':
      rx = 1;
      ry = 0.5;
      break;
    case 'sw':
      rx = 0;
      ry = 1;
      break;
    case 's':
    case 'edge_bottom':
      rx = 0.5;
      ry = 1;
      break;
    case 'se':
      rx = 1;
      ry = 1;
      break;
    case 'c':
    case 'center':
    default:
      rx = 0.5;
      ry = 0.5;
  }
  const local = { x: rx * b.width, y: ry * b.height };
  return objectLocalToWorld(local, { ...obj, x: b.x, y: b.y, width: b.width, height: b.height });
}

export function resolveObjectDimensionPoints(
  obj: CanvasObject,
  cad: CadMetadata,
  obj2?: CanvasObject
): Point2D[] | null {
  const b = getObjectBounds(obj);
  const anchor = cad.refAnchor;
  if (anchor === 'width') {
    const useBottom = (cad.dimLineOffset ?? 0) > 0;
    return [
      resolveObjectAnchorWorld(obj, useBottom ? 'sw' : 'nw'),
      resolveObjectAnchorWorld(obj, useBottom ? 'se' : 'ne'),
    ];
  }
  if (anchor === 'height') {
    const useLeft = (cad.dimLineOffset ?? 0) < 0;
    return [
      resolveObjectAnchorWorld(obj, useLeft ? 'nw' : 'ne'),
      resolveObjectAnchorWorld(obj, useLeft ? 'sw' : 'se'),
    ];
  }
  if (anchor === 'radius' || anchor === 'diameter') {
    const center = resolveObjectAnchorWorld(obj, 'c');
    const rim = resolveObjectAnchorWorld(obj, 'e');
    return [center, rim];
  }
  if (anchor === 'arc') {
    const center = objectLocalToWorld({ x: b.width / 2, y: b.height }, obj);
    const p1 = objectLocalToWorld({ x: 0, y: b.height }, obj);
    const p2 = objectLocalToWorld({ x: b.width, y: b.height }, obj);
    return [center, p1, p2];
  }
  if (anchor && (cad.refAnchor2 || obj2)) {
    const target2 = obj2 ?? obj;
    return [
      resolveObjectAnchorWorld(obj, anchor),
      resolveObjectAnchorWorld(target2, cad.refAnchor2 ?? anchor),
    ];
  }
  return null;
}

export function createAssociativeDimensionForObject(
  targetObj: CanvasObject,
  dimensionType: CadDimensionType,
  layerId: string,
  settings?: Partial<CanvasSettings>,
  offsetPx?: number
): CanvasObject {
  const unit = settings?.unit ?? 'in';
  const scaleRatio = settings?.cadScaleRatio ?? 1;
  const dpi = settings?.dpi ?? 96;
  const style = createDefaultCadDimStyle(settings?.cadDimStyle);
  const defaultOffset = offsetPx ?? (dimensionType === 'vertical' ? 28 : -28);

  let points: Point2D[];
  let refAnchor: CadRefAnchor = 'width';
  let refAnchor2: CadRefAnchor | undefined;

  if (dimensionType === 'vertical') {
    refAnchor = 'height';
    points = [
      resolveObjectAnchorWorld(targetObj, defaultOffset < 0 ? 'nw' : 'ne'),
      resolveObjectAnchorWorld(targetObj, defaultOffset < 0 ? 'sw' : 'se'),
    ];
  } else if (dimensionType === 'radius' || dimensionType === 'diameter' || dimensionType === 'centerMark') {
    refAnchor = 'radius';
    points = [
      resolveObjectAnchorWorld(targetObj, 'c'),
      resolveObjectAnchorWorld(targetObj, 'e'),
    ];
  } else if (dimensionType === 'arcLength') {
    refAnchor = 'arc';
    const b = getObjectBounds(targetObj);
    points = [
      objectLocalToWorld({ x: b.width / 2, y: b.height }, targetObj),
      objectLocalToWorld({ x: 0, y: b.height }, targetObj),
      objectLocalToWorld({ x: b.width, y: b.height }, targetObj),
    ];
  } else if (dimensionType === 'angular') {
    refAnchor = 'nw';
    refAnchor2 = 'se';
    points = [
      resolveObjectAnchorWorld(targetObj, 'sw'),
      resolveObjectAnchorWorld(targetObj, 'nw'),
      resolveObjectAnchorWorld(targetObj, 'se'),
    ];
  } else {
    refAnchor = 'width';
    points = [
      resolveObjectAnchorWorld(targetObj, defaultOffset > 0 ? 'sw' : 'nw'),
      resolveObjectAnchorWorld(targetObj, defaultOffset > 0 ? 'se' : 'ne'),
    ];
  }

  return createCadDimensionObject({
    dimensionType,
    points,
    layerId,
    unit,
    scaleRatio,
    dpi,
    decimalPrecision: settings?.cadDecimalPrecision,
    anglePrecision: settings?.cadAnglePrecision,
    dimLineOffset: defaultOffset,
    style,
    refObjectId: targetObj.id,
    refAnchor,
    refAnchor2,
  });
}

export function recomputeAssociativeDimensions(
  objects: CanvasObject[],
  settings?: Partial<CanvasSettings>
): CanvasObject[] {
  const byId = new Map<string, CanvasObject>();
  for (const obj of objects) {
    byId.set(obj.id, obj);
  }

  const unit = settings?.unit;
  const scaleRatio = settings?.cadScaleRatio;
  const dpi = settings?.dpi;
  const decPrec = settings?.cadDecimalPrecision;
  const angPrec = settings?.cadAnglePrecision;

  let changed = false;
  const nextObjects = objects.map((obj) => {
    if (!obj.cad) return obj;

    // Update circle / arc CAD annotations cleanly if units changed or object resized
    if (obj.kind === 'shape' && (obj.cad.kind === 'circle' || obj.cad.kind === 'arc')) {
      const r = Math.min(obj.width, obj.height) / 2;
      const effUnit = unit ?? obj.cad.unit ?? 'in';
      const effScale = scaleRatio ?? obj.cad.scaleRatio ?? 1;
      const effDpi = dpi ?? 96;
      const measuredPx = obj.cad.kind === 'circle' ? r * 2 : r;
      const val = convertPxToUnit(measuredPx, effUnit, effScale, effDpi);
      const prefix = obj.cad.kind === 'circle' ? 'Ø' : 'R';
      const ann = `${prefix} ${formatCadMeasurement(measuredPx, effUnit, effScale, effDpi, decPrec)}`;
      if (obj.cad.annotation !== ann || obj.cad.unit !== effUnit) {
        changed = true;
        return {
          ...obj,
          cad: {
            ...obj.cad,
            unit: effUnit,
            scaleRatio: effScale,
            measuredValue: val,
            annotation: ann,
          },
        };
      }
      return obj;
    }

    const isDim =
      obj.cad.kind === 'dimension' ||
      obj.cad.kind === 'angle' ||
      obj.cad.kind === 'centerMark' ||
      obj.cad.kind === 'leader' ||
      Boolean(obj.cad.dimensionType);

    if (!isDim) return obj;

    let updatedPoints = obj.cad.points;
    let detached = obj.cad.detached;

    if (obj.cad.refObjectId && !obj.cad.lockedPosition) {
      const target1 = byId.get(obj.cad.refObjectId);
      const target2 = obj.cad.refObjectId2 ? byId.get(obj.cad.refObjectId2) : undefined;
      if (!target1 || (obj.cad.refObjectId2 && !target2)) {
        detached = true;
      } else {
        detached = false;
        const resolved = resolveObjectDimensionPoints(target1, obj.cad, target2);
        if (resolved) {
          updatedPoints = resolved;
        }
      }
    }

    const fallbackPoints = (obj.points ?? []).map((p) => ({
      x: obj.x + p.x,
      y: obj.y + p.y,
    }));
    const nextCad: CadMetadata = {
      ...obj.cad,
      unit: unit ?? obj.cad.unit ?? 'in',
      scaleRatio: scaleRatio ?? obj.cad.scaleRatio ?? 1,
      points: updatedPoints ?? fallbackPoints,
      detached,
    };

    const geom = computeCadDimensionGeometry(nextCad, fallbackPoints, {
      unit: nextCad.unit,
      scaleRatio: nextCad.scaleRatio,
      dpi,
      decimalPrecision: decPrec,
      anglePrecision: angPrec,
    });

    const nextMeasuredVal = geom.measuredValue;
    const nextAngleDeg = Number(geom.angleDeg.toFixed(angPrec ?? 1));
    const nextAnnotation = geom.label;

    const geomChanged =
      detached !== obj.cad.detached ||
      nextCad.unit !== obj.cad.unit ||
      Math.abs((obj.cad.measuredValue ?? -1) - nextMeasuredVal) > 1e-4 ||
      obj.cad.annotation !== nextAnnotation ||
      Math.abs(obj.x - geom.bounds.x) > 0.2 ||
      Math.abs(obj.y - geom.bounds.y) > 0.2 ||
      Math.abs(obj.width - geom.bounds.width) > 0.2 ||
      Math.abs(obj.height - geom.bounds.height) > 0.2;

    if (!geomChanged) return obj;
    changed = true;
    return {
      ...obj,
      x: geom.bounds.x,
      y: geom.bounds.y,
      width: geom.bounds.width,
      height: geom.bounds.height,
      points: (nextCad.points ?? fallbackPoints).map((p) => ({
        x: p.x - geom.bounds.x,
        y: p.y - geom.bounds.y,
      })),
      cad: {
        ...nextCad,
        measuredValue: nextMeasuredVal,
        angleDeg: nextAngleDeg,
        annotation: nextAnnotation,
      },
    };
  });

  return changed ? nextObjects : objects;
}

export function isCadDimensionObject(obj: CanvasObject | null | undefined): boolean {
  if (!obj?.cad) return false;
  return (
    obj.cad.kind === 'dimension' ||
    obj.cad.kind === 'angle' ||
    obj.cad.kind === 'centerMark' ||
    obj.cad.kind === 'leader' ||
    obj.cad.kind === 'multileader' ||
    Boolean(obj.cad.dimensionType)
  );
}

export function reattachCadDimensionToObject(
  dimObj: CanvasObject,
  targetObj: CanvasObject,
  settings?: Partial<CanvasSettings>,
  targetObj2?: CanvasObject
): CanvasObject {
  if (!dimObj.cad) return dimObj;
  const dimType = dimObj.cad.dimensionType ?? 'linear';
  let refAnchor: CadRefAnchor = dimObj.cad.refAnchor ?? 'width';
  let refAnchor2: CadRefAnchor | undefined = dimObj.cad.refAnchor2;

  if (!targetObj2) {
    if (dimType === 'vertical') {
      refAnchor = 'height';
      refAnchor2 = undefined;
    } else if (dimType === 'radius' || dimType === 'diameter' || dimType === 'centerMark') {
      refAnchor = 'radius';
      refAnchor2 = undefined;
    } else if (dimType === 'arcLength') {
      refAnchor = 'arc';
      refAnchor2 = undefined;
    } else if (dimType === 'angular') {
      refAnchor = 'nw';
      refAnchor2 = 'se';
    } else {
      refAnchor = 'width';
      refAnchor2 = undefined;
    }
  } else {
    refAnchor = dimObj.cad.refAnchor ?? 'c';
    refAnchor2 = dimObj.cad.refAnchor2 ?? 'c';
  }

  const nextCadBase: CadMetadata = {
    ...dimObj.cad,
    refObjectId: targetObj.id,
    refObjectId2: targetObj2?.id,
    refAnchor,
    refAnchor2,
    detached: false,
    lockedPosition: false,
  };

  const resolvedPoints =
    resolveObjectDimensionPoints(targetObj, nextCadBase, targetObj2) ??
    dimObj.cad.points ??
    [];
  const nextCad: CadMetadata = {
    ...nextCadBase,
    unit: settings?.unit ?? nextCadBase.unit ?? 'in',
    scaleRatio: settings?.cadScaleRatio ?? nextCadBase.scaleRatio ?? 1,
    points: resolvedPoints,
  };

  const geom = computeCadDimensionGeometry(nextCad, resolvedPoints, {
    unit: nextCad.unit,
    scaleRatio: nextCad.scaleRatio,
    dpi: settings?.dpi,
    decimalPrecision: settings?.cadDecimalPrecision,
    anglePrecision: settings?.cadAnglePrecision,
  });

  return {
    ...dimObj,
    x: geom.bounds.x,
    y: geom.bounds.y,
    width: geom.bounds.width,
    height: geom.bounds.height,
    points: resolvedPoints.map((p) => ({
      x: p.x - geom.bounds.x,
      y: p.y - geom.bounds.y,
    })),
    cad: {
      ...nextCad,
      measuredValue: geom.measuredValue,
      angleDeg: Number(geom.angleDeg.toFixed(settings?.cadAnglePrecision ?? 1)),
      annotation: geom.label,
    },
  };
}

export function detachCadDimensionToStatic(dimObj: CanvasObject): CanvasObject {
  if (!dimObj.cad) return dimObj;
  return {
    ...dimObj,
    cad: {
      ...dimObj.cad,
      refObjectId: undefined,
      refObjectId2: undefined,
      refAnchor: undefined,
      refAnchor2: undefined,
      detached: false,
    },
  };
}

// =========================================================================
// 9-Mode CAD Snapping Engine
// =========================================================================

export interface CadSnapResult {
  point: Point2D;
  mode: CadSnapMode;
  label: string;
  objectId?: string;
  anchor?: CadRefAnchor;
}

interface WorldSegment {
  objectId: string;
  a: Point2D;
  b: Point2D;
}

interface WorldCircle {
  objectId: string;
  cx: number;
  cy: number;
  r: number;
}

function extractSnapGeometry(objects: CanvasObject[]): {
  endpoints: { objectId: string; pt: Point2D; anchor?: CadRefAnchor }[];
  midpoints: { objectId: string; pt: Point2D }[];
  centers: { objectId: string; pt: Point2D }[];
  quadrants: { objectId: string; pt: Point2D; anchor: CadRefAnchor }[];
  segments: WorldSegment[];
  circles: WorldCircle[];
} {
  const endpoints: { objectId: string; pt: Point2D; anchor?: CadRefAnchor }[] = [];
  const midpoints: { objectId: string; pt: Point2D }[] = [];
  const centers: { objectId: string; pt: Point2D }[] = [];
  const quadrants: { objectId: string; pt: Point2D; anchor: CadRefAnchor }[] = [];
  const segments: WorldSegment[] = [];
  const circles: WorldCircle[] = [];

  for (const obj of objects) {
    if (!obj.visible || obj.cad?.dimensionType || obj.cad?.kind === 'dimension') continue;

    const b = getObjectBounds(obj);
    const center = resolveObjectAnchorWorld(obj, 'c');
    centers.push({ objectId: obj.id, pt: center });

    if (obj.kind === 'shape' && (obj.shapeVariant === 'circle' || obj.shapeVariant === 'ellipse')) {
      const r = Math.min(b.width, b.height) / 2;
      if (Math.abs(b.width - b.height) < 2) {
        circles.push({ objectId: obj.id, cx: center.x, cy: center.y, r });
      }
      for (const anchor of ['n', 'e', 's', 'w'] as const) {
        quadrants.push({ objectId: obj.id, pt: resolveObjectAnchorWorld(obj, anchor), anchor });
      }
      continue;
    }

    if (obj.points && obj.points.length >= 2) {
      const worldPts = obj.points.map((p) => objectLocalToWorld(p, obj));
      for (let i = 0; i < worldPts.length; i++) {
        endpoints.push({ objectId: obj.id, pt: worldPts[i] });
        if (obj.closed || i < worldPts.length - 1) {
          const next = worldPts[(i + 1) % worldPts.length];
          segments.push({ objectId: obj.id, a: worldPts[i], b: next });
          midpoints.push({
            objectId: obj.id,
            pt: { x: (worldPts[i].x + next.x) / 2, y: (worldPts[i].y + next.y) / 2 },
          });
        }
      }
      continue;
    }

    if (obj.kind === 'shape') {
      const { points, closed } = buildShapeVariantPoints(obj.shapeVariant ?? 'rect', b.width, b.height, {
        cornerRadius: obj.cornerRadius,
        polygonSides: obj.polygonSides,
        starPoints: obj.starPoints,
      });
      const anchors: CadRefAnchor[] = ['nw', 'ne', 'se', 'sw'];
      if (obj.shapeVariant === 'rect' || obj.shapeVariant === 'roundedRect' || obj.shapeVariant === 'square') {
        for (const a of anchors) {
          endpoints.push({ objectId: obj.id, pt: resolveObjectAnchorWorld(obj, a), anchor: a });
        }
      }
      const worldPts = points.map((p) => objectLocalToWorld(p, obj));
      for (let i = 0; i < worldPts.length; i++) {
        if (!(obj.shapeVariant === 'rect' || obj.shapeVariant === 'roundedRect' || obj.shapeVariant === 'square')) {
          endpoints.push({ objectId: obj.id, pt: worldPts[i] });
        }
        if (closed || i < worldPts.length - 1) {
          const next = worldPts[(i + 1) % worldPts.length];
          segments.push({ objectId: obj.id, a: worldPts[i], b: next });
          midpoints.push({
            objectId: obj.id,
            pt: { x: (worldPts[i].x + next.x) / 2, y: (worldPts[i].y + next.y) / 2 },
          });
        }
      }
    }
  }

  return { endpoints, midpoints, centers, quadrants, segments, circles };
}

export function segmentIntersection(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  allowInfinite = false
): Point2D | null {
  const dx1 = a2.x - a1.x;
  const dy1 = a2.y - a1.y;
  const dx2 = b2.x - b1.x;
  const dy2 = b2.y - b1.y;
  const denom = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((b1.x - a1.x) * dy2 - (b1.y - a1.y) * dx2) / denom;
  const u = ((b1.x - a1.x) * dy1 - (b1.y - a1.y) * dx1) / denom;
  if (!allowInfinite && (t < -0.001 || t > 1.001 || u < -0.001 || u > 1.001)) {
    return null;
  }
  return {
    x: a1.x + t * dx1,
    y: a1.y + t * dy1,
  };
}

export function findCadSnapPoint(
  worldPt: Point2D,
  objects: CanvasObject[],
  settings?: Partial<CanvasSettings>,
  snapModesInput?: Partial<Record<CadSnapMode, boolean>>,
  referencePoint?: Point2D | null
): CadSnapResult | null {
  const tol = Math.max(6, settings?.cadSnapTolerance ?? 14);
  const modes: Record<CadSnapMode, boolean> = {
    ...DEFAULT_CAD_SNAP_MODES,
    ...(settings?.cadSnapModes ?? {}),
    ...(snapModesInput ?? {}),
  };

  const geo = extractSnapGeometry(objects);
  let best: CadSnapResult | null = null;
  let bestDist = tol;

  // Priority 1: Endpoint, Midpoint, Center, Quadrant, Intersection
  if (modes.endpoint) {
    for (const ep of geo.endpoints) {
      const d = Math.hypot(ep.pt.x - worldPt.x, ep.pt.y - worldPt.y);
      if (d <= bestDist) {
        bestDist = d;
        best = { point: ep.pt, mode: 'endpoint', label: 'Endpoint', objectId: ep.objectId, anchor: ep.anchor };
      }
    }
  }

  if (modes.intersection) {
    const segCount = Math.min(80, geo.segments.length);
    for (let i = 0; i < segCount; i++) {
      for (let j = i + 1; j < segCount; j++) {
        if (geo.segments[i].objectId === geo.segments[j].objectId) continue;
        const inter = segmentIntersection(geo.segments[i].a, geo.segments[i].b, geo.segments[j].a, geo.segments[j].b);
        if (inter) {
          const d = Math.hypot(inter.x - worldPt.x, inter.y - worldPt.y);
          if (d <= bestDist) {
            bestDist = d;
            best = { point: inter, mode: 'intersection', label: 'Intersection', objectId: geo.segments[i].objectId };
          }
        }
      }
    }
  }

  if (modes.center) {
    for (const c of geo.centers) {
      const d = Math.hypot(c.pt.x - worldPt.x, c.pt.y - worldPt.y);
      if (d <= bestDist) {
        bestDist = d;
        best = { point: c.pt, mode: 'center', label: 'Center', objectId: c.objectId, anchor: 'c' };
      }
    }
  }

  if (modes.quadrant) {
    for (const q of geo.quadrants) {
      const d = Math.hypot(q.pt.x - worldPt.x, q.pt.y - worldPt.y);
      if (d <= bestDist) {
        bestDist = d;
        best = { point: q.pt, mode: 'quadrant', label: 'Quadrant', objectId: q.objectId, anchor: q.anchor };
      }
    }
  }

  if (modes.midpoint) {
    for (const mp of geo.midpoints) {
      const d = Math.hypot(mp.pt.x - worldPt.x, mp.pt.y - worldPt.y);
      if (d <= bestDist) {
        bestDist = d;
        best = { point: mp.pt, mode: 'midpoint', label: 'Midpoint', objectId: mp.objectId };
      }
    }
  }

  if (best) return best;

  // Priority 2: Perpendicular & Tangent (when reference point exists)
  if (modes.perpendicular && referencePoint) {
    for (const seg of geo.segments) {
      const dx = seg.b.x - seg.a.x;
      const dy = seg.b.y - seg.a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-6) continue;
      const t = ((referencePoint.x - seg.a.x) * dx + (referencePoint.y - seg.a.y) * dy) / lenSq;
      if (t >= 0 && t <= 1) {
        const foot = { x: seg.a.x + t * dx, y: seg.a.y + t * dy };
        const d = Math.hypot(foot.x - worldPt.x, foot.y - worldPt.y);
        if (d <= bestDist) {
          bestDist = d;
          best = { point: foot, mode: 'perpendicular', label: 'Perpendicular', objectId: seg.objectId };
        }
      }
    }
  }

  if (modes.tangent && referencePoint) {
    for (const cir of geo.circles) {
      const dx = referencePoint.x - cir.cx;
      const dy = referencePoint.y - cir.cy;
      const dist = Math.hypot(dx, dy);
      if (dist > cir.r + 1) {
        const baseAng = Math.atan2(dy, dx);
        const alpha = Math.acos(cir.r / dist);
        for (const sign of [-1, 1]) {
          const ang = baseAng + sign * alpha;
          const tp = { x: cir.cx + cir.r * Math.cos(ang), y: cir.cy + cir.r * Math.sin(ang) };
          const d = Math.hypot(tp.x - worldPt.x, tp.y - worldPt.y);
          if (d <= bestDist) {
            bestDist = d;
            best = { point: tp, mode: 'tangent', label: 'Tangent', objectId: cir.objectId };
          }
        }
      }
    }
  }

  if (modes.insertion) {
    for (const obj of objects) {
      if (!obj.visible) continue;
      if (obj.kind === 'symbol' || obj.kind === 'text' || obj.kind === 'group' || obj.blockId) {
        const d = Math.hypot(obj.x - worldPt.x, obj.y - worldPt.y);
        if (d <= bestDist) {
          bestDist = d;
          best = { point: { x: obj.x, y: obj.y }, mode: 'insertion', label: 'Insertion', objectId: obj.id, anchor: 'nw' };
        }
      }
    }
  }

  if (best) return best;

  if (modes.extension && referencePoint) {
    for (const seg of geo.segments) {
      const dx = seg.b.x - seg.a.x;
      const dy = seg.b.y - seg.a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-6) continue;
      const t = ((worldPt.x - seg.a.x) * dx + (worldPt.y - seg.a.y) * dy) / lenSq;
      if (t < 0 || t > 1) {
        const extPt = { x: seg.a.x + t * dx, y: seg.a.y + t * dy };
        const d = Math.hypot(extPt.x - worldPt.x, extPt.y - worldPt.y);
        if (d <= bestDist) {
          bestDist = d;
          best = { point: extPt, mode: 'extension', label: 'Extension', objectId: seg.objectId };
        }
      }
    }
  }

  if (modes.parallel && referencePoint) {
    const curDx = worldPt.x - referencePoint.x;
    const curDy = worldPt.y - referencePoint.y;
    const curLen = Math.hypot(curDx, curDy);
    if (curLen > 8) {
      const curAng = Math.atan2(curDy, curDx);
      for (const seg of geo.segments) {
        const segAng = Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x);
        for (const candAng of [segAng, segAng + Math.PI]) {
          let diff = Math.abs(curAng - candAng);
          while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
          if (diff <= (5 * Math.PI) / 180) {
            const snapped = {
              x: referencePoint.x + curLen * Math.cos(candAng),
              y: referencePoint.y + curLen * Math.sin(candAng),
            };
            best = { point: snapped, mode: 'parallel', label: 'Parallel', objectId: seg.objectId };
            break;
          }
        }
        if (best) break;
      }
    }
  }

  if (best) return best;

  // Priority 3: Nearest point on segment or circle
  if (modes.nearest) {
    for (const seg of geo.segments) {
      const dx = seg.b.x - seg.a.x;
      const dy = seg.b.y - seg.a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((worldPt.x - seg.a.x) * dx + (worldPt.y - seg.a.y) * dy) / lenSq));
      const nearest = { x: seg.a.x + t * dx, y: seg.a.y + t * dy };
      const d = Math.hypot(nearest.x - worldPt.x, nearest.y - worldPt.y);
      if (d <= bestDist * 0.85) {
        bestDist = d;
        best = { point: nearest, mode: 'nearest', label: 'Nearest', objectId: seg.objectId };
      }
    }
    for (const cir of geo.circles) {
      const ang = Math.atan2(worldPt.y - cir.cy, worldPt.x - cir.cx);
      const nearest = { x: cir.cx + cir.r * Math.cos(ang), y: cir.cy + cir.r * Math.sin(ang) };
      const d = Math.hypot(nearest.x - worldPt.x, nearest.y - worldPt.y);
      if (d <= bestDist * 0.85) {
        bestDist = d;
        best = { point: nearest, mode: 'nearest', label: 'Nearest', objectId: cir.objectId };
      }
    }
  }

  if (best) return best;

  // Priority 4: Grid snap
  if (modes.grid && settings?.snapToGrid) {
    const snapped = snapPoint(worldPt, settings.gridSize ?? 24, true);
    return { point: snapped, mode: 'grid', label: 'Grid' };
  }

  return null;
}

export function applyOrthoAndPolarConstraint(
  origin: Point2D,
  cursor: Point2D,
  options: { orthoMode?: boolean; polarTracking?: boolean; polarAngleStep?: number }
): { point: Point2D; snappedAngleDeg?: number } {
  const dx = cursor.x - origin.x;
  const dy = cursor.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { point: cursor };

  if (options.orthoMode) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      return { point: { x: cursor.x, y: origin.y }, snappedAngleDeg: dx >= 0 ? 0 : 180 };
    }
    return { point: { x: origin.x, y: cursor.y }, snappedAngleDeg: dy >= 0 ? 90 : 270 };
  }

  if (options.polarTracking) {
    const step = Math.max(5, options.polarAngleStep ?? 45);
    const angDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    const nearest = Math.round(angDeg / step) * step;
    if (Math.abs(angDeg - nearest) <= 4.5) {
      const rad = (nearest * Math.PI) / 180;
      return {
        point: {
          x: Math.round((origin.x + dist * Math.cos(rad)) * 100) / 100,
          y: Math.round((origin.y + dist * Math.sin(rad)) * 100) / 100,
        },
        snappedAngleDeg: nearest % 360,
      };
    }
  }

  return { point: cursor };
}

// =========================================================================
// CAD Geometry Tools (Parallel, Perpendicular, Offset, Trim, Extend, Fillet, Chamfer, Mirror, Array, Hatch)
// =========================================================================

export function createGuidedCadLine(
  kind: 'parallel' | 'perpendicular',
  p1: Point2D,
  p2: Point2D,
  objects: CanvasObject[],
  layerId: string,
  unit: MeasurementUnit = 'in',
  scaleRatio = 1,
  stroke = '#0f172a',
  dpi = 96
): CanvasObject {
  const geo = extractSnapGeometry(objects);
  let refSeg: WorldSegment | null = null;
  let minDist = Infinity;
  for (const seg of geo.segments) {
    const mid = { x: (seg.a.x + seg.b.x) / 2, y: (seg.a.y + seg.b.y) / 2 };
    const d = Math.min(Math.hypot(p1.x - mid.x, p1.y - mid.y), Math.hypot(p1.x - seg.a.x, p1.y - seg.a.y));
    if (d < minDist) {
      minDist = d;
      refSeg = seg;
    }
  }

  let finalP2 = p2;
  if (refSeg) {
    const rdx = refSeg.b.x - refSeg.a.x;
    const rdy = refSeg.b.y - refSeg.a.y;
    const rLen = Math.hypot(rdx, rdy) || 1;
    let ux = rdx / rLen;
    let uy = rdy / rLen;
    if (kind === 'perpendicular') {
      [ux, uy] = [-uy, ux];
    }
    const proj = (p2.x - p1.x) * ux + (p2.y - p1.y) * uy;
    const mag = Math.abs(proj) < 12 ? (proj >= 0 ? 120 : -120) : proj;
    finalP2 = {
      x: Math.round((p1.x + ux * mag) * 100) / 100,
      y: Math.round((p1.y + uy * mag) * 100) / 100,
    };
  }

  return createCadObjectFromPoints(kind, p1, finalP2, layerId, unit, scaleRatio, stroke, dpi);
}

export function createOffsetCadObject(
  obj: CanvasObject,
  offsetPx: number,
  layerId: string
): CanvasObject {
  if (obj.kind === 'shape' && (obj.shapeVariant === 'circle' || obj.shapeVariant === 'ellipse')) {
    const nextW = Math.max(8, obj.width + offsetPx * 2);
    const nextH = Math.max(8, obj.height + offsetPx * 2);
    return {
      ...obj,
      id: generateId('offset'),
      name: `${obj.name} (Offset)`,
      layerId,
      x: obj.x - offsetPx,
      y: obj.y - offsetPx,
      width: nextW,
      height: nextH,
    };
  }

  if (obj.kind === 'shape' && (!obj.points || obj.points.length === 0)) {
    const converted = convertShapeToPath(obj);
    return createOffsetCadObject(converted, offsetPx, layerId);
  }

  const pts = obj.points ?? [];
  if (pts.length >= 2) {
    const abs = pts.map((p) => ({ ...p, x: obj.x + p.x, y: obj.y + p.y }));
    const shifted = offsetPathPoints(abs, Boolean(obj.closed), offsetPx);
    const minX = Math.min(...shifted.map((p) => p.x));
    const minY = Math.min(...shifted.map((p) => p.y));
    const maxX = Math.max(...shifted.map((p) => p.x));
    const maxY = Math.max(...shifted.map((p) => p.y));
    return {
      ...obj,
      id: generateId('offset'),
      name: `${obj.name} (Offset)`,
      kind: 'path',
      layerId,
      x: minX,
      y: minY,
      width: Math.max(8, maxX - minX),
      height: Math.max(8, maxY - minY),
      points: shifted.map((p) => ({ ...p, x: p.x - minX, y: p.y - minY })),
    };
  }

  return {
    ...obj,
    id: generateId('offset'),
    name: `${obj.name} (Offset)`,
    layerId,
    x: obj.x - offsetPx,
    y: obj.y - offsetPx,
    width: Math.max(8, obj.width + offsetPx * 2),
    height: Math.max(8, obj.height + offsetPx * 2),
  };
}

export function trimCadLineToNearestIntersection(
  lineObj: CanvasObject,
  clickWorld: Point2D,
  allObjects: CanvasObject[]
): CanvasObject | null {
  if (!lineObj.points || lineObj.points.length !== 2 || lineObj.closed) return null;
  const p1 = objectLocalToWorld(lineObj.points[0], lineObj);
  const p2 = objectLocalToWorld(lineObj.points[1], lineObj);
  const geo = extractSnapGeometry(allObjects.filter((o) => o.id !== lineObj.id));

  const cuts: { t: number; pt: Point2D }[] = [];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return null;

  for (const seg of geo.segments) {
    const inter = segmentIntersection(p1, p2, seg.a, seg.b);
    if (inter) {
      const t = ((inter.x - p1.x) * dx + (inter.y - p1.y) * dy) / lenSq;
      if (t > 0.02 && t < 0.98) {
        cuts.push({ t, pt: inter });
      }
    }
  }
  if (cuts.length === 0) return null;
  cuts.sort((a, b) => a.t - b.t);

  const clickT = ((clickWorld.x - p1.x) * dx + (clickWorld.y - p1.y) * dy) / lenSq;
  // Determine which end was clicked to trim away toward nearest cut
  const distToP1 = Math.hypot(clickWorld.x - p1.x, clickWorld.y - p1.y);
  const distToP2 = Math.hypot(clickWorld.x - p2.x, clickWorld.y - p2.y);

  let nextP1 = p1;
  let nextP2 = p2;
  if (distToP1 < distToP2) {
    const cut = cuts.find((c) => c.t >= clickT) ?? cuts[0];
    nextP1 = cut.pt;
  } else {
    const cut = [...cuts].reverse().find((c) => c.t <= clickT) ?? cuts[cuts.length - 1];
    nextP2 = cut.pt;
  }

  const minX = Math.min(nextP1.x, nextP2.x);
  const minY = Math.min(nextP1.y, nextP2.y);
  return {
    ...lineObj,
    x: minX,
    y: minY,
    width: Math.max(8, Math.abs(nextP2.x - nextP1.x)),
    height: Math.max(8, Math.abs(nextP2.y - nextP1.y)),
    rotation: 0,
    points: [
      { x: nextP1.x - minX, y: nextP1.y - minY },
      { x: nextP2.x - minX, y: nextP2.y - minY },
    ],
  };
}

export function extendCadLineToBoundary(
  lineObj: CanvasObject,
  clickWorld: Point2D,
  allObjects: CanvasObject[]
): CanvasObject | null {
  if (!lineObj.points || lineObj.points.length !== 2 || lineObj.closed) return null;
  const p1 = objectLocalToWorld(lineObj.points[0], lineObj);
  const p2 = objectLocalToWorld(lineObj.points[1], lineObj);
  const geo = extractSnapGeometry(allObjects.filter((o) => o.id !== lineObj.id));

  const extendFromEnd =
    Math.hypot(clickWorld.x - p2.x, clickWorld.y - p2.y) <=
    Math.hypot(clickWorld.x - p1.x, clickWorld.y - p1.y);

  const origin = extendFromEnd ? p1 : p2;
  const tip = extendFromEnd ? p2 : p1;
  const dx = tip.x - origin.x;
  const dy = tip.y - origin.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  let bestHit: Point2D | null = null;
  let bestDist = Infinity;

  for (const seg of geo.segments) {
    const hit = segmentIntersection(tip, { x: tip.x + ux * 4000, y: tip.y + uy * 4000 }, seg.a, seg.b, false);
    if (hit) {
      const dist = Math.hypot(hit.x - tip.x, hit.y - tip.y);
      if (dist > 1 && dist < bestDist) {
        bestDist = dist;
        bestHit = hit;
      }
    }
  }

  if (!bestHit) return null;
  const nextP1 = extendFromEnd ? p1 : bestHit;
  const nextP2 = extendFromEnd ? bestHit : p2;
  const minX = Math.min(nextP1.x, nextP2.x);
  const minY = Math.min(nextP1.y, nextP2.y);

  return {
    ...lineObj,
    x: minX,
    y: minY,
    width: Math.max(8, Math.abs(nextP2.x - nextP1.x)),
    height: Math.max(8, Math.abs(nextP2.y - nextP1.y)),
    rotation: 0,
    points: [
      { x: nextP1.x - minX, y: nextP1.y - minY },
      { x: nextP2.x - minX, y: nextP2.y - minY },
    ],
  };
}

export function createCadCornerFilletOrChamfer(
  objA: CanvasObject,
  objB: CanvasObject,
  sizePx: number,
  mode: 'fillet' | 'chamfer',
  layerId: string
): CanvasObject | null {
  if (!objA.points || objA.points.length < 2 || !objB.points || objB.points.length < 2) return null;
  const a1 = objectLocalToWorld(objA.points[0], objA);
  const a2 = objectLocalToWorld(objA.points[objA.points.length - 1], objA);
  const b1 = objectLocalToWorld(objB.points[0], objB);
  const b2 = objectLocalToWorld(objB.points[objB.points.length - 1], objB);

  const corner = segmentIntersection(a1, a2, b1, b2, true);
  if (!corner) return null;

  const farA = Math.hypot(a1.x - corner.x, a1.y - corner.y) >= Math.hypot(a2.x - corner.x, a2.y - corner.y) ? a1 : a2;
  const farB = Math.hypot(b1.x - corner.x, b1.y - corner.y) >= Math.hypot(b2.x - corner.x, b2.y - corner.y) ? b1 : b2;

  const lenA = Math.hypot(farA.x - corner.x, farA.y - corner.y) || 1;
  const lenB = Math.hypot(farB.x - corner.x, farB.y - corner.y) || 1;
  const trim = Math.min(sizePx, lenA * 0.48, lenB * 0.48);

  const pA: Point2D = {
    x: corner.x + ((farA.x - corner.x) / lenA) * trim,
    y: corner.y + ((farA.y - corner.y) / lenA) * trim,
  };
  const pB: Point2D = {
    x: corner.x + ((farB.x - corner.x) / lenB) * trim,
    y: corner.y + ((farB.y - corner.y) / lenB) * trim,
  };

  if (mode === 'fillet') {
    pA.smooth = true;
    pA.handleOut = { x: (corner.x - pA.x) * 0.55, y: (corner.y - pA.y) * 0.55 };
    pB.smooth = true;
    pB.handleIn = { x: (corner.x - pB.x) * 0.55, y: (corner.y - pB.y) * 0.55 };
  }

  const ptsAbs = [farA, pA, pB, farB];
  const minX = Math.min(...ptsAbs.map((p) => p.x));
  const minY = Math.min(...ptsAbs.map((p) => p.y));
  const maxX = Math.max(...ptsAbs.map((p) => p.x));
  const maxY = Math.max(...ptsAbs.map((p) => p.y));

  return {
    id: generateId('cad_fc'),
    name: mode === 'fillet' ? 'CAD Fillet Corner' : 'CAD Chamfer Corner',
    kind: 'path',
    layerId,
    x: minX,
    y: minY,
    width: Math.max(8, maxX - minX),
    height: Math.max(8, maxY - minY),
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: objA.stroke || '#0f172a',
    strokeWidth: objA.strokeWidth || 2,
    strokeStyle: 'solid',
    points: ptsAbs.map((p) => ({
      ...p,
      x: Math.round((p.x - minX) * 100) / 100,
      y: Math.round((p.y - minY) * 100) / 100,
    })),
    closed: false,
    smoothBezier: mode === 'fillet',
  };
}

export function mirrorCadObjects(
  objects: CanvasObject[],
  selectedIds: string[],
  axis: 'horizontal' | 'vertical'
): CanvasObject[] {
  const selected = objects.filter((o) => selectedIds.includes(o.id));
  if (selected.length === 0) return [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const obj of selected) {
    const b = getObjectBounds(obj);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const axisX = maxX + 16;
  const axisY = maxY + 16;

  return selected.map((obj) => {
    const clone: CanvasObject = JSON.parse(JSON.stringify(obj));
    clone.id = generateId('mir');
    clone.name = `${obj.name} (Mirrored)`;
    if (axis === 'horizontal') {
      clone.x = 2 * axisX - (obj.x + obj.width);
      clone.flipX = !obj.flipX;
    } else {
      clone.y = 2 * axisY - (obj.y + obj.height);
      clone.flipY = !obj.flipY;
    }
    return clone;
  });
}

export function createCadArrayObjects(
  selected: CanvasObject[],
  options: {
    mode: 'linear' | 'polar';
    rows?: number;
    cols?: number;
    spacingX?: number;
    spacingY?: number;
    count?: number;
    radius?: number;
  }
): CanvasObject[] {
  if (selected.length === 0) return [];
  const out: CanvasObject[] = [];
  if (options.mode === 'polar') {
    const count = Math.max(2, Math.min(24, options.count ?? 6));
    const radius = options.radius ?? 140;
    const base = selected[0];
    const cx = base.x + base.width / 2;
    const cy = base.y + base.height / 2 + radius;
    for (let i = 1; i < count; i++) {
      const angle = (i * 360) / count;
      for (const item of selected) {
        const clone: CanvasObject = JSON.parse(JSON.stringify(item));
        const itemCx = item.x + item.width / 2;
        const itemCy = item.y + item.height / 2;
        const rotatedCenter = rotatePoint(itemCx, itemCy, cx, cy, angle);
        clone.id = generateId('arr');
        clone.x = Math.round((rotatedCenter.x - item.width / 2) * 100) / 100;
        clone.y = Math.round((rotatedCenter.y - item.height / 2) * 100) / 100;
        clone.rotation = (item.rotation + angle) % 360;
        out.push(clone);
      }
    }
    return out;
  }

  const rows = Math.max(1, Math.min(8, options.rows ?? 1));
  const cols = Math.max(1, Math.min(8, options.cols ?? 3));
  const sx = options.spacingX ?? 140;
  const sy = options.spacingY ?? 120;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 && c === 0) continue;
      for (const item of selected) {
        const clone: CanvasObject = JSON.parse(JSON.stringify(item));
        clone.id = generateId('arr');
        clone.x = item.x + c * sx;
        clone.y = item.y + r * sy;
        out.push(clone);
      }
    }
  }
  return out;
}

export function createHatchForObject(
  obj: CanvasObject,
  pattern: 'diagonal' | 'cross' | 'dots' | 'brick' = 'diagonal',
  spacing = 14,
  layerId?: string
): CanvasObject {
  const b = getObjectBounds(obj);
  const w = b.width;
  const h = b.height;
  const step = Math.max(6, spacing);
  const segs: string[] = [];

  if (pattern === 'diagonal' || pattern === 'cross') {
    for (let x = -h; x <= w + h; x += step) {
      const x1 = Math.max(0, Math.min(w, x));
      const y1 = x < 0 ? -x : 0;
      const x2 = Math.max(0, Math.min(w, x + h));
      const y2 = x + h > w ? h - (x + h - w) : h;
      if (Math.hypot(x2 - x1, y2 - y1) > 1) {
        segs.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      }
    }
    if (pattern === 'cross') {
      for (let x = 0; x <= w + h; x += step) {
        const x1 = Math.min(w, x);
        const y1 = x > w ? x - w : 0;
        const x2 = Math.max(0, x - h);
        const y2 = x < h ? x : h;
        if (Math.hypot(x2 - x1, y2 - y1) > 1) {
          segs.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
        }
      }
    }
  } else if (pattern === 'brick') {
    let row = 0;
    for (let y = step; y < h; y += step) {
      segs.push(`M 0 ${y.toFixed(1)} L ${w.toFixed(1)} ${y.toFixed(1)}`);
      const offset = (row % 2) * (step * 0.5);
      for (let x = offset; x < w; x += step) {
        segs.push(`M ${x.toFixed(1)} ${(y - step).toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      row++;
    }
  } else {
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        segs.push(`M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 1.5).toFixed(1)} ${y.toFixed(1)}`);
      }
    }
  }

  return {
    id: generateId('hatch'),
    name: `CAD Hatch (${pattern})`,
    kind: 'path',
    layerId: layerId ?? obj.layerId,
    x: b.x,
    y: b.y,
    width: w,
    height: h,
    rotation: obj.rotation,
    opacity: 0.7,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: '#334155',
    strokeWidth: 1.1,
    strokeStyle: 'solid',
    svgPathD: segs.join(' '),
    cad: {
      kind: 'hatch',
      hatchPattern: pattern,
      hatchSpacing: step,
      refObjectId: obj.id,
    },
  };
}

/**
 * Exports CanvasObjects to a valid AutoCAD ASCII DXF (R12/R2000 compatible) ENTITIES section.
 */
export function exportObjectsToDxf(objects: CanvasObject[]): string {
  const lines: string[] = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$INSUNITS',
    '70',
    '4', // millimeters
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
  ];

  for (const obj of objects) {
    if (!obj.visible) continue;
    const layer = (obj.layerId || '0').replace(/[^a-zA-Z0-9_-]/g, '_');

    if (obj.kind === 'connector') {
      const x1 = obj.startX ?? obj.x;
      const y1 = -(obj.startY ?? obj.y);
      const x2 = obj.endX ?? obj.x + obj.width;
      const y2 = -(obj.endY ?? obj.y + obj.height);
      lines.push(
        '0',
        'LINE',
        '8',
        layer,
        '10',
        x1.toFixed(3),
        '20',
        y1.toFixed(3),
        '11',
        x2.toFixed(3),
        '21',
        y2.toFixed(3)
      );
      continue;
    }

    if (obj.shapeVariant === 'circle') {
      const cx = obj.x + obj.width / 2;
      const cy = -(obj.y + obj.height / 2);
      const r = Math.min(obj.width, obj.height) / 2;
      lines.push(
        '0',
        'CIRCLE',
        '8',
        layer,
        '10',
        cx.toFixed(3),
        '20',
        cy.toFixed(3),
        '40',
        r.toFixed(3)
      );
      continue;
    }

    if (obj.points && obj.points.length >= 2) {
      lines.push(
        '0',
        'LWPOLYLINE',
        '8',
        layer,
        '90',
        String(obj.points.length),
        '70',
        obj.closed ? '1' : '0'
      );
      for (const p of obj.points) {
        lines.push(
          '10',
          (obj.x + p.x).toFixed(3),
          '20',
          (-(obj.y + p.y)).toFixed(3)
        );
      }
      continue;
    }

    if (obj.kind === 'text' && obj.text?.content) {
      lines.push(
        '0',
        'TEXT',
        '8',
        layer,
        '10',
        obj.x.toFixed(3),
        '20',
        (-obj.y).toFixed(3),
        '40',
        String(obj.text.fontSize || 14),
        '1',
        obj.text.content.replace(/\r?\n/g, ' ')
      );
      continue;
    }

    // Fallback: bounding rectangle as closed LWPOLYLINE
    const x1 = obj.x;
    const y1 = -obj.y;
    const x2 = obj.x + obj.width;
    const y2 = -(obj.y + obj.height);
    lines.push(
      '0',
      'LWPOLYLINE',
      '8',
      layer,
      '90',
      '4',
      '70',
      '1',
      '10',
      x1.toFixed(3),
      '20',
      y1.toFixed(3),
      '10',
      x2.toFixed(3),
      '20',
      y1.toFixed(3),
      '10',
      x2.toFixed(3),
      '20',
      y2.toFixed(3),
      '10',
      x1.toFixed(3),
      '20',
      y2.toFixed(3)
    );
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

/**
 * Parses ASCII DXF LINE, CIRCLE, LWPOLYLINE, and TEXT entities into CanvasObjects.
 */
export function importDxfToObjects(
  dxfText: string,
  layerId: string
): CanvasObject[] {
  const rawLines = dxfText.split(/\r?\n/).map((l) => l.trim());
  const pairs: { code: number; val: string }[] = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = Number.parseInt(rawLines[i], 10);
    if (!Number.isNaN(code)) {
      pairs.push({ code, val: rawLines[i + 1] });
    }
  }

  const objects: CanvasObject[] = [];
  let inEntities = false;
  let entityType = '';
  let entityPairs: { code: number; val: string }[] = [];

  const flushEntity = () => {
    if (!entityType) return;
    if (entityType === 'LINE') {
      let x1 = 0;
      let y1 = 0;
      let x2 = 100;
      let y2 = 0;
      for (const p of entityPairs) {
        if (p.code === 10) x1 = Number.parseFloat(p.val) || 0;
        if (p.code === 20) y1 = -(Number.parseFloat(p.val) || 0);
        if (p.code === 11) x2 = Number.parseFloat(p.val) || 0;
        if (p.code === 21) y2 = -(Number.parseFloat(p.val) || 0);
      }
      objects.push(
        createCadObjectFromPoints('line', { x: x1, y: y1 }, { x: x2, y: y2 }, layerId)
      );
    } else if (entityType === 'CIRCLE') {
      let cx = 100;
      let cy = 100;
      let r = 40;
      for (const p of entityPairs) {
        if (p.code === 10) cx = Number.parseFloat(p.val) || 0;
        if (p.code === 20) cy = -(Number.parseFloat(p.val) || 0);
        if (p.code === 40) r = Math.max(4, Number.parseFloat(p.val) || 40);
      }
      objects.push({
        id: generateId('dxf_c'),
        name: 'DXF Circle',
        kind: 'shape',
        shapeVariant: 'circle',
        layerId,
        x: cx - r,
        y: cy - r,
        width: r * 2,
        height: r * 2,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: '#0f172a',
        strokeWidth: 1.8,
        strokeStyle: 'solid',
        cad: { kind: 'circle', unit: 'mm', scaleRatio: 1 },
      });
    } else if (entityType === 'LWPOLYLINE') {
      const pts: Point2D[] = [];
      let curX: number | null = null;
      let closed = false;
      for (const p of entityPairs) {
        if (p.code === 70) closed = (Number.parseInt(p.val, 10) & 1) === 1;
        if (p.code === 10) curX = Number.parseFloat(p.val) || 0;
        if (p.code === 20 && curX !== null) {
          pts.push({ x: curX, y: -(Number.parseFloat(p.val) || 0) });
          curX = null;
        }
      }
      if (pts.length >= 2) {
        const minX = Math.min(...pts.map((p) => p.x));
        const minY = Math.min(...pts.map((p) => p.y));
        const maxX = Math.max(...pts.map((p) => p.x));
        const maxY = Math.max(...pts.map((p) => p.y));
        objects.push({
          id: generateId('dxf_p'),
          name: 'DXF Polyline',
          kind: 'path',
          layerId,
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
          strokeWidth: 1.8,
          strokeStyle: 'solid',
          points: pts.map((p) => ({ x: p.x - minX, y: p.y - minY })),
          closed,
        });
      }
    } else if (entityType === 'TEXT') {
      let x = 100;
      let y = 100;
      let size = 16;
      let content = 'Text';
      for (const p of entityPairs) {
        if (p.code === 10) x = Number.parseFloat(p.val) || 0;
        if (p.code === 20) y = -(Number.parseFloat(p.val) || 0);
        if (p.code === 40) size = Math.max(10, Number.parseFloat(p.val) || 16);
        if (p.code === 1) content = p.val;
      }
      objects.push({
        id: generateId('dxf_t'),
        name: 'DXF Text',
        kind: 'text',
        layerId,
        x,
        y,
        width: Math.max(100, content.length * size * 0.65),
        height: Math.max(28, size * 1.6),
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content,
          fontFamily: 'Plus Jakarta Sans',
          fontSize: size,
          bold: false,
          italic: false,
          underline: false,
          align: 'left',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      });
    }
    entityType = '';
    entityPairs = [];
  };

  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i];
    if (p.code === 2 && p.val === 'ENTITIES') {
      inEntities = true;
      continue;
    }
    if (!inEntities) continue;
    if (p.code === 0) {
      flushEntity();
      if (p.val === 'ENDSEC' || p.val === 'EOF') {
        inEntities = false;
        continue;
      }
      entityType = p.val;
    } else if (entityType) {
      entityPairs.push(p);
    }
  }
  flushEntity();

  return objects;
}

// =========================================================================
// V6.0 CAD Blocks & DXF Compatibility Report
// =========================================================================

export function createCadBlockFromSelection(
  name: string,
  selectedObjects: CanvasObject[]
): CadBlockDefinition | null {
  if (selectedObjects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  for (const obj of selectedObjects) {
    const b = getObjectBounds(obj);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
  }
  const now = new Date().toISOString();
  const normalized: CanvasObject[] = selectedObjects.map((o) => {
    const clone: CanvasObject = JSON.parse(JSON.stringify(o));
    clone.x -= minX;
    clone.y -= minY;
    if (clone.kind === 'connector') {
      clone.startX = (clone.startX ?? o.x) - minX;
      clone.startY = (clone.startY ?? o.y) - minY;
      clone.endX = (clone.endX ?? o.x + o.width) - minX;
      clone.endY = (clone.endY ?? o.y + o.height) - minY;
    }
    return clone;
  });

  return {
    id: generateId('blk'),
    name: name.trim() || 'CAD Block',
    baseX: minX,
    baseY: minY,
    objects: normalized,
    createdAt: now,
    updatedAt: now,
  };
}

export function instantiateCadBlock(
  block: CadBlockDefinition,
  x: number,
  y: number,
  layerId: string,
  scale = 1
): CanvasObject {
  let maxW = 60;
  let maxH = 60;
  const children = block.objects.map((child) => {
    const clone: CanvasObject = JSON.parse(JSON.stringify(child));
    clone.id = generateId('bitem');
    clone.layerId = layerId;
    clone.x = x + child.x * scale;
    clone.y = y + child.y * scale;
    clone.width = child.width * scale;
    clone.height = child.height * scale;
    maxW = Math.max(maxW, child.x * scale + clone.width);
    maxH = Math.max(maxH, child.y * scale + clone.height);
    return clone;
  });

  return {
    id: generateId('blkinst'),
    name: `${block.name} (Block)`,
    kind: 'group',
    layerId,
    x,
    y,
    width: maxW,
    height: maxH,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: '#1e293b',
    strokeWidth: 1,
    strokeStyle: 'solid',
    blockId: block.id,
    blockInstanceScale: scale,
    cad: { kind: 'block' },
    children,
  };
}

export function explodeCadBlockInstance(instance: CanvasObject): CanvasObject[] {
  if (!instance.children || instance.children.length === 0) return [instance];
  return instance.children.map((child) => ({
    ...JSON.parse(JSON.stringify(child)),
    id: generateId('exp'),
    layerId: instance.layerId,
    blockId: undefined,
  }));
}

export function getDxfCompatibilityReport(objects: CanvasObject[]): {
  supportedCount: number;
  approximatedCount: number;
  warnings: string[];
} {
  let supportedCount = 0;
  let approximatedCount = 0;
  const warnings: string[] = [];

  for (const o of objects) {
    if (!o.visible) continue;
    if (o.kind === 'image' || o.kind === 'blur') {
      approximatedCount++;
      warnings.push(`"${o.name}" (${o.kind}) exported as bounding polyline in DXF.`);
    } else if (o.cad?.dimensionType) {
      approximatedCount++;
      warnings.push(`Dimension "${o.name}" exported as DXF annotation/polyline geometry.`);
    } else {
      supportedCount++;
    }
  }
  return { supportedCount, approximatedCount, warnings };
}

