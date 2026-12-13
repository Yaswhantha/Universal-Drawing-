import type {
  ImageAdjustments,
  ImageFilterPreset,
  ImageMaskShape,
} from '../types/studio';

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  exposure: 0,
  temperature: 0,
  tint: 0,
  gamma: 1,
  shadows: 0,
  highlights: 0,
  levelsBlack: 0,
  levelsGamma: 1,
  levelsWhite: 255,
  curvesGamma: 0,
  colorBalanceR: 0,
  colorBalanceG: 0,
  colorBalanceB: 0,
  sharpen: 0,
  blur: 0,
  motionBlur: 0,
  motionBlurAngle: 0,
  pixelate: 0,
  vignette: 0,
  straightenAngle: 0,
  roundedCorners: 0,
  blendMode: 'normal',
  presetFilter: 'none',
  maskShape: 'none',
};

export function createDefaultImageAdjustments(
  patch?: Partial<ImageAdjustments>
): ImageAdjustments {
  return {
    ...DEFAULT_IMAGE_ADJUSTMENTS,
    ...patch,
  };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Computes the CSS filter string representation for live vector/image preview in SVG.
 */
export function buildCssFilterFromAdjustments(adj?: ImageAdjustments): string {
  if (!adj) return '';
  const parts: string[] = [];

  const gammaBoost = adj.gamma && adj.gamma !== 1 ? (adj.gamma - 1) * 28 : 0;
  const curvesLift = adj.curvesGamma ? adj.curvesGamma * 0.25 : 0;
  const brightnessFactor = Math.max(
    0.1,
    1 + (adj.brightness + adj.exposure * 0.85 + gammaBoost + curvesLift) / 100
  );
  if (Math.abs(brightnessFactor - 1) > 0.01) {
    parts.push(`brightness(${brightnessFactor.toFixed(2)})`);
  }

  const levelsSpread =
    adj.levelsWhite !== undefined && adj.levelsBlack !== undefined
      ? Math.max(40, adj.levelsWhite - adj.levelsBlack)
      : 255;
  const levelsContrast = 255 / levelsSpread;
  const contrastFactor = Math.max(0.1, (1 + adj.contrast / 100) * levelsContrast);
  if (Math.abs(contrastFactor - 1) > 0.01) {
    parts.push(`contrast(${contrastFactor.toFixed(2)})`);
  }

  const satFactor = Math.max(0, 1 + adj.saturation / 100);
  if (Math.abs(satFactor - 1) > 0.01) {
    parts.push(`saturate(${satFactor.toFixed(2)})`);
  }

  const totalHue = adj.hue + (adj.tint ?? 0) * 0.4;
  if (Math.abs(totalHue) > 0.5) {
    parts.push(`hue-rotate(${Math.round(totalHue)}deg)`);
  }

  const totalBlur = adj.blur + (adj.motionBlur ?? 0) * 0.65;
  if (totalBlur > 0) {
    parts.push(`blur(${totalBlur.toFixed(1)}px)`);
  }

  switch (adj.presetFilter) {
    case 'grayscale':
      parts.push('grayscale(1)');
      break;
    case 'sepia':
      parts.push('sepia(0.85)');
      break;
    case 'vivid':
      parts.push('saturate(1.45) contrast(1.12)');
      break;
    case 'cool':
      parts.push('hue-rotate(12deg) saturate(1.1)');
      break;
    case 'warm':
      parts.push('sepia(0.25) saturate(1.2)');
      break;
    case 'noir':
      parts.push('grayscale(1) contrast(1.45) brightness(0.92)');
      break;
    case 'invert':
      parts.push('invert(1)');
      break;
  }

  return parts.join(' ');
}

export function getMaskClipPathD(
  maskShape: ImageMaskShape,
  width: number,
  height: number
): string | null {
  const w = Math.max(4, width);
  const h = Math.max(4, height);
  const cx = w / 2;
  const cy = h / 2;

  switch (maskShape) {
    case 'none':
      return null;
    case 'circle': {
      const r = Math.min(w, h) / 2;
      return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
    }
    case 'rounded': {
      const rx = Math.min(w, h) * 0.16;
      return [
        `M ${rx} 0`,
        `H ${w - rx}`,
        `Q ${w} 0 ${w} ${rx}`,
        `V ${h - rx}`,
        `Q ${w} ${h} ${w - rx} ${h}`,
        `H ${rx}`,
        `Q 0 ${h} 0 ${h - rx}`,
        `V ${rx}`,
        `Q 0 0 ${rx} 0`,
        'Z',
      ].join(' ');
    }
    case 'diamond':
      return `M ${cx} 0 L ${w} ${cy} L ${cx} ${h} L 0 ${cy} Z`;
    case 'hexagon': {
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 - Math.PI / 2;
        const px = cx + (w / 2) * Math.cos(angle);
        const py = cy + (h / 2) * Math.sin(angle);
        pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(2)} ${py.toFixed(2)}`);
      }
      return `${pts.join(' ')} Z`;
    }
    case 'star': {
      const pts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? 1 : 0.45;
        const px = cx + (w / 2) * r * Math.cos(angle);
        const py = cy + (h / 2) * r * Math.sin(angle);
        pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(2)} ${py.toFixed(2)}`);
      }
      return `${pts.join(' ')} Z`;
    }
  }
}

