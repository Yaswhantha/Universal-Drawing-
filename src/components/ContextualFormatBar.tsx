import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  BookmarkPlus,
  Combine,
  CopyPlus,
  Crop,
  Group,
  Scissors,
  Sliders,
  Spline,
  Trash2,
  Ungroup,
} from 'lucide-react';
import type { CanvasObject } from '../types/studio';
import type { BooleanOpType } from '../engine/booleanOps';
import { isTransparentColor, type ZOrderAction } from '../engine/geometry';
import { isObjectCroppable } from '../engine/crop';
import { ColorInput, TransparentSwatchButton } from './ColorInput';

interface ContextualFormatBarProps {
  selectedObjects: CanvasObject[];
  onPreviewObjects?: (ids: string[], patch: Partial<CanvasObject>) => void;
  onUpdateObjects: (ids: string[], patch: Partial<CanvasObject>) => void;
  onZOrder: (action: ZOrderAction) => void;
  onDuplicate: () => void;
  onSaveCustomShape: () => void;
  onEnterCropMode?: () => void;
  onBooleanOp?: (op: BooleanOpType) => void;
  onGroup?: () => void;
  onUngroup?: () => void;
  onConvertTextToPath?: () => void;
  onEditPathNodes?: () => void;
  onConvertToPath?: () => void;
  onToggleOpenClosedPath?: () => void;
  onOutlineStroke?: () => void;
  onCreateCompoundPath?: () => void;
  onOpenEffects?: () => void;
  onRemoveImageBackground?: () => void;
  onDelete: () => void;
}

const CANVA_QUICK_FILLS = [
  '#2563eb',
  '#7c3aed',
  '#e11d48',
  '#f59e0b',
  '#10b981',
  '#0f172a',
  '#ffffff',
];

