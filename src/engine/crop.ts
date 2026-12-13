import type { CanvasObject, CropViewClip } from '../types/studio';
import { type RectBounds, rotatePoint } from './geometry';

export type CropAspectPreset = 'free' | '1:1' | '4:3' | '3:4' | '16:9' | '9:16';

export type CropHandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface CropSession {
  objectId: string;
  localRect: RectBounds;
  aspect: CropAspectPreset;
}

export type RasterCropperFn = (
  dataUrl: string,
  normBox: { nx: number; ny: number; nw: number; nh: number },
  fallbackDisplaySize: { width: number; height: number }
) => Promise<string>;

const MIN_CROP_SIZE = 12;

export function isObjectCroppable(obj: CanvasObject | null | undefined): obj is CanvasObject {
  if (!obj || obj.locked) return false;
  return obj.kind !== 'connector';
}

export function getAspectRatioNumber(preset: CropAspectPreset): number | null {
  switch (preset) {
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '3:4':
      return 3 / 4;
    case '16:9':
      return 16 / 9;
    case '9:16':
      return 9 / 16;
    default:
      return null;
  }
}

export function rotateAspectPreset(preset: CropAspectPreset): CropAspectPreset {
  if (preset === '4:3') return '3:4';
  if (preset === '3:4') return '4:3';
  if (preset === '16:9') return '9:16';
  if (preset === '9:16') return '16:9';
  return preset;
}

export function clampCropRect(
  rect: RectBounds,
  maxWidth: number,
  maxHeight: number,
  minSize = MIN_CROP_SIZE
): RectBounds {
  const safeMaxW = Math.max(1, maxWidth);
  const safeMaxH = Math.max(1, maxHeight);
  const effMinW = Math.min(minSize, safeMaxW);
  const effMinH = Math.min(minSize, safeMaxH);

  let width = Math.max(effMinW, Math.min(rect.width, safeMaxW));
  let height = Math.max(effMinH, Math.min(rect.height, safeMaxH));
  let x = Math.max(0, Math.min(rect.x, safeMaxW - width));
  let y = Math.max(0, Math.min(rect.y, safeMaxH - height));

  width = Math.min(width, safeMaxW - x);
  height = Math.min(height, safeMaxH - y);

  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    width: Math.round(Math.max(effMinW, width) * 100) / 100,
    height: Math.round(Math.max(effMinH, height) * 100) / 100,
  };
}

export function computeAspectCropRect(
  current: RectBounds,
  maxWidth: number,
  maxHeight: number,
  preset: CropAspectPreset
): RectBounds {
  const ratio = getAspectRatioNumber(preset);
  if (!ratio) {
    return clampCropRect(current, maxWidth, maxHeight);
  }

  const cx = current.x + current.width / 2;
  const cy = current.y + current.height / 2;

  let nextW = current.width;
  let nextH = nextW / ratio;
  if (nextH > maxHeight) {
    nextH = maxHeight;
    nextW = nextH * ratio;
  }
  if (nextW > maxWidth) {
    nextW = maxWidth;
    nextH = nextW / ratio;
  }
  if (nextW < MIN_CROP_SIZE && maxWidth >= MIN_CROP_SIZE) {
    nextW = Math.min(maxWidth, MIN_CROP_SIZE * Math.max(1, ratio));
    nextH = nextW / ratio;
  }
  if (nextH < MIN_CROP_SIZE && maxHeight >= MIN_CROP_SIZE) {
    nextH = Math.min(maxHeight, MIN_CROP_SIZE / Math.min(1, ratio));
    nextW = nextH * ratio;
  }

  return clampCropRect(
    {
      x: cx - nextW / 2,
      y: cy - nextH / 2,
      width: nextW,
      height: nextH,
    },
    maxWidth,
    maxHeight
  );
}

export function moveCropRect(
  initial: RectBounds,
  dx: number,
  dy: number,
  maxWidth: number,
  maxHeight: number
): RectBounds {
  const x = Math.max(0, Math.min(maxWidth - initial.width, initial.x + dx));
  const y = Math.max(0, Math.min(maxHeight - initial.height, initial.y + dy));
  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    width: initial.width,
    height: initial.height,
  };
}

