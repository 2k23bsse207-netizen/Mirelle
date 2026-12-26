/**
 * Phase 1 resolution-accounting check.
 *
 * Verifies that Mirelle tracks the original image dimensions, the actual
 * (rounded, max-1024) inference canvas dimensions, and the face bounding box
 * in BOTH spaces — and that small-face quality gates use effective inference
 * pixels without changing the existing numeric thresholds.
 *
 * Pure functions only: no camera, no DOM, no network.
 * Run: npm run test:resolution
 */
import {
  calculateInferenceDimensions,
  MAX_INFERENCE_DIMENSION,
} from '@/lib/faceLandmarker';
import {
  computeFaceBoundingBox,
  FACE_CONTOUR_LOOPS,
  LANDMARK_INDICES,
} from '@/lib/faceGeometry';
import {
  checkCropVisibility,
  checkLandmarkCompleteness,
  evaluatePortraitQuality,
  COMFORTABLE_FACE_HEIGHT_PX,
  COMFORTABLE_FACE_WIDTH_PX,
  MIN_USABLE_FACE_HEIGHT_PX,
  MIN_USABLE_FACE_WIDTH_PX,
} from '@/lib/faceQuality';
import type {
  FaceResolutionMetrics,
  LightingAssessment,
  NormalizedLandmarkPoint,
  PoseAssessment,
  SharpnessAssessment,
} from '@/types/styling';

const OPTIMAL_LIGHTING: LightingAssessment = {
  meanLuma: 128,
  leftRightDiff: 2,
  status: 'optimal',
  note: 'synthetic',
};
const SHARP: SharpnessAssessment = { score: 120, status: 'sharp', note: 'synthetic' };
const CENTERED_POSE: PoseAssessment = {
  rollDeg: 0,
  yawAsymmetry: 0,
  status: 'centered',
  note: 'synthetic',
};

