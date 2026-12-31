export type FrameDrawContext = Pick<
  CanvasRenderingContext2D,
  'save' | 'restore' | 'translate' | 'scale' | 'drawImage'
>;

export interface SourceCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const CANONICAL_CAMERA_MAX_LONG_SIDE = 960;
export const CANONICAL_LANDSCAPE_ASPECT = 4 / 3;
export const CANONICAL_PORTRAIT_ASPECT = 3 / 4;

/**
 * Picks the canonical capture aspect ratio that matches the stream's natural
 * orientation so webcam streams (16:9 / 4:3) and portrait mobile streams (9:16 / 3:4)
 * share standardized framing without clipping the subject's head vertically.
 */
export function getCanonicalCameraAspect(sourceWidth: number, sourceHeight: number): number {
  return sourceHeight > sourceWidth ? CANONICAL_PORTRAIT_ASPECT : CANONICAL_LANDSCAPE_ASPECT;
}

/**
 * Computes the centered object-cover crop rectangle in source pixels for a target
 * aspect ratio so preview overlays, live guidance, and saved snapshots inspect
 * the exact same image region.
 */
export function computeCenterCropRect(
  sourceWidth: number,
  sourceHeight: number,
  targetAspect: number
): SourceCropRect {
  const safeW = Math.max(1, sourceWidth);
  const safeH = Math.max(1, sourceHeight);
  const safeAspect = targetAspect > 0 ? targetAspect : safeW / safeH;
  const sourceAspect = safeW / safeH;

  if (Math.abs(sourceAspect - safeAspect) < 0.005) {
    return { sx: 0, sy: 0, sw: safeW, sh: safeH };
  }

  if (sourceAspect > safeAspect) {
    const sw = Math.max(1, Math.round(safeH * safeAspect));
    const sx = Math.max(0, Math.round((safeW - sw) / 2));
    return { sx, sy: 0, sw, sh: safeH };
  }

  const sh = Math.max(1, Math.round(safeW / safeAspect));
  const sy = Math.max(0, Math.round((safeH - sh) / 2));
  return { sx: 0, sy, sw: safeW, sh };
}

/**
 * Returns standardized output dimensions matching the cropped rectangle without upscaling.
 */
export function getCanonicalCaptureDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxLongSide = CANONICAL_CAMERA_MAX_LONG_SIDE
): { aspect: number; crop: SourceCropRect; width: number; height: number } {
  const aspect = getCanonicalCameraAspect(sourceWidth, sourceHeight);
  const crop = computeCenterCropRect(sourceWidth, sourceHeight, aspect);
  const longSide = Math.max(crop.sw, crop.sh);
  const scale = longSide > maxLongSide ? maxLongSide / longSide : 1;
  return {
    aspect,
    crop,
    width: Math.max(1, Math.round(crop.sw * scale)),
    height: Math.max(1, Math.round(crop.sh * scale)),
  };
}

/**
 * Single shared frame-drawing path for live guidance, camera capture, and
 * upload inference canvases so mirroring and scaling behave identically.
 */
export function drawFrameToCanvas(
  ctx: FrameDrawContext,
  source: CanvasImageSource,
  width: number,
  height: number,
  options?: { mirrored?: boolean }
): void {
  ctx.save();
  if (options?.mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, width, height);
  ctx.restore();
}

/**
 * Draws the exact centered crop rectangle (optionally mirrored) onto a target
 * canvas so CSS `object-cover` camera previews, live guidance, and multi-frame
 * captures all share identical framing coordinates.
 */
export function drawCroppedFrameToCanvas(
  ctx: FrameDrawContext,
  source: CanvasImageSource,
  crop: SourceCropRect,
  destWidth: number,
  destHeight: number,
  options?: { mirrored?: boolean }
): void {
  ctx.save();
  if (options?.mirrored) {
    ctx.translate(destWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, destWidth, destHeight);
  ctx.restore();
}
