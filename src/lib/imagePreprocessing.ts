export type FrameDrawContext = Pick<
  CanvasRenderingContext2D,
  'save' | 'restore' | 'translate' | 'scale' | 'drawImage'
>;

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
