import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { CanvasObject, UDSProject } from '../types/studio';
import { exportObjectsToDxf, getDxfCompatibilityReport, importDxfToObjects } from './cadEngine';
import { generateId, getSelectionBounds } from './geometry';

export { getDxfCompatibilityReport };

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type ExportFormat = 'png' | 'jpg' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'dxf' | 'json';

export type ExportColorProfile = 'srgb' | 'display-p3' | 'cmyk-sim';
export type ExportCompressionMode = 'lossless' | 'balanced' | 'compact';

export interface ExportOptions {
  format: ExportFormat;
  selectedOnly: boolean;
  transparentBg: boolean;
  scale: 1 | 2 | 3;
  dpi?: 72 | 96 | 150 | 300 | 600;
  quality?: number; // 0.1..1
  targetWidth?: number;
  targetHeight?: number;
  colorProfile?: ExportColorProfile;
  compression?: ExportCompressionMode;
  pageRange?: 'all' | 'current' | 'custom';
  customPageSpec?: string;
  backgroundColor: string;
  fileName: string;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportProjectJson(project: UDSProject, fileName?: string): void {
  const payload = JSON.stringify(project, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const safeName = (fileName || project.name || 'uds-project').replace(/[^a-z0-9_\-\s]/gi, '_');
  downloadBlob(blob, `${safeName}.uds.json`);
}

export function stripUiOverlaysFromSvgClone(clone: SVGSVGElement): void {
  clone
    .querySelectorAll(
      '[data-ui-overlay="true"], [data-grid-overlay="true"], [data-ruler-overlay="true"], [data-outline-overlay="true"], [data-layer-boundary="true"]'
    )
    .forEach((el) => el.remove());
}

export function serializeSvgElement(
  svgRoot: SVGSVGElement,
  objects: CanvasObject[],
  selectedIds: string[],
  options: ExportOptions
): { svgString: string; width: number; height: number } {
  const clone = svgRoot.cloneNode(true) as SVGSVGElement;

  // Strip UI overlays (selection handles, snap guides, grid background, rulers, wireframes)
  stripUiOverlaysFromSvgClone(clone);

  if (options.selectedOnly && selectedIds.length > 0) {
    const keepSet = new Set(selectedIds);
    clone.querySelectorAll('[data-object-id]').forEach((el) => {
      const id = el.getAttribute('data-object-id');
      if (id && !keepSet.has(id)) {
        el.remove();
      }
    });
  }

  const targetObjs =
    options.selectedOnly && selectedIds.length > 0
      ? objects.filter((o) => selectedIds.includes(o.id))
      : objects;

  const bounds = getSelectionBounds(targetObjs);
  const pad = 40;
  const vx = bounds ? Math.floor(bounds.x - pad) : 0;
  const vy = bounds ? Math.floor(bounds.y - pad) : 0;
  const vw = bounds ? Math.max(200, Math.ceil(bounds.width + pad * 2)) : 1200;
  const vh = bounds ? Math.max(200, Math.ceil(bounds.height + pad * 2)) : 800;

  const outW = options.targetWidth && options.targetWidth > 16 ? Math.round(options.targetWidth) : vw;
  const outH = options.targetHeight && options.targetHeight > 16 ? Math.round(options.targetHeight) : vh;

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `${vx} ${vy} ${vw} ${vh}`);
  clone.setAttribute('width', String(outW));
  clone.setAttribute('height', String(outH));
  clone.removeAttribute('style');

  // Remove interactive transform wrapper if present
  const contentGroup = clone.querySelector('[data-export-world="true"]');
  if (contentGroup) {
    contentGroup.removeAttribute('transform');
  }

  if (!options.transparentBg) {
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', String(vx));
    bgRect.setAttribute('y', String(vy));
    bgRect.setAttribute('width', String(vw));
    bgRect.setAttribute('height', String(vh));
    bgRect.setAttribute('fill', options.backgroundColor || '#ffffff');
    clone.insertBefore(bgRect, clone.firstChild);
  }

  const serializer = new XMLSerializer();
  const svgString = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
  return { svgString, width: outW, height: outH };
}

export async function generateExportPreviewDataUrl(
  svgRoot: SVGSVGElement | null,
  project: UDSProject,
  selectedIds: string[],
  options: ExportOptions
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!svgRoot) return null;
  const { svgString, width, height } = serializeSvgElement(
    svgRoot,
    project.objects,
    selectedIds,
    options
  );
  const fillBg =
    options.format === 'jpg' || options.format === 'jpeg'
      ? options.backgroundColor || '#ffffff'
      : options.transparentBg
      ? undefined
      : options.backgroundColor || '#ffffff';
  const { dataUrl } = await svgToRasterDataUrl(
    svgString,
    width,
    height,
    'image/png',
    1,
    fillBg,
    options.quality ?? 0.94,
    options.colorProfile
  );
  return { dataUrl, width, height };
}

