import assert from 'node:assert/strict';
import test from 'node:test';
import { solveCadConstraints } from './constraintEngine.ts';
import { createDefaultSettings } from './templates.ts';
import type { CadConstraint, CanvasObject } from '../types/studio.ts';

function makeLine(id: string, x1: number, y1: number, x2: number, y2: number, locked = false): CanvasObject {
  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  return {
    id,
    name: id,
    kind: 'path',
    layerId: 'layer_1',
    x: minX,
    y: minY,
    width: Math.max(8, Math.abs(x2 - x1)),
    height: Math.max(8, Math.abs(y2 - y1)),
    rotation: 0,
    opacity: 1,
    visible: true,
    locked,
    fill: 'none',
    stroke: '#0f172a',
    strokeWidth: 2,
    strokeStyle: 'solid',
    closed: false,
    points: [
      { x: x1 - minX, y: y1 - minY },
      { x: x2 - minX, y: y2 - minY },
    ],
  };
}

function makeCircle(id: string, cx: number, cy: number, r: number): CanvasObject {
  return {
    id,
    name: id,
    kind: 'shape',
    shapeVariant: 'circle',
    layerId: 'layer_1',
    x: cx - r,
    y: cy - r,
    width: r * 2,
    height: r * 2,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: '#0284c7',
    strokeWidth: 2,
    strokeStyle: 'solid',
  };
}

test('solveCadConstraints converges parallel, equalLength, and distance constraints accurately', () => {
  const settings = createDefaultSettings();
  const l1 = makeLine('l1', 100, 100, 292, 100); // 192 px (2 in horizontal)
  const l2 = makeLine('l2', 120, 220, 210, 280); // tilted & different length

  const constraints: CadConstraint[] = [
    { id: 'c1', type: 'fixed', objectIds: ['l1'], enabled: true },
    { id: 'c2', type: 'parallel', objectIds: ['l1', 'l2'], enabled: true },
    { id: 'c3', type: 'equalLength', objectIds: ['l1', 'l2'], enabled: true },
    { id: 'c4', type: 'distance', objectIds: ['l1', 'l2'], targetValue: 1.5, unit: 'in', enabled: true },
  ];

  const { objects, result } = solveCadConstraints([l1, l2], constraints, settings);
  assert.ok(result.status === 'underConstrained' || result.status === 'fullyConstrained');
  assert.equal(result.conflictingIds.length, 0);
  assert.ok(result.maxResidual <= 1.25);

  const solvedL2 = objects.find((o) => o.id === 'l2')!;
  const p1 = solvedL2.points![0];
  const p2 = solvedL2.points![1];
  const lenL2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  assert.ok(Math.abs(lenL2 - 192) < 2, `Expected equal length ~192, got ${lenL2}`);
});

test('solveCadConstraints reports conflicting constraints honestly when locked geometry cannot satisfy target', () => {
  const settings = createDefaultSettings();
  const lockedCircle = makeCircle('c_locked', 200, 200, 48); // 1 in diameter
  lockedCircle.locked = true;

  const constraints: CadConstraint[] = [
    { id: 'rad1', type: 'radius', objectIds: ['c_locked'], targetValue: 3, unit: 'in', enabled: true },
  ];

  const { result } = solveCadConstraints([lockedCircle], constraints, settings);
  assert.equal(result.status, 'conflicting');
  assert.deepEqual(result.conflictingIds, ['rad1']);
  assert.ok(result.maxResidual > 1.25);
});
