import React, { useEffect, useState } from 'react';
import { Download, Layers, X } from 'lucide-react';
import type { UDSProject } from '../types/studio';
import {
  executeExport,
  generateExportPreviewDataUrl,
  getDxfCompatibilityReport,
  type ExportColorProfile,
  type ExportCompressionMode,
  type ExportFormat,
  type ExportOptions,
} from '../engine/exportImport';

interface ExportStudioModalProps {
  open: boolean;
  svgRef: React.RefObject<SVGSVGElement | null>;
  project: UDSProject;
  selectedIds: string[];
  onClose: () => void;
}

const EXPORT_FORMATS: { id: ExportFormat; label: string; desc: string }[] = [
  { id: 'png', label: 'PNG', desc: 'Lossless raster' },
  { id: 'jpg', label: 'JPG', desc: 'Compressed raster' },
  { id: 'jpeg', label: 'JPEG', desc: 'Standard photo JPEG' },
  { id: 'webp', label: 'WebP', desc: 'Compact modern raster' },
  { id: 'svg', label: 'SVG', desc: 'Scalable vector' },
  { id: 'pdf', label: 'PDF / Print', desc: 'Print-ready PDF' },
  { id: 'dxf', label: 'AutoCAD DXF', desc: '2D CAD interchange' },
  { id: 'json', label: 'UDS JSON', desc: 'Editable project file' },
];

