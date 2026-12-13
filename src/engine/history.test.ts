import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHistoryState,
  duplicateObjects,
  pushHistory,
  redoHistory,
  undoHistory,
} from './history';
import type { CanvasObject, CanvasSettings, Layer } from '../types/studio';

const baseSettings: CanvasSettings = {
  width: 1600,
  height: 1000,
  infiniteMode: true,
  backgroundPreset: 'white',
  backgroundColor: '#ffffff',
  unit: 'px',
  gridEnabled: true,
  gridStyle: 'line',
  gridColor: '#94a3b8',
  gridSize: 20,
  snapToGrid: true,
  smartSnap: true,
  rulersEnabled: true,
  guides: [],
};

const baseLayer: Layer = {
  id: 'layer_1',
  name: 'Layer 1',
  visible: true,
  locked: false,
  opacity: 1,
};

function makeObj(id: string, x: number): CanvasObject {
  return {
    id,
    name: id,
    kind: 'shape',
    shapeVariant: 'rect',
    layerId: 'layer_1',
    x,
    y: 40,
    width: 100,
    height: 60,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: '#fff',
    stroke: '#000',
    strokeWidth: 2,
    strokeStyle: 'solid',
  };
}

test('undo and redo preserve immutable snapshots cleanly', () => {
  const s0 = createHistoryState({
    layers: [baseLayer],
    objects: [],
    canvasSettings: baseSettings,
  });

  const s1 = pushHistory(s0, {
    layers: [baseLayer],
    objects: [makeObj('a', 10)],
    canvasSettings: baseSettings,
  });

  const s2 = pushHistory(s1, {
    layers: [baseLayer],
    objects: [makeObj('a', 10), makeObj('b', 150)],
    canvasSettings: baseSettings,
  });

  assert.equal(s2.present.objects.length, 2);

  const u1 = undoHistory(s2);
  assert.equal(u1.present.objects.length, 1);

  const u2 = undoHistory(u1);
  assert.equal(u2.present.objects.length, 0);

  const r1 = redoHistory(u2);
  assert.equal(r1.present.objects.length, 1);
});

test('duplicateObjects remaps connector bindings within duplicated group', () => {
  const a = makeObj('a', 100);
  const b = makeObj('b', 300);
  const c: CanvasObject = {
    id: 'conn1',
    name: 'Wire',
    kind: 'connector',
    layerId: 'layer_1',
    x: 0,
    y: 0,
    width: 100,
    height: 20,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: '#000',
    strokeWidth: 2,
    strokeStyle: 'solid',
    startObjectId: 'a',
    startPortId: 'e',
    endObjectId: 'b',
    endPortId: 'w',
  };

  const duped = duplicateObjects([a, b, c], 'layer_1', 30);
  assert.equal(duped.length, 3);
  assert.notEqual(duped[0].id, 'a');
  assert.equal(duped[2].startObjectId, duped[0].id);
  assert.equal(duped[2].endObjectId, duped[1].id);
});
