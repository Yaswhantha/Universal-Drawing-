import React from 'react';
import { Copy, FileText, Plus, Printer, Trash2, X } from 'lucide-react';
import type { CanvasSettings, DocumentPage, DocumentPagePreset } from '../types/studio';

const PAGE_PRESET_SIZES: Record<DocumentPagePreset, { label: string; w: number; h: number }> = {
  A4: { label: 'A4 (210 × 297 mm)', w: 794, h: 1123 },
  A3: { label: 'A3 (297 × 420 mm)', w: 1123, h: 1587 },
  A5: { label: 'A5 (148 × 210 mm)', w: 559, h: 794 },
  Letter: { label: 'US Letter (8.5 × 11 in)', w: 816, h: 1056 },
  Legal: { label: 'US Legal (8.5 × 14 in)', w: 816, h: 1344 },
  Custom: { label: 'Custom Page Size', w: 1200, h: 800 },
};

interface DocumentLayoutModalProps {
  open: boolean;
  pages: DocumentPage[];
  activePageId: string;
  canvasSettings: CanvasSettings;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onUpdatePage: (pageId: string, patch: Partial<DocumentPage>) => void;
  onUpdateCanvasSettings: (patch: Partial<CanvasSettings>) => void;
  onExportPdf: () => void;
  onClose: () => void;
}

export const DocumentLayoutModal: React.FC<DocumentLayoutModalProps> = ({
  open,
  pages,
  activePageId,
  canvasSettings,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onUpdatePage,
  onUpdateCanvasSettings,
  onExportPdf,
  onClose,
}) => {
  if (!open) return null;

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];
  if (!activePage) return null;

  const applyPreset = (preset: DocumentPagePreset, orientation: 'portrait' | 'landscape') => {
    const base = PAGE_PRESET_SIZES[preset];
    const w = preset === 'Custom' ? activePage.widthPx : orientation === 'portrait' ? Math.min(base.w, base.h) : Math.max(base.w, base.h);
    const h = preset === 'Custom' ? activePage.heightPx : orientation === 'portrait' ? Math.max(base.w, base.h) : Math.min(base.w, base.h);
    onUpdatePage(activePage.id, {
      preset,
      orientation,
      widthPx: w,
      heightPx: h,
    });
  };

  return (
    <div
      data-testid="uds-document-layout-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl max-h-[88vh] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Document &amp; Print Layout Studio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Multi-page layout, margins, print bleed, columns, headers/footers &amp; PDF export
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={canvasSettings.showPrintPreview ?? false}
                onChange={(e) => onUpdateCanvasSettings({ showPrintPreview: e.target.checked })}
              />
              <span>Show Print Bleed &amp; Margins on Canvas</span>
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Document Layout Studio"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
          {/* Pages List */}
          <div className="p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Document Pages ({pages.length})
              </span>
              <button
                type="button"
                data-testid="uds-doc-add-page"
                onClick={onAddPage}
                className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Page
              </button>
            </div>

            <div className="space-y-1.5">
              {pages.map((pg, idx) => {
                const active = pg.id === activePage.id;
                return (
                  <div
                    key={pg.id}
                    onClick={() => onSelectPage(pg.id)}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {idx + 1}. {pg.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        {pg.preset} • {pg.orientation} • {pg.widthPx}×{pg.heightPx}px
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicatePage(pg.id);
                        }}
                        title="Duplicate Page"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePage(pg.id);
                          }}
                          title="Delete Page"
                          className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/50 text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Page Geometry & Margins */}
          <div className="p-4 space-y-4 md:col-span-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Page Name
                </label>
                <input
                  type="text"
                  value={activePage.name}
                  onChange={(e) => onUpdatePage(activePage.id, { name: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Paper Preset
                </label>
                <select
                  value={activePage.preset}
                  onChange={(e) =>
                    applyPreset(e.target.value as DocumentPagePreset, activePage.orientation)
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  {(Object.keys(PAGE_PRESET_SIZES) as DocumentPagePreset[]).map((k) => (
                    <option key={k} value={k}>
                      {PAGE_PRESET_SIZES[k].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Orientation
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['portrait', 'landscape'] as const).map((ori) => (
                    <button
                      key={ori}
                      type="button"
                      onClick={() => applyPreset(activePage.preset, ori)}
                      className={`py-1.5 rounded text-xs font-medium border capitalize cursor-pointer ${
                        activePage.orientation === ori
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {ori}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Width (px)
                  </label>
                  <input
                    type="number"
                    min={120}
                    max={8000}
                    value={activePage.widthPx}
                    onChange={(e) =>
                      onUpdatePage(activePage.id, {
                        preset: 'Custom',
                        widthPx: Math.max(120, Number(e.target.value) || 794),
                      })
                    }
                    className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Height (px)
                  </label>
                  <input
                    type="number"
                    min={120}
                    max={8000}
                    value={activePage.heightPx}
                    onChange={(e) =>
                      onUpdatePage(activePage.id, {
                        preset: 'Custom',
                        heightPx: Math.max(120, Number(e.target.value) || 1123),
                      })
                    }
                    className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono-num"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Margins, Print Bleed &amp; Column Guides
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {(
                  [
                    ['Top', 'marginTopPx'],
                    ['Right', 'marginRightPx'],
                    ['Bottom', 'marginBottomPx'],
                    ['Left', 'marginLeftPx'],
                    ['Bleed', 'bleedPx'],
                    ['Cols', 'columns'],
                  ] as const
                ).map(([lbl, key]) => (
                  <div key={key}>
                    <label className="block text-[10px] text-slate-500 mb-0.5">{lbl}</label>
                    <input
                      type="number"
                      min={key === 'columns' ? 1 : 0}
                      max={key === 'columns' ? 12 : 240}
                      value={activePage[key]}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, {
                          [key]: Math.max(key === 'columns' ? 1 : 0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono-num"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Headers, Footers &amp; Numbering
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Header Text</label>
                  <input
                    type="text"
                    value={activePage.headerText || ''}
                    onChange={(e) => onUpdatePage(activePage.id, { headerText: e.target.value })}
                    placeholder="Optional document header…"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Footer Text</label>
                  <input
                    type="text"
                    value={activePage.footerText || ''}
                    onChange={(e) => onUpdatePage(activePage.id, { footerText: e.target.value })}
                    placeholder="Optional document footer…"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activePage.showPageNumber)}
                  onChange={(e) =>
                    onUpdatePage(activePage.id, { showPageNumber: e.target.checked })
                  }
                />
                <span>Include automatic page numbers in PDF export</span>
              </label>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Active Page: <strong className="text-slate-800 dark:text-slate-200">{activePage.name}</strong> ({activePage.widthPx}×{activePage.heightPx}px)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportPdf}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Export Multi-Page PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              Apply to Canvas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