async function svgToRasterDataUrl(
  svgString: string,
  width: number,
  height: number,
  mime: 'image/png' | 'image/jpeg' | 'image/webp',
  scale: number,
  fillBg?: string,
  quality = 0.94,
  colorProfile?: ExportColorProfile
): Promise<{ dataUrl: string; blob: Blob }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Could not initialize 2D canvas context'));
        return;
      }
      if (fillBg) {
        ctx.fillStyle = fillBg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (colorProfile === 'cmyk-sim') {
        ctx.filter = 'saturate(0.88) contrast(0.96)';
      }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      ctx.filter = 'none';
      URL.revokeObjectURL(url);

      const q = Math.max(0.1, Math.min(1, quality));
      const dataUrl = canvas.toDataURL(mime, q);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Canvas export returned empty blob'));
            return;
          }
          resolve({ dataUrl, blob });
        },
        mime,
        q
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG drawing'));
    };

    img.src = url;
  });
}

export async function executeExport(
  svgRoot: SVGSVGElement | null,
  project: UDSProject,
  selectedIds: string[],
  options: ExportOptions
): Promise<void> {
  const baseName = (options.fileName || project.name || 'uds-drawing').replace(/[^a-z0-9_\-\s]/gi, '_');

  if (options.format === 'json') {
    exportProjectJson(project, baseName);
    return;
  }

  if (options.format === 'dxf') {
    const targetObjs =
      options.selectedOnly && selectedIds.length > 0
        ? project.objects.filter((o) => selectedIds.includes(o.id))
        : project.objects;
    const dxf = exportObjectsToDxf(targetObjs);
    const blob = new Blob([dxf], { type: 'application/dxf' });
    downloadBlob(blob, `${baseName}.dxf`);
    return;
  }

  if (!svgRoot) {
    throw new Error('Drawing surface is not ready for export.');
  }

  const { svgString, width, height } = serializeSvgElement(
    svgRoot,
    project.objects,
    selectedIds,
    options
  );

  const dpiMult = options.dpi ? Math.max(0.75, options.dpi / 96) : 1;
  const effectiveScale = Math.min(4, options.scale * dpiMult);
  const quality =
    options.compression === 'compact'
      ? Math.min(0.72, options.quality ?? 0.72)
      : options.compression === 'lossless'
      ? 1
      : options.quality ?? 0.92;

  if (options.format === 'svg') {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, `${baseName}.svg`);
    return;
  }

  if (options.format === 'pdf') {
    const pages = project.pages && project.pages.length > 0 ? project.pages : null;
    const resolvePageIndices = (): number[] => {
      if (!pages) return [0];
      if (options.pageRange === 'current') {
        const idx = Math.max(0, pages.findIndex((p) => p.id === project.activePageId));
        return [idx];
      }
      if (options.pageRange === 'custom' && options.customPageSpec) {
        const picked = new Set<number>();
        for (const token of options.customPageSpec.split(',')) {
          const clean = token.trim();
          if (!clean) continue;
          const rangeMatch = clean.match(/^(\d+)\s*-\s*(\d+)$/);
          if (rangeMatch) {
            const a = Math.max(1, Number.parseInt(rangeMatch[1], 10));
            const b = Math.min(pages.length, Number.parseInt(rangeMatch[2], 10));
            for (let p = Math.min(a, b); p <= Math.max(a, b); p++) picked.add(p - 1);
          } else {
            const single = Number.parseInt(clean, 10);
            if (single >= 1 && single <= pages.length) picked.add(single - 1);
          }
        }
        return picked.size > 0 ? Array.from(picked).sort((a, b) => a - b) : [0];
      }
      return pages.map((_, i) => i);
    };

    const pageIndices = resolvePageIndices();
    const { dataUrl } = await svgToRasterDataUrl(
      svgString,
      width,
      height,
      'image/png',
      effectiveScale,
      options.transparentBg ? '#ffffff' : options.backgroundColor,
      quality,
      options.colorProfile
    );
    const firstPage = pages ? pages[pageIndices[0]] : null;
    const firstW = firstPage ? firstPage.widthPx : width;
    const firstH = firstPage ? firstPage.heightPx : height;
    const pdf = new jsPDF({
      orientation: firstW >= firstH ? 'landscape' : 'portrait',
      unit: 'px',
      format: [firstW, firstH],
      compress: options.compression !== 'lossless',
    });

    pageIndices.forEach((pageIdx, idx) => {
      const pg = pages ? pages[pageIdx] : null;
      const pw = pg ? pg.widthPx : width;
      const ph = pg ? pg.heightPx : height;
      if (idx > 0) {
        pdf.addPage([pw, ph], pw >= ph ? 'landscape' : 'portrait');
      }
      const scaleFit = Math.min(pw / Math.max(1, width), ph / Math.max(1, height));
      const drawW = width * scaleFit;
      const drawH = height * scaleFit;
      const drawX = (pw - drawW) / 2;
      const drawY = (ph - drawH) / 2;
      pdf.addImage(dataUrl, 'PNG', drawX, drawY, drawW, drawH);
      if (pg?.headerText) {
        pdf.setFontSize(10);
        pdf.text(pg.headerText, pg.marginLeftPx, Math.max(14, pg.marginTopPx * 0.55));
      }
      if (pg?.footerText || pg?.showPageNumber) {
        pdf.setFontSize(10);
        const footer = [pg?.footerText || '', pg?.showPageNumber ? `Page ${pageIdx + 1} / ${pages?.length || 1}` : '']
          .filter(Boolean)
          .join('  •  ');
        pdf.text(footer, pg.marginLeftPx, ph - Math.max(12, pg.marginBottomPx * 0.45));
      }
    });

    pdf.save(`${baseName}.pdf`);
    return;
  }

  const isJpeg = options.format === 'jpg' || options.format === 'jpeg';
  const mime = isJpeg
    ? 'image/jpeg'
    : options.format === 'webp'
    ? 'image/webp'
    : 'image/png';

  const bgFill = isJpeg
    ? options.backgroundColor || '#ffffff'
    : options.transparentBg
    ? undefined
    : options.backgroundColor || '#ffffff';

  const { blob } = await svgToRasterDataUrl(
    svgString,
    width,
    height,
    mime,
    effectiveScale,
    bgFill,
    quality,
    options.colorProfile
  );
  downloadBlob(blob, `${baseName}.${options.format}`);
}

