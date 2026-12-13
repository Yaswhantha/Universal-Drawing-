import type { CanvasObject, Layer } from '../types/studio';
import { generateId } from './geometry';

export function duplicateLayerWithObjects(
  layers: Layer[],
  objects: CanvasObject[],
  layerId: string
): { layers: Layer[]; objects: CanvasObject[]; newLayerId: string } {
  const source = layers.find((l) => l.id === layerId);
  if (!source) return { layers, objects, newLayerId: layerId };

  const newLayerId = generateId('layer');
  const clonedLayer: Layer = {
    ...source,
    id: newLayerId,
    name: `${source.name} Copy`,
  };
  const idx = layers.findIndex((l) => l.id === layerId);
  const nextLayers = [...layers.slice(0, idx + 1), clonedLayer, ...layers.slice(idx + 1)];

  const clonedObjects = objects
    .filter((o) => o.layerId === layerId)
    .map((o) => ({
      ...(JSON.parse(JSON.stringify(o)) as CanvasObject),
      id: generateId('obj'),
      layerId: newLayerId,
      x: o.x + 16,
      y: o.y + 16,
    }));

  return {
    layers: nextLayers,
    objects: [...objects, ...clonedObjects],
    newLayerId,
  };
}

export function groupLayersIntoFolder(
  layers: Layer[],
  layerIds: string[],
  folderName = 'Layer Group'
): Layer[] {
  const set = new Set(layerIds);
  return layers.map((l) => (set.has(l.id) ? { ...l, groupName: folderName } : l));
}

export function ungroupLayerFolder(layers: Layer[], folderName: string): Layer[] {
  return layers.map((l) => (l.groupName === folderName ? { ...l, groupName: undefined } : l));
}

export function mergeSelectedLayers(
  layers: Layer[],
  objects: CanvasObject[],
  selectedLayerIds: string[]
): { layers: Layer[]; objects: CanvasObject[]; activeLayerId: string } {
  const targetIds = selectedLayerIds.filter((id) => layers.some((l) => l.id === id));
  if (targetIds.length < 2) {
    return {
      layers,
      objects,
      activeLayerId: targetIds[0] || layers[0]?.id || '',
    };
  }
  const keepId = targetIds[0];
  const mergeSet = new Set(targetIds);
  const nextLayers = layers.filter((l) => l.id === keepId || !mergeSet.has(l.id));
  const nextObjects = objects.map((o) =>
    mergeSet.has(o.layerId) ? { ...o, layerId: keepId } : o
  );
  return { layers: nextLayers, objects: nextObjects, activeLayerId: keepId };
}

export function mergeVisibleLayers(
  layers: Layer[],
  objects: CanvasObject[]
): { layers: Layer[]; objects: CanvasObject[]; activeLayerId: string } {
  const visible = layers.filter((l) => l.visible);
  if (visible.length < 2) {
    return {
      layers,
      objects,
      activeLayerId: visible[0]?.id || layers[0]?.id || '',
    };
  }
  return mergeSelectedLayers(
    layers,
    objects,
    visible.map((l) => l.id)
  );
}

export function flattenAllLayers(
  layers: Layer[],
  objects: CanvasObject[]
): { layers: Layer[]; objects: CanvasObject[]; activeLayerId: string } {
  const baseLayer: Layer = {
    id: layers[0]?.id || generateId('layer'),
    name: 'Flattened Layer',
    visible: true,
    locked: false,
    opacity: 1,
  };
  const visibleLayerSet = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  const nextObjects = objects
    .filter((o) => visibleLayerSet.has(o.layerId) && o.visible)
    .map((o) => ({ ...o, layerId: baseLayer.id }));

  return {
    layers: [baseLayer],
    objects: nextObjects,
    activeLayerId: baseLayer.id,
  };
}
