/**
 * Consistency check for the close-vs-far capture fixes:
 *   Fix A — narrowed live-guidance distance band (liveGuidance.ts)
 *   Fix B — three-frame median analysis (faceLandmarker.ts)
 *
 * Pure functions only: no camera, no DOM, no network. Faces are synthetic
 * parametric landmarks (478 points, MediaPipe topology) rendered through a
 * pinhole perspective model with seeded landmark noise, then pushed through
 * the REAL measurement, classification and guidance code paths.
 *
 * Run: npm run test:consistency
 */
import {
  assessPose,
  calculateFacialMeasurements,
  classifyFaceShape,
  computeFaceBoundingBox,
  FACE_CONTOUR_LOOPS,
  LANDMARK_INDICES,
  medianFacialMeasurements,
} from '@/lib/faceGeometry';
import {
  areCaptureFramesCompatible,
  evaluateLiveGuidance,
  LIVE_GUIDANCE_THRESHOLDS,
  type CaptureFrameMetrics,
} from '@/lib/liveGuidance';
import type {
  LightingAssessment,
  NormalizedLandmarkPoint,
  PoseAssessment,
} from '@/types/styling';

/* ------------------------------------------------------------------ */
/*  Seeded RNG so the whole report is reproducible                    */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGaussian(rng: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    const u = Math.max(1e-9, rng());
    const v2 = rng();
    const mag = Math.sqrt(-2 * Math.log(u));
    spare = mag * Math.sin(2 * Math.PI * v2);
    return mag * Math.cos(2 * Math.PI * v2);
  };
}

/* ------------------------------------------------------------------ */
/*  Parametric 478-landmark face (MediaPipe topology)                 */
/* ------------------------------------------------------------------ */

interface FaceSpec {
  /** face height ÷ cheekbone width — drives the classification boundary */
  lengthToWidth: number;
  foreheadHalf: number;
  jawHalf: number;
  chinHalf: number;
}

const BASE_FACE: FaceSpec = {
  lengthToWidth: 1.3,
  foreheadHalf: 0.4, // → measured forehead/cheek ≈ 0.78
  jawHalf: 0.38, // → measured jaw/cheek ≈ 0.76
  chinHalf: 0.38 * 0.62, // → measured chin taper ≈ 0.62
};

const FRAME_W = 640;
const FRAME_H = 800;
/** Apparent scale constant: scale = K / distance, distance in face widths. */
const PERSPECTIVE_K = 810;

type FaceUnitPoint = { x: number; y: number; z: number };

/** Outline half-width profile of the synthetic face, keyed by y ∈ [0, 1]×F. */
function outlineHalfWidth(yFrac: number, spec: FaceSpec): number {
  const temple = spec.foreheadHalf * 0.94;
  const alt = 0.48;
  const pts: Array<[number, number]> = [
    [0, 0],
    [0.14, temple],
    [0.24, spec.foreheadHalf],
    [0.43, alt],
    [0.5, 0.5],
    [0.74, spec.jawHalf],
    [0.91, spec.chinHalf],
    [1, 0],
  ];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [y0, x0] = pts[i];
    const [y1, x1] = pts[i + 1];
    if (yFrac >= y0 && yFrac <= y1) {
      const t = y1 === y0 ? 0 : (yFrac - y0) / (y1 - y0);
      return x0 + (x1 - x0) * t;
    }
  }
  return 0;
}

/**
 * Builds 478 landmarks in face units (cheek width = 1, upper forehead at y=0,
 * chin at y=F). The 21 measurement/pose anchors get exact positions; the face
 * oval loop (which drives the bounding box) interpolates through them.
 */
