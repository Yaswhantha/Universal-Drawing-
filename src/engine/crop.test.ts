import test from 'node:test';
import assert from 'node:assert/strict';
import type { CanvasObject } from '../types/studio';
import {
  clampCropRect,
  computeAspectCropRect,
  computeCroppedWorldRect,
  computeNormalizedImageCrop,
  computeSourcePixelBox,
  cropCanvasObject,
  moveCropRect,
  resizeCropRectByHandle,
  rotateCropRect,
} from './crop';
import { createHistoryState, pushHistory, redoHistory, undoHistory } from './history';

function makeImageObj(overrides: Partial<CanvasObject> = {}): CanvasObject {
  return {
    id: 'img_1',
    name: 'Sample PNG',
    kind: 'image',
    layerId: 'layer_1',
    x: 100,
    y: 80,
    width: 400,
    height: 200,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: 'none',
    strokeWidth: 0,
    strokeStyle: 'solid',
    imageDataUrl: 'data:image/png;base64,ORIGINAL',
    ...overrides,
  };
}

test('clampCropRect and moveCropRect keep crop selection strictly inside object bounds', () => {
  const clamped = clampCropRect({ x: -20, y: 10, width: 500, height: 150 }, 400, 200);
  assert.deepEqual(clamped, { x: 0, y: 10, width: 400, height: 150 });

  const moved = moveCropRect({ x: 50, y: 50, width: 120, height: 80 }, 500, -100, 400, 200);
  assert.deepEqual(moved, { x: 280, y: 0, width: 120, height: 80 });
});

test('computeAspectCropRect and resizeCropRectByHandle enforce aspect ratios (1:1, 4:3, 16:9)', () => {
  const sq = computeAspectCropRect({ x: 0, y: 0, width: 400, height: 200 }, 400, 200, '1:1');
  assert.equal(sq.width, 200);
  assert.equal(sq.height, 200);

  const wide = computeAspectCropRect({ x: 0, y: 0, width: 320, height: 180 }, 400, 300, '16:9');
  assert.ok(Math.abs(wide.width / wide.height - 16 / 9) < 0.02);

  const resized = resizeCropRectByHandle(
    { x: 40, y: 40, width: 160, height: 120 },
    'se',
    40,
    40,
    400,
    300,
    '4:3'
  );
  assert.ok(Math.abs(resized.width / resized.height - 4 / 3) < 0.02);
  assert.equal(resized.x, 40);
  assert.equal(resized.y, 40);
});

test('rotateCropRect swaps width/height and toggles portrait/landscape aspect preset', () => {
  const res = rotateCropRect({ x: 40, y: 40, width: 160, height: 120 }, 400, 300, '4:3');
  assert.equal(res.aspect, '3:4');
  assert.equal(res.localRect.width, 120);
  assert.equal(res.localRect.height, 160);
});

test('computeCroppedWorldRect preserves world placement for 0° and 90° rotated images', () => {
  const unrot = computeCroppedWorldRect(makeImageObj({ x: 100, y: 80, width: 400, height: 200, rotation: 0 }), {
    x: 50,
    y: 25,
    width: 100,
    height: 50,
  });
  assert.deepEqual(unrot, { x: 150, y: 105, width: 100, height: 50 });

  // Rotated 90° around center (300, 180): local top-left corner (0,0)-(100,100) sits at center offset (-150, -50) -> rotated +90° -> (+50, -150) => world center (350, 30)
  const rot90 = computeCroppedWorldRect(makeImageObj({ x: 100, y: 80, width: 400, height: 200, rotation: 90 }), {
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  });
  assert.equal(Math.round(rot90.x + rot90.width / 2), 350);
  assert.equal(Math.round(rot90.y + rot90.height / 2), 30);
});

test('computeNormalizedImageCrop + computeSourcePixelBox handles flipX/flipY accurately', () => {
  const normal = computeNormalizedImageCrop(400, 200, { x: 100, y: 50, width: 200, height: 100 }, false, false);
  assert.deepEqual(computeSourcePixelBox(800, 400, normal), { sx: 200, sy: 100, sw: 400, sh: 200 });

  const flippedX = computeNormalizedImageCrop(400, 200, { x: 0, y: 0, width: 100, height: 200 }, true, false);
  assert.deepEqual(computeSourcePixelBox(800, 400, flippedX), { sx: 600, sy: 0, sw: 200, sh: 400 });
});

