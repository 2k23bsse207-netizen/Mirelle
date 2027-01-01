import * as THREE from 'three';
import { LANDMARK_INDICES } from '@/lib/faceGeometry';
import { NORMALIZED_EYEWEAR_MAX_DIM } from '@/lib/three/eyewearModelUtils';
import type { NormalizedLandmarkPoint } from '@/types/styling';

export interface EyewearPoseFrame {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: number;
  source: 'matrix' | 'landmarks';
}

export interface CoverViewportParams {
  videoWidth: number;
  videoHeight: number;
  viewWidth: number;
  viewHeight: number;
  cameraFovDeg: number;
  mirrored: boolean;
  planeDepth?: number;
}

export const DEFAULT_TRYON_PLANE_DEPTH = 4.0;
const NOSE_BRIDGE_INDEX = 168;
const FRAME_WIDTH_FROM_CHEEKS = 1.04;
const FRAME_WIDTH_FROM_EYES = 1.56;

// Reusable scratch objects to prevent per-frame heap allocations.
const _mat4 = new THREE.Matrix4();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpQuat = new THREE.Quaternion();
const _posVec = new THREE.Vector3();
const _scaleVec = new THREE.Vector3();
const _leftEye = new THREE.Vector3();
const _rightEye = new THREE.Vector3();
const _chin = new THREE.Vector3();
const _bridge = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();

function projectLandmarkToViewPx(
  lm: NormalizedLandmarkPoint,
  videoWidth: number,
  videoHeight: number,
  viewWidth: number,
  viewHeight: number,
  mirrored: boolean
): { x: number; y: number } {
  const coverScale = Math.max(
    viewWidth / Math.max(1, videoWidth),
    viewHeight / Math.max(1, videoHeight)
  );
  const drawW = videoWidth * coverScale;
  const drawH = videoHeight * coverScale;
  const offsetX = (viewWidth - drawW) / 2;
  const offsetY = (viewHeight - drawH) / 2;
  const nx = mirrored ? 1 - lm.x : lm.x;
  return {
    x: nx * drawW + offsetX,
    y: lm.y * drawH + offsetY,
  };
}

export const DEFAULT_POSE_SMOOTHER_MAX_GAP_MS = 500;

function viewPxToWorld(
  sx: number,
  sy: number,
  viewWidth: number,
  viewHeight: number,
  cameraFovDeg: number,
  depth: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const halfH = Math.tan(THREE.MathUtils.degToRad(cameraFovDeg) * 0.5) * depth;
  const aspect = Math.max(0.01, viewWidth) / Math.max(0.01, viewHeight);
  const halfW = halfH * aspect;
  const ndcX = (sx / Math.max(1, viewWidth)) * 2 - 1;
  const ndcY = 1 - (sy / Math.max(1, viewHeight)) * 2;
  return out.set(ndcX * halfW, ndcY * halfH, -depth);
}

/**
 * Extracts head orientation from MediaPipe's 4x4 column-major facial
 * transformation matrix. Mirrors yaw & roll cleanly when selfie mirroring is on
 * while keeping pitch invariant.
 */
function extractRotationFromMatrix(
  matrixData: ArrayLike<number>,
  mirrored: boolean,
  outQuat: THREE.Quaternion
): boolean {
  if (!matrixData || matrixData.length < 16) return false;
  for (let i = 0; i < 16; i += 1) {
    if (!Number.isFinite(matrixData[i])) return false;
  }

  _mat4.fromArray(matrixData as number[]);
  _mat4.decompose(_posVec, _tmpQuat, _scaleVec);

  if (mirrored) {
    // Conjugate rotation by S = diag(-1, 1, 1): yaw and roll invert; pitch stays unchanged.
    _euler.setFromQuaternion(_tmpQuat, 'YXZ');
    _euler.y = -_euler.y;
    _euler.z = -_euler.z;
    outQuat.setFromEuler(_euler);
  } else {
    outQuat.copy(_tmpQuat);
  }
  outQuat.normalize();
  return true;
}

/**
 * Landmark-based orthonormal head basis fallback when MediaPipe's facial
 * transformation matrix is unavailable. Uses mirrored, aspect-corrected points.
 */