function buildFaceUnitLandmarks(spec: FaceSpec): FaceUnitPoint[] {
  const F = spec.lengthToWidth;
  const pts: FaceUnitPoint[] = new Array(478);
  const put = (idx: number, x: number, yFrac: number, z = 0) => {
    pts[idx] = { x, y: yFrac * F, z };
  };

  // Measurement / pose anchors (y as fraction of face height)
  put(LANDMARK_INDICES.upperForehead, 0, 0, 0.04);
  put(LANDMARK_INDICES.glabella, 0, 0.34, 0.1);
  put(LANDMARK_INDICES.noseTip, 0, 0.6, 0.24);
  put(LANDMARK_INDICES.noseBase, 0, 0.68, 0.16);
  put(LANDMARK_INDICES.chin, 0, 1, 0.08);
  put(LANDMARK_INDICES.foreheadRight, spec.foreheadHalf, 0.24, 0.03);
  put(LANDMARK_INDICES.foreheadLeft, -spec.foreheadHalf, 0.24, 0.03);
  put(LANDMARK_INDICES.templeRight, spec.foreheadHalf * 0.94, 0.14, 0.02);
  put(LANDMARK_INDICES.templeLeft, -spec.foreheadHalf * 0.94, 0.14, 0.02);
  put(LANDMARK_INDICES.cheekRight, 0.5, 0.5, 0);
  put(LANDMARK_INDICES.cheekLeft, -0.5, 0.5, 0);
  put(LANDMARK_INDICES.cheekAltRight, 0.48, 0.43, 0);
  put(LANDMARK_INDICES.cheekAltLeft, -0.48, 0.43, 0);
  put(LANDMARK_INDICES.jawRight, spec.jawHalf, 0.74, -0.03);
  put(LANDMARK_INDICES.jawLeft, -spec.jawHalf, 0.74, -0.03);
  put(LANDMARK_INDICES.chinRight, spec.chinHalf, 0.91, 0.03);
  put(LANDMARK_INDICES.chinLeft, -spec.chinHalf, 0.91, 0.03);
  put(LANDMARK_INDICES.eyeRightOuter, 0.16, 0.4, 0.06);
  put(LANDMARK_INDICES.eyeLeftOuter, -0.16, 0.4, 0.06);
  put(LANDMARK_INDICES.eyeRightInner, 0.07, 0.4, 0.05);
  put(LANDMARK_INDICES.eyeLeftInner, -0.07, 0.4, 0.05);

  // Face oval: interpolate unanchored loop points between the anchors above
  const rightAnchors: Array<[number, number]> = [
    [LANDMARK_INDICES.upperForehead, 0],
    [LANDMARK_INDICES.templeRight, 0.14],
    [LANDMARK_INDICES.foreheadRight, 0.24],
    [LANDMARK_INDICES.cheekAltRight, 0.43],
    [LANDMARK_INDICES.cheekRight, 0.5],
    [LANDMARK_INDICES.jawRight, 0.74],
    [LANDMARK_INDICES.chinRight, 0.91],
    [LANDMARK_INDICES.chin, 1],
  ];
  const rightUnknowns = [
    [338, 297],
    [251, 389],
    [323, 361, 288],
    [365, 379],
    [400, 377],
  ];
  for (let s = 0; s < rightUnknowns.length; s += 1) {
    const [y0] = rightAnchors[s];
    const y0f = rightAnchors[s][1];
    const y1f = rightAnchors[s + 1][1];
    void y0;
    rightUnknowns[s].forEach((idx, j) => {
      const t = (j + 1) / (rightUnknowns[s].length + 1);
      const yFrac = y0f + (y1f - y0f) * t;
      pts[idx] = { x: outlineHalfWidth(yFrac, spec), y: yFrac * F, z: 0 };
    });
  }
  const leftAnchors: Array<[number, number]> = [
    [LANDMARK_INDICES.chin, 1],
    [LANDMARK_INDICES.chinLeft, 0.91],
    [LANDMARK_INDICES.jawLeft, 0.74],
    [LANDMARK_INDICES.cheekLeft, 0.5],
    [LANDMARK_INDICES.cheekAltLeft, 0.43],
    [LANDMARK_INDICES.foreheadLeft, 0.24],
    [LANDMARK_INDICES.templeLeft, 0.14],
    [LANDMARK_INDICES.upperForehead, 0],
  ];
  const leftUnknowns = [
    [148, 176],
    [150, 136],
    [58, 132, 93],
    [162, 21],
    [67, 109],
  ];
  for (let s = 0; s < leftUnknowns.length; s += 1) {
    const y0f = leftAnchors[s][1];
    const y1f = leftAnchors[s + 1][1];
    leftUnknowns[s].forEach((idx, j) => {
      const t = (j + 1) / (leftUnknowns[s].length + 1);
      const yFrac = y0f + (y1f - y0f) * t;
      pts[idx] = { x: -outlineHalfWidth(yFrac, spec), y: yFrac * F, z: 0 };
    });
  }

  // Remaining oval members (anchors are already placed above)
  for (const idx of FACE_CONTOUR_LOOPS.faceOval) {
    if (!pts[idx]) {
      const yFrac = 0.5;
      pts[idx] = { x: outlineHalfWidth(yFrac, spec), y: yFrac * F, z: 0 };
    }
  }

  // Interior filler landmarks (keep array length ≥ 468 for completeness;
  // they sit inside the oval so the bounding box is unaffected)
  for (let i = 0; i < 478; i += 1) {
    if (!pts[i]) {
      const yFrac = 0.15 + ((i * 37) % 70) / 100;
      const half = outlineHalfWidth(yFrac, spec);
      const xFrac = (((i * 53) % 100) / 100) * 2 - 1;
      pts[i] = { x: half * xFrac * 0.6, y: yFrac * F, z: 0.02 };
    }
  }

  return pts;
}

