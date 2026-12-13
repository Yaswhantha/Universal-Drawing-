import type { CanvasObject, CanvasSettings, Layer } from '../types/studio';
import { generateId } from './geometry';

export interface StudioSnapshot {
  layers: Layer[];
  objects: CanvasObject[];
  canvasSettings: CanvasSettings;
}

export interface HistoryState {
  past: StudioSnapshot[];
  present: StudioSnapshot;
  future: StudioSnapshot[];
}

const MAX_HISTORY = 80;

export function cloneSnapshot(snapshot: StudioSnapshot): StudioSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as StudioSnapshot;
}

export function createHistoryState(initial: StudioSnapshot): HistoryState {
  return {
    past: [],
    present: cloneSnapshot(initial),
    future: [],
  };
}

export function pushHistory(
  state: HistoryState,
  next: StudioSnapshot
): HistoryState {
  const past = [...state.past, cloneSnapshot(state.present)];
  if (past.length > MAX_HISTORY) {
    past.shift();
  }
  return {
    past,
    present: cloneSnapshot(next),
    future: [],
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const newPast = state.past.slice(0, -1);
  return {
    past: newPast,
    present: cloneSnapshot(previous),
    future: [cloneSnapshot(state.present), ...state.future],
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  const newFuture = state.future.slice(1);
  return {
    past: [...state.past, cloneSnapshot(state.present)],
    present: cloneSnapshot(next),
    future: newFuture,
  };
}

export function duplicateObjects(
  objects: CanvasObject[],
  targetLayerId?: string,
  offset = 24
): CanvasObject[] {
  const idMap = new Map<string, string>();
  for (const obj of objects) {
    idMap.set(obj.id, generateId('obj'));
  }

  return objects.map((obj) => {
    const newId = idMap.get(obj.id) ?? generateId('obj');
    const cloned: CanvasObject = JSON.parse(JSON.stringify(obj));
    cloned.id = newId;
    cloned.name = `${obj.name} Copy`;
    if (targetLayerId) cloned.layerId = targetLayerId;
    cloned.x += offset;
    cloned.y += offset;
    if (cloned.kind === 'connector') {
      if (typeof cloned.startX === 'number') cloned.startX += offset;
      if (typeof cloned.startY === 'number') cloned.startY += offset;
      if (typeof cloned.endX === 'number') cloned.endX += offset;
      if (typeof cloned.endY === 'number') cloned.endY += offset;
      if (cloned.startObjectId && idMap.has(cloned.startObjectId)) {
        cloned.startObjectId = idMap.get(cloned.startObjectId);
      } else {
        cloned.startObjectId = undefined;
      }
      if (cloned.endObjectId && idMap.has(cloned.endObjectId)) {
        cloned.endObjectId = idMap.get(cloned.endObjectId);
      } else {
        cloned.endObjectId = undefined;
      }
    }
    return cloned;
  });
}
