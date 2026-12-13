import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAngleBetweenThreePoints,
  computeCadDimensionGeometry,
  createAssociativeDimensionForObject,
  createCadBlockFromSelection,
  createCadDimensionObject,
  createCadObjectFromPoints,
  DEFAULT_CAD_SNAP_MODES,
  detachCadDimensionToStatic,
  explodeCadBlockInstance,
  exportObjectsToDxf,
  formatCadMeasurement,
  getDxfCompatibilityReport,
  importDxfToObjects,
  instantiateCadBlock,
  isCadDimensionObject,
  reattachCadDimensionToObject,
  recomputeAssociativeDimensions,
} from './cadEngine.ts';
import { createDefaultSettings } from './templates.ts';

test('formatCadMeasurement converts px accurately to in/ft/pt/mm/cm/m with scale ratio & precision', () => {
  assert.equal(formatCadMeasurement(96, 'in', 1), '1.00 in');
  assert.equal(formatCadMeasurement(96, 'in', 2), '2.00 in');
  assert.equal(formatCadMeasurement(1152, 'ft', 1), '1.000 ft');
  assert.equal(formatCadMeasurement(96, 'pt', 1), '72.0 pt');
  assert.match(formatCadMeasurement(100, 'mm', 1), /26\.5 mm/);
});

test('computeAngleBetweenThreePoints calculates 90 degree right angle', () => {
  const deg = computeAngleBetweenThreePoints(
    { x: 10, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 10 }
  );
  assert.equal(deg, 90);
});

test('createCadObjectFromPoints supports construction and centerLine drafting types', () => {
  const construction = createCadObjectFromPoints(
    'construction',
    { x: 20, y: 20 },
    { x: 120, y: 20 },
    'layer_1',
    'in'
  );
  assert.equal(construction.strokeStyle, 'dashed');
  assert.equal(construction.cad?.kind, 'construction');

  const centerLine = createCadObjectFromPoints(
    'centerLine',
    { x: 20, y: 40 },
    { x: 140, y: 40 },
    'layer_1',
    'in'
  );
  assert.equal(centerLine.strokeStyle, 'dotted');
  assert.equal(centerLine.cad?.kind, 'centerLine');
});

test('exportObjectsToDxf and importDxfToObjects round-trip CAD lines and circles', () => {
  const line = createCadObjectFromPoints(
    'line',
    { x: 100, y: 100 },
    { x: 260, y: 180 },
    'layer_1',
    'mm'
  );
  const circle = createCadObjectFromPoints(
    'circle',
    { x: 300, y: 300 },
    { x: 350, y: 300 },
    'layer_1',
    'mm'
  );

  const dxf = exportObjectsToDxf([line, circle]);
  assert.match(dxf, /SECTION/);
  assert.match(dxf, /ENTITIES/);
  assert.match(dxf, /CIRCLE/);

  const imported = importDxfToObjects(dxf, 'layer_1');
  assert.equal(imported.length, 2);
  assert.equal(imported[1].shapeVariant, 'circle');
  assert.ok(Math.abs(imported[1].width - 100) < 2);

  const report = getDxfCompatibilityReport([line, circle]);
  assert.equal(report.supportedCount, 2);
});

test('V6 OSnap exposes all 12 modes, multileader geometry renders, associative dimensions recompute, and blocks instantiate/explode', () => {
  assert.equal(Object.keys(DEFAULT_CAD_SNAP_MODES).length, 12);

  const settings = createDefaultSettings();
  const baseLine = createCadObjectFromPoints('line', { x: 100, y: 100 }, { x: 292, y: 100 }, 'layer_1', 'in');
  const dim = createCadDimensionObject({
    dimensionType: 'linear',
    points: [
      { x: 100, y: 100 },
      { x: 292, y: 100 },
    ],
    layerId: 'layer_1',
    unit: settings.unit,
    refObjectId: baseLine.id,
    refObjectId2: baseLine.id,
    refAnchor: 'edge_left',
    refAnchor2: 'edge_right',
  });

  const movedLine = { ...baseLine, width: 384, points: [{ x: 0, y: 0 }, { x: 384, y: 0 }] };
  const updated = recomputeAssociativeDimensions([movedLine, dim], settings);
  const updatedDim = updated.find((o) => o.id === dim.id)!;
  const geom = computeCadDimensionGeometry(updatedDim.cad!, updatedDim.points ?? [], settings);
  assert.ok(Math.abs(geom.measuredValue - 4) < 0.05);

  const multileader = createCadDimensionObject({
    dimensionType: 'multileader',
    points: [
      { x: 100, y: 100 },
      { x: 160, y: 60 },
      { x: 220, y: 60 },
      { x: 120, y: 140 },
    ],
    layerId: 'layer_1',
    unit: settings.unit,
  });
  const mlGeom = computeCadDimensionGeometry(multileader.cad!, multileader.points ?? [], settings);
  assert.ok(mlGeom.dimLines.length >= 3);

  const block = createCadBlockFromSelection('Valve', [baseLine]);
  assert.ok(block);
  const instance = instantiateCadBlock(block!, 400, 300, 'layer_1');
  assert.equal(instance.blockId, block!.id);
  const exploded = explodeCadBlockInstance(instance);
  assert.equal(exploded.length, 1);
  assert.equal(exploded[0].blockId, undefined);
});

test('associative CAD dimensions detect broken references when targets are deleted and support re-attach or static conversion', () => {
  const settings = createDefaultSettings();
  const boxA = createCadObjectFromPoints('line', { x: 40, y: 100 }, { x: 232, y: 100 }, 'layer_1', 'in');
  const boxB = createCadObjectFromPoints('line', { x: 40, y: 200 }, { x: 424, y: 200 }, 'layer_1', 'in');

  const assocDim = createAssociativeDimensionForObject(boxA, 'horizontal', 'layer_1', settings);
  assert.equal(isCadDimensionObject(assocDim), true);
  assert.equal(isCadDimensionObject(boxA), false);
  assert.equal(assocDim.cad?.refObjectId, boxA.id);
  assert.ok(Math.abs((assocDim.cad?.measuredValue ?? 0) - 2) < 0.05);

  // Delete boxA -> recomputeAssociativeDimensions marks dimension detached
  const afterDelete = recomputeAssociativeDimensions([boxB, assocDim], settings);
  const detachedDim = afterDelete.find((o) => o.id === assocDim.id)!;
  assert.equal(detachedDim.cad?.detached, true);

  // Re-attach broken dimension to boxB (4 in wide)
  const reattached = reattachCadDimensionToObject(detachedDim, boxB, settings);
  assert.equal(reattached.cad?.detached, false);
  assert.equal(reattached.cad?.refObjectId, boxB.id);
  assert.ok(Math.abs((reattached.cad?.measuredValue ?? 0) - 4) < 0.05);

  // Convert to static dimension clears reference while keeping measurement
  const staticDim = detachCadDimensionToStatic(reattached);
  assert.equal(staticDim.cad?.refObjectId, undefined);
  assert.equal(staticDim.cad?.detached, false);
  assert.ok(Math.abs((staticDim.cad?.measuredValue ?? 0) - 4) < 0.05);
});