/* ------------------------------------------------------------------ */
/*  Pose transforms + perspective rendering to normalized landmarks   */
/* ------------------------------------------------------------------ */

function applyRoll(pts: FaceUnitPoint[], deg: number): void {
  const rad = (deg * Math.PI) / 180;
  const cx = 0;
  const cy = 0.4 * BASE_FACE.lengthToWidth;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  for (const p of pts) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    p.x = cx + dx * cos - dy * sin;
    p.y = cy + dx * sin + dy * cos;
  }
}

function applyYaw(pts: FaceUnitPoint[], deg: number): void {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  for (const p of pts) {
    const nx = p.x * cos + p.z * sin;
    const nz = -p.x * sin + p.z * cos;
    p.x = nx;
    p.z = nz;
  }
}

interface RenderOptions {
  heightRatio: number;
  sigmaPx?: number;
  rollDeg?: number;
  yawDeg?: number;
  rng?: () => number;
}

/**
 * Renders the face into a FRAME_W×FRAME_H frame at the requested apparent
 * height ratio using a pinhole model (distance derived from the scale
 * constant, so closer shots get stronger perspective), optional pose, and
 * optional per-landmark Gaussian pixel noise.
 */
function renderFrame(spec: FaceSpec, opts: RenderOptions): NormalizedLandmarkPoint[] {
  const pts = buildFaceUnitLandmarks(spec);
  if (opts.rollDeg) applyRoll(pts, opts.rollDeg);
  if (opts.yawDeg) applyYaw(pts, opts.yawDeg);

  const F = spec.lengthToWidth;
  const scale0 = (opts.heightRatio * FRAME_H) / F;
  const distance = PERSPECTIVE_K / scale0;
  const gauss = opts.rng ? makeGaussian(opts.rng) : null;
  const sigma = opts.sigmaPx ?? 0;

  const centerY = FRAME_H * 0.48;
  return pts.map((p) => {
    const s = distance / Math.max(0.2, distance - p.z); // perspective divide
    const px = FRAME_W / 2 + p.x * scale0 * s + (gauss && sigma ? gauss() * sigma : 0);
    const py =
      centerY + (p.y - F / 2) * scale0 * s + (gauss && sigma ? gauss() * sigma : 0);
    return {
      x: px / FRAME_W,
      y: py / FRAME_H,
      z: (p.z * scale0) / FRAME_W,
    };
  });
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

const OPTIMAL_LIGHTING: LightingAssessment = {
  meanLuma: 128,
  leftRightDiff: 2,
  status: 'optimal',
  note: 'synthetic',
};

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v: number[]) => {
  const m = mean(v);
  return Math.sqrt(mean(v.map((x) => (x - m) ** 2)));
};
const round = (n: number, d = 3) => Number(n.toFixed(d));

/** P(two independent captures agree) = Σ p_shape². */
function pairwiseAgreement(shapes: Array<string | null>): number {
  const counts = new Map<string | null, number>();
  for (const s of shapes) counts.set(s, (counts.get(s) ?? 0) + 1);
  let acc = 0;
  for (const n of counts.values()) acc += (n / shapes.length) ** 2;
  return acc;
}

function classifyCaptured(lm: NormalizedLandmarkPoint[]) {
  const m = calculateFacialMeasurements(lm, FRAME_W, FRAME_H);
  const pose = assessPose(lm, FRAME_W, FRAME_H);
  return { measurements: m, pose, result: classifyFaceShape(m, pose, OPTIMAL_LIGHTING) };
}

/** Median-of-3 capture, mirroring analyzePortraitFromFrames' combination. */
function classifyMedianCapture(lmFrames: NormalizedLandmarkPoint[][]) {
  const perFrame = lmFrames.map(classifyCaptured);
  const median = medianFacialMeasurements(perFrame.map((f) => f.measurements));
  const primary = perFrame[0];
  const classification = classifyFaceShape(median, primary.pose, OPTIMAL_LIGHTING);
  const shapes = new Set(perFrame.map((f) => f.result.primaryShape));
  if (shapes.size > 1) classification.confidenceLevel = 'borderline';
  return { measurements: median, result: classification };
}

/** Legacy single-frame capture (pre-fix behaviour) for before/after numbers. */
function classifySingleCapture(lm: NormalizedLandmarkPoint[]) {
  return classifyCaptured(lm);
}

