import React from 'react';
import { Check, Crop, RotateCw, RotateCcw, X } from 'lucide-react';
import {
  computeAspectCropRect,
  rotateCropRect,
  type CropAspectPreset,
  type CropSession,
} from '../engine/crop';

interface CropToolbarProps {
  cropSession: CropSession;
  targetName: string;
  maxWidth: number;
  maxHeight: number;
  applying?: boolean;
  onChangeSession: (next: CropSession) => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
}

export const CropToolbar: React.FC<CropToolbarProps> = ({
  cropSession,
  targetName,
  maxWidth,
  maxHeight,
  applying = false,
  onChangeSession,
  onApplyCrop,
  onCancelCrop,
}) => {
  const { localRect, aspect } = cropSession;

  const selectAspect = (preset: CropAspectPreset) => {
    const nextRect = computeAspectCropRect(localRect, maxWidth, maxHeight, preset);
    onChangeSession({
      ...cropSession,
      aspect: preset,
      localRect: nextRect,
    });
  };

  const handleRotateCrop = () => {
    const rotated = rotateCropRect(localRect, maxWidth, maxHeight, aspect);
    onChangeSession({
      ...cropSession,
      aspect: rotated.aspect,
      localRect: rotated.localRect,
    });
  };

  const handleResetCrop = () => {
    onChangeSession({
      ...cropSession,
      aspect: 'free',
      localRect: {
        x: 0,
        y: 0,
        width: Math.max(12, maxWidth),
        height: Math.max(12, maxHeight),
      },
    });
  };

  const isPresetActive = (btn: 'free' | '1:1' | '4:3' | '16:9') => {
    if (btn === '4:3') return aspect === '4:3' || aspect === '3:4';
    if (btn === '16:9') return aspect === '16:9' || aspect === '9:16';
    return aspect === btn;
  };

  return (
    <div
      data-testid="uds-crop-toolbar"
      role="toolbar"
      aria-label="Crop controls"
      className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 max-w-[calc(100%-24px)] rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-amber-300 dark:border-amber-700/70 shadow-lg absolute top-7 left-1/2 -translate-x-1/2 z-30 text-xs"
    >
      <div className="flex items-center gap-1.5 pr-1.5 border-r border-slate-200 dark:border-slate-800">
        <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
          <Crop className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline max-w-[110px] truncate">{targetName}</span>
        </span>
        <span
          data-testid="uds-crop-dimensions"
          className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 whitespace-nowrap"
        >
          {Math.round(localRect.width)} × {Math.round(localRect.height)} px
        </span>
      </div>

      {/* Aspect Ratio Presets */}
      <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200 dark:border-slate-800">
        {(
          [
            { id: 'free', label: 'Free' },
            { id: '1:1', label: '1:1' },
            { id: '4:3', label: '4:3' },
            { id: '16:9', label: '16:9' },
          ] as const
        ).map((item) => {
          const active = isPresetActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectAspect(item.id)}
              aria-pressed={active}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Rotate Crop & Reset Crop */}
      <div className="flex items-center gap-1 pr-1.5 border-r border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={handleRotateCrop}
          title="Rotate Crop Orientation (90°)"
          aria-label="Rotate Crop"
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <RotateCw className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">Rotate Crop</span>
        </button>
        <button
          type="button"
          onClick={handleResetCrop}
          title="Reset Crop to Full Bounds"
          aria-label="Reset Crop"
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">Reset Crop</span>
        </button>
      </div>

      {/* Cancel & Apply Crop */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onCancelCrop}
          disabled={applying}
          aria-label="Cancel Crop"
          className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
        >
          <X className="w-3.5 h-3.5 shrink-0" />
          <span>Cancel Crop</span>
        </button>
        <button
          type="button"
          onClick={onApplyCrop}
          disabled={applying}
          aria-label="Apply Crop"
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold shadow-xs disabled:opacity-50 whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{applying ? 'Cropping…' : 'Apply Crop'}</span>
        </button>
      </div>
    </div>
  );
};
