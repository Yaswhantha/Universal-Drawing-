import React, { useState } from 'react';
import { Check, Copy, Palette, Pipette, Plus, Trash2 } from 'lucide-react';
import type { BrushSettings, CanvasObject, CustomColorPalette } from '../types/studio';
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
} from '../engine/colorEngine';
import { isTransparentColor } from '../engine/geometry';
import { ColorInput, TransparentSwatchButton } from './ColorInput';

interface ColorPanelProps {
  selectedObjects: CanvasObject[];
  brushSettings: BrushSettings;
  savedSwatches: string[];
  colorHistory: string[];
  customPalettes: CustomColorPalette[];
  onPreviewObjects?: (ids: string[], patch: Partial<CanvasObject>) => void;
  onUpdateObjects: (ids: string[], patch: Partial<CanvasObject>) => void;
  onBrushColorChange: (color: string) => void;
  onAddSwatch: (hex: string) => void;
  onRemoveSwatch: (hex: string) => void;
  onSaveCustomPalette: (name: string, colors: string[]) => void;
  onDeleteCustomPalette?: (id: string) => void;
}

type TargetSlot = 'fill' | 'stroke' | 'brush';
type ColorSpaceTab = 'rgb' | 'hsl' | 'hsv' | 'cmyk';

export const ColorPanel: React.FC<ColorPanelProps> = ({
  selectedObjects,
  brushSettings,
  savedSwatches,
  colorHistory,
  customPalettes,
  onPreviewObjects,
  onUpdateObjects,
  onBrushColorChange,
  onAddSwatch,
  onRemoveSwatch,
  onSaveCustomPalette,
  onDeleteCustomPalette,
}) => {
  const [target, setTarget] = useState<TargetSlot>('fill');
  const [spaceTab, setSpaceTab] = useState<ColorSpaceTab>('rgb');
  const [copiedHex, setCopiedHex] = useState(false);
  const [eyedropStatus, setEyedropStatus] = useState<string | null>(null);
  const [newPaletteName, setNewPaletteName] = useState('');

  const first = selectedObjects[0] ?? null;
  const selIds = selectedObjects.map((o) => o.id);

  const rawValue =
    target === 'brush'
      ? brushSettings.color
      : !first
      ? brushSettings.color
      : target === 'fill'
      ? first.kind === 'text'
        ? first.text?.color || '#0f172a'
        : first.fill
      : first.stroke;

  const isTransparent = target !== 'brush' && isTransparentColor(rawValue);
  const parsed = parseColorWithAlpha(isTransparent ? '#2563eb' : rawValue);
  const rgb = hexToRgb(parsed.hex);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);
  const harmonies = getColorHarmonies(parsed.hex);

  const applyColorValue = (nextColor: string, previewOnly = false) => {
    if (target === 'brush' || selIds.length === 0) {
      onBrushColorChange(nextColor);
      return;
    }
    const fn = previewOnly && onPreviewObjects ? onPreviewObjects : onUpdateObjects;
    if (target === 'fill') {
      if (first?.kind === 'text' && first.text) {
        fn(selIds, { text: { ...first.text, color: nextColor } });
      } else {
        fn(selIds, {
          fill: nextColor,
          gradient: first?.gradient ? { ...first.gradient, enabled: false } : undefined,
        });
      }
    } else {
      fn(selIds, { stroke: nextColor });
    }
  };

  const applyHexAndAlpha = (hex: string, alpha: number, previewOnly = false) => {
    const formatted = formatColorWithAlpha(hex, alpha);
    applyColorValue(formatted, previewOnly);
  };

  const handleCopyHex = () => {
    navigator.clipboard?.writeText(parsed.hex.toUpperCase()).catch(() => {});
    setCopiedHex(true);
    setTimeout(() => setCopiedHex(false), 1200);
  };

  const handleEyedropper = async () => {
    const win = window as unknown as {
      EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
    };
    if (!win.EyeDropper) {
      setEyedropStatus('Click any swatch below or use the native color picker (EyeDropper API requires Chromium).');
      return;
    }
    try {
      const picker = new win.EyeDropper();
      const result = await picker.open();
      if (result?.sRGBHex) {
        applyHexAndAlpha(result.sRGBHex, parsed.alpha);
        setEyedropStatus(null);
      }
    } catch {
      // User cancelled eyedropper
    }
  };

  return (
    <div data-testid="uds-color-panel" className="space-y-3 text-xs">
      {/* Target Slot */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70">
        {(['fill', 'stroke', 'brush'] as TargetSlot[]).map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setTarget(slot)}
            className={`py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${
              target === slot
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {slot}
          </button>
        ))}
      </div>

      {/* Color Preview + HEX + Eyedropper + Transparent */}
      <div className="flex items-center gap-2">
        <ColorInput
          aria-label="Color Studio Picker"
          value={parsed.hex}
          fallback="#2563eb"
          onPreview={(hex) => applyHexAndAlpha(hex, parsed.alpha, true)}
          onChange={(hex) => applyHexAndAlpha(hex, parsed.alpha)}
          className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
        />
        <div className="flex-1 flex items-center gap-1 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5">
          <input
            type="text"
            aria-label="HEX color code"
            value={isTransparent ? 'none' : parsed.hex.toUpperCase()}
            onChange={(e) => {
              const v = e.target.value.trim();
              if (/^#[0-9a-f]{6}$/i.test(v)) {
                applyHexAndAlpha(v, parsed.alpha);
              }
            }}
            className="w-full font-mono-num text-xs bg-transparent outline-none"
          />
          <button
            type="button"
            onClick={handleCopyHex}
            title="Copy HEX"
            aria-label="Copy HEX color"
            className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {copiedHex ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
        <button
          type="button"
          onClick={handleEyedropper}
          title="Sample Color (Eyedropper)"
          aria-label="Color Eyedropper"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Pipette className="w-3.5 h-3.5" />
        </button>
        {target !== 'brush' && (
          <TransparentSwatchButton
            active={isTransparent}
            aria-label="Set Transparent"
            sizeClass="w-8 h-8"
            roundedClass="rounded-lg"
            onClick={() => applyColorValue('none')}
          />
        )}
      </div>

      {eyedropStatus && (
        <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[10px]">
          {eyedropStatus}
        </div>
      )}

      {/* Alpha Slider */}
      <div>
        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
          <span>Color Opacity (Alpha)</span>
          <span className="font-mono-num">{Math.round((isTransparent ? 0 : parsed.alpha) * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round((isTransparent ? 0 : parsed.alpha) * 100)}
          onChange={(e) => applyHexAndAlpha(parsed.hex, Number(e.target.value) / 100)}
          className="w-full accent-blue-600"
        />
      </div>

      {/* Color Models: RGB / HSL / HSV / CMYK */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-4 gap-1">
          {(['rgb', 'hsl', 'hsv', 'cmyk'] as ColorSpaceTab[]).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpaceTab(sp)}
              className={`py-1 rounded border text-[10px] font-semibold uppercase cursor-pointer ${
                spaceTab === sp
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              {sp}
            </button>
          ))}
        </div>

        {spaceTab === 'rgb' && (
          <div className="space-y-1.5">
            {([
              { ch: 'R', val: rgb.r, max: 255, set: (v: number) => rgbToHex(v, rgb.g, rgb.b) },
              { ch: 'G', val: rgb.g, max: 255, set: (v: number) => rgbToHex(rgb.r, v, rgb.b) },
              { ch: 'B', val: rgb.b, max: 255, set: (v: number) => rgbToHex(rgb.r, rgb.g, v) },
            ]).map((row) => (
              <label key={row.ch} className="flex items-center gap-2">
                <span className="w-4 font-mono-num font-semibold text-slate-500">{row.ch}</span>
                <input
                  type="range"
                  min={0}
                  max={row.max}
                  value={row.val}
                  onChange={(e) => applyHexAndAlpha(row.set(Number(e.target.value)), parsed.alpha)}
                  className="flex-1 accent-blue-600"
                />
                <span className="w-8 text-right font-mono-num">{row.val}</span>
              </label>
            ))}
          </div>
        )}

        {spaceTab === 'hsl' && (
          <div className="space-y-1.5">
            {([
              { ch: 'H', val: hsl.h, max: 360, set: (v: number) => hslToRgb(v, hsl.s, hsl.l) },
              { ch: 'S', val: hsl.s, max: 100, set: (v: number) => hslToRgb(hsl.h, v, hsl.l) },
              { ch: 'L', val: hsl.l, max: 100, set: (v: number) => hslToRgb(hsl.h, hsl.s, v) },
            ]).map((row) => (
              <label key={row.ch} className="flex items-center gap-2">
                <span className="w-4 font-mono-num font-semibold text-slate-500">{row.ch}</span>
                <input
                  type="range"
                  min={0}
                  max={row.max}
                  value={row.val}
                  onChange={(e) => {
                    const nextRgb = row.set(Number(e.target.value));
                    applyHexAndAlpha(rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b), parsed.alpha);
                  }}
                  className="flex-1 accent-blue-600"
                />
                <span className="w-8 text-right font-mono-num">{row.val}</span>
              </label>
            ))}
          </div>
        )}

        {spaceTab === 'hsv' && (
          <div className="space-y-1.5">
            {([
              { ch: 'H', val: hsv.h, max: 360, set: (v: number) => hsvToRgb(v, hsv.s, hsv.v) },
              { ch: 'S', val: hsv.s, max: 100, set: (v: number) => hsvToRgb(hsv.h, v, hsv.v) },
              { ch: 'V', val: hsv.v, max: 100, set: (v: number) => hsvToRgb(hsv.h, hsv.s, v) },
            ]).map((row) => (
              <label key={row.ch} className="flex items-center gap-2">
                <span className="w-4 font-mono-num font-semibold text-slate-500">{row.ch}</span>
                <input
                  type="range"
                  min={0}
                  max={row.max}
                  value={row.val}
                  onChange={(e) => {
                    const nextRgb = row.set(Number(e.target.value));
                    applyHexAndAlpha(rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b), parsed.alpha);
                  }}
                  className="flex-1 accent-blue-600"
                />
                <span className="w-8 text-right font-mono-num">{row.val}</span>
              </label>
            ))}
          </div>
        )}

        {spaceTab === 'cmyk' && (
          <div className="space-y-1.5">
            {([
              { ch: 'C', val: cmyk.c, set: (v: number) => cmykToRgb(v, cmyk.m, cmyk.y, cmyk.k) },
              { ch: 'M', val: cmyk.m, set: (v: number) => cmykToRgb(cmyk.c, v, cmyk.y, cmyk.k) },
              { ch: 'Y', val: cmyk.y, set: (v: number) => cmykToRgb(cmyk.c, cmyk.m, v, cmyk.k) },
              { ch: 'K', val: cmyk.k, set: (v: number) => cmykToRgb(cmyk.c, cmyk.m, cmyk.y, v) },
            ]).map((row) => (
              <label key={row.ch} className="flex items-center gap-2">
                <span className="w-4 font-mono-num font-semibold text-slate-500">{row.ch}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={row.val}
                  onChange={(e) => {
                    const nextRgb = row.set(Number(e.target.value));
                    applyHexAndAlpha(rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b), parsed.alpha);
                  }}
                  className="flex-1 accent-blue-600"
                />
                <span className="w-8 text-right font-mono-num">{row.val}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Gradient Fill Controls when Fill is active & an object is selected */}
      {target === 'fill' && first && first.kind !== 'text' && (
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Gradient Fill</span>
            <input
              type="checkbox"
              checked={Boolean(first.gradient?.enabled)}
              onChange={(e) =>
                onUpdateObjects(selIds, {
                  gradient: {
                    enabled: e.target.checked,
                    type: first.gradient?.type ?? 'linear',
                    startColor: first.gradient?.startColor ?? parsed.hex,
                    endColor: first.gradient?.endColor ?? '#7c3aed',
                    angle: first.gradient?.angle ?? 45,
                  },
                })
              }
            />
          </label>
          {first.gradient?.enabled && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1">
                {(['linear', 'radial'] as const).map((gType) => (
                  <button
                    key={gType}
                    type="button"
                    onClick={() =>
                      onUpdateObjects(selIds, {
                        gradient: { ...first.gradient!, type: gType },
                      })
                    }
                    className={`py-1 rounded border text-[10px] capitalize cursor-pointer ${
                      (first.gradient?.type ?? 'linear') === gType
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {gType}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <ColorInput
                  aria-label="Gradient Start"
                  value={first.gradient.startColor}
                  fallback="#2563eb"
                  onChange={(hex) =>
                    onUpdateObjects(selIds, { gradient: { ...first.gradient!, startColor: hex } })
                  }
                  className="w-7 h-7 rounded"
                />
                <ColorInput
                  aria-label="Gradient End"
                  value={first.gradient.endColor}
                  fallback="#7c3aed"
                  onChange={(hex) =>
                    onUpdateObjects(selIds, { gradient: { ...first.gradient!, endColor: hex } })
                  }
                  className="w-7 h-7 rounded"
                />
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={first.gradient.angle ?? 45}
                  onChange={(e) =>
                    onUpdateObjects(selIds, {
                      gradient: { ...first.gradient!, angle: Number(e.target.value) },
                    })
                  }
                  className="flex-1 accent-blue-600"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Color Harmonies */}
      <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Color Harmonies
        </div>
        {(
          [
            { label: 'Complementary', colors: harmonies.complementary },
            { label: 'Analogous', colors: harmonies.analogous },
            { label: 'Triadic', colors: harmonies.triadic },
            { label: 'Split', colors: harmonies.splitComplementary },
          ] as { label: string; colors: string[] }[]
        ).map((group) => (
          <div key={group.label} className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 w-24 truncate">{group.label}</span>
            <div className="flex items-center gap-1">
              {group.colors.map((c, idx) => (
                <button
                  key={`${group.label}-${idx}`}
                  type="button"
                  onClick={() => applyHexAndAlpha(c, parsed.alpha)}
                  title={c}
                  className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 cursor-pointer"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Saved Swatches */}
      <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Saved Swatches ({savedSwatches.length})
          </span>
          <button
            type="button"
            onClick={() => onAddSwatch(parsed.hex)}
            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Save</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {savedSwatches.map((hex) => (
            <div key={hex} className="relative group">
              <button
                type="button"
                onClick={() => applyHexAndAlpha(hex, parsed.alpha)}
                title={hex}
                className="w-6 h-6 rounded border border-slate-300 dark:border-slate-600 cursor-pointer"
                style={{ backgroundColor: hex }}
              />
              {savedSwatches.length > 2 && (
                <button
                  type="button"
                  aria-label={`Remove swatch ${hex}`}
                  onClick={() => onRemoveSwatch(hex)}
                  className="hidden group-hover:flex absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-slate-900 text-white text-[9px] items-center justify-center"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Recent Colors */}
      {colorHistory.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Recent Colors
          </div>
          <div className="flex flex-wrap gap-1.5">
            {colorHistory.slice(0, 12).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => applyHexAndAlpha(c, parsed.alpha)}
                title={c}
                className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 cursor-pointer"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Custom Palettes */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <Palette className="w-3.5 h-3.5" />
          <span>Custom Palettes</span>
        </div>
        <div className="flex gap-1">
          <input
            type="text"
            value={newPaletteName}
            onChange={(e) => setNewPaletteName(e.target.value)}
            placeholder="Palette name…"
            className="flex-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-[11px] outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const name = newPaletteName.trim() || `Palette ${customPalettes.length + 1}`;
              onSaveCustomPalette(name, harmonies.triadic.concat(savedSwatches.slice(0, 3)));
              setNewPaletteName('');
            }}
            className="px-2 py-1 rounded bg-blue-600 text-white text-[10px] font-semibold cursor-pointer"
          >
            + Save
          </button>
        </div>
        {customPalettes.map((pal) => (
          <div
            key={pal.id}
            className="p-2 rounded border border-slate-200 dark:border-slate-800 space-y-1"
          >
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="truncate">{pal.name}</span>
              {onDeleteCustomPalette && (
                <button
                  type="button"
                  onClick={() => onDeleteCustomPalette(pal.id)}
                  aria-label={`Delete palette ${pal.name}`}
                  className="text-red-500 p-0.5 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {pal.colors.map((col, idx) => (
                <button
                  key={`${pal.id}-${idx}`}
                  type="button"
                  onClick={() => applyHexAndAlpha(col, parsed.alpha)}
                  className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 cursor-pointer"
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