function extractRotationFromLandmarks(
  landmarks: NormalizedLandmarkPoint[],
  videoWidth: number,
  videoHeight: number,
  mirrored: boolean,
  outQuat: THREE.Quaternion
): boolean {
  const lEyeRaw = landmarks[LANDMARK_INDICES.eyeLeftOuter];
  const rEyeRaw = landmarks[LANDMARK_INDICES.eyeRightOuter];
  const chinRaw = landmarks[LANDMARK_INDICES.chin];
  const bridgeRaw = landmarks[NOSE_BRIDGE_INDEX] ?? landmarks[LANDMARK_INDICES.glabella];
  if (!lEyeRaw || !rEyeRaw || !chinRaw || !bridgeRaw) return false;

  const toLocal = (lm: NormalizedLandmarkPoint, out: THREE.Vector3) => {
    const nx = mirrored ? 1 - lm.x : lm.x;
    out.set(
      (nx - 0.5) * videoWidth,
      -(lm.y - 0.5) * videoHeight,
      -lm.z * videoWidth
    );
  };

  toLocal(lEyeRaw, _leftEye);
  toLocal(rEyeRaw, _rightEye);
  toLocal(chinRaw, _chin);
  toLocal(bridgeRaw, _bridge);

  // Horizontal screen-right axis points between eyes (swap when mirrored).
  if (mirrored) {
    _xAxis.subVectors(_leftEye, _rightEye);
  } else {
    _xAxis.subVectors(_rightEye, _leftEye);
  }
  if (_xAxis.lengthSq() < 1e-6) return false;
  _xAxis.normalize();

  // Up axis points from chin toward nose bridge, Gram-Schmidt orthogonalized.
  _yAxis.subVectors(_bridge, _chin);
  if (_yAxis.lengthSq() < 1e-6) return false;
  _yAxis.normalize();

  _zAxis.crossVectors(_xAxis, _yAxis);
  if (_zAxis.lengthSq() < 1e-6) return false;
  _zAxis.normalize();
  _yAxis.crossVectors(_zAxis, _xAxis).normalize();

  // Ensure +Z always faces outward toward the viewer camera.
  if (_zAxis.z < 0) {
    _zAxis.negate();
    _xAxis.negate();
  }

  _basisMat.makeBasis(_xAxis, _yAxis, _zAxis);
  outQuat.setFromRotationMatrix(_basisMat).normalize();
  return true;
}

/**
 * Estimates target eyewear pose in Three.js world coordinates from MediaPipe
 * landmarks (and optional 4x4 facial transformation matrix) accounting for
 * object-cover cropping and selfie mirroring.
 */
export function computeEyewearPose(
  landmarks: NormalizedLandmarkPoint[],
  matrixData: ArrayLike<number> | null | undefined,
  params: CoverViewportParams
): EyewearPoseFrame | null {
  if (!landmarks || landmarks.length < 468) return null;
  const { videoWidth, videoHeight, viewWidth, viewHeight, cameraFovDeg, mirrored } = params;
  if (videoWidth <= 0 || videoHeight <= 0 || viewWidth <= 0 || viewHeight <= 0) return null;

  const bridgeLm = landmarks[NOSE_BRIDGE_INDEX] ?? landmarks[LANDMARK_INDICES.glabella];
  const cheekLLm = landmarks[LANDMARK_INDICES.cheekLeft];
  const cheekRLm = landmarks[LANDMARK_INDICES.cheekRight];
  const eyeLLm = landmarks[LANDMARK_INDICES.eyeLeftOuter];
  const eyeRLm = landmarks[LANDMARK_INDICES.eyeRightOuter];
  if (!bridgeLm || !cheekLLm || !cheekRLm || !eyeLLm || !eyeRLm) return null;

  const planeDepth = params.planeDepth ?? DEFAULT_TRYON_PLANE_DEPTH;

  const quat = new THREE.Quaternion();
  let source: 'matrix' | 'landmarks' = 'landmarks';
  if (matrixData && extractRotationFromMatrix(matrixData, mirrored, quat)) {
    source = 'matrix';
  } else if (!extractRotationFromLandmarks(landmarks, videoWidth, videoHeight, mirrored, quat)) {
    return null;
  }

  // Project nose bridge accurately onto the camera overlay plane.
  const bridgePx = projectLandmarkToViewPx(
    bridgeLm,
    videoWidth,
    videoHeight,
    viewWidth,
    viewHeight,
    mirrored
  );
  const position = viewPxToWorld(
    bridgePx.x,
    bridgePx.y,
    viewWidth,
    viewHeight,
    cameraFovDeg,
    planeDepth,
    new THREE.Vector3()
  );

  // Measure apparent face width in screen pixels with gentle yaw foreshortening correction.
  const cheekLPx = projectLandmarkToViewPx(cheekLLm, videoWidth, videoHeight, viewWidth, viewHeight, mirrored);
  const cheekRPx = projectLandmarkToViewPx(cheekRLm, videoWidth, videoHeight, viewWidth, viewHeight, mirrored);
  const eyeLPx = projectLandmarkToViewPx(eyeLLm, videoWidth, videoHeight, viewWidth, viewHeight, mirrored);
  const eyeRPx = projectLandmarkToViewPx(eyeRLm, videoWidth, videoHeight, viewWidth, viewHeight, mirrored);

  const cheekSpanPx = Math.hypot(cheekRPx.x - cheekLPx.x, cheekRPx.y - cheekLPx.y);
  const eyeSpanPx = Math.hypot(eyeRPx.x - eyeLPx.x, eyeRPx.y - eyeLPx.y);
  if (cheekSpanPx < 12 && eyeSpanPx < 8) return null;

  _euler.setFromQuaternion(quat, 'YXZ');
  const cosYaw = Math.max(0.58, Math.abs(Math.cos(_euler.y)));

  const fromCheeks = cheekSpanPx * FRAME_WIDTH_FROM_CHEEKS;
  const fromEyes = eyeSpanPx * FRAME_WIDTH_FROM_EYES;
  const blendedSpanPx = (fromCheeks * 0.62 + fromEyes * 0.38) / cosYaw;

  const worldUnitsPerPx =
    (2 * Math.tan(THREE.MathUtils.degToRad(cameraFovDeg) * 0.5) * planeDepth) /
    Math.max(1, viewHeight);
  const targetWorldWidth = blendedSpanPx * worldUnitsPerPx;
  const scale = THREE.MathUtils.clamp(
    targetWorldWidth / NORMALIZED_EYEWEAR_MAX_DIM,
    0.05,
    4.5
  );

  return { position, quaternion: quat, scale, source };
}

