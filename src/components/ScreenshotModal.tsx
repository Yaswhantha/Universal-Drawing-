import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ClipboardPaste, Crop, RotateCcw, Upload, X } from 'lucide-react';

interface ScreenshotModalProps {
  open: boolean;
  initialImageUrl: string | null;
  onClose: () => void;
  onImportCapture: (dataUrl: string, width: number, height: number) => void;
}

interface NormRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ScreenshotModal: React.FC<ScreenshotModalProps> = ({
  open,
  initialImageUrl,
  onClose,
  onImportCapture,
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [cropRect, setCropRect] = useState<NormRect | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewImgRef = useRef<HTMLImageElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setCropRect(null);
      if (initialImageUrl) {
        setImageUrl(initialImageUrl);
      }
    }
  }, [initialImageUrl, open]);

  const loadFromFile = useCallback((file: File) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setCropRect(null);
      }
    };
    reader.readAsDataURL(file);
  }, []);

  // Support Ctrl+V paste directly inside the capture modal
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            loadFromFile(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFromFile, open]);

  if (!open) return null;

  const hasDesktopBridge =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { udsDesktop?: { captureScreen?: () => Promise<string | null> } }).udsDesktop?.captureScreen);

  const handleDesktopCapture = async () => {
    setBusy(true);
    setError(null);
    try {
      const bridge = (window as unknown as {
        udsDesktop?: { captureScreen?: () => Promise<string | null> };
      }).udsDesktop;
      const dataUrl = await bridge?.captureScreen?.();
      if (!dataUrl) {
        setError('Desktop capture returned empty image. Check OS screen recording permissions.');
      } else {
        setImageUrl(dataUrl);
        setCropRect(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Desktop capture failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBrowserDisplayCapture = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError(
        'Screen capture API is unavailable in this browser context. Paste a screenshot (Ctrl+V) or upload an image below.'
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();

      await new Promise<void>((resolve) => {
        if (video.videoWidth > 0) resolve();
        else video.onloadedmetadata = () => resolve();
      });

      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, w, h);
        setImageUrl(canvas.toDataURL('image/png'));
        setCropRect(null);
      }
      stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Screen capture was cancelled or blocked.';
      setError(`${msg} You can still paste a screenshot with Ctrl+V or load an image file.`);
    } finally {
      setBusy(false);
    }
  };

  const handleClipboardButton = async () => {
    setError(null);
    try {
      if (!navigator.clipboard?.read) {
        setError('Press Ctrl+V (or Cmd+V) with a screenshot in your clipboard, or load a file.');
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          loadFromFile(new File([blob], 'clipboard-capture.png', { type: imgType }));
          return;
        }
      }
      setError('No image found in clipboard. Take a screenshot first or load an image file.');
    } catch {
      setError('Clipboard read requires permission or press Ctrl+V directly.');
    }
  };

  const getNormPoint = (clientX: number, clientY: number) => {
    const img = previewImgRef.current;
    if (!img) return { x: 0, y: 0 };
    const rect = img.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!imageUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormPoint(e.clientX, e.clientY);
    setDragStart(pt);
    setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart) return;
    const pt = getNormPoint(e.clientX, e.clientY);
    setCropRect({
      x: Math.min(dragStart.x, pt.x),
      y: Math.min(dragStart.y, pt.y),
      w: Math.abs(pt.x - dragStart.x),
      h: Math.abs(pt.y - dragStart.y),
    });
  };

  const handlePointerUp = () => {
    if (!dragStart) return;
    setDragStart(null);
    setCropRect((curr) => (curr && curr.w >= 0.02 && curr.h >= 0.02 ? curr : null));
  };

  const handleOpenInEditor = async () => {
    if (!imageUrl) return;
    const img = new Image();
    img.src = imageUrl;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to decode screenshot image'));
    });

    const srcW = img.naturalWidth || naturalSize.w || 1280;
    const srcH = img.naturalHeight || naturalSize.h || 720;

    if (!cropRect) {
      onImportCapture(imageUrl, srcW, srcH);
      onClose();
      return;
    }

    const sx = Math.round(cropRect.x * srcW);
    const sy = Math.round(cropRect.y * srcH);
    const sw = Math.max(16, Math.round(cropRect.w * srcW));
    const sh = Math.max(16, Math.round(cropRect.h * srcH));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      onImportCapture(canvas.toDataURL('image/png'), sw, sh);
      onClose();
    }
  };

  const activePxW = cropRect
    ? Math.max(1, Math.round(cropRect.w * naturalSize.w))
    : naturalSize.w;
  const activePxH = cropRect
    ? Math.max(1, Math.round(cropRect.h * naturalSize.h))
    : naturalSize.h;

  return (
    <div
      data-testid="uds-screenshot-modal"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadFromFile(f);
          e.target.value = '';
        }}
      />

      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-blue-600" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Screenshot Capture & Region Crop
            </h2>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono-num text-[10px] text-slate-600 dark:text-slate-300">
              Ctrl+Alt+S
            </kbd>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capture modal"
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Capture Sources Toolbar */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
          {hasDesktopBridge && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDesktopCapture}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Capture Full Screen (Desktop)</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleBrowserDisplayCapture}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{busy ? 'Capturing...' : 'Capture Screen / Window'}</span>
          </button>
          <button
            type="button"
            onClick={handleClipboardButton}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Paste Clipboard (Ctrl+V)</span>
          </button>
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Load Image File</span>
          </button>

          {cropRect && (
            <button
              type="button"
              onClick={() => setCropRect(null)}
              className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset to Full Capture</span>
            </button>
          )}
        </div>

        {/* Preview & Drag-to-Crop Region Canvas */}
        <div className="flex-1 overflow-auto p-5 flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-950 min-h-[280px]">
          {error && (
            <div className="w-full mb-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
              {error}
            </div>
          )}

          {!imageUrl ? (
            <div className="text-center max-w-md space-y-2 py-10">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                <Crop className="w-6 h-6" />
              </div>
              <div className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                Capture any screen, window, or paste a screenshot
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Click &ldquo;Capture Screen / Window&rdquo; above, press <kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono-num">Ctrl+V</kbd> to paste from clipboard, or load an image. Once captured, drag across the preview to crop a specific region or open the full image for annotation, shapes, and blur redaction.
              </p>
            </div>
          ) : (
            <div className="space-y-2 w-full flex flex-col items-center">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Crop className="w-3.5 h-3.5" />
                <span>
                  Drag across the preview to crop a region, or click &ldquo;Open in Editor&rdquo; for the{' '}
                  {cropRect ? 'cropped selection' : 'full screenshot'}.
                </span>
              </div>
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="relative inline-block max-w-full border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden shadow-md cursor-crosshair select-none touch-none"
              >
                <img
                  ref={previewImgRef}
                  src={imageUrl}
                  alt="Screenshot capture preview"
                  draggable={false}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                  }}
                  className="max-h-[46vh] w-auto block pointer-events-none"
                />
                {cropRect && (
                  <div
                    className="absolute border-2 border-blue-500 bg-blue-500/15 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] pointer-events-none"
                    style={{
                      left: `${cropRect.x * 100}%`,
                      top: `${cropRect.y * 100}%`,
                      width: `${cropRect.w * 100}%`,
                      height: `${cropRect.h * 100}%`,
                    }}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {imageUrl && naturalSize.w > 0
              ? `Output: ${activePxW} × ${activePxH} px (${cropRect ? 'Region Crop' : 'Full Frame'})`
              : 'Ready to capture'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!imageUrl}
              onClick={handleOpenInEditor}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Open in Editor</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
