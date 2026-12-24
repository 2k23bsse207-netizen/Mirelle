export const MIN_DECODE_DIMENSION = 16;
export const MAX_IMAGE_DIMENSION = 12000;

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface ImageValidationError {
  kind: 'format' | 'size' | 'resolution' | 'decode' | 'camera';
  title: string;
  message: string;
  actualDimensions?: ImageDimensions;
  minDimensions?: ImageDimensions;
  suggestion?: string;
  allowChooseAnother?: boolean;
}

/**
 * Only rejects technically unreadable / degenerate images (e.g. 1×1 icons or
 * corrupted headers) so smaller real portraits can always reach MediaPipe
 * Face Landmarker, where actual landmark detection determines usability.
 */
export function isImageDecodableSize(width: number, height: number): boolean {
  return (
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width >= MIN_DECODE_DIMENSION &&
    height >= MIN_DECODE_DIMENSION &&
    width <= MAX_IMAGE_DIMENSION &&
    height <= MAX_IMAGE_DIMENSION
  );
}

export function createInvalidDimensionsError(
  width: number,
  height: number
): ImageValidationError {
  return {
    kind: 'decode',
    title: 'Image dimensions could not be analyzed',
    message:
      width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION
        ? `This image (${width} × ${height} px) exceeds the browser processing limit of ${MAX_IMAGE_DIMENSION} px per side.`
        : `This file (${width} × ${height} px) is too tiny to decode as a portrait photograph.`,
    actualDimensions: { width, height },
    suggestion:
      'Please choose a standard JPEG, PNG, or WebP photograph containing a clearly visible face.',
    allowChooseAnother: true,
  };
}
