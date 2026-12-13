import test from 'node:test';
import assert from 'node:assert/strict';
import { instantiateSymbol, LIBRARY_CATEGORIES, SYMBOL_CATALOG } from './libraryCatalog';
import {
  createProjectFromImageObjects,
  getCanvaShapeDefaults,
  PROJECT_TEMPLATES,
} from './templates';
import type { CanvasObject } from '../types/studio';

test('library catalog covers all required CS, Electrical, Electronics, and STEM categories', () => {
  const catIds = new Set(LIBRARY_CATEGORIES.map((c) => c.id));
  assert.ok(catIds.has('er_diagrams'));
  assert.ok(catIds.has('uml_software'));
  assert.ok(catIds.has('networks'));
  assert.ok(catIds.has('algorithms_flow'));
  assert.ok(catIds.has('electrical_basic'));
  assert.ok(catIds.has('electronics_ic'));
  assert.ok(catIds.has('cloud_arch'));
  assert.ok(catIds.has('mind_org_biz'));
  assert.ok(catIds.has('stem_engineering'));
  assert.ok(SYMBOL_CATALOG.length >= 60);
});

test('every catalog symbol instantiates cleanly with valid ports and geometry', () => {
  for (const def of SYMBOL_CATALOG) {
    const obj = instantiateSymbol(def, 300, 200, 'layer_1');
    assert.equal(obj.kind, 'symbol');
    assert.equal(obj.symbolId, def.id);
    assert.ok(obj.width > 0);
    assert.ok(obj.height > 0);
    assert.ok(Array.isArray(obj.ports) && obj.ports.length >= 1);
  }
});

test('all starter templates generate valid UDSProject documents with layers and objects', () => {
  const templateIds = new Set(PROJECT_TEMPLATES.map((t) => t.id));
  assert.ok(templateIds.has('tpl_star_ring_mesh'), 'Star, Ring & Mesh template should exist');
  assert.ok(templateIds.has('tpl_canva_launch'), 'Social Launch Card (Canva Style) template should exist');

  for (const tpl of PROJECT_TEMPLATES) {
    const proj = tpl.create();
    assert.ok(proj.id.length > 0);
    assert.ok(proj.layers.length >= 1);
    assert.ok(Array.isArray(proj.objects));
    const expectedUnit =
      tpl.id === 'tpl_v5_cad_bracket' || tpl.id === 'tpl_a4_flyer'
        ? 'mm'
        : tpl.id === 'tpl_youtube_thumbnail'
        ? 'px'
        : 'in';
    assert.equal(proj.canvasSettings.unit, expectedUnit);
    assert.equal(proj.canvasSettings.gridStyle, 'line');
    assert.ok(proj.canvasSettings.gridColor.length > 0);
    if (tpl.id !== 'tpl_blank') {
      const minObjects = tpl.category === 'Graphic & Print Layout' ? 3 : 5;
      assert.ok(proj.objects.length >= minObjects, `${tpl.id} should contain starter diagram objects`);
    }
    if (tpl.id === 'tpl_a4_flyer') {
      assert.ok(Array.isArray(proj.pages) && proj.pages.length >= 1, 'tpl_a4_flyer should include print page setup');
    }
  }
});

test('getCanvaShapeDefaults supplies Canva styling and geometry defaults per shape variant', () => {
  const burst = getCanvaShapeDefaults('burst');
  assert.equal(burst.fill, '#fef3c7');
  assert.equal(burst.stroke, '#d97706');
  assert.equal(burst.isLineLike, false);

  const heart = getCanvaShapeDefaults('heart');
  assert.equal(heart.stroke, '#e11d48');

  const line = getCanvaShapeDefaults('arrow');
  assert.equal(line.fill, 'none');
  assert.equal(line.isLineLike, true);

  const rounded = getCanvaShapeDefaults('roundedRect');
  assert.equal(rounded.cornerRadius, 16);
});

test('createProjectFromImageObjects creates a dedicated page sized cleanly to imported images', () => {
  const imgObj: CanvasObject = {
    id: 'img_1',
    name: 'banner.png',
    kind: 'image',
    layerId: 'old_layer',
    x: 0,
    y: 0,
    width: 1200,
    height: 675,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: 'none',
    strokeWidth: 0,
    strokeStyle: 'solid',
    imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  };

  const proj = createProjectFromImageObjects('banner', [imgObj], 1200, 675);
  assert.equal(proj.name, 'banner');
  assert.equal(proj.layers.length, 1);
  assert.equal(proj.layers[0].name, 'Image Layer');
  assert.equal(proj.objects.length, 1);
  assert.equal(proj.objects[0].layerId, proj.layers[0].id);
  assert.equal(proj.canvasSettings.infiniteMode, false);
  assert.equal(proj.canvasSettings.width, 1200);
  assert.equal(proj.canvasSettings.height, 675);
});