export type ImportedResult =
  | { type: 'project'; project: UDSProject }
  | { type: 'objects'; objects: CanvasObject[] };

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function getImageDimensions(
  dataUrl: string,
  maxDim = 1600
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth || 800;
      let h = img.naturalHeight || 600;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      resolve({ width: Math.max(16, w), height: Math.max(16, h) });
    };
    img.onerror = () => resolve({ width: 800, height: 600 });
    img.src = dataUrl;
  });
}

export async function importFileToStudio(
  file: File,
  activeLayerId: string,
  centerX = 320,
  centerY = 240,
  options?: { maxDim?: number }
): Promise<ImportedResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text) as UDSProject;
    if (!parsed || !Array.isArray(parsed.layers) || !Array.isArray(parsed.objects)) {
      throw new Error('Invalid UDS project JSON structure.');
    }
    return { type: 'project', project: parsed };
  }

  if (lower.endsWith('.dxf')) {
    const text = await file.text();
    const objects = importDxfToObjects(text, activeLayerId);
    if (objects.length === 0) {
      throw new Error('No supported DXF entities found in file.');
    }
    return { type: 'objects', objects };
  }

  if (lower.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
    const objects: CanvasObject[] = [];
    const maxPages = Math.min(doc.numPages, 5);

    for (let p = 1; p <= maxPages; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const dataUrl = canvas.toDataURL('image/png');
      const scaledW = Math.min(580, viewport.width);
      const scaledH = Math.round((scaledW / viewport.width) * viewport.height);
      objects.push({
        id: generateId('pdf'),
        name: `${file.name} (Page ${p})`,
        kind: 'image',
        layerId: activeLayerId,
        x: centerX - scaledW / 2 + (p - 1) * 40,
        y: centerY - scaledH / 2 + (p - 1) * 40,
        width: scaledW,
        height: scaledH,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        imageDataUrl: dataUrl,
      });
    }
    if (objects.length === 0) {
      throw new Error('No renderable pages found in PDF.');
    }
    return { type: 'objects', objects };
  }

  if (
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.svg')
  ) {
    const dataUrl = await readFileAsDataUrl(file);
    const dims = await getImageDimensions(dataUrl, options?.maxDim ?? 1600);
    const obj: CanvasObject = {
      id: generateId('img'),
      name: file.name,
      kind: 'image',
      layerId: activeLayerId,
      x: centerX - dims.width / 2,
      y: centerY - dims.height / 2,
      width: dims.width,
      height: dims.height,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fill: 'none',
      stroke: 'none',
      strokeWidth: 0,
      strokeStyle: 'solid',
      imageDataUrl: dataUrl,
    };
    return { type: 'objects', objects: [obj] };
  }

  throw new Error(`Unsupported file format: ${file.name}`);
}