const failures: string[] = [];
function check(label: string, ok: boolean, detail = ''): void {
  if (ok) {
    console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push(label);
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string): void {
  console.log(`\n${'='.repeat(72)}\n${title}\n${'='.repeat(72)}`);
}

/**
 * Synthetic 478-point face whose contour bounding box is exactly
 * faceWidth × faceHeight in the given ORIGINAL image, centred in frame.
 */
function buildScene(originalWidth: number, originalHeight: number, faceWidth: number, faceHeight: number) {
  const cx = originalWidth / 2;
  const cy = originalHeight / 2;
  const xMin = cx - faceWidth / 2;
  const xMax = cx + faceWidth / 2;
  const yMin = cy - faceHeight / 2;
  const yMax = cy + faceHeight / 2;
  const norm = (px: number, py: number) => ({
    x: px / originalWidth,
    y: py / originalHeight,
    z: 0,
  });

  const pts: NormalizedLandmarkPoint[] = new Array(478);
  for (let i = 0; i < 478; i += 1) {
    // Interior filler inside the contour so it cannot expand the bounding box.
    const fx = 0.25 + ((i * 37) % 50) / 100;
    const fy = 0.2 + ((i * 53) % 60) / 100;
    pts[i] = norm(xMin + fx * faceWidth, yMin + fy * faceHeight);
  }

  const put = (idx: number, nx: number, ny: number) => {
    // nx, ny in [0,1] within the face bounding box
    pts[idx] = norm(xMin + nx * faceWidth, yMin + ny * faceHeight);
  };

  // Bounding extremes and measurement anchors.
  put(LANDMARK_INDICES.upperForehead, 0.5, 0);
  put(LANDMARK_INDICES.chin, 0.5, 1);
  put(LANDMARK_INDICES.cheekLeft, 0, 0.5);
  put(LANDMARK_INDICES.cheekRight, 1, 0.5);
  put(LANDMARK_INDICES.cheekAltLeft, 0.05, 0.43);
  put(LANDMARK_INDICES.cheekAltRight, 0.95, 0.43);
  put(LANDMARK_INDICES.glabella, 0.5, 0.34);
  put(LANDMARK_INDICES.noseTip, 0.5, 0.6);
  put(LANDMARK_INDICES.noseBase, 0.5, 0.68);
  put(LANDMARK_INDICES.foreheadLeft, 0.2, 0.24);
  put(LANDMARK_INDICES.foreheadRight, 0.8, 0.24);
  put(LANDMARK_INDICES.templeLeft, 0.23, 0.14);
  put(LANDMARK_INDICES.templeRight, 0.77, 0.14);
  put(LANDMARK_INDICES.jawLeft, 0.1, 0.74);
  put(LANDMARK_INDICES.jawRight, 0.9, 0.74);
  put(LANDMARK_INDICES.chinLeft, 0.25, 0.91);
  put(LANDMARK_INDICES.chinRight, 0.75, 0.91);
  put(LANDMARK_INDICES.eyeLeftOuter, 0.32, 0.4);
  put(LANDMARK_INDICES.eyeLeftInner, 0.43, 0.4);
  put(LANDMARK_INDICES.eyeRightInner, 0.57, 0.4);
  put(LANDMARK_INDICES.eyeRightOuter, 0.68, 0.4);

  // Keep every rendered contour point inside the frame/face box.
  for (const idx of FACE_CONTOUR_LOOPS.faceOval) {
    if (!pts[idx]) put(idx, 0.5, 0.5);
  }

  const inference = calculateInferenceDimensions(originalWidth, originalHeight);
  const originalFaceBox = computeFaceBoundingBox(pts, originalWidth, originalHeight);
  const effectiveFaceBox = computeFaceBoundingBox(pts, inference.width, inference.height);
  const faceResolution: FaceResolutionMetrics = {
    originalImageWidth: originalWidth,
    originalImageHeight: originalHeight,
    inferenceWidth: inference.width,
    inferenceHeight: inference.height,
    originalFaceBox,
    effectiveFaceBox,
  };
  return { pts, inference, faceResolution };
}

function evaluateScene(
  originalWidth: number,
  originalHeight: number,
  faceWidth: number,
  faceHeight: number
) {
  const scene = buildScene(originalWidth, originalHeight, faceWidth, faceHeight);
  const completeness = checkLandmarkCompleteness(scene.pts);
  const crop = checkCropVisibility(scene.pts);
  const gate = evaluatePortraitQuality({
    completeness,
    crop,
    faceBox: scene.faceResolution.originalFaceBox,
    faceResolution: scene.faceResolution,
    pose: CENTERED_POSE,
    lighting: OPTIMAL_LIGHTING,
    sharpness: SHARP,
    landmarks: scene.pts,
  });
  return { ...scene, gate };
}

function main(): void {
  console.log('Mirelle Phase 1 resolution-accounting check');

  section('Inference canvas dimensions (max side 1024, rounded)');
  {
    const small = calculateInferenceDimensions(640, 480);
    check(
      'below 1024 is not downscaled',
      small.width === 640 && small.height === 480 && !small.downscaled
    );
    const exact = calculateInferenceDimensions(1024, 768);
    check(
      'exactly 1024 is not downscaled',
      exact.width === 1024 && exact.height === 768 && !exact.downscaled
    );
    const portrait = calculateInferenceDimensions(3024, 4032);
    check(
      '3024×4032 → 768×1024 downscaled',
      portrait.width === 768 && portrait.height === 1024 && portrait.downscaled
    );
    const landscape = calculateInferenceDimensions(4032, 3024);
    check(
      '4032×3024 → 1024×768 downscaled',
      landscape.width === 1024 && landscape.height === 768 && landscape.downscaled
    );
    const rounded = calculateInferenceDimensions(1000, 1333);
    check(
      '1000×1333 uses rounded 768×1024 canvas',
      rounded.width === 768 && rounded.height === 1024 && rounded.downscaled
    );
    check('MAX_INFERENCE_DIMENSION stays 1024', MAX_INFERENCE_DIMENSION === 1024);
  }

  section('77×94 original face on a 4032×3024 photo');
  {
    const run = evaluateScene(4032, 3024, 77, 94);
    const r = run.faceResolution;
    check(
      'original face span preserved (77×94)',
      Math.abs(r.originalFaceBox.width - 77) < 1e-6 &&
        Math.abs(r.originalFaceBox.height - 94) < 1e-6,
      `${r.originalFaceBox.width.toFixed(2)} × ${r.originalFaceBox.height.toFixed(2)}`
    );
    check(
      'effective inference face span is ~19.6×23.9 (rounded 20×24)',
      Math.abs(r.effectiveFaceBox.width - (77 * 1024) / 4032) < 0.05 &&
        Math.abs(r.effectiveFaceBox.height - (94 * 768) / 3024) < 0.05,
      `${r.effectiveFaceBox.width.toFixed(2)} × ${r.effectiveFaceBox.height.toFixed(2)}`
    );
    check(
      'effective detail below min gate → fatal small_face',
      run.gate.fatalError?.code === 'small_face',
      run.gate.fatalError?.message
    );
    check(
      'fatal message explains downscaling and keeps original span',
      Boolean(
        run.gate.fatalError?.message.includes('after downscaling') &&
          run.gate.fatalError.message.includes('77 × 94 px')
      )
    );
  }

  section('Small-face gate uses effective resolution, not original pixels');
  {
    const below = evaluateScene(800, 1000, 70, 85);
    check(
      'below 1024, 70×85 stays compact (warning, not fatal)',
      below.gate.fatalError === null &&
        below.gate.reliability.isSmallFace &&
        below.gate.extraPenalty === 10 &&
        below.gate.confidenceCap === 'moderate' &&
        below.gate.warnings.some((w) => w.includes('Compact face resolution (70 × 85 px detected)')),
      JSON.stringify({
        fatal: below.gate.fatalError,
        warnings: below.gate.warnings,
      })
    );
    check(
      'compact warning does not claim downscaling when none happened',
      !below.gate.warnings.some((w) => w.includes('after downscaling'))
    );

    // 2400×3000 → 819×1024 inference. Original 200×244 face → effective ~68×83.
    const above = evaluateScene(2400, 3000, 200, 244);
    const effW = above.faceResolution.effectiveFaceBox.width;
    const effH = above.faceResolution.effectiveFaceBox.height;
    check(
      'above 1024: originally comfortable 200×244 becomes compact after downscale',
      above.faceResolution.originalFaceBox.width >= COMFORTABLE_FACE_WIDTH_PX &&
        above.faceResolution.originalFaceBox.height >= COMFORTABLE_FACE_HEIGHT_PX &&
        (effW < COMFORTABLE_FACE_WIDTH_PX || effH < COMFORTABLE_FACE_HEIGHT_PX) &&
        above.gate.fatalError === null &&
        above.gate.reliability.isSmallFace,
      `effective ${effW.toFixed(1)} × ${effH.toFixed(1)}`
    );
    check(
      'downscale warning includes original span, effective span and analysis canvas',
      above.gate.warnings.some(
        (w) =>
          w.includes('Facial detail is compact') &&
          w.includes('200 × 244 px in the original image') &&
          w.includes(`${Math.round(effW)} × ${Math.round(effH)} px after downscaling`) &&
          w.includes('2400 × 3000 to 819 × 1024')
      ),
      above.gate.warnings.join(' | ')
    );
    check(
      'compact face still flags chin_taper and lower_face_contour_angle',
      above.gate.reliability.unreliableMeasurements.some((m) => m.id === 'chin_taper') &&
        above.gate.reliability.unreliableMeasurements.some(
          (m) => m.id === 'lower_face_contour_angle'
        )
    );
  }

  section('Face width sweep 40–256 px across image sizes and aspect ratios');
  {
    const images: Array<{ label: string; w: number; h: number }> = [
      { label: '480×640 (below 1024, 3:4)', w: 480, h: 640 },
      { label: '640×480 (below 1024, 4:3)', w: 640, h: 480 },
      { label: '1920×1080 (above, 16:9)', w: 1920, h: 1080 },
      { label: '1080×1920 (above, 9:16)', w: 1080, h: 1920 },
      { label: '3000×3000 (above, square)', w: 3000, h: 3000 },
      { label: '1000×1333 (above, rounded canvas)', w: 1000, h: 1333 },
    ];
    const widths = [40, 60, 76, 96, 128, 160, 200, 256];

    for (const img of images) {
      for (const faceWidth of widths) {
        const faceHeight = Math.round(faceWidth * 1.22);
        const run = evaluateScene(img.w, img.h, faceWidth, faceHeight);
        const r = run.faceResolution;
        const effW = r.effectiveFaceBox.width;
        const effH = r.effectiveFaceBox.height;

        // Effective span must equal original span scaled by the actual rounded
        // canvas dimensions (per axis, because canvas rounding can differ).
        const expectedW = faceWidth * (r.inferenceWidth / img.w);
        const expectedH = faceHeight * (r.inferenceHeight / img.h);
        check(
          `${img.label} face ${faceWidth}×${faceHeight}: effective box matches rounded canvas scaling`,
          Math.abs(effW - expectedW) < 1e-6 && Math.abs(effH - expectedH) < 1e-6,
          `effective ${effW.toFixed(2)}×${effH.toFixed(2)}`
        );

        const shouldFatal =
          effW < MIN_USABLE_FACE_WIDTH_PX || effH < MIN_USABLE_FACE_HEIGHT_PX;
        const shouldCompact =
          !shouldFatal &&
          (effW < COMFORTABLE_FACE_WIDTH_PX || effH < COMFORTABLE_FACE_HEIGHT_PX);
        check(
          `${img.label} face ${faceWidth}: gate decision matches effective resolution`,
          shouldFatal
            ? run.gate.fatalError?.code === 'small_face' && run.gate.reliability.isSmallFace
            : run.gate.fatalError === null && run.gate.reliability.isSmallFace === shouldCompact,
          `eff ${effW.toFixed(1)}×${effH.toFixed(1)} → ${
            run.gate.fatalError?.code ?? (run.gate.reliability.isSmallFace ? 'compact' : 'ok')
          }`
        );
        check(
          `${img.label} face ${faceWidth}: original face span preserved`,
          Math.abs(r.originalFaceBox.width - faceWidth) < 1e-6 &&
            Math.abs(r.originalFaceBox.height - faceHeight) < 1e-6
        );
      }
    }
  }

  section('Existing detector workflows (thresholds unchanged, synthetic 360 px face)');
  {
    const large = evaluateScene(640, 800, 300, 366);
    check(
      'comfortable effective face passes with no small-face warning',
      large.gate.fatalError === null &&
        !large.gate.reliability.isSmallFace &&
        large.gate.extraPenalty === 0 &&
        large.gate.confidenceCap === 'high' &&
        !large.gate.warnings.some((w) => w.includes('resolution') || w.includes('Facial detail'))
    );
  }

  section('Summary');
  if (failures.length === 0) {
    console.log('  ALL CHECKS PASSED');
  } else {
    console.log(`  ${failures.length} CHECK(S) FAILED:`);
    for (const f of failures) console.log(`   - ${f}`);
    process.exitCode = 1;
  }
}

main();