export function resizeCropRectByHandle(
  initial: RectBounds,
  handle: CropHandleId,
  dx: number,
  dy: number,
  maxWidth: number,
  maxHeight: number,
  aspect: CropAspectPreset
): RectBounds {
  const effMinW = Math.min(MIN_CROP_SIZE, maxWidth);
  const effMinH = Math.min(MIN_CROP_SIZE, maxHeight);
  const ratio = getAspectRatioNumber(aspect);

  let left = initial.x;
  let right = initial.x + initial.width;
  let top = initial.y;
  let bottom = initial.y + initial.height;

  if (handle.includes('w')) {
    left = Math.max(0, Math.min(right - effMinW, initial.x + dx));
  }
  if (handle.includes('e')) {
    right = Math.min(maxWidth, Math.max(left + effMinW, initial.x + initial.width + dx));
  }
  if (handle.includes('n')) {
    top = Math.max(0, Math.min(bottom - effMinH, initial.y + dy));
  }
  if (handle.includes('s')) {
    bottom = Math.min(maxHeight, Math.max(top + effMinH, initial.y + initial.height + dy));
  }

  if (ratio) {
    let w = right - left;
    let h = bottom - top;

    if (handle === 'n' || handle === 's') {
      w = h * ratio;
      const cx = (left + right) / 2;
      left = cx - w / 2;
      right = cx + w / 2;
      if (left < 0) {
        right = Math.min(maxWidth, w);
        left = 0;
      }
      if (right > maxWidth) {
        left = Math.max(0, maxWidth - w);
        right = maxWidth;
      }
      w = right - left;
      h = w / ratio;
      if (handle === 'n') top = bottom - h;
      else bottom = top + h;
    } else if (handle === 'e' || handle === 'w') {
      h = w / ratio;
      const cy = (top + bottom) / 2;
      top = cy - h / 2;
      bottom = cy + h / 2;
      if (top < 0) {
        bottom = Math.min(maxHeight, h);
        top = 0;
      }
      if (bottom > maxHeight) {
        top = Math.max(0, maxHeight - h);
        bottom = maxHeight;
      }
      h = bottom - top;
      w = h * ratio;
      if (handle === 'w') left = right - w;
      else right = left + w;
    } else {
      // Corner handle: anchor opposite corner
      const anchorX = handle.includes('w') ? right : left;
      const anchorY = handle.includes('n') ? bottom : top;
      const availW = handle.includes('w') ? anchorX : maxWidth - anchorX;
      const availH = handle.includes('n') ? anchorY : maxHeight - anchorY;

      if (Math.abs(dx) >= Math.abs(dy)) {
        w = Math.max(effMinW, Math.min(availW, right - left));
        h = w / ratio;
        if (h > availH) {
          h = availH;
          w = h * ratio;
        }
      } else {
        h = Math.max(effMinH, Math.min(availH, bottom - top));
        w = h * ratio;
        if (w > availW) {
          w = availW;
          h = w / ratio;
        }
      }

      if (handle.includes('w')) {
        left = anchorX - w;
        right = anchorX;
      } else {
        left = anchorX;
        right = anchorX + w;
      }
      if (handle.includes('n')) {
        top = anchorY - h;
        bottom = anchorY;
      } else {
        top = anchorY;
        bottom = anchorY + h;
      }
    }
  }

  return clampCropRect(
    {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    },
    maxWidth,
    maxHeight
  );
}

export function rotateCropRect(
  current: RectBounds,
  maxWidth: number,
  maxHeight: number,
  preset: CropAspectPreset
): { localRect: RectBounds; aspect: CropAspectPreset } {
  const nextAspect = rotateAspectPreset(preset);
  const cx = current.x + current.width / 2;
  const cy = current.y + current.height / 2;
  const swappedW = current.height;
  const swappedH = current.width;
  const scale = Math.min(
    1,
    maxWidth / Math.max(1, swappedW),
    maxHeight / Math.max(1, swappedH)
  );
  const finalW = swappedW * scale;
  const finalH = swappedH * scale;

  return {
    aspect: nextAspect,
    localRect: clampCropRect(
      {
        x: cx - finalW / 2,
        y: cy - finalH / 2,
        width: finalW,
        height: finalH,
      },
      maxWidth,
      maxHeight
    ),
  };
}

/**
 * Computes exact new unrotated (x, y, width, height) for a potentially rotated object
 * cropped to `localRect` inside its unrotated `[0, obj.width] x [0, obj.height]` box.
 * The rotated world corners of `(x, y, width, height, obj.rotation)` match the cropped
 * region of the original rotated object pixel-for-pixel.
 */
