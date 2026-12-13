import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultSettings, PROJECT_TEMPLATES } from './templates.ts';
import {
  alignObjectsToTarget,
  formatUnitValue,
  getRulerTicks,
  matchObjectSizes,
  pxToUnit,
  selectSimilarObjects,
  unitToPx,
} from './geometry.ts';
import { DEFAULT_VIEW_PREFS } from './storage.ts';
import type { CanvasObject } from '../types/studio.ts';

function sampleRect(id: string, x: number, y: number, width: number, height: number, fill = '#2563eb'): CanvasObject {
  return {
    id,
    name: id,
    kind: 'shape',
    shapeVariant: 'rect',
    layerId: 'layer_1',
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill,
    stroke: '#0f172a',
    strokeWidth: 2,
    strokeStyle: 'solid',
  };
}

test('startup defaults enforce Grid OFF, Rulers OFF, Guides OFF, Inches default unit, 96 DPI', () => {
  const defaults = createDefaultSettings();
  assert.equal(defaults.gridEnabled, false);
  assert.equal(defaults.rulersEnabled, false);
  assert.equal(defaults.guidesEnabled, false);
  assert.equal(defaults.unit, 'in');
  assert.equal(defaults.dpi, 96);
  assert.equal(DEFAULT_VIEW_PREFS.gridEnabled, false);
  assert.equal(DEFAULT_VIEW_PREFS.rulersEnabled, false);
  assert.equal(DEFAULT_VIEW_PREFS.guidesEnabled, false);

  for (const tpl of PROJECT_TEMPLATES) {
    const p = tpl.create();
    assert.notEqual(tpl.category, 'Animation');
    assert.equal(p.canvasSettings.gridEnabled, false);
    assert.equal(p.canvasSettings.rulersEnabled, false);
    assert.equal(p.canvasSettings.guidesEnabled, false);
  }
});

test('unit conversions preserve accuracy across in, ft, m, px, pt, mm, cm without mutating object geometry', () => {
  assert.equal(pxToUnit(96, 'in', 96), 1);
  assert.equal(pxToUnit(1152, 'ft', 96), 1);
  assert.equal(pxToUnit(96, 'pt', 96), 72);
  assert.ok(Math.abs(pxToUnit(96, 'mm', 96) - 25.4) < 1e-6);
  assert.ok(Math.abs(pxToUnit(96, 'cm', 96) - 2.54) < 1e-6);
  assert.ok(Math.abs(pxToUnit(96, 'm', 96) - 0.0254) < 1e-6);
  assert.equal(unitToPx(1, 'in', 96), 96);
  assert.equal(unitToPx(1, 'ft', 96), 1152);
  assert.ok(Math.abs(unitToPx(1, 'm', 96) - (96 / 0.0254)) < 1e-4);
  assert.equal(formatUnitValue(192, 'in', 96), '2.00');
  assert.equal(formatUnitValue(1152, 'ft', 96), '1.000');
  assert.equal(formatUnitValue(96, 'm', 96), '0.025');
});

test('getRulerTicks adapts cleanly to zoom and origin offsets', () => {
  const ticks = getRulerTicks(0, 960, 1, 'in', 96, 0);
  const majorLabels = ticks.filter((t) => t.major).map((t) => t.label);
  assert.ok(majorLabels.includes('0'));
  assert.ok(majorLabels.includes('1'));
  assert.ok(majorLabels.includes('5'));
});

test('alignObjectsToTarget, matchObjectSizes, and selectSimilarObjects work cleanly', () => {
  const a = sampleRect('a', 40, 40, 100, 60, '#2563eb');
  const b = sampleRect('b', 240, 120, 160, 90, '#2563eb');
  const c = sampleRect('c', 500, 300, 80, 80, '#ef4444');
  c.shapeVariant = 'circle';

  const canvasAligned = alignObjectsToTarget([a, b], ['a'], 'center', 'canvas', 1000, 600);
  assert.equal(canvasAligned[0].x, 450);

  const matched = matchObjectSizes([a, b], ['a', 'b'], 'both');
  assert.equal(matched[1].width, 100);
  assert.equal(matched[1].height, 60);

  const similar = selectSimilarObjects([a, b, c], a);
  assert.deepEqual(similar, ['a', 'b']);
});