export const ContextualFormatBar: React.FC<ContextualFormatBarProps> = ({
  selectedObjects,
  onPreviewObjects,
  onUpdateObjects,
  onZOrder,
  onDuplicate,
  onSaveCustomShape,
  onEnterCropMode,
  onBooleanOp,
  onGroup,
  onUngroup,
  onConvertTextToPath,
  onEditPathNodes,
  onConvertToPath,
  onToggleOpenClosedPath,
  onOutlineStroke,
  onCreateCompoundPath,
  onOpenEffects,
  onRemoveImageBackground,
  onDelete,
}) => {
  if (selectedObjects.length === 0) return null;

  const first = selectedObjects[0];
  const ids = selectedObjects.map((o) => o.id);
  const patchAll = (patch: Partial<CanvasObject>) => onUpdateObjects(ids, patch);
  const previewAll = (patch: Partial<CanvasObject>) =>
    (onPreviewObjects ?? onUpdateObjects)(ids, patch);
  const fillIsTransparent = isTransparentColor(first.fill) && !first.gradient?.enabled;
  const strokeIsTransparent = isTransparentColor(first.stroke) || first.strokeWidth <= 0;

  return (
    <div
      data-testid="uds-contextual-toolbar"
      className="hidden md:flex flex-wrap items-center justify-center max-w-[calc(100vw-24rem)] gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-lg absolute top-7 left-1/2 -translate-x-1/2 z-30 text-xs"
    >
      {/* Quick Fill Swatches */}
      <div className="flex items-center gap-1 pr-1.5 border-r border-slate-200 dark:border-slate-800">
        <TransparentSwatchButton
          active={fillIsTransparent}
          aria-label="Transparent fill"
          title="Transparent Fill (No Fill)"
          onClick={() =>
            patchAll({
              fill: 'none',
              ...(first.gradient?.enabled
                ? { gradient: { ...first.gradient, enabled: false } }
                : {}),
            })
          }
        />
        {CANVA_QUICK_FILLS.map((color) => (
          <button
            key={color}
            type="button"
            title={`Fill ${color}`}
            aria-label={`Quick fill ${color}`}
            onClick={() =>
              patchAll({
                fill: color,
                ...(first.gradient?.enabled
                  ? { gradient: { ...first.gradient, enabled: false } }
                  : {}),
              })
            }
            className={`w-4 h-4 rounded-full border transition-transform hover:scale-110 ${
              first.fill === color && !first.gradient?.enabled
                ? 'ring-2 ring-blue-500 ring-offset-1'
                : 'border-slate-300 dark:border-slate-600'
            }`}
            style={{ backgroundColor: color }}
          />
        ))}
        <ColorInput
          aria-label="Quick fill color"
          value={first.fill}
          fallback="#eff6ff"
          onPreview={(hex) =>
            previewAll({
              fill: hex,
              ...(first.gradient?.enabled
                ? { gradient: { ...first.gradient, enabled: false } }
                : {}),
            })
          }
          onChange={(hex) =>
            patchAll({
              fill: hex,
              ...(first.gradient?.enabled
                ? { gradient: { ...first.gradient, enabled: false } }
                : {}),
            })
          }
          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
        />
      </div>

      {/* Stroke Color */}
      <div className="flex items-center gap-1 pr-1.5 border-r border-slate-200 dark:border-slate-800">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">Border</span>
        <TransparentSwatchButton
          active={strokeIsTransparent}
          aria-label="Transparent border"
          title={strokeIsTransparent ? 'Restore Border Color' : 'Transparent Border (No Border)'}
          onClick={() =>
            patchAll(
              strokeIsTransparent
                ? { stroke: '#0f172a', strokeWidth: first.strokeWidth > 0 ? first.strokeWidth : 2 }
                : { stroke: 'none' }
            )
          }
        />
        <ColorInput
          aria-label="Quick border color"
          value={first.stroke}
          fallback="#0f172a"
          onPreview={(hex) =>
            previewAll({
              stroke: hex,
              ...(first.strokeWidth <= 0 ? { strokeWidth: 2 } : {}),
            })
          }
          onChange={(hex) =>
            patchAll({
              stroke: hex,
              ...(first.strokeWidth <= 0 ? { strokeWidth: 2 } : {}),
            })
          }
          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
        />
      </div>

      {/* Text Quick Controls */}
      {first.text && (
        <div className="flex items-center gap-1 pr-1.5 border-r border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() =>
              patchAll({
                text: { ...first.text!, fontSize: Math.max(8, first.text!.fontSize - 2) },
              })
            }
            aria-label="Decrease font size"
            className="px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
          >
            A-
          </button>
          <span className="font-mono-num text-[11px] w-6 text-center">
            {first.text.fontSize}
          </span>
          <button
            type="button"
            onClick={() =>
              patchAll({
                text: { ...first.text!, fontSize: Math.min(96, first.text!.fontSize + 2) },
              })
            }
            aria-label="Increase font size"
            className="px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
          >
            A+
          </button>
          <button
            type="button"
            onClick={() => patchAll({ text: { ...first.text!, bold: !first.text!.bold } })}
            aria-label="Quick toggle bold"
            className={`p-1 rounded ${
              first.text.bold
                ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Layer Order & Actions */}
      <button
        type="button"
        onClick={() => onZOrder('forward')}
        title="Bring Forward"
        aria-label="Quick bring forward"
        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onZOrder('backward')}
        title="Send Backward"
        aria-label="Quick send backward"
        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onDuplicate}
        title="Duplicate (Ctrl+D)"
        aria-label="Quick duplicate"
        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
      >
        <CopyPlus className="w-3.5 h-3.5" />
      </button>
      {selectedObjects.length === 1 && isObjectCroppable(first) && onEnterCropMode && (
        <button
          type="button"
          onClick={onEnterCropMode}
          title="Crop Image or Object (C)"
          aria-label="Crop selected object"
          className="flex items-center gap-1 px-2 py-1 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 font-medium text-[11px] whitespace-nowrap"
        >
          <Crop className="w-3.5 h-3.5" />
          <span>Crop</span>
        </button>
      )}
      {selectedObjects.length === 1 && first.kind === 'image' && onOpenEffects && (
        <button
          type="button"
          onClick={onOpenEffects}
          title="Image Adjustments & Effects"
          className="flex items-center gap-1 px-2 py-1 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 font-medium text-[11px] whitespace-nowrap"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Effects</span>
        </button>
      )}
      {selectedObjects.length === 1 && first.kind === 'image' && onRemoveImageBackground && (
        <button
          type="button"
          onClick={onRemoveImageBackground}
          title="Remove Image Background"
          className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 font-medium text-[11px] whitespace-nowrap"
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Remove BG</span>
        </button>
      )}
      {selectedObjects.length === 1 && first.kind === 'text' && onConvertTextToPath && (
        <button
          type="button"
          onClick={onConvertTextToPath}
          title="Convert Text to Editable Vector Path"
          className="flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-[11px] whitespace-nowrap"
        >
          <Spline className="w-3.5 h-3.5" />
          <span>To Path</span>
        </button>
      )}
      {selectedObjects.length >= 2 && onGroup && (
        <button
          type="button"
          onClick={onGroup}
          title="Group Selection (Ctrl+G)"
          className="flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-[11px] whitespace-nowrap"
        >
          <Group className="w-3.5 h-3.5" />
          <span>Group</span>
        </button>
      )}
      {selectedObjects.length === 1 && first.kind === 'group' && onUngroup && (
        <button
          type="button"
          onClick={onUngroup}
          title="Ungroup Selection (Ctrl+Shift+G)"
          className="flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-[11px] whitespace-nowrap"
        >
          <Ungroup className="w-3.5 h-3.5" />
          <span>Ungroup</span>
        </button>
      )}
      {selectedObjects.length >= 2 && onBooleanOp && (
        <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200 dark:border-slate-800">
          {(
            [
              { id: 'union', label: 'Union' },
              { id: 'subtract', label: 'Subtract' },
              { id: 'intersect', label: 'Intersect' },
              { id: 'exclude', label: 'Exclude' },
              { id: 'combine', label: 'Combine' },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onBooleanOp(b.id)}
              title={`Boolean ${b.label}`}
              className="px-1.5 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap inline-flex items-center gap-0.5"
            >
              {b.id === 'combine' && <Combine className="w-3 h-3" />}
              <span>{b.label}</span>
            </button>
          ))}
        </div>
      )}
      {selectedObjects.length === 1 &&
        (first.kind === 'shape' || first.kind === 'path' || first.kind === 'freehand') &&
        onEditPathNodes && (
          <button
            type="button"
            onClick={onEditPathNodes}
            title="Edit Vector Anchor Nodes (A)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 font-medium text-[11px] whitespace-nowrap"
          >
            <Spline className="w-3.5 h-3.5" />
            <span>Edit Nodes</span>
          </button>
        )}
      {selectedObjects.length === 1 && first.kind === 'shape' && onConvertToPath && (
        <button
          type="button"
          onClick={onConvertToPath}
          title="Convert Shape to Editable Path"
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-[11px] whitespace-nowrap"
        >
          To Path
        </button>
      )}
      {selectedObjects.length === 1 &&
        (first.kind === 'path' || first.kind === 'freehand') &&
        onToggleOpenClosedPath && (
          <button
            type="button"
            onClick={onToggleOpenClosedPath}
            title="Toggle Open / Closed Path"
            className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-[11px] whitespace-nowrap"
          >
            {first.closed ? 'Open Path' : 'Close Path'}
          </button>
        )}
      {selectedObjects.length === 1 &&
        (first.kind === 'shape' || first.kind === 'path' || first.kind === 'freehand') &&
        onOutlineStroke && (
          <button
            type="button"
            onClick={onOutlineStroke}
            title="Outline Stroke to Vector Path"
            className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-[11px] whitespace-nowrap"
          >
            Outline
          </button>
        )}
      {selectedObjects.length >= 2 && onCreateCompoundPath && (
        <button
          type="button"
          onClick={onCreateCompoundPath}
          title="Create Compound Vector Path"
          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-[11px] whitespace-nowrap"
        >
          Compound
        </button>
      )}
      <button
        type="button"
        onClick={onSaveCustomShape}
        title="Save as Custom Shape"
        aria-label="Quick save as custom shape"
        className="flex items-center gap-1 px-2 py-1 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50 font-medium text-[11px] whitespace-nowrap"
      >
        <BookmarkPlus className="w-3.5 h-3.5" />
        <span>Save Shape</span>
      </button>
      <button
        type="button"
        onClick={onDelete}
        title="Delete (Del)"
        aria-label="Quick delete"
        className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