/**
 * Pure RGBA pixel-buffer transform supporting brightness, contrast, exposure,
 * saturation, temperature, shadows/highlights, preset filters, sharpen, pixelate, and vignette.
 */
export function applyAdjustmentsToPixelBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  adj: ImageAdjustments
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const pixelCount = width * height;

  const brightnessDelta = (adj.brightness / 100) * 255;
  const exposureMult = Math.pow(2, adj.exposure / 60);
  const contrastFactor =
    (259 * ((adj.contrast / 100) * 255 + 255)) /
    (255 * (259 - (adj.contrast / 100) * 255));
  const satMult = Math.max(0, 1 + adj.saturation / 100);
  const tempShift = (adj.temperature / 100) * 40;
  const shadowBoost = (adj.shadows / 100) * 45;
  const highlightShift = (adj.highlights / 100) * 45;

  for (let idx = 0; idx < pixelCount; idx++) {
    const i = idx * 4;
    if (out[i + 3] === 0) continue;

    let r = out[i] * exposureMult + brightnessDelta;
    let g = out[i + 1] * exposureMult + brightnessDelta;
    let b = out[i + 2] * exposureMult + brightnessDelta;

    // Temperature
    r += tempShift;
    b -= tempShift;

    // Shadows / Highlights tonal curve
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum < 0.45) {
      const weight = (0.45 - lum) / 0.45;
      r += shadowBoost * weight;
      g += shadowBoost * weight;
      b += shadowBoost * weight;
    }
    if (lum > 0.55) {
      const weight = (lum - 0.55) / 0.45;
      r += highlightShift * weight;
      g += highlightShift * weight;
      b += highlightShift * weight;
    }

    // Contrast
    r = contrastFactor * (r - 128) + 128;
    g = contrastFactor * (g - 128) + 128;
    b = contrastFactor * (b - 128) + 128;

    // Saturation
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + (r - gray) * satMult;
    g = gray + (g - gray) * satMult;
    b = gray + (b - gray) * satMult;

    // Preset filters
    const preset: ImageFilterPreset = adj.presetFilter;
    if (preset === 'grayscale' || preset === 'noir') {
      const mono = 0.299 * r + 0.587 * g + 0.114 * b;
      const noirContrast = preset === 'noir' ? 1.35 * (mono - 128) + 118 : mono;
      r = noirContrast;
      g = noirContrast;
      b = noirContrast;
    } else if (preset === 'sepia') {
      const sr = r * 0.393 + g * 0.769 + b * 0.189;
      const sg = r * 0.349 + g * 0.686 + b * 0.168;
      const sb = r * 0.272 + g * 0.534 + b * 0.131;
      r = sr;
      g = sg;
      b = sb;
    } else if (preset === 'vivid') {
      const vGray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = vGray + (r - vGray) * 1.35;
      g = vGray + (g - vGray) * 1.35;
      b = vGray + (b - vGray) * 1.35;
    } else if (preset === 'cool') {
      r -= 12;
      b += 22;
    } else if (preset === 'warm') {
      r += 22;
      g += 6;
      b -= 16;
    } else if (preset === 'invert') {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }

    // Vignette
    if (adj.vignette > 0) {
      const px = idx % width;
      const py = Math.floor(idx / width);
      const nx = (px - width / 2) / Math.max(1, width / 2);
      const ny = (py - height / 2) / Math.max(1, height / 2);
      const dist = Math.min(1.42, Math.hypot(nx, ny));
      const factor = Math.max(0.15, 1 - (adj.vignette / 100) * Math.pow(dist / 1.2, 1.8));
      r *= factor;
      g *= factor;
      b *= factor;
    }

    out[i] = clampByte(r);
    out[i + 1] = clampByte(g);
    out[i + 2] = clampByte(b);
  }

  // Pixelate block average
  if (adj.pixelate >= 2) {
    const block = Math.max(2, Math.round(adj.pixelate));
    for (let by = 0; by < height; by += block) {
      for (let bx = 0; bx < width; bx += block) {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumA = 0;
        let count = 0;
        const maxY = Math.min(height, by + block);
        const maxX = Math.min(width, bx + block);
        for (let y = by; y < maxY; y++) {
          for (let x = bx; x < maxX; x++) {
            const p = (y * width + x) * 4;
            sumR += out[p];
            sumG += out[p + 1];
            sumB += out[p + 2];
            sumA += out[p + 3];
            count++;
          }
        }
        if (count === 0) continue;
        const avgR = Math.round(sumR / count);
        const avgG = Math.round(sumG / count);
        const avgB = Math.round(sumB / count);
        const avgA = Math.round(sumA / count);
        for (let y = by; y < maxY; y++) {
          for (let x = bx; x < maxX; x++) {
            const p = (y * width + x) * 4;
            out[p] = avgR;
            out[p + 1] = avgG;
            out[p + 2] = avgB;
            out[p + 3] = avgA;
          }
        }
      }
    }
  }

  // Simple 3x3 unsharp mask when sharpen > 0
  if (adj.sharpen > 0 && width >= 3 && height >= 3) {
    const src = new Uint8ClampedArray(out);
    const amount = (adj.sharpen / 100) * 1.1;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const center = (y * width + x) * 4;
        if (src[center + 3] === 0) continue;
        for (let c = 0; c < 3; c++) {
          const val = src[center + c];
          const avgNeighbors =
            (src[((y - 1) * width + x) * 4 + c] +
              src[((y + 1) * width + x) * 4 + c] +
              src[(y * width + (x - 1)) * 4 + c] +
              src[(y * width + (x + 1)) * 4 + c]) /
            4;
          out[center + c] = clampByte(val + amount * (val - avgNeighbors));
        }
      }
    }
  }

  return out;
}

