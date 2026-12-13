import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cmykToRgb,
  formatColorWithAlpha,
  getColorHarmonies,
  hexToRgb,
  hslToRgb,
  hsvToRgb,
  parseColorWithAlpha,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
} from './colorEngine.ts';

test('colorEngine converts accurately across HEX, RGB, HSL, HSV, and CMYK', () => {
  const rgb = hexToRgb('#2563eb');
  assert.deepEqual(rgb, { r: 37, g: 99, b: 235 });
  assert.equal(rgbToHex(rgb.r, rgb.g, rgb.b), '#2563eb');

  const hsl = rgbToHsl(255, 0, 0);
  assert.deepEqual(hsl, { h: 0, s: 100, l: 50 });
  assert.deepEqual(hslToRgb(hsl.h, hsl.s, hsl.l), { r: 255, g: 0, b: 0 });

  const hsv = rgbToHsv(0, 255, 0);
  assert.deepEqual(hsv, { h: 120, s: 100, v: 100 });
  assert.deepEqual(hsvToRgb(hsv.h, hsv.s, hsv.v), { r: 0, g: 255, b: 0 });

  const cmyk = rgbToCmyk(0, 0, 0);
  assert.deepEqual(cmyk, { c: 0, m: 0, y: 0, k: 100 });
  assert.deepEqual(cmykToRgb(0, 0, 0, 100), { r: 0, g: 0, b: 0 });
});

test('colorEngine parses/formats alpha colors and generates harmonies', () => {
  assert.deepEqual(parseColorWithAlpha('none'), { hex: '#000000', alpha: 0 });
  assert.deepEqual(parseColorWithAlpha('rgba(37, 99, 235, 0.5)'), { hex: '#2563eb', alpha: 0.5 });
  assert.equal(formatColorWithAlpha('#2563eb', 0), 'none');
  assert.equal(formatColorWithAlpha('#2563eb', 1), '#2563eb');
  assert.equal(formatColorWithAlpha('#2563eb', 0.4), 'rgba(37, 99, 235, 0.4)');

  const harmonies = getColorHarmonies('#2563eb');
  assert.equal(harmonies.complementary.length, 2);
  assert.equal(harmonies.analogous.length, 3);
  assert.equal(harmonies.triadic.length, 3);
  assert.equal(harmonies.splitComplementary.length, 3);
});
