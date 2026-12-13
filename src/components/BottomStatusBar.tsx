import React, { useEffect, useState } from 'react';
import { Grid, Magnet, Maximize2, Minus, Plus, Ruler } from 'lucide-react';
import type { CanvasSettings, Point2D, ToolType } from '../types/studio';
import { formatUnitValue } from '../engine/geometry';

interface BottomStatusBarProps {
  cursor: Point2D;
  zoom: number;
  selectedCount: number;
  totalCount: number;
  activeTool: ToolType;
  canvasSettings: CanvasSettings;
  onZoomChange: (nextZoom: number) => void;
  onFitToScreen: () => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onToggleRulers: () => void;
}

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({
  cursor,
  zoom,
  selectedCount,
  totalCount,
  activeTool,
  canvasSettings,
  onZoomChange,
  onFitToScreen,
  onToggleGrid,
  onToggleSnap,
  onToggleRulers,
}) => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <footer
      data-testid="uds-bottom-status-bar"
      className="hidden md:flex items-center justify-between gap-2 h-8 px-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 shrink-0 z-30 overflow-hidden"
    >
      <div className="flex items-center gap-2 lg:gap-3 min-w-0 whitespace-nowrap overflow-hidden">
        <span className="font-mono-num whitespace-nowrap shrink-0" data-testid="uds-cursor-coords">
          X: {formatUnitValue(cursor.x, canvasSettings.unit, canvasSettings.dpi ?? 96)} {canvasSettings.unit} · Y:{' '}
          {formatUnitValue(cursor.y, canvasSettings.unit, canvasSettings.dpi ?? 96)} {canvasSettings.unit}
        </span>
        <span aria-hidden="true" className="hidden lg:inline shrink-0">·</span>
        <span className="hidden lg:inline font-mono-num uppercase text-slate-500 whitespace-nowrap shrink-0">
          {canvasSettings.unit} · {canvasSettings.dpi ?? 96} DPI
        </span>
        {canvasSettings.orthoMode && (
          <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold text-[10px] whitespace-nowrap shrink-0">
            ORTHO
          </span>
        )}
        {canvasSettings.polarTracking && (
          <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold text-[10px] whitespace-nowrap shrink-0">
            POLAR {canvasSettings.polarAngleStep ?? 45}°
          </span>
        )}
        <span aria-hidden="true" className="shrink-0">·</span>
        <span className="whitespace-nowrap truncate max-w-[140px] lg:max-w-none">Tool: {activeTool}</span>
        <span aria-hidden="true" className="shrink-0">·</span>
        <span className="font-mono-num whitespace-nowrap shrink-0">
          Objects: {totalCount}
          {selectedCount > 0 ? ` (${selectedCount} sel)` : ''}
        </span>
        {!isOnline && (
          <>
            <span aria-hidden="true" className="hidden xl:inline shrink-0">·</span>
            <span className="hidden xl:inline text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap shrink-0">
              Offline Local Mode
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-1 lg:gap-1.5 shrink-0 whitespace-nowrap">
        <button
          type="button"
          onClick={onToggleGrid}
          title="Toggle Grid (G)"
          aria-label="Toggle grid"
          className={`flex items-center gap-1 px-1.5 lg:px-2 py-0.5 rounded transition-colors cursor-pointer ${
            canvasSettings.gridEnabled
              ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Grid className="w-3 h-3 shrink-0" />
          <span className="hidden lg:inline">Grid</span>
        </button>

        <button
          type="button"
          onClick={onToggleSnap}
          title="Snap to Grid"
          aria-label="Toggle snap to grid"
          className={`flex items-center gap-1 px-1.5 lg:px-2 py-0.5 rounded transition-colors cursor-pointer ${
            canvasSettings.snapToGrid
              ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Magnet className="w-3 h-3 shrink-0" />
          <span className="hidden lg:inline">Snap</span>
        </button>

        <button
          type="button"
          onClick={onToggleRulers}
          title="Toggle Rulers"
          aria-label="Toggle rulers"
          className={`flex items-center gap-1 px-1.5 lg:px-2 py-0.5 rounded transition-colors cursor-pointer ${
            canvasSettings.rulersEnabled
              ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Ruler className="w-3 h-3 shrink-0" />
          <span className="hidden lg:inline">Rulers</span>
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 lg:mx-1" />

        <button
          type="button"
          onClick={() => onZoomChange(Math.max(0.1, Number((zoom * 0.85).toFixed(2))))}
          aria-label="Zoom out"
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Minus className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={() => onZoomChange(1)}
          title="Reset Zoom to 100%"
          aria-label="Reset zoom to 100 percent"
          data-testid="uds-zoom-readout"
          className="px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 font-mono-num min-w-[44px] text-center text-slate-900 dark:text-slate-100 cursor-pointer"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => onZoomChange(Math.min(10, Number((zoom * 1.18).toFixed(2))))}
          aria-label="Zoom in"
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={onFitToScreen}
          title="Fit Drawing to Screen"
          aria-label="Fit to screen"
          className="flex items-center gap-1 px-1.5 lg:px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Maximize2 className="w-3 h-3 shrink-0" />
          <span className="hidden lg:inline">Fit</span>
        </button>
      </div>
    </footer>
  );
};
