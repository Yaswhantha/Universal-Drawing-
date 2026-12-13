import test from 'node:test';
import assert from 'node:assert/strict';
import type { CanvasObject } from '../types/studio';
import {
  computeBooleanPolygons,
  convertTextObjectToPath,
  executeBooleanOperation,
  objectToWorldPolygon,
} from './booleanOps';

function makeRect(id: string, x: number, y: number, w: number, h: number): CanvasObject {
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
    fill: '#2563eb',
    stroke: '#1e293b',
    strokeWidth: 2,
    strokeStyle: 'solid',
  };
}

test('union combines overlapping rectangles into expanded bounding box', () => {
  const a = makeRect('a', 0, 0, 100, 100);
  const b = makeRect('b', 50, 20, 100, 100);
  const res = executeBooleanOperation([a, b], 'union', 'layer_1');
  assert.ok(res);
  assert.equal(res.kind, 'path');
  assert.ok(res.svgPathD && res.svgPathD.includes('M '));
  assert.ok(res.width >= 135 && res.height >= 105);
});

test('intersect computes smaller overlap region of two rectangles', () => {
  const a = makeRect('a', 0, 0, 100, 100);
  const b = makeRect('b', 40, 40, 100, 100);
  const polyA = objectToWorldPolygon(a);
  const polyB = objectToWorldPolygon(b);
  const res = computeBooleanPolygons(polyA, polyB, 'intersect');
  assert.ok(res.dList.length > 0);
  assert.ok(res.bounds.width < 75 && res.bounds.height < 75);
});

test('subtract returns null when second shape completely covers first', () => {
  const a = makeRect('a', 20, 20, 40, 40);
  const b = makeRect('b', 0, 0, 100, 100);
  const res = executeBooleanOperation([a, b], 'subtract', 'layer_1');
  assert.equal(res, null);
});

test('exclude produces dual/symmetric xor boundary contours', () => {
  const a = makeRect('a', 0, 0, 100, 100);
  const b = makeRect('b', 50, 0, 100, 100);
  const res = executeBooleanOperation([a, b], 'exclude', 'layer_1');
  assert.ok(res);
  assert.ok(res.width >= 135);
});

test('convertTextObjectToPath turns text into editable vector path', () => {
  const txtObj: CanvasObject = {
    ...makeRect('t', 10, 10, 140, 40),
    kind: 'text',
    text: {
      content: 'UDS V5',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 20,
      bold: true,
      italic: false,
      underline: false,
      align: 'center',
      color: '#1d4ed8',
      backgroundColor: 'transparent',
      bulleted: false,
      boxBorder: false,
    },
  };
  const pathObj = convertTextObjectToPath(txtObj);
  assert.equal(pathObj.kind, 'path');
  assert.equal(pathObj.text, undefined);
  assert.ok((pathObj.points?.length ?? 0) >= 6);
});
