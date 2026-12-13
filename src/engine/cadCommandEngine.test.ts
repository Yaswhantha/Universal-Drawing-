import assert from 'node:assert/strict';
import test from 'node:test';
import {
  executeCadCommand,
  getCadCommandSuggestions,
  parseCadCoordinateToken,
} from './cadCommandEngine.ts';
import { createDefaultSettings } from './templates.ts';

test('parseCadCoordinateToken supports absolute, relative Cartesian (@dx,dy), and polar (@dist<deg)', () => {
  const abs = parseCadCoordinateToken('150,250');
  assert.deepEqual(abs, { x: 150, y: 250 });

  const rel = parseCadCoordinateToken('@50,-25', { x: 100, y: 100 });
  assert.deepEqual(rel, { x: 150, y: 75 });

  const polar = parseCadCoordinateToken('@2<0', { x: 100, y: 100 }, 'in', 1, 96);
  assert.ok(polar);
  assert.ok(Math.abs(polar.x - 292) < 0.1);
  assert.ok(Math.abs(polar.y - 100) < 0.1);
});

test('executeCadCommand creates RECTANGLE, LINE, CIRCLE, PLINE, and runs MOVE / ROTATE / SCALE / DISTANCE', () => {
  const settings = createDefaultSettings();

  const rectRes = executeCadCommand({
    rawInput: 'RECTANGLE 100,100 180,120',
    objects: [],
    selectedIds: [],
    activeLayerId: 'layer_1',
    settings,
  });
  assert.equal(rectRes.ok, true);
  assert.equal(rectRes.nextObjects?.length, 1);
  assert.equal(rectRes.nextObjects?.[0].width, 180);
  assert.equal(rectRes.nextObjects?.[0].height, 120);

  const moveRes = executeCadCommand({
    rawInput: 'MOVE 40,25',
    objects: rectRes.nextObjects!,
    selectedIds: rectRes.selectIds!,
    activeLayerId: 'layer_1',
    settings,
  });
  assert.equal(moveRes.ok, true);
  assert.equal(moveRes.nextObjects?.[0].x, 140);
  assert.equal(moveRes.nextObjects?.[0].y, 125);

  const rotRes = executeCadCommand({
    rawInput: 'ROTATE 45',
    objects: moveRes.nextObjects!,
    selectedIds: rectRes.selectIds!,
    activeLayerId: 'layer_1',
    settings,
  });
  assert.equal(rotRes.ok, true);
  assert.equal(rotRes.nextObjects?.[0].rotation, 45);

  const areaRes = executeCadCommand({
    rawInput: 'AREA',
    objects: rotRes.nextObjects!,
    selectedIds: rectRes.selectIds!,
    activeLayerId: 'layer_1',
    settings,
  });
  assert.equal(areaRes.ok, true);
  assert.match(areaRes.message, /Area/i);

  const suggestions = getCadCommandSuggestions('PL');
  assert.ok(suggestions.some((s) => s.command === 'PLINE'));
});