export const ExportStudioModal: React.FC<ExportStudioModalProps> = ({
  open,
  svgRef,
  project,
  selectedIds,
  onClose,
}) => {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [dpi, setDpi] = useState<72 | 96 | 150 | 300 | 600>(96);
  const [quality, setQuality] = useState<number>(92);
  const [targetWidth, setTargetWidth] = useState<number>(project.canvasSettings.width);
  const [targetHeight, setTargetHeight] = useState<number>(project.canvasSettings.height);
  const [colorProfile, setColorProfile] = useState<ExportColorProfile>('srgb');
  const [compression, setCompression] = useState<ExportCompressionMode>('balanced');
  const [pageRange, setPageRange] = useState<'all' | 'current' | 'custom'>('current');
  const [customPageSpec, setCustomPageSpec] = useState<string>('1');
  const [transparentBg, setTransparentBg] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [fileName, setFileName] = useState(
    project.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'uds-drawing'
  );
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [exporting, setExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStatusMessage(null);
      setFileName(project.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'uds-drawing');
      setTargetWidth(Math.round(project.canvasSettings.width));
      setTargetHeight(Math.round(project.canvasSettings.height));
      setDpi(([72, 96, 150, 300, 600].includes(project.canvasSettings.dpi ?? 96)
        ? project.canvasSettings.dpi
        : 96) as 72 | 96 | 150 | 300 | 600);
    }
  }, [open, project.name, project.canvasSettings.width, project.canvasSettings.height, project.canvasSettings.dpi]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const loadPreview = async () => {
      try {
        const preview = await generateExportPreviewDataUrl(svgRef.current, project, selectedIds, {
          format,
          scale: 1,
          dpi,
          quality: quality / 100,
          targetWidth,
          targetHeight,
          colorProfile,
          compression,
          pageRange,
          customPageSpec,
          transparentBg,
          backgroundColor: project.canvasSettings.backgroundColor || '#ffffff',
          selectedOnly,
          fileName,
        });
        if (!cancelled) setPreviewUrl(preview?.dataUrl ?? '');
      } catch {
        if (!cancelled) setPreviewUrl('');
      }
    };

    loadPreview();
    return () => {
      cancelled = true;
    };
  }, [
    open,
    format,
    dpi,
    quality,
    targetWidth,
    targetHeight,
    colorProfile,
    compression,
    pageRange,
    customPageSpec,
    transparentBg,
    selectedOnly,
    fileName,
    project,
    selectedIds,
    svgRef,
  ]);

  if (!open) return null;

  const isRasterOrPdf =
    format === 'png' || format === 'jpg' || format === 'jpeg' || format === 'webp' || format === 'pdf';
  const dxfReport =
    format === 'dxf'
      ? getDxfCompatibilityReport(
          selectedOnly && selectedIds.length > 0
            ? project.objects.filter((o) => selectedIds.includes(o.id))
            : project.objects
        )
      : null;

  const handleRunExport = async () => {
    setExporting(true);
    setStatusMessage(null);
    const safeName = fileName.trim() || 'uds-export';

    try {
      const opts: ExportOptions = {
        format,
        scale,
        dpi,
        quality: quality / 100,
        targetWidth,
        targetHeight,
        colorProfile,
        compression,
        pageRange,
        customPageSpec,
        transparentBg,
        backgroundColor: project.canvasSettings.backgroundColor || '#ffffff',
        selectedOnly,
        fileName: safeName,
      };
      await executeExport(svgRef.current, project, selectedIds, opts);
      if (format !== 'pdf') {
        onClose();
      } else {
        setStatusMessage('PDF document exported.');
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      data-testid="uds-export-studio-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Export &amp; Publishing Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              High-resolution raster, CAD DXF, vector SVG, print PDF, and editable UDS JSON exports
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export Studio"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto studio-scroll p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left Column: Options */}
          <div className="space-y-4 text-xs">
            <div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Output Format
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {EXPORT_FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`uds-export-format-${f.id}`}
                    onClick={() => setFormat(f.id)}
                    className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      format === f.id
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {f.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {f.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {format !== 'json' && format !== 'dxf' && (
              <div className="grid grid-cols-3 gap-2">
                <label className="text-slate-600 dark:text-slate-300">
                  <span className="block font-medium mb-1">Width (px)</span>
                  <input
                    type="number"
                    min={32}
                    max={12000}
                    value={targetWidth}
                    onChange={(e) => setTargetWidth(Math.max(32, Number(e.target.value) || 32))}
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </label>
                <label className="text-slate-600 dark:text-slate-300">
                  <span className="block font-medium mb-1">Height (px)</span>
                  <input
                    type="number"
                    min={32}
                    max={12000}
                    value={targetHeight}
                    onChange={(e) => setTargetHeight(Math.max(32, Number(e.target.value) || 32))}
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  />
                </label>
                <label className="text-slate-600 dark:text-slate-300">
                  <span className="block font-medium mb-1">DPI</span>
                  <select
                    value={dpi}
                    onChange={(e) => setDpi(Number(e.target.value) as 72 | 96 | 150 | 300 | 600)}
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                  >
                    <option value={72}>72 DPI</option>
                    <option value={96}>96 DPI</option>
                    <option value={150}>150 DPI</option>
                    <option value={300}>300 DPI</option>
                    <option value={600}>600 DPI</option>
                  </select>
                </label>
              </div>
            )}

            {isRasterOrPdf && (
              <div className="grid grid-cols-2 gap-3">
                <label className="text-slate-600 dark:text-slate-300">
                  <span className="block font-medium mb-1">Scale Multiplier</span>
                  <select
                    value={scale}
                    onChange={(e) => setScale(Number(e.target.value) as 1 | 2 | 3)}
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value={1}>1x Standard</option>
                    <option value={2}>2x Retina</option>
                    <option value={3}>3x Ultra HiDPI</option>
                  </select>
                </label>

                <label className="text-slate-600 dark:text-slate-300">
                  <span className="flex justify-between font-medium mb-1">
                    <span>Quality</span>
                    <span className="font-mono-num">{quality}%</span>
                  </span>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-full accent-blue-600 mt-1"
                  />
                </label>
              </div>
            )}

            {format !== 'json' && format !== 'dxf' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="text-slate-600 dark:text-slate-300">
                  <span className="block font-medium mb-1">Color Profile</span>
                  <select
                    value={colorProfile}
                    onChange={(e) => setColorProfile(e.target.value as ExportColorProfile)}
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="srgb">sRGB IEC61966-2.1</option>
                    <option value="display-p3">Display P3 Wide Gamut</option>
                    <option value="cmyk-sim">CMYK Print Preview</option>
                  </select>
                </label>
                <label className="text-slate-600 dark:text-slate-300">
                  <span className="block font-medium mb-1">Compression</span>
                  <select
                    value={compression}
                    onChange={(e) => setCompression(e.target.value as ExportCompressionMode)}
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="lossless">Lossless</option>
                    <option value="balanced">Balanced</option>
                    <option value="compact">Compact Size</option>
                  </select>
                </label>
              </div>
            )}

            {format === 'pdf' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="text-slate-600 dark:text-slate-300">
                  <span className="block font-medium mb-1">Page / Artboard Range</span>
                  <select
                    value={pageRange}
                    onChange={(e) => setPageRange(e.target.value as 'all' | 'current' | 'custom')}
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="current">Current Artboard</option>
                    <option value="all">All Artboards</option>
                    <option value="custom">Custom Range</option>
                  </select>
                </label>
                {pageRange === 'custom' && (
                  <label className="text-slate-600 dark:text-slate-300">
                    <span className="block font-medium mb-1">Pages</span>
                    <input
                      type="text"
                      value={customPageSpec}
                      onChange={(e) => setCustomPageSpec(e.target.value)}
                      placeholder="e.g. 1-2"
                      className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono-num"
                    />
                  </label>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4">
              {format !== 'jpg' && format !== 'jpeg' && format !== 'dxf' && format !== 'json' && (
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => setTransparentBg(e.target.checked)}
                  />
                  <span>Transparent Background</span>
                </label>
              )}

              {selectedIds.length > 0 && format !== 'json' && (
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedOnly}
                    onChange={(e) => setSelectedOnly(e.target.checked)}
                  />
                  <span>Selected objects only ({selectedIds.length})</span>
                </label>
              )}
            </div>

            <label className="block text-slate-600 dark:text-slate-300">
              <span className="block font-medium mb-1">Filename</span>
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className="w-full h-8 px-2.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 shrink-0 text-blue-600" />
              <span>
                Canvas grid, rulers, guides, selection handles, and wireframe overlays are automatically stripped from all exports.
              </span>
            </div>

            {dxfReport && (
              <div
                data-testid="uds-export-dxf-report"
                className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 space-y-1"
              >
                <div className="font-semibold">
                  DXF R12 Compatibility: {dxfReport.supportedCount} entity(s) supported
                  {dxfReport.approximatedCount > 0 ? `, ${dxfReport.approximatedCount} approximated` : ''}
                </div>
                {dxfReport.warnings.slice(0, 3).map((w, idx) => (
                  <div key={idx}>• {w}</div>
                ))}
              </div>
            )}

            {statusMessage && (
              <div className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-lg p-2">
                {statusMessage}
              </div>
            )}
          </div>

          {/* Right Column: Live Export Preview */}
          <div className="flex flex-col space-y-2">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span>Live Clean Export Preview</span>
              <span className="font-mono-num text-[11px] text-slate-400">
                {targetWidth} × {targetHeight} px · {dpi} DPI
              </span>
            </div>
            <div
              data-testid="uds-export-preview-box"
              className="flex-1 min-h-[280px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-3 overflow-hidden"
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Export preview"
                  className="max-w-full max-h-[320px] object-contain rounded shadow-sm bg-white"
                />
              ) : (
                <span className="text-xs text-slate-400">Preparing clean export preview...</span>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="uds-export-confirm-btn"
            disabled={exporting}
            onClick={handleRunExport}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: 'var(--uds-accent)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : `Export ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