/**
 * Removes solid/uniform background pixels sampled from image corners or explicit RGB color,
 * turning matched pixels transparent (alpha = 0) with smooth edge feathering.
 */
export function removeBackgroundFromPixelBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 36,
  targetRgb?: [number, number, number]
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  if (width <= 0 || height <= 0) return out;

  // Auto-sample 4 corners if targetRgb not specified
  const samples: [number, number, number][] = [];
  if (targetRgb) {
    samples.push(targetRgb);
  } else {
    const corners = [
      0,
      Math.max(0, width - 1),
      Math.max(0, (height - 1) * width),
      Math.max(0, height * width - 1),
    ];
    for (const idx of corners) {
      const p = idx * 4;
      if (out[p + 3] > 20) {
        samples.push([out[p], out[p + 1], out[p + 2]]);
      }
    }
  }

  if (samples.length === 0) return out;

  const avgR = samples.reduce((s, c) => s + c[0], 0) / samples.length;
  const avgG = samples.reduce((s, c) => s + c[1], 0) / samples.length;
  const avgB = samples.reduce((s, c) => s + c[2], 0) / samples.length;

  const hardThresh = Math.max(4, tolerance);
  const featherThresh = hardThresh * 1.45;

  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    const dist = Math.hypot(out[i] - avgR, out[i + 1] - avgG, out[i + 2] - avgB);
    if (dist <= hardThresh) {
      out[i + 3] = 0;
    } else if (dist <= featherThresh) {
      const ratio = (dist - hardThresh) / (featherThresh - hardThresh);
      out[i + 3] = Math.round(out[i + 3] * ratio);
    }
  }

  return out;
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image data.'));
    img.src = dataUrl;
  });
}

/**
 * Bakes all color adjustments, background removal, gradient overlays, or masks into a transparent PNG data URL.
 */
export async function bakeImageAdjustmentsToPng(
  dataUrl: string,
  adj: ImageAdjustments
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const w = Math.max(1, img.naturalWidth || img.width || 400);
  const h = Math.max(1, img.naturalHeight || img.height || 300);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context.');

  if (adj.blur > 0) {
    ctx.filter = `blur(${adj.blur.toFixed(1)}px)`;
  }
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = 'none';

  const imgData = ctx.getImageData(0, 0, w, h);
  const nextPixels = applyAdjustmentsToPixelBuffer(imgData.data, w, h, adj);
  imgData.data.set(nextPixels);
  ctx.putImageData(imgData, 0, 0);

  if (adj.gradientOverlay?.enabled) {
    const angleRad = ((adj.gradientOverlay.angle ?? 135) * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.hypot(w, h) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(angleRad) * r,
      cy - Math.sin(angleRad) * r,
      cx + Math.cos(angleRad) * r,
      cy + Math.sin(angleRad) * r
    );
    grad.addColorStop(0, adj.gradientOverlay.startColor);
    grad.addColorStop(1, adj.gradientOverlay.endColor);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, adj.gradientOverlay.opacity ?? 0.35));
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  const maskD = getMaskClipPathD(adj.maskShape, w, h);
  if (maskD) {
    const masked = document.createElement('canvas');
    masked.width = w;
    masked.height = h;
    const mctx = masked.getContext('2d');
    if (mctx) {
      mctx.clip(new Path2D(maskD));
      mctx.drawImage(canvas, 0, 0);
      return { dataUrl: masked.toDataURL('image/png'), width: w, height: h };
    }
  }

  return { dataUrl: canvas.toDataURL('image/png'), width: w, height: h };
}

