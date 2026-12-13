import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignObjects,
  calculateSmartSnapGuides,
  connectorPathD,
  cropObjectsToRect,
  distributeObjects,
  findNearestPort,
  formatUnitValue,
  getAdaptiveGridStep,
  hasObjectPatchChanges,
  hitTestObject,
  isTransparentColor,
  normalizeHexColor,
  reorderObjectZ,
  snapPoint,
  snapValue,
} from './geometry';
import type { CanvasObject } from '../types/studio';

function makeRect(id: string, x: number, y: number, w = 100, h = 60): CanvasObject {
  return {
    id,
    name: id,
    kind: 'shape',
    shapeVariant: 'rect',
    layerId: 'layer_1',
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: '#ffffff',
    stroke: '#0f172a',
    strokeWidth: 2,
    strokeStyle: 'solid',
  };
}

test('snapValue and snapPoint snap cleanly to grid when enabled', () => {
  assert.equal(snapValue(23, 20, true), 20);
  assert.equal(snapValue(31, 20, true), 40);
  assert.equal(snapValue(23, 20, false), 23);

  const pt = snapPoint({ x: 37, y: 14 }, 20, true);
  assert.deepEqual(pt, { x: 40, y: 20, pressure: undefined });
});

test('alignObjects aligns selected objects without modifying locked objects', () => {
  const a = makeRect('a', 100, 50, 80, 40);
  const b = makeRect('b', 220, 120, 100, 40);
  const c = { ...makeRect('c', 300, 200, 50, 50), locked: true };

  const aligned = alignObjects([a, b, c], ['a', 'b', 'c'], 'left');
  assert.equal(aligned[0].x, 100);
  assert.equal(aligned[1].x, 100);
  assert.equal(aligned[2].x, 300); // locked stays untouched
});

test('distributeObjects distributes 3 objects evenly along horizontal axis', () => {
  const a = makeRect('a', 0, 0, 40, 40);
  const b = makeRect('b', 30, 0, 40, 40);
  const c = makeRect('c', 200, 0, 40, 40);

  const dist = distributeObjects([a, b, c], ['a', 'b', 'c'], 'horizontal');
  assert.equal(dist[0].x, 0);
  assert.equal(dist[1].x, 100);
  assert.equal(dist[2].x, 200);
});

test('reorderObjectZ moves elements forward, backward, front, and back', () => {
  const items = [makeRect('a', 0, 0), makeRect('b', 10, 10), makeRect('c', 20, 20)];
  assert.deepEqual(
    reorderObjectZ(items, ['a'], 'forward').map((i) => i.id),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    reorderObjectZ(items, ['a'], 'front').map((i) => i.id),
    ['b', 'c', 'a']
  );
  assert.deepEqual(
    reorderObjectZ(items, ['c'], 'backward').map((i) => i.id),
    ['a', 'c', 'b']
  );
  assert.deepEqual(
    reorderObjectZ(items, ['c'], 'back').map((i) => i.id),
    ['c', 'a', 'b']
  );
});

test('connectorPathD resolves bound object ports dynamically', () => {
  const r1 = makeRect('r1', 100, 100, 100, 50);
  const r2 = makeRect('r2', 300, 200, 100, 50);
  const wire: CanvasObject = {
    id: 'w1',
    name: 'Wire',
    kind: 'connector',
    layerId: 'layer_1',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: '#2563eb',
    strokeWidth: 2,
    strokeStyle: 'solid',
    startObjectId: 'r1',
    startPortId: 'e',
    endObjectId: 'r2',
    endPortId: 'w',
    routing: 'straight',
  };
  const d = connectorPathD(wire, [r1, r2, wire]);
  assert.equal(d, 'M 200 125 L 300 225');
});

test('findNearestPort snaps within threshold and hitTestObject respects rotation', () => {
  const r1 = makeRect('r1', 100, 100, 100, 60);
  const port = findNearestPort([r1], 204, 132, 16);
  assert.ok(port);
  assert.equal(port.objectId, 'r1');
  assert.equal(port.portId, 'e');

  assert.equal(hitTestObject(r1, 150, 130), true);
  assert.equal(hitTestObject(r1, 500, 500), false);
});

test('calculateSmartSnapGuides finds alignment delta and guide axis', () => {
  const target = makeRect('t', 200, 100, 100, 60);
  const snap = calculateSmartSnapGuides({ x: 204, y: 220, width: 80, height: 40 }, [target], 6);
  assert.equal(snap.dx, -4);
  assert.equal(snap.guides[0].axis, 'x');
  assert.equal(snap.guides[0].position, 200);
});

test('cropObjectsToRect filters outside objects and shifts coordinates', () => {
  const inside = makeRect('in', 120, 120, 50, 50);
  const outside = makeRect('out', 500, 500, 40, 40);
  const cropped = cropObjectsToRect([inside, outside], { x: 100, y: 100, width: 200, height: 200 });
  assert.equal(cropped.length, 1);
  assert.equal(cropped[0].x, 20);
  assert.equal(cropped[0].y, 20);
});

test('formatUnitValue converts pixels to px, mm, cm, and in accurately at 96 DPI', () => {
  assert.equal(formatUnitValue(96, 'px'), '96');
  assert.equal(formatUnitValue(96, 'in'), '1.00');
  assert.equal(formatUnitValue(96, 'mm'), '25.4');
  assert.equal(formatUnitValue(96, 'cm'), '2.54');
});

test('getAdaptiveGridStep scales cleanly across 10% to 1000% zoom levels', () => {
  const zoomedOut = getAdaptiveGridStep(20, 0.1);
  const baseZoom = getAdaptiveGridStep(20, 1);
  const zoomedIn = getAdaptiveGridStep(20, 8);
  assert.ok(zoomedOut > baseZoom);
  assert.equal(baseZoom, 20);
  assert.ok(zoomedIn <= baseZoom);
});

test('normalizeHexColor converts shorthand hex, rgb/rgba, and non-hex keywords into valid lowercase #rrggbb', () => {
  assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(normalizeHexColor(' #2563EB '), '#2563eb');
  assert.equal(normalizeHexColor('rgba(37, 99, 235, 0.14)'), '#2563eb');
  assert.equal(normalizeHexColor('none', '#eff6ff'), '#eff6ff');
  assert.equal(normalizeHexColor('transparent', '#0f172a'), '#0f172a');
});

test('hasObjectPatchChanges detects real changes and skips identical no-op patches', () => {
  const obj = makeRect('r1', 10, 20);
  assert.equal(hasObjectPatchChanges([obj], ['r1'], { fill: '#ffffff' }), false);
  assert.equal(hasObjectPatchChanges([obj], ['r1'], { fill: '#2563eb' }), true);
  assert.equal(hasObjectPatchChanges([obj], ['missing'], { fill: '#2563eb' }), false);
});

test('isTransparentColor identifies none, transparent, and zero-alpha rgba values', () => {
  assert.equal(isTransparentColor('none'), true);
  assert.equal(isTransparentColor('TRANSPARENT'), true);
  assert.equal(isTransparentColor('rgba(0, 0, 0, 0)'), true);
  assert.equal(isTransparentColor('#ffffff'), false);
  assert.equal(isTransparentColor(undefined), false);
});

