import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addAnchorPoint,
  breakAnchorHandles,
  breakPathAtAnchor,
  closeOrOpenPath,
  convertShapeToPath,
  createCompoundPathObject,
  duplicateAlongPath,
  erasePathSegment,
  expandStrokeToPath,
  joinPaths,
  moveAnchorPoint,
  refinePathPoints,
  removeAnchorPoint,
  splitPathAtPoint,
  toggleAnchorSmooth,
} from './vectorEngine.ts';
import type { CanvasObject } from '../types/studio.ts';

function rectObj(id = 'r1'): CanvasObject {
  return {
    id,
    name: 'Rect',
    kind: 'shape',
    shapeVariant: 'rect',
    layerId: 'layer_1',
    x: 100,
    y: 100,
    width: 120,
    height: 80,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: '#dbeafe',
    stroke: '#2563eb',
    strokeWidth: 4,
    strokeStyle: 'solid',
  };
}

test('convertShapeToPath creates editable anchor points for shapes', () => {
  const path = convertShapeToPath(rectObj());
  assert.equal(path.kind, 'path');
  assert.equal(path.points?.length, 4);
  assert.equal(path.closed, true);
});

test('moveAnchorPoint, addAnchorPoint, removeAnchorPoint, and toggleAnchorSmooth edit nodes cleanly', () => {
  let path = convertShapeToPath(rectObj());
  path = addAnchorPoint(path, 0);
  assert.equal(path.points?.length, 5);

  path = moveAnchorPoint(path, 1, 160, 60);
  assert.equal(path.y, 60);

  path = toggleAnchorSmooth(path, 1);
  assert.equal(path.smoothPoints?.[1], true);

  path = removeAnchorPoint(path, 1);
  assert.equal(path.points?.length, 4);
});

test('closeOrOpenPath, expandStrokeToPath, joinPaths, breakPathAtAnchor, and compound paths work cleanly', () => {
  const p = convertShapeToPath(rectObj('r1'));
  const opened = closeOrOpenPath(p, false);
  assert.equal(opened.closed, false);

  const outlined = expandStrokeToPath(p);
  assert.equal(outlined.stroke, 'none');
  assert.equal(outlined.closed, true);
  assert.ok((outlined.points?.length ?? 0) >= 8);

  const p2 = convertShapeToPath({ ...rectObj('r2'), x: 260, y: 100 });
  const joined = joinPaths(p, p2, 'layer_1');
  assert.equal(joined.points?.length, 8);

  const broken = breakPathAtAnchor(p, 2);
  assert.ok(broken);
  assert.equal(broken[0].points?.length, 3);
  assert.equal(broken[1].points?.length, 2);

  const compound = createCompoundPathObject([p, p2], 'layer_1');
  assert.ok(compound);
  assert.equal(compound.compoundPathRule, 'evenodd');
  assert.ok(compound.svgPathD && compound.svgPathD.includes('M '));
});

test('V6 vector tools: splitPathAtPoint, erasePathSegment, breakAnchorHandles, refinePathPoints, duplicateAlongPath', () => {
  const linePath: CanvasObject = {
    ...rectObj('line'),
    kind: 'path',
    closed: false,
    points: [
      { x: 0, y: 0, smooth: true, nodeType: 'smooth' },
      { x: 60, y: 0, smooth: true, nodeType: 'smooth' },
      { x: 120, y: 40, smooth: true, nodeType: 'smooth' },
      { x: 160, y: 80, smooth: true, nodeType: 'smooth' },
    ],
  };

  const split = splitPathAtPoint(linePath, { x: 130, y: 100 }, 'layer_1');
  assert.ok(split);
  assert.equal(split.length, 2);

  const erased = erasePathSegment(linePath, { x: 160, y: 100 }, 16);
  assert.ok(erased);
  assert.equal(erased.points?.length, 3);

  const brokenCorner = breakAnchorHandles(linePath, 1);
  assert.equal(brokenCorner.points?.[1].nodeType, 'corner');

  const refined = refinePathPoints(linePath.points!, false, 1);
  assert.ok(refined.length > linePath.points!.length);

  const marker = { ...rectObj('dot'), width: 16, height: 16 };
  const clones = duplicateAlongPath(marker, linePath, 5, 'layer_1');
  assert.equal(clones.length, 5);
});