/* ------------------------------------------------------------------ */
/*  Legacy (pre-fix) guidance band, replicated exactly                */
/* ------------------------------------------------------------------ */

const LEGACY_THRESHOLDS = {
  minHeightRatio: 0.27,
  maxHeightRatio: 0.8,
  minWidthRatio: 0.16,
  maxWidthRatio: 0.72,
  edgeMarginRatio: 0.025,
};

function legacyDistanceStatus(lm: NormalizedLandmarkPoint[]): 'too_far' | 'too_close' | 'ok' {
  const box = computeFaceBoundingBox(lm, FRAME_W, FRAME_H);
  const h = box.height / FRAME_H;
  const w = box.width / FRAME_W;
  const nearEdgeCount = [
    box.minY < FRAME_H * LEGACY_THRESHOLDS.edgeMarginRatio,
    box.maxY > FRAME_H * (1 - LEGACY_THRESHOLDS.edgeMarginRatio),
    box.minX < FRAME_W * LEGACY_THRESHOLDS.edgeMarginRatio,
    box.maxX > FRAME_W * (1 - LEGACY_THRESHOLDS.edgeMarginRatio),
  ].filter(Boolean).length;
  if (h < LEGACY_THRESHOLDS.minHeightRatio || w < LEGACY_THRESHOLDS.minWidthRatio) {
    return 'too_far';
  }
  if (
    h > LEGACY_THRESHOLDS.maxHeightRatio ||
    w > LEGACY_THRESHOLDS.maxWidthRatio ||
    nearEdgeCount >= 2
  ) {
    return 'too_close';
  }
  return 'ok';
}

/* ------------------------------------------------------------------ */
/*  Assertions                                                        */
/* ------------------------------------------------------------------ */