export function computeCroppedWorldRect(
  obj: Pick<CanvasObject, 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  localRect: RectBounds
): RectBounds {
  const cxOld = obj.x + obj.width / 2;
  const cyOld = obj.y + obj.height / 2;
  const localCenterOldX = obj.x + localRect.x + localRect.width / 2;
  const localCenterOldY = obj.y + localRect.y + localRect.height / 2;

  const worldCenter = obj.rotation
    ? rotatePoint(localCenterOldX, localCenterOldY, cxOld, cyOld, obj.rotation)
    : { x: localCenterOldX, y: localCenterOldY };

  return {
    x: Math.round((worldCenter.x - localRect.width / 2) * 100) / 100,
    y: Math.round((worldCenter.y - localRect.height / 2) * 100) / 100,
    width: Math.round(localRect.width * 100) / 100,
    height: Math.round(localRect.height * 100) / 100,
  };
}

/**
 * Converts a display-space crop rectangle (within `[0, objW] x [0, objH]`) into
 * normalized `[0..1]` source image coordinates, accounting for flipX and flipY.
 */
export function computeNormalizedImageCrop(
  objWidth: number,
  objHeight: number,
  localRect: RectBounds,
  flipX?: boolean,
  flipY?: boolean
): { nx: number; ny: number; nw: number; nh: number } {
  const safeW = Math.max(1, objWidth);
  const safeH = Math.max(1, objHeight);

  const normX = flipX
    ? (safeW - (localRect.x + localRect.width)) / safeW
    : localRect.x / safeW;
  const normY = flipY
    ? (safeH - (localRect.y + localRect.height)) / safeH
    : localRect.y / safeH;

  const nx = Math.max(0, Math.min(1, normX));
  const ny = Math.max(0, Math.min(1, normY));
  const nw = Math.max(0.001, Math.min(1 - nx, localRect.width / safeW));
  const nh = Math.max(0.001, Math.min(1 - ny, localRect.height / safeH));

  return { nx, ny, nw, nh };
}

/**
 * Computes integer source pixel coordinates `(sx, sy, sw, sh)` from normalized
 * `[0..1]` crop coordinates and natural image pixel dimensions.
 */
export function computeSourcePixelBox(
  naturalWidth: number,
  naturalHeight: number,
  norm: { nx: number; ny: number; nw: number; nh: number }
): { sx: number; sy: number; sw: number; sh: number } {
  const natW = Math.max(1, Math.round(naturalWidth));
  const natH = Math.max(1, Math.round(naturalHeight));

  const sx = Math.max(0, Math.min(natW - 1, Math.round(norm.nx * natW)));
  const sy = Math.max(0, Math.min(natH - 1, Math.round(norm.ny * natH)));
  const sw = Math.max(1, Math.min(natW - sx, Math.round(norm.nw * natW)));
  const sh = Math.max(1, Math.min(natH - sy, Math.round(norm.nh * natH)));

  return { sx, sy, sw, sh };
}

export async function cropImageDataUrl(
  dataUrl: string,
  normBox: { nx: number; ny: number; nw: number; nh: number },
  fallbackDisplaySize: { width: number; height: number }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || Math.max(1, Math.round(fallbackDisplaySize.width));
      const natH = img.naturalHeight || Math.max(1, Math.round(fallbackDisplaySize.height));
      const { sx, sy, sw, sh } = computeSourcePixelBox(natW, natH, normBox);

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize 2D canvas context for image crop'));
        return;
      }

      // Preserve RGBA alpha transparency for transparent PNGs
      ctx.clearRect(0, 0, sw, sh);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to load image for cropping'));
    img.src = dataUrl;
  });
}

function mergeCropView(obj: CanvasObject, localRect: RectBounds): CropViewClip {
  const prev = obj.cropView;
  if (!prev) {
    return {
      sourceWidth: Math.max(1, obj.width),
      sourceHeight: Math.max(1, obj.height),
      offsetX: localRect.x,
      offsetY: localRect.y,
      viewWidth: localRect.width,
      viewHeight: localRect.height,
    };
  }
  const scaleX = Math.max(0.001, obj.width / Math.max(1, prev.viewWidth));
  const scaleY = Math.max(0.001, obj.height / Math.max(1, prev.viewHeight));
  return {
    sourceWidth: prev.sourceWidth,
    sourceHeight: prev.sourceHeight,
    offsetX: prev.offsetX + localRect.x / scaleX,
    offsetY: prev.offsetY + localRect.y / scaleY,
    viewWidth: localRect.width / scaleX,
    viewHeight: localRect.height / scaleY,
  };
}