test('cropCanvasObject crops raster pixels, grouped images, and vector cropView cleanly', async () => {
  const capturedCalls: Array<{ nx: number; ny: number; nw: number; nh: number }> = [];
  const mockCropper = async (
    _url: string,
    norm: { nx: number; ny: number; nw: number; nh: number }
  ) => {
    capturedCalls.push(norm);
    return `data:image/png;base64,CROPPED_${norm.nx.toFixed(2)}_${norm.nw.toFixed(2)}`;
  };

  // 1. Direct image crop
  const img = makeImageObj({ x: 100, y: 80, width: 400, height: 200 });
  const croppedImg = await cropCanvasObject(img, { x: 100, y: 50, width: 200, height: 100 }, mockCropper);
  assert.equal(croppedImg.x, 200);
  assert.equal(croppedImg.y, 130);
  assert.equal(croppedImg.width, 200);
  assert.equal(croppedImg.height, 100);
  assert.equal(croppedImg.imageDataUrl, 'data:image/png;base64,CROPPED_0.25_0.50');
  assert.equal(capturedCalls.length, 1);

  // 2. Group containing image + shape badge
  const group: CanvasObject = {
    id: 'grp_1',
    name: 'Group',
    kind: 'group',
    layerId: 'layer_1',
    x: 50,
    y: 50,
    width: 300,
    height: 200,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: 'none',
    strokeWidth: 0,
    strokeStyle: 'solid',
    children: [
      makeImageObj({ id: 'child_img', x: 0, y: 0, width: 300, height: 200 }),
      {
        id: 'outside_badge',
        name: 'Badge',
        kind: 'shape',
        shapeVariant: 'rect',
        layerId: 'layer_1',
        x: 240,
        y: 160,
        width: 50,
        height: 30,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#2563eb',
        stroke: '#1d4ed8',
        strokeWidth: 2,
        strokeStyle: 'solid',
      },
    ],
  };

  const croppedGroup = await cropCanvasObject(group, { x: 30, y: 20, width: 150, height: 100 }, mockCropper);
  assert.equal(croppedGroup.x, 80);
  assert.equal(croppedGroup.y, 70);
  assert.equal(croppedGroup.width, 150);
  assert.equal(croppedGroup.height, 100);
  // Outside badge at x=240..290 is outside crop x=30..180, so excluded!
  assert.equal(croppedGroup.children?.length, 1);
  assert.equal(croppedGroup.children?.[0].id, 'child_img');
  assert.equal(croppedGroup.children?.[0].width, 150);
  assert.equal(croppedGroup.children?.[0].imageDataUrl, 'data:image/png;base64,CROPPED_0.10_0.50');

  // 3. Vector shape sets cumulative cropView
  const shape: CanvasObject = {
    id: 'shp_1',
    name: 'Rect',
    kind: 'shape',
    shapeVariant: 'star',
    layerId: 'layer_1',
    x: 0,
    y: 0,
    width: 200,
    height: 200,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: '#fef3c7',
    stroke: '#d97706',
    strokeWidth: 2,
    strokeStyle: 'solid',
  };
  const croppedShape = await cropCanvasObject(shape, { x: 50, y: 40, width: 100, height: 80 }, mockCropper);
  assert.deepEqual(croppedShape.cropView, {
    sourceWidth: 200,
    sourceHeight: 200,
    offsetX: 50,
    offsetY: 40,
    viewWidth: 100,
    viewHeight: 80,
  });

  // 4. Undo / Redo restores original uncropped object & imageDataUrl
  const baseLayers = [{ id: 'layer_1', name: 'Layer 1', visible: true, locked: false, opacity: 1 }];
  const baseCanvas = {
    width: 1200,
    height: 800,
    infiniteMode: true,
    backgroundPreset: 'white' as const,
    backgroundColor: '#ffffff',
    unit: 'px' as const,
    gridEnabled: true,
    gridStyle: 'line' as const,
    gridColor: '#cbd5e1',
    gridSize: 20,
    snapToGrid: false,
    smartSnap: true,
    rulersEnabled: true,
    guides: [],
  };
  let hist = createHistoryState({ layers: baseLayers, objects: [img], canvasSettings: baseCanvas });
  hist = pushHistory(hist, { layers: baseLayers, objects: [croppedImg], canvasSettings: baseCanvas });
  assert.equal(hist.present.objects[0].width, 200);
  hist = undoHistory(hist);
  assert.equal(hist.present.objects[0].width, 400);
  assert.equal(hist.present.objects[0].imageDataUrl, 'data:image/png;base64,ORIGINAL');
  hist = redoHistory(hist);
  assert.equal(hist.present.objects[0].width, 200);
  assert.equal(hist.present.objects[0].imageDataUrl, 'data:image/png;base64,CROPPED_0.25_0.50');
});