/**
 * Returns true if the newly applied head transform differs noticeably from the
 * last rendered transform, allowing dirty-flag WebGL loops to skip idle frames.
 */
export function hasPoseChangedSignificantly(
  pos: THREE.Vector3,
  quat: THREE.Quaternion,
  scale: number,
  prevPos: THREE.Vector3,
  prevQuat: THREE.Quaternion,
  prevScale: number
): boolean {
  if (pos.distanceToSquared(prevPos) > 2.5e-7) return true;
  if (quat.angleTo(prevQuat) > 0.0008) return true;
  if (Math.abs(scale - prevScale) > 0.0005 * Math.max(0.25, prevScale)) return true;
  return false;
}

/**
 * Adaptive exponential smoother tuned for real-time eyewear tracking:
 * resists micro-jitter when the visitor holds still while responding rapidly
 * during head turns, nods, or distance shifts. Automatically resets if the
 * frame timestamp goes backward or pauses longer than maxGapMs so stale poses
 * never fly across the viewport after tab switches or removals.
 */
export class EyewearPoseSmoother {
  private hasState = false;
  private position = new THREE.Vector3();
  private quaternion = new THREE.Quaternion();
  private scale = 1;
  private lastTimestampMs = 0;
  private readonly maxGapMs: number;

  constructor(maxGapMs: number = DEFAULT_POSE_SMOOTHER_MAX_GAP_MS) {
    this.maxGapMs = maxGapMs;
  }

  isInitialized(): boolean {
    return this.hasState;
  }

  reset(): void {
    this.hasState = false;
    this.lastTimestampMs = 0;
  }

  update(target: EyewearPoseFrame, timestampMs: number): EyewearPoseFrame {
    const gapMs = timestampMs - this.lastTimestampMs;
    const isStaleGap = this.hasState && (gapMs < 0 || gapMs > this.maxGapMs);

    if (!this.hasState || isStaleGap) {
      this.position.copy(target.position);
      this.quaternion.copy(target.quaternion);
      this.scale = target.scale;
      this.lastTimestampMs = timestampMs;
      this.hasState = true;
      return {
        position: this.position.clone(),
        quaternion: this.quaternion.clone(),
        scale: this.scale,
        source: target.source,
      };
    }

    const dtSec = THREE.MathUtils.clamp(gapMs / 1000, 0.004, 0.12);
    this.lastTimestampMs = timestampMs;

    // Velocity-adaptive cutoff frequencies (Hz) keep stillness rock-steady and turns snappy.
    const posDelta = this.position.distanceTo(target.position);
    const posCutoff = THREE.MathUtils.clamp(5.5 + posDelta * 42, 5.5, 22);
    const posAlpha = 1 - Math.exp(-posCutoff * dtSec);

    const rotAngle = this.quaternion.angleTo(target.quaternion);
    const rotCutoff = THREE.MathUtils.clamp(6.0 + rotAngle * 28, 6.0, 24);
    const rotAlpha = 1 - Math.exp(-rotCutoff * dtSec);

    const scaleDelta = Math.abs(target.scale - this.scale) / Math.max(0.1, this.scale);
    const scaleCutoff = THREE.MathUtils.clamp(4.5 + scaleDelta * 36, 4.5, 18);
    const scaleAlpha = 1 - Math.exp(-scaleCutoff * dtSec);

    this.position.lerp(target.position, posAlpha);
    this.quaternion.slerp(target.quaternion, rotAlpha).normalize();
    this.scale = THREE.MathUtils.lerp(this.scale, target.scale, scaleAlpha);

    return {
      position: this.position.clone(),
      quaternion: this.quaternion.clone(),
      scale: this.scale,
      source: target.source,
    };
  }
}