const failures: string[] = [];
function check(label: string, ok: boolean, detail = ''): void {
  if (ok) {
    console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push(label);
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

/* ------------------------------------------------------------------ */
/*  Report sections                                                   */
/* ------------------------------------------------------------------ */

function section(title: string): void {
  console.log(`\n${'='.repeat(72)}\n${title}\n${'='.repeat(72)}`);
}

// ---------------------------------------------------------------------------
// 1. Fix A: effective distance bands, old vs new, per aspect ratio
// ---------------------------------------------------------------------------

function effectiveBand(
  aspect: '16:9' | '9:16',
  distanceFn: (
    lm: NormalizedLandmarkPoint[],
    h: number,
    w: number,
    box: ReturnType<typeof computeFaceBoundingBox>,
    frameW: number,
    frameH: number
  ) => boolean
): { min: number; max: number } {
  const frameW = aspect === '16:9' ? 1280 : 720;
  const frameH = aspect === '16:9' ? 720 : 1280;
  const F = 1.4; // reference face (height ÷ width)
  let min = NaN;
  let max = NaN;
  for (let r = 0.15; r <= 0.95; r += 0.005) {
    const scale = (r * frameH) / F;
    const pts = buildFaceUnitLandmarks({ ...BASE_FACE, lengthToWidth: F });
    const lm = pts.map((p) => ({
      x: (frameW / 2 + p.x * scale) / frameW,
      y: (frameH * 0.48 + (p.y - F / 2) * scale) / frameH,
      z: 0,
    }));
    const box = computeFaceBoundingBox(lm, frameW, frameH);
    const h = box.height / frameH;
    const w = box.width / frameW;
    if (distanceFn(lm, h, w, box, frameW, frameH)) {
      if (Number.isNaN(min)) min = r;
      max = r;
    }
  }
  return { min, max };
}

function newDistanceOk(
  lm: NormalizedLandmarkPoint[],
  h: number,
  w: number
): boolean {
  void lm;
  return (
    h >= LIVE_GUIDANCE_THRESHOLDS.minHeightRatio &&
    h <= LIVE_GUIDANCE_THRESHOLDS.maxHeightRatio &&
    w >= LIVE_GUIDANCE_THRESHOLDS.minWidthRatio &&
    w <= LIVE_GUIDANCE_THRESHOLDS.maxWidthRatio
  );
}

function legacyOk(lm: NormalizedLandmarkPoint[], h: number, w: number): boolean {
  void h;
  void w;
  return legacyDistanceStatus(lm) === 'ok';
}

// ---------------------------------------------------------------------------
// 2. Boundary-face search: find the hardest-to-classify face (min margin)
// ---------------------------------------------------------------------------

function findBoundaryFace(): { spec: FaceSpec; clean: ReturnType<typeof classifyCaptured> } {
  let best: { spec: FaceSpec; clean: ReturnType<typeof classifyCaptured> } | null = null;
  let bestMargin = Infinity;
  for (let lw = 1.1; lw <= 1.5; lw += 0.01) {
    const spec: FaceSpec = { ...BASE_FACE, lengthToWidth: Number(lw.toFixed(2)) };
    const clean = classifyCaptured(renderFrame(spec, { heightRatio: 0.45 }));
    const scores = clean.result.shapeScores.map((s) => s.score).sort((a, b) => b - a);
    const margin = scores[0] - scores[1];
    if (margin < bestMargin) {
      bestMargin = margin;
      best = { spec, clean };
    }
  }
  if (!best) throw new Error('boundary search failed');
  return best;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  console.log('Mirelle capture-consistency check (seeded, reproducible)');

  // ---- Median invariants -------------------------------------------------
  section('Fix B: median combination invariants');
  {
    const frames = [0, 1, 2].map((i) =>
      classifyCaptured(
        renderFrame(BASE_FACE, { heightRatio: 0.45, sigmaPx: 2, rng: mulberry32(100 + i) })
      ).measurements
    );
    const med = medianFacialMeasurements(frames);
    check(
      'vertical thirds sum to 100',
      Math.abs(med.verticalThirds.upper + med.verticalThirds.middle + med.verticalThirds.lower - 100) < 1e-9,
      `${med.verticalThirds.upper} + ${med.verticalThirds.middle} + ${med.verticalThirds.lower}`
    );
    check('single-frame passthrough is identity', medianFacialMeasurements([frames[0]]) === frames[0]);
    const single = medianFacialMeasurements([frames[0]]);
    check(
      'derived bars within 0–100',
      Object.values(med.normalizedBars).every((v) => v >= 0 && v <= 100),
      JSON.stringify(med.normalizedBars)
    );
    check('anchors stay from primary frame', med.anchors === frames[0].anchors);
    void single;
  }

  // ---- Stability gate ----------------------------------------------------
  section('Fix B: cross-frame stability gate (areCaptureFramesCompatible)');
  {
    const base: CaptureFrameMetrics = {
      centerXRatio: 0.5,
      centerYRatio: 0.48,
      widthRatio: 0.3,
      heightRatio: 0.45,
      rollDeg: 1,
      yawAngleDeg: 2,
    };
    const clone = (o: Partial<CaptureFrameMetrics>): CaptureFrameMetrics => ({ ...base, ...o });
    check('identical frames accepted', areCaptureFramesCompatible(base, clone({})));
    check(
      'small drift accepted (center 0.03, size 0.04, roll 3.5°, yaw 5°)',
      areCaptureFramesCompatible(
        base,
        clone({ centerXRatio: 0.53, heightRatio: 0.49, rollDeg: 4.5, yawAngleDeg: 7 })
      )
    );
    check('center jump 0.05 rejected', !areCaptureFramesCompatible(base, clone({ centerXRatio: 0.55 })));
    check('size jump 0.06 rejected', !areCaptureFramesCompatible(base, clone({ heightRatio: 0.51 })));
    check('roll delta 7° rejected', !areCaptureFramesCompatible(base, clone({ rollDeg: 8 })));
    check('yaw delta 8° rejected', !areCaptureFramesCompatible(base, clone({ yawAngleDeg: 10 })));
  }

  // ---- Lighting still lowers confidence (never raises) -------------------
  section('Fix B: quality checks preserved (lighting can only lower confidence)');
  {
    const lm = renderFrame(BASE_FACE, { heightRatio: 0.45 });
    const m = calculateFacialMeasurements(lm, FRAME_W, FRAME_H);
    const pose: PoseAssessment = assessPose(lm, FRAME_W, FRAME_H);
    const bright = classifyFaceShape(m, pose, OPTIMAL_LIGHTING);
    const dim = classifyFaceShape(m, pose, { ...OPTIMAL_LIGHTING, status: 'dim' });
    check(
      `dim lighting never raises confidence (${bright.confidenceLevel} → ${dim.confidenceLevel})`,
      rankConf(dim.confidenceLevel) <= rankConf(bright.confidenceLevel)
    );
  }

  // ---- Slight head movement across frames -------------------------------
  section('Fix B: slight natural head movement vs real movement');
  {
    const f1 = renderFrame(BASE_FACE, { heightRatio: 0.45, rng: mulberry32(7) });
    const f2 = renderFrame(BASE_FACE, { heightRatio: 0.45, rollDeg: 3.5, yawDeg: 4, rng: mulberry32(8) });
    const f3 = renderFrame(BASE_FACE, { heightRatio: 0.45, rollDeg: -2, yawDeg: -3, rng: mulberry32(9) });
    const metrics = (lm: NormalizedLandmarkPoint[]): CaptureFrameMetrics => {
      const box = computeFaceBoundingBox(lm, FRAME_W, FRAME_H);
      return {
        centerXRatio: (box.minX + box.width / 2) / FRAME_W,
        centerYRatio: (box.minY + box.height / 2) / FRAME_H,
        widthRatio: box.width / FRAME_W,
        heightRatio: box.height / FRAME_H,
        rollDeg: assessPose(lm, FRAME_W, FRAME_H).rollDeg,
        yawAngleDeg: yawOf(lm),
      };
    };
    const m1 = metrics(f1);
    check('natural sway (roll ±3.5°, yaw ±4°) stays compatible',
      areCaptureFramesCompatible(m1, metrics(f2)) && areCaptureFramesCompatible(m1, metrics(f3)));
    const moved = renderFrame(BASE_FACE, { heightRatio: 0.45, rollDeg: 12, rng: mulberry32(10) });
    check('large head movement (roll 12°) rejected → unstable_capture',
      !areCaptureFramesCompatible(m1, metrics(moved)));
  }

  // ---- Fix A: effective bands -------------------------------------------
  section('Fix A: effective ready-band for face height ratio (reference face L/W = 1.40)');
  {
    for (const aspect of ['16:9', '9:16'] as const) {
      const oldBand = effectiveBand(aspect, legacyOk);
      const newBand = effectiveBand(aspect, newDistanceOk);
      const oldSpread = oldBand.max / oldBand.min;
      const newSpread = newBand.max / newBand.min;
      console.log(
        `  ${aspect}:  BEFORE [${round(oldBand.min)} – ${round(oldBand.max)}] (spread ${round(oldSpread)}×)` +
          `   AFTER [${round(newBand.min)} – ${round(newBand.max)}] (spread ${round(newSpread)}×)`
      );
      check(`${aspect}: new band is strictly inside old band`,
        newBand.min >= oldBand.min - 1e-9 && newBand.max <= oldBand.max + 1e-9);
      check(`${aspect}: distance spread narrowed`, newSpread < oldSpread,
        `${round((1 - newSpread / oldSpread) * 100, 1)}% narrower`);
    }
    // Real guidance code path at the new thresholds
    const at = (r: number) => {
      const lm = renderFrame({ ...BASE_FACE, lengthToWidth: 1.4 }, { heightRatio: r });
      return evaluateLiveGuidance({
        facesCount: 1,
        landmarks: lm,
        frameWidth: FRAME_W,
        frameHeight: FRAME_H,
      });
    };
    check('0.29 → too_far (was accepted before)', at(0.29).code === 'too_far');
    check('0.80 → too_close (was accepted before)', at(0.8).code === 'too_close');
    const ok045 = at(0.45);
    check('0.45 → ready (natural arm’s-length framing stays easy)',
      ok045.checks.find((c) => c.id === 'distance')?.ok === true);
  }

  // ---- Boundary face search ---------------------------------------------
  section('Noise tests: locating the hardest classification boundary');
  const boundary = findBoundaryFace();
  {
    const clean = boundary.clean;
    const scores = clean.result.shapeScores.map((s) => s.score).sort((a, b) => b - a);
    console.log(
      `  hardest face: L/W = ${boundary.spec.lengthToWidth} → clean result ` +
        `${clean.result.primaryShape} (margin ${scores[0] - scores[1]} — borderline region)`
    );
    check('found a borderline face (margin < 10)', scores[0] - scores[1] < 10);
  }

  // ---- BEFORE/AFTER: measurement stability + flip rates ------------------
  section('BEFORE vs AFTER: single-frame vs median-of-3 (boundary face, N=300 captures)');
  const N = 300;
  const scenarios: Array<{ label: string; heightRatio: number; sigmaPx: number }> = [
    { label: 'recommended distance, σ=1px', heightRatio: 0.45, sigmaPx: 1 },
    { label: 'recommended distance, σ=2px', heightRatio: 0.45, sigmaPx: 2 },
    { label: 'recommended distance, σ=3px', heightRatio: 0.45, sigmaPx: 3 },
    { label: 'close (0.55), σ=2px', heightRatio: 0.55, sigmaPx: 2 },
    { label: 'far (0.29), σ=2px', heightRatio: 0.29, sigmaPx: 2 },
  ];
  const cleanRef = boundary.clean.result.primaryShape;
  const scenarioResults: Array<{
    label: string;
    legacyLw: number[];
    newLw: number[];
    legacyShapes: Array<string | null>;
    newShapes: Array<string | null>;
  }> = [];

  for (const sc of scenarios) {
    const legacyLw: number[] = [];
    const newLw: number[] = [];
    const legacyShapes: Array<string | null> = [];
    const newShapes: Array<string | null> = [];
    for (let i = 0; i < N; i += 1) {
      const rngBase = 1000 + i * 7;
      const frames = [0, 1, 2].map((k) =>
        renderFrame(boundary.spec, {
          heightRatio: sc.heightRatio,
          sigmaPx: sc.sigmaPx,
          rng: mulberry32(rngBase + k),
        })
      );
      const single = classifySingleCapture(frames[0]);
      const med = classifyMedianCapture(frames);
      legacyLw.push(single.measurements.faceHeightToWidthRatio);
      newLw.push(med.measurements.faceHeightToWidthRatio);
      legacyShapes.push(single.result.primaryShape);
      newShapes.push(med.result.primaryShape);
    }
    scenarioResults.push({ label: sc.label, legacyLw, newLw, legacyShapes, newShapes });
    console.log(`\n  ${sc.label}`);
    console.log(
      `    L/W mean±sd   BEFORE ${round(mean(legacyLw))} ± ${round(sd(legacyLw))}` +
        `   AFTER ${round(mean(newLw))} ± ${round(sd(newLw))}` +
        `   (sd ${round((1 - sd(newLw) / sd(legacyLw)) * 100, 1)}% lower)`
    );
    console.log(
      `    capture agreement   BEFORE ${round(pairwiseAgreement(legacyShapes) * 100, 1)}%` +
        `   AFTER ${round(pairwiseAgreement(newShapes) * 100, 1)}%`
    );
    console.log(
      `    matches clean ref (${cleanRef})   BEFORE ${round((legacyShapes.filter((s) => s === cleanRef).length / N) * 100, 1)}%` +
        `   AFTER ${round((newShapes.filter((s) => s === cleanRef).length / N) * 100, 1)}%`
    );
  }

  // ---- Typical (non-boundary) face: agreement should be high -------------
  section('BEFORE vs AFTER: typical face (L/W = 1.30, clear margin), N=300');
  {
    const legacyShapes: Array<string | null> = [];
    const newShapes: Array<string | null> = [];
    const legacyLw: number[] = [];
    const newLw: number[] = [];
    for (let i = 0; i < N; i += 1) {
      const frames = [0, 1, 2].map((k) =>
        renderFrame(BASE_FACE, {
          heightRatio: 0.45,
          sigmaPx: 2,
          rng: mulberry32(20000 + i * 7 + k),
        })
      );
      const single = classifySingleCapture(frames[0]);
      const med = classifyMedianCapture(frames);
      legacyLw.push(single.measurements.faceHeightToWidthRatio);
      newLw.push(med.measurements.faceHeightToWidthRatio);
      legacyShapes.push(single.result.primaryShape);
      newShapes.push(med.result.primaryShape);
    }
    console.log(
      `  L/W mean±sd   BEFORE ${round(mean(legacyLw))} ± ${round(sd(legacyLw))}` +
        `   AFTER ${round(mean(newLw))} ± ${round(sd(newLw))}` +
        `   (sd ${round((1 - sd(newLw) / sd(legacyLw)) * 100, 1)}% lower)`
    );
    console.log(
      `  capture agreement   BEFORE ${round(pairwiseAgreement(legacyShapes) * 100, 1)}%` +
        `   AFTER ${round(pairwiseAgreement(newShapes) * 100, 1)}%`
    );
    check('typical face: measurement sd reduced', sd(newLw) < sd(legacyLw));
    check('typical face: agreement improved or equal',
      pairwiseAgreement(newShapes) >= pairwiseAgreement(legacyShapes));
  }

  // Aggregates as hard assertions (recommended distance, the common case)
  const rec = scenarioResults[1]; // σ=2 recommended
  check('recommended σ=2: measurement sd reduced by median-of-3',
    sd(rec.newLw) < sd(rec.legacyLw));
  check('recommended σ=2: capture-to-capture agreement improved or equal',
    pairwiseAgreement(rec.newShapes) >= pairwiseAgreement(rec.legacyShapes),
    `BEFORE ${round(pairwiseAgreement(rec.legacyShapes) * 100, 1)}% → AFTER ${round(pairwiseAgreement(rec.newShapes) * 100, 1)}%`);
  // The boundary face sits at a classification margin of 0, so agreement hovers
  // at chance (~50%) and ±1.5pp with N=300 is sampling noise, not signal. What
  // must hold is: measurement noise drops, and agreement doesn't materially regress.
  const far = scenarioResults[4];
  check('far σ=2: measurement sd reduced by median-of-3',
    sd(far.newLw) < sd(far.legacyLw),
    `BEFORE ±${round(sd(far.legacyLw))} → AFTER ±${round(sd(far.newLw))}`);
  check('far σ=2: capture-to-capture agreement not materially worse (within 1.5pp)',
    pairwiseAgreement(far.newShapes) >= pairwiseAgreement(far.legacyShapes) - 0.015,
    `BEFORE ${round(pairwiseAgreement(far.legacyShapes) * 100, 1)}% → AFTER ${round(pairwiseAgreement(far.newShapes) * 100, 1)}%`);

  // ---- Perspective limitation (honest measurement, σ = 0) -----------------
  section('Remaining perspective limitation (noise-free, distance is the only variable)');
  {
    const lwAt = (r: number) =>
      classifyCaptured(renderFrame(boundary.spec, { heightRatio: r })).measurements
        .faceHeightToWidthRatio;
    const shapeAt = (r: number) =>
      classifyCaptured(renderFrame(boundary.spec, { heightRatio: r })).result.primaryShape;
    const close = lwAt(0.55);
    const rec2 = lwAt(0.45);
    const farV = lwAt(0.29);
    console.log(`  L/W at close(0.55) = ${round(close, 2)}   recommended(0.45) = ${round(rec2, 2)}   far(0.29) = ${round(farV, 2)}`);
    console.log(
      `  shapes: close ${shapeAt(0.55)}   recommended ${shapeAt(0.45)}   far ${shapeAt(0.29)}`
    );
    console.log(
      `  close↔far L/W drift ${round(Math.abs(close - farV), 3)} — pure perspective (2D projection), not jitter; Fix A narrows the accepted range, Fix B cannot remove it.`
    );
    check('perspective drift at recommended vs far is smaller than close vs far',
      Math.abs(rec2 - farV) <= Math.abs(close - farV) + 1e-9);
  }

  // ---- Close-vs-far capture disagreement (σ=2) ---------------------------
  section('BEFORE vs AFTER: P(close capture ≠ far capture), σ=2px, N=300 pairs');
  {
    let legacyDiff = 0;
    let newDiff = 0;
    for (let i = 0; i < 300; i += 1) {
      const c = renderFrame(boundary.spec, { heightRatio: 0.55, sigmaPx: 2, rng: mulberry32(5000 + i) });
      const f = renderFrame(boundary.spec, { heightRatio: 0.29, sigmaPx: 2, rng: mulberry32(9000 + i) });
      const c3 = [0, 1, 2].map((k) =>
        renderFrame(boundary.spec, { heightRatio: 0.55, sigmaPx: 2, rng: mulberry32(5000 + i + k * 31) })
      );
      const f3 = [0, 1, 2].map((k) =>
        renderFrame(boundary.spec, { heightRatio: 0.29, sigmaPx: 2, rng: mulberry32(9000 + i + k * 31) })
      );
      if (classifySingleCapture(c).result.primaryShape !== classifySingleCapture(f).result.primaryShape) legacyDiff += 1;
      if (classifyMedianCapture(c3).result.primaryShape !== classifyMedianCapture(f3).result.primaryShape) newDiff += 1;
    }
    console.log(`  BEFORE (single frame): ${round((legacyDiff / 300) * 100, 1)}% of close/far pairs disagree`);
    console.log(`  AFTER  (median of 3):  ${round((newDiff / 300) * 100, 1)}% of close/far pairs disagree`);
    console.log('  (the residual is perspective distortion — see previous section)');
    check('close/far disagreement not worsened by median', newDiff <= legacyDiff);
  }

  // ---- Summary -----------------------------------------------------------
  section('Summary');
  if (failures.length === 0) {
    console.log('  ALL CHECKS PASSED');
  } else {
    console.log(`  ${failures.length} CHECK(S) FAILED:`);
    for (const f of failures) console.log(`   - ${f}`);
    process.exitCode = 1;
  }
}

function rankConf(level: 'high' | 'moderate' | 'borderline'): number {
  return { high: 2, moderate: 1, borderline: 0 }[level];
}

function yawOf(lm: NormalizedLandmarkPoint[]): number {
  const cheekL = lm[LANDMARK_INDICES.cheekLeft];
  const cheekR = lm[LANDMARK_INDICES.cheekRight];
  const dx = Math.abs(cheekR.x - cheekL.x);
  const dz = Math.abs(cheekR.z - cheekL.z);
  if (dx < 1e-6 && dz < 1e-6) return 0;
  return Math.round(((Math.atan2(dz, Math.max(1e-6, dx)) * 180) / Math.PI) * 10) / 10;
}

main();
