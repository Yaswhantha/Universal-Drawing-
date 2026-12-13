import assert from 'node:assert/strict';
import test from 'node:test';
import {
  duplicateLayerWithObjects,
  flattenAllLayers,
  groupLayersIntoFolder,
  mergeSelectedLayers,
  mergeVisibleLayers,
  ungroupLayerFolder,
} from './layerEngine.ts';
import type { CanvasObject, Layer } from '../types/studio.ts';

function makeLayer(id: string, name: string, visible = true): Layer {
  return { id, name, visible, locked: false, opacity: 1 };
}

function makeObj(id: string, layerId: string): CanvasObject {
  return {
    id,
    name: id,
    kind: 'shape',
    shapeVariant: 'rect',
    layerId,
    x: 10,
    y: 10,
    width: 80,
    height: 60,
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

test('layerEngine duplicates, groups into folders, merges, and flattens layers cleanly', () => {
  const l1 = makeLayer('l1', 'Background');
  const l2 = makeLayer('l2', 'Shapes');
  const l3 = makeLayer('l3', 'Hidden', false);
  const objs = [makeObj('o1', 'l1'), makeObj('o2', 'l2'), makeObj('o3', 'l3')];

  const dup = duplicateLayerWithObjects([l1, l2], objs.slice(0, 2), 'l1');
  assert.equal(dup.layers.length, 3);
  assert.equal(dup.objects.length, 3);

  const grouped = groupLayersIntoFolder([l1, l2], ['l1', 'l2'], 'Header Group');
  assert.equal(grouped[0].groupName, 'Header Group');
  assert.equal(grouped[1].groupName, 'Header Group');

  const ungrouped = ungroupLayerFolder(grouped, 'Header Group');
  assert.equal(ungrouped[0].groupName, undefined);

  const mergedSel = mergeSelectedLayers([l1, l2, l3], objs, ['l1', 'l2']);
  assert.equal(mergedSel.layers.length, 2);
  assert.equal(mergedSel.objects.filter((o) => o.layerId === 'l1').length, 2);

  const mergedVis = mergeVisibleLayers([l1, l2, l3], objs);
  assert.equal(mergedVis.layers.length, 2);

  const flat = flattenAllLayers([l1, l2, l3], objs);
  assert.equal(flat.layers.length, 1);
  assert.equal(flat.objects.length, 2); // hidden layer excluded
});