export async function removeImageBackgroundPng(
  dataUrl: string,
  tolerance = 36
): Promise<string> {
  const img = await loadImage(dataUrl);
  const w = Math.max(1, img.naturalWidth || img.width || 400);
  const h = Math.max(1, img.naturalHeight || img.height || 300);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context.');
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const processed = removeBackgroundFromPixelBuffer(imgData.data, w, h, tolerance);
  imgData.data.set(processed);
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function resizeImageDataUrl(
  dataUrl: string,
  newWidth: number,
  newHeight: number
): Promise<string> {
  const img = await loadImage(dataUrl);
  const w = Math.max(16, Math.min(4096, Math.round(newWidth)));
  const h = Math.max(16, Math.min(4096, Math.round(newHeight)));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/png');
}

export async function rotateImagePixelsPng(
  dataUrl: string,
  angleDeg: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const sw = Math.max(1, img.naturalWidth || img.width || 400);
  const sh = Math.max(1, img.naturalHeight || img.height || 300);
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const dw = Math.max(1, Math.round(sw * cos + sh * sin));
  const dh = Math.max(1, Math.round(sw * sin + sh * cos));

  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context.');
  ctx.translate(dw / 2, dh / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
  return { dataUrl: canvas.toDataURL('image/png'), width: dw, height: dh };
}

/**
 * Perspective Quad Warp using bilinear inverse mapping from target rectangle back to source quad.
 * Quad points are normalized [0..1] in clockwise order: TL, TR, BR, BL.
 */
export async function perspectiveWarpImagePng(
  dataUrl: string,
  quad: [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number }
  ],
  outputWidth: number,
  outputHeight: number
): Promise<string> {
  const img = await loadImage(dataUrl);
  const sw = Math.max(1, img.naturalWidth || img.width || 400);
  const sh = Math.max(1, img.naturalHeight || img.height || 300);
  const dw = Math.max(16, Math.min(2000, Math.round(outputWidth)));
  const dh = Math.max(16, Math.min(2000, Math.round(outputHeight)));

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = sw;
  srcCanvas.height = sh;
  const sctx = srcCanvas.getContext('2d');
  if (!sctx) throw new Error('Could not acquire source canvas.');
  sctx.drawImage(img, 0, 0, sw, sh);
  const srcData = sctx.getImageData(0, 0, sw, sh).data;

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = dw;
  dstCanvas.height = dh;
  const dctx = dstCanvas.getContext('2d');
  if (!dctx) throw new Error('Could not acquire destination canvas.');
  const dstImg = dctx.createImageData(dw, dh);
  const dstData = dstImg.data;

  const [tl, tr, br, bl] = quad;
  for (let y = 0; y < dh; y++) {
    const v = y / Math.max(1, dh - 1);
    for (let x = 0; x < dw; x++) {
      const u = x / Math.max(1, dw - 1);
      // Bilinear mapping from UV to quad in normalized source coords
      const sxNorm =
        (1 - u) * (1 - v) * tl.x +
        u * (1 - v) * tr.x +
        u * v * br.x +
        (1 - u) * v * bl.x;
      const syNorm =
        (1 - u) * (1 - v) * tl.y +
        u * (1 - v) * tr.y +
        u * v * br.y +
        (1 - u) * v * bl.y;

      const sx = Math.min(sw - 1, Math.max(0, Math.round(sxNorm * (sw - 1))));
      const sy = Math.min(sh - 1, Math.max(0, Math.round(syNorm * (sh - 1))));
      const sp = (sy * sw + sx) * 4;
      const dp = (y * dw + x) * 4;
      dstData[dp] = srcData[sp];
      dstData[dp + 1] = srcData[sp + 1];
      dstData[dp + 2] = srcData[sp + 2];
      dstData[dp + 3] = srcData[sp + 3];
    }
  }

  dctx.putImageData(dstImg, 0, 0);
  return dstCanvas.toDataURL('image/png');
}