/**
 * Applies a true crop to any CanvasObject (image, group containing images/vectors,
 * or vector shape/symbol/path/text) within its unrotated local coordinate space.
 */
export async function cropCanvasObject(
  obj: CanvasObject,
  rawLocalRect: RectBounds,
  rasterCropper: RasterCropperFn = cropImageDataUrl
): Promise<CanvasObject> {
  const localRect = clampCropRect(rawLocalRect, obj.width, obj.height);
  const worldRect = computeCroppedWorldRect(obj, localRect);

  if (obj.kind === 'image' && obj.imageDataUrl) {
    const norm = computeNormalizedImageCrop(
      obj.width,
      obj.height,
      localRect,
      obj.flipX,
      obj.flipY
    );
    const croppedDataUrl = await rasterCropper(obj.imageDataUrl, norm, {
      width: obj.width,
      height: obj.height,
    });
    return {
      ...obj,
      x: worldRect.x,
      y: worldRect.y,
      width: worldRect.width,
      height: worldRect.height,
      imageDataUrl: croppedDataUrl,
      cropView: undefined,
    };
  }

  if (obj.kind === 'group' && obj.children) {
    // Convert group cropRect into group source coordinates if previously crop-viewed
    const prev = obj.cropView;
    const scaleX = prev ? obj.width / Math.max(1, prev.viewWidth) : 1;
    const scaleY = prev ? obj.height / Math.max(1, prev.viewHeight) : 1;
    const effectiveRect: RectBounds = {
      x: (prev ? prev.offsetX : 0) + localRect.x / scaleX,
      y: (prev ? prev.offsetY : 0) + localRect.y / scaleY,
      width: localRect.width / scaleX,
      height: localRect.height / scaleY,
    };

    // Apply flip compensation if parent group itself was flipped
    const effX = obj.flipX
      ? obj.width - (effectiveRect.x + effectiveRect.width)
      : effectiveRect.x;
    const effY = obj.flipY
      ? obj.height - (effectiveRect.y + effectiveRect.height)
      : effectiveRect.y;

    const nextChildren: CanvasObject[] = [];
    for (const child of obj.children) {
      if (child.kind === 'connector') {
        const sx = (child.startX ?? child.x) - effX;
        const sy = (child.startY ?? child.y) - effY;
        const ex = (child.endX ?? child.x + child.width) - effX;
        const ey = (child.endY ?? child.y + child.height) - effY;
        nextChildren.push({
          ...child,
          x: child.x - effX,
          y: child.y - effY,
          startX: sx,
          startY: sy,
          endX: ex,
          endY: ey,
        });
        continue;
      }

      const interLeft = Math.max(child.x, effX);
      const interTop = Math.max(child.y, effY);
      const interRight = Math.min(child.x + child.width, effX + effectiveRect.width);
      const interBottom = Math.min(child.y + child.height, effY + effectiveRect.height);

      // Keep rotated children if their bounding box touches crop region
      if (child.rotation) {
        const margin = Math.max(child.width, child.height);
        if (
          child.x + child.width + margin < effX ||
          child.x - margin > effX + effectiveRect.width ||
          child.y + child.height + margin < effY ||
          child.y - margin > effY + effectiveRect.height
        ) {
          continue;
        }
        nextChildren.push({
          ...child,
          x: child.x - effX,
          y: child.y - effY,
        });
        continue;
      }

      if (interRight <= interLeft || interBottom <= interTop) {
        continue;
      }

      const childLocalRect: RectBounds = {
        x: interLeft - child.x,
        y: interTop - child.y,
        width: interRight - interLeft,
        height: interBottom - interTop,
      };

      const croppedChild = await cropCanvasObject(child, childLocalRect, rasterCropper);
      nextChildren.push({
        ...croppedChild,
        x: interLeft - effX,
        y: interTop - effY,
      });
    }

    return {
      ...obj,
      x: worldRect.x,
      y: worldRect.y,
      width: worldRect.width,
      height: worldRect.height,
      children: nextChildren,
      cropView: {
        sourceWidth: worldRect.width,
        sourceHeight: worldRect.height,
        offsetX: 0,
        offsetY: 0,
        viewWidth: worldRect.width,
        viewHeight: worldRect.height,
      },
    };
  }

  return {
    ...obj,
    x: worldRect.x,
    y: worldRect.y,
    width: worldRect.width,
    height: worldRect.height,
    cropView: mergeCropView(obj, localRect),
  };
}
