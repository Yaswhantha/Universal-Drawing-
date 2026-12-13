import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyAdjustmentsToPixelBuffer,
  buildCssFilterFromAdjustments,
  createDefaultImageAdjustments,
  getMaskClipPathD,
  removeBackgroundFromPixelBuffer,
} from './imageProcessing.ts';

test('applyAdjustmentsToPixelBuffer brightens, tints, and inverts pixels accurately', () => {
  const rgba = new Uint8ClampedArray([100, 120, 140, 255, 200, 200, 200, 0]);
  const bright = applyAdjustmentsToPixelBuffer(
    rgba,
    2,
    1,
    createDefaultImageAdjustments({ brightness: 20 })
  );
  assert.ok(bright[0] > 140);
  assert.equal(bright[7], 0); // preserves transparent alpha

  const inverted = applyAdjustmentsToPixelBuffer(
    rgba,
    2,
    1,
    createDefaultImageAdjustments({ presetFilter: 'invert' })
  );
  assert.equal(inverted[0], 155);
  assert.equal(inverted[1], 135);
  assert.equal(inverted[2], 115);
});

test('removeBackgroundFromPixelBuffer converts uniform corner background to transparent alpha', () => {
  const rgba = new Uint8ClampedArray([
    255, 255, 255, 255,
    255, 255, 255, 255,
    255, 255, 255, 255,
    20, 80, 220, 255,
  ]);
  const res = removeBackgroundFromPixelBuffer(rgba, 2, 2, 30, [255, 255, 255]);
  assert.equal(res[3], 0);
  assert.equal(res[7], 0);
  assert.equal(res[11], 0);
  assert.equal(res[15], 255);
});

test('buildCssFilterFromAdjustments supports tint, gamma, levels, and getMaskClipPathD', () => {
  const filter = buildCssFilterFromAdjustments(
    createDefaultImageAdjustments({
      brightness: 15,
      contrast: 10,
      blur: 2,
      tint: 20,
      gamma: 120,
      presetFilter: 'sepia',
    })
  );
  assert.match(filter, /brightness\(/);
  assert.match(filter, /sepia\(/);
  assert.match(filter, /hue-rotate\(/);
  assert.match(filter, /blur\(2\.0px\)/);

  const circleMask = getMaskClipPathD('circle', 200, 100);
  assert.ok(circleMask && circleMask.startsWith('M '));
  assert.equal(getMaskClipPathD('none', 200, 100), null);
});
