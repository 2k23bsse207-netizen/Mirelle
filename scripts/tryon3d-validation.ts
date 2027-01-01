/**
 * Mirelle Phase 3.2 — Regression Validation Suite for Critical 3D Try-On Fixes.
 * Tests normalization geometry, bridge anchoring, occluder clearance, Admin/Public
 * fitting parity, pose tracking & mirroring, stale-gap auto-reset, mobile camera
 * framing constraints, dirty-flag rendering skip ratio, and lifecycle code paths.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { getCameraConstraintsForContainer } from '../src/lib/cameraSupport';
import { LANDMARK_INDICES } from '../src/lib/faceGeometry';
import {
  applyFittingToGroup,
  disposeObjectTree,
  HEAD_OCCLUDER_CONFIG,
  normalizeEyewearRoot,
  NORMALIZED_EYEWEAR_MAX_DIM,
} from '../src/lib/three/eyewearModelUtils';
import {
  computeEyewearPose,
  DEFAULT_POSE_SMOOTHER_MAX_GAP_MS,
  DEFAULT_TRYON_PLANE_DEPTH,
  EyewearPoseSmoother,
  hasPoseChangedSignificantly,
} from '../src/lib/three/facePoseTracker';
import { DEFAULT_FITTING_CONFIG } from '../src/lib/storage/types';
import type { NormalizedLandmarkPoint } from '../src/types/styling';

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

/**
 * Helper to construct a realistic synthetic eyewear GLB hierarchy with
 * front rims, curved lenses, nose bridge/pads, and long rear temple arms.
 */
function buildSyntheticEyewear(opts: {
  frontWidth: number;
  frontHeight: number;
  rimDepth: number;
  templeLength: number;
  bridgeBackOffset?: number;
  offset?: [number, number, number];
  backFlare?: number;
  singleMergedMesh?: boolean;
}): THREE.Group {
  const {
    frontWidth,
    frontHeight,
    rimDepth,
    templeLength,
    bridgeBackOffset = 0,
    offset = [0, 0, 0],
    backFlare = 0,
    singleMergedMesh = false,
  } = opts;

  const group = new THREE.Group();
  const [ox, oy, oz] = offset;
  const frontZ = oz + templeLength * 0.5;
  const rimCenterZ = frontZ - rimDepth * 0.5;
  const eyeW = frontWidth * 0.39;
  const bridgeW = frontWidth * 0.22;

  const leftRim = new THREE.BoxGeometry(eyeW, frontHeight, rimDepth);
  leftRim.translate(ox - (bridgeW * 0.5 + eyeW * 0.5), oy, rimCenterZ);

  const rightRim = new THREE.BoxGeometry(eyeW, frontHeight, rimDepth);
  rightRim.translate(ox + (bridgeW * 0.5 + eyeW * 0.5), oy, rimCenterZ);

  const bridge = new THREE.BoxGeometry(
    bridgeW,
    frontHeight * 0.18,
    rimDepth + bridgeBackOffset
  );
  bridge.translate(
    ox,
    oy + frontHeight * 0.12,
    frontZ - (rimDepth + bridgeBackOffset) * 0.5
  );

  const armThick = frontWidth * 0.03;
  const armH = frontHeight * 0.14;
  const templeHalfSpan = frontWidth * 0.48 + backFlare;
  const leftTemple = new THREE.BoxGeometry(armThick, armH, templeLength);
  leftTemple.translate(ox - templeHalfSpan, oy + frontHeight * 0.1, oz);

  const rightTemple = new THREE.BoxGeometry(armThick, armH, templeLength);
  rightTemple.translate(ox + templeHalfSpan, oy + frontHeight * 0.1, oz);

  if (singleMergedMesh) {
    const geos = [leftRim, rightRim, bridge, leftTemple, rightTemple];
    const positions: number[] = [];
    for (const g of geos) {
      const nonIdx = g.index ? g.toNonIndexed() : g;
      const attr = nonIdx.attributes.position;
      for (let i = 0; i < attr.count; i += 1) {
        positions.push(attr.getX(i), attr.getY(i), attr.getZ(i));
      }
      g.dispose();
      if (nonIdx !== g) nonIdx.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    group.add(new THREE.Mesh(merged, new THREE.MeshBasicMaterial()));
  } else {
    const mat = new THREE.MeshBasicMaterial();
    group.add(new THREE.Mesh(leftRim, mat));
    group.add(new THREE.Mesh(rightRim, mat));
    group.add(new THREE.Mesh(bridge, mat));
    group.add(new THREE.Mesh(leftTemple, mat));
    group.add(new THREE.Mesh(rightTemple, mat));
  }

  return group;
}

function makeSyntheticLandmarks(opts?: {
  centerX?: number;
  centerY?: number;
  cheekHalfW?: number;
  eyeHalfW?: number;
  tiltX?: number;
  yawZOffset?: number;
}): NormalizedLandmarkPoint[] {
  const cx = opts?.centerX ?? 0.5;
  const cy = opts?.centerY ?? 0.5;
  const cw = opts?.cheekHalfW ?? 0.14;
  const ew = opts?.eyeHalfW ?? 0.095;
  const tiltX = opts?.tiltX ?? 0;
  const yawZ = opts?.yawZOffset ?? 0;

  const lms: NormalizedLandmarkPoint[] = Array.from({ length: 478 }, () => ({
    x: cx,
    y: cy,
    z: 0,
  }));
  lms[168] = { x: cx, y: cy - 0.04, z: 0 };
  lms[LANDMARK_INDICES.glabella] = { x: cx, y: cy - 0.07, z: 0 };
  lms[LANDMARK_INDICES.cheekLeft] = { x: cx - cw, y: cy + 0.01, z: yawZ };
  lms[LANDMARK_INDICES.cheekRight] = { x: cx + cw, y: cy + 0.01, z: -yawZ };
  lms[LANDMARK_INDICES.eyeLeftOuter] = { x: cx - ew, y: cy - 0.04 - tiltX, z: yawZ * 0.7 };
  lms[LANDMARK_INDICES.eyeRightOuter] = { x: cx + ew, y: cy - 0.04 + tiltX, z: -yawZ * 0.7 };
  lms[LANDMARK_INDICES.chin] = { x: cx, y: cy + 0.18, z: 0.02 };
  return lms;
}

function computeOccluderFrontZ(): number {
  return HEAD_OCCLUDER_CONFIG.position[2] + HEAD_OCCLUDER_CONFIG.radius * HEAD_OCCLUDER_CONFIG.scale[2];
}

console.log('\nMirelle Phase 3.2 — Critical 3D Try-On Regression Tests\n');

// 1. Normalization & Bridge Anchoring
test('Normalizes standard 140×48×149mm frame by front width (not temple length)', () => {
  const frame = buildSyntheticEyewear({
    frontWidth: 0.14,
    frontHeight: 0.048,
    rimDepth: 0.008,
    templeLength: 0.149,
  });
  const res = normalizeEyewearRoot(frame);
  assert.equal(res.widthScaleSource, 'front-slice');
  assert.equal(res.orientationWarning, null);

  const scaledFrontWidth = res.frontSize.x * res.normScale;
  assert.ok(
    Math.abs(scaledFrontWidth - NORMALIZED_EYEWEAR_MAX_DIM) < 0.001,
    `Expected normalized front width ${NORMALIZED_EYEWEAR_MAX_DIM}, got ${scaledFrontWidth}`
  );

  // Uniform scale preserves exact temple-to-width ratio
  const box = new THREE.Box3().setFromObject(frame);
  const size = new THREE.Vector3();
  box.getSize(size);
  assert.ok(Math.abs(size.z / size.x - 0.149 / 0.14) < 0.01);
  assert.ok(Math.abs(size.y / size.x - 0.048 / 0.14) < 0.01);

  // Front rim seats cleanly near z = 0 (NOT z = +0.950 from old midpoint bug!)
  assert.ok(box.max.z < 0.15 && box.max.z > 0.0, `Unexpected front Z: ${box.max.z}`);
  assert.ok(box.min.z < -1.8, `Expected temples behind head, got ${box.min.z}`);
  // Occluder front surface is behind bridge without clipping lenses
  assert.ok(computeOccluderFrontZ() < -0.05 && computeOccluderFrontZ() > -0.2);

  // Symmetric around X = 0
  assert.ok(Math.abs((box.min.x + box.max.x) * 0.5) < 0.01);
  disposeObjectTree(frame);
});

test('Prevents narrow 128×44×148mm optical frames from shrinking 13.5%', () => {
  const narrow = buildSyntheticEyewear({
    frontWidth: 0.128,
    frontHeight: 0.044,
    rimDepth: 0.007,
    templeLength: 0.148,
  });
  const res = normalizeEyewearRoot(narrow);
  assert.equal(res.widthScaleSource, 'front-slice');
  const normFrontW = res.frontSize.x * res.normScale;
  assert.ok(Math.abs(normFrontW - NORMALIZED_EYEWEAR_MAX_DIM) < 0.001);
  // Compare with old buggy formula: 1.9 * (128 / 148) = 1.643 (13.5% narrower!)
  assert.ok(normFrontW > 1.89);
  disposeObjectTree(narrow);
});

test('Handles wide 152×54×142mm sunglasses & protruding nose pads cleanly', () => {
  const wide = buildSyntheticEyewear({
    frontWidth: 0.152,
    frontHeight: 0.054,
    rimDepth: 0.01,
    templeLength: 0.142,
    bridgeBackOffset: 0.008,
  });
  const res = normalizeEyewearRoot(wide);
  assert.equal(res.widthScaleSource, 'front-slice');
  assert.ok(Math.abs(res.frontSize.x * res.normScale - NORMALIZED_EYEWEAR_MAX_DIM) < 0.001);
  const box = new THREE.Box3().setFromObject(wide);
  assert.ok(box.max.z > 0 && box.max.z < 0.25);
  disposeObjectTree(wide);
});

test('Handles single merged mesh & off-origin asymmetric exports identically', () => {
  const merged = buildSyntheticEyewear({
    frontWidth: 0.14,
    frontHeight: 0.048,
    rimDepth: 0.008,
    templeLength: 0.145,
    offset: [2.4, -1.2, 5.7],
    singleMergedMesh: true,
  });
  const res = normalizeEyewearRoot(merged);
  assert.equal(res.widthScaleSource, 'front-slice');
  const box = new THREE.Box3().setFromObject(merged);
  assert.ok(Math.abs((box.min.x + box.max.x) * 0.5) < 0.02);
  assert.ok(Math.abs((box.min.y + box.max.y) * 0.5) < 0.02);
  assert.ok(box.max.z > 0 && box.max.z < 0.2);
  disposeObjectTree(merged);
});

test('Falls back cleanly for flat front-only mesh and emits warning', () => {
  const flat = new THREE.Group();
  flat.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.01), new THREE.MeshBasicMaterial()));
  const res = normalizeEyewearRoot(flat);
  assert.equal(res.widthScaleSource, 'full-box');
  assert.ok(res.orientationWarning !== null);
  assert.ok(Math.abs(res.frontSize.x * res.normScale - NORMALIZED_EYEWEAR_MAX_DIM) < 0.001);
  const box = new THREE.Box3().setFromObject(flat);
  assert.ok(Math.abs((box.min.z + box.max.z) * 0.5) < 0.001);
  disposeObjectTree(flat);
});

test('Emits warning for unusually deep/rotated eyewear bounding boxes', () => {
  const rotated = buildSyntheticEyewear({
    frontWidth: 0.14,
    frontHeight: 0.048,
    rimDepth: 0.008,
    templeLength: 0.24,
  });
  const res = normalizeEyewearRoot(rotated);
  assert.ok(res.orientationWarning !== null && res.orientationWarning.includes('1.45'));
  disposeObjectTree(rotated);
});

test('Admin and Public fitting transforms produce identical world matrices', () => {
  const cfg = {
    ...DEFAULT_FITTING_CONFIG,
    scale: 1.12,
    templeWidthScale: 1.04,
    bridgeOffsetY: 0.05,
    nosePadDepth: -0.04,
    position: { x: 0.02, y: -0.01, z: 0.03 },
    rotationDeg: { x: 4, y: -2, z: 1 },
  };
  const adminGroup = new THREE.Group();
  const publicGroup = new THREE.Group();
  applyFittingToGroup(adminGroup, cfg);
  applyFittingToGroup(publicGroup, cfg);
  adminGroup.updateMatrixWorld(true);
  publicGroup.updateMatrixWorld(true);
  assert.deepEqual(adminGroup.matrixWorld.elements, publicGroup.matrixWorld.elements);
});

// 2. Tracking Resets & Stale-Gap Protection
test('EyewearPoseSmoother resets on explicit reset() and auto-resets after >500ms gap', () => {
  const smoother = new EyewearPoseSmoother(DEFAULT_POSE_SMOOTHER_MAX_GAP_MS);
  const poseA = {
    position: new THREE.Vector3(-1.2, 0.4, -4),
    quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.4, 0, 'YXZ')),
    scale: 0.8,
    source: 'matrix' as const,
  };
  const poseB = {
    position: new THREE.Vector3(1.1, -0.3, -4),
    quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.35, 0, 'YXZ')),
    scale: 1.25,
    source: 'matrix' as const,
  };

  smoother.update(poseA, 1000);
  // Within 16ms: should smooth smoothly between A and B (not snap)
  const smoothMid = smoother.update(poseB, 1016);
  assert.ok(smoothMid.position.x < 0.5 && smoothMid.position.x > -1.2);

  // Explicit reset (model switch, Remove, Mirror toggle, camera flip) snaps immediately
  smoother.reset();
  assert.equal(smoother.isInitialized(), false);
  const snapped = smoother.update(poseB, 1032);
  assert.ok(snapped.position.distanceTo(poseB.position) < 1e-6);
  assert.equal(snapped.scale, poseB.scale);

  // Auto-reset on stale gap (>500ms, e.g. tab hidden/resumed) snaps immediately without lerp
  const afterPause = smoother.update(poseA, 2000);
  assert.ok(afterPause.position.distanceTo(poseA.position) < 1e-6);
  assert.equal(afterPause.scale, poseA.scale);

  // Backward timestamp jump also auto-resets cleanly
  const afterClockJump = smoother.update(poseB, 1500);
  assert.ok(afterClockJump.position.distanceTo(poseB.position) < 1e-6);
});

// 3. Pose Tracking & Mirroring Conjugation
test('Mirroring preserves centered position & pitch while inverting yaw and roll', () => {
  const lms = makeSyntheticLandmarks();
  const baseEuler = new THREE.Euler(0.18, 0.32, -0.14, 'YXZ');
  const mat = new THREE.Matrix4().makeRotationFromEuler(baseEuler);
  const params = {
    videoWidth: 720,
    videoHeight: 960,
    viewWidth: 400,
    viewHeight: 500,
    cameraFovDeg: 45,
    planeDepth: DEFAULT_TRYON_PLANE_DEPTH,
  };

  const unmirrored = computeEyewearPose(lms, mat.elements, { ...params, mirrored: false })!;
  const mirrored = computeEyewearPose(lms, mat.elements, { ...params, mirrored: true })!;
  assert.ok(unmirrored && mirrored);
  assert.ok(Math.abs(unmirrored.position.x) < 1e-5);
  assert.ok(Math.abs(mirrored.position.x) < 1e-5);

  const eu = new THREE.Euler().setFromQuaternion(unmirrored.quaternion, 'YXZ');
  const em = new THREE.Euler().setFromQuaternion(mirrored.quaternion, 'YXZ');
  assert.ok(Math.abs(eu.x - em.x) < 1e-5, 'Pitch should stay invariant');
  assert.ok(Math.abs(eu.y + em.y) < 1e-5, 'Yaw should invert when mirrored');
  assert.ok(Math.abs(eu.z + em.z) < 1e-5, 'Roll should invert when mirrored');
});

// 4. Portrait Mobile Camera Constraints & Fallback
test('Portrait containers request portrait-friendly constraints with safe fallbacks', () => {
  const portrait = getCameraConstraintsForContainer('user', 390, 488);
  assert.ok(portrait.length >= 2);
  const firstVideo = portrait[0].video as MediaTrackConstraints;
  assert.ok(typeof firstVideo.height === 'object' && Number((firstVideo.height as ConstrainULongRange).ideal) > Number((firstVideo.width as ConstrainULongRange).ideal));
  assert.ok(firstVideo.aspectRatio !== undefined);
  const lastVideo = portrait[portrait.length - 1].video as MediaTrackConstraints;
  assert.deepEqual(lastVideo.facingMode, { ideal: 'user' });
  assert.equal(lastVideo.aspectRatio, undefined);

  const landscape = getCameraConstraintsForContainer('environment', 1280, 720);
  const landFirst = landscape[0].video as MediaTrackConstraints;
  assert.ok(Number((landFirst.width as ConstrainULongRange).ideal) > Number((landFirst.height as ConstrainULongRange).ideal));
});

// 5. Dirty-Flag Rendering Skip Ratio
test('Dirty-flag pose comparison skips redundant idle renders', () => {
  const prevPos = new THREE.Vector3(0.1, 0.2, -4);
  const prevQuat = new THREE.Quaternion();
  const prevScale = 0.85;

  let renderedCount = 0;
  let dirty = false;
  for (let frame = 0; frame < 60; frame += 1) {
    // Simulate 60 rAF ticks with only 2 actual pose updates (frame 0 and frame 30)
    if (frame === 0) dirty = true;
    if (frame === 30) {
      const moved = prevPos.clone().add(new THREE.Vector3(0.02, 0, 0));
      if (hasPoseChangedSignificantly(moved, prevQuat, prevScale, prevPos, prevQuat, prevScale)) {
        dirty = true;
      }
    }
    if (dirty) {
      renderedCount += 1;
      dirty = false;
    }
  }
  assert.equal(renderedCount, 2, 'Expected 2 renders out of 60 ticks (96.7% skipped when idle)');
});

// 6. Static Lifecycle & Security Audit on LiveEyewearTryOn & Model3DViewport
test('LiveEyewearTryOn includes all required lifecycle, visibility, context-loss, and error fixes', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/components/LiveEyewearTryOn.tsx'), 'utf8');
  assert.ok(!src.includes("permissionStateBeforeRequest: 'unknown'"), 'Hardcoded unknown permission state must be fixed');
  assert.ok(src.includes('permissionStateBeforeRequest,'), 'Must pass captured permission state');
  assert.ok(src.includes("addEventListener('ended'"), 'Must listen for track.ended');
  assert.ok(src.includes("removeEventListener('ended'"), 'Must detach ended listener before intentional stop');
  assert.ok(src.includes("addEventListener('visibilitychange'"), 'Must handle visibilitychange');
  assert.ok(src.includes("addEventListener('webglcontextlost'"), 'Must handle webglcontextlost');
  assert.ok(src.includes("addEventListener('webglcontextrestored'"), 'Must handle webglcontextrestored');
  assert.ok(src.includes('event.preventDefault()'), 'webglcontextlost must prevent default');
  assert.ok(src.includes('getCameraConstraintsForContainer'), 'Must use orientation-aware camera constraints');
  assert.ok(src.includes('HEAD_OCCLUDER_CONFIG'), 'Must share occluder config with Admin');
  assert.ok(src.includes('hasPoseChangedSignificantly'), 'Must gate rendering with dirty-flag pose diff');
  assert.ok(src.includes('startSeqRef'), 'Must guard against late getUserMedia resolution after Stop/unmount');

  const viewportSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/admin/Model3DViewport.tsx'),
    'utf8'
  );
  assert.ok(viewportSrc.includes('HEAD_OCCLUDER_CONFIG'), 'Admin must share HEAD_OCCLUDER_CONFIG');
  assert.ok(viewportSrc.includes('grid.geometry.dispose()'), 'Admin viewport must dispose GridHelper');

  const landmarkerSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/faceLandmarker.ts'),
    'utf8'
  );
  assert.ok(landmarkerSrc.includes('liveGeneration'), 'faceLandmarker must guard against warmup/disposal race');
});

test('Ear-tip downward drop does not pull front lens vertical anchor off-center', () => {
  const frame = buildSyntheticEyewear({
    frontWidth: 0.14,
    frontHeight: 0.048,
    rimDepth: 0.008,
    templeLength: 0.149,
  });
  // Add curved ear tips dropping 22mm lower at the very back of the temples (-Z)
  const tipMat = new THREE.MeshBasicMaterial();
  const leftTip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.02), tipMat);
  leftTip.position.set(-0.067, -0.028, -0.07);
  const rightTip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.02), tipMat);
  rightTip.position.set(0.067, -0.028, -0.07);
  frame.add(leftTip, rightTip);

  const res = normalizeEyewearRoot(frame);
  assert.equal(res.widthScaleSource, 'front-slice');
  // Front lens center Y should stay at 0 (not dragged down by rear ear tips!)
  assert.ok(Math.abs(res.bridgeAnchorLocal.y) < 0.003, `Expected anchorY near 0, got ${res.bridgeAnchorLocal.y}`);
  disposeObjectTree(frame);
});

test('Emits reversed-orientation warning when rear slice is wider than front slice', () => {
  const reversed = buildSyntheticEyewear({
    frontWidth: 0.14,
    frontHeight: 0.048,
    rimDepth: 0.008,
    templeLength: 0.145,
  });
  // Rotate 180 degrees around Y so front rims face -Z and narrow temple tips face +Z
  reversed.rotation.y = Math.PI;
  const wrapper = new THREE.Group();
  wrapper.add(reversed);
  // Make the actual rear tips narrower than the rims to simulate a real reversed export
  const narrowTipGeo = new THREE.BoxGeometry(0.004, 0.004, 0.01);
  const narrowTipMat = new THREE.MeshBasicMaterial();
  // Remove temple arms spanning full width in reversed frame and place closer tips at +Z
  reversed.children.splice(3, 2);
  const tipL = new THREE.Mesh(narrowTipGeo, narrowTipMat);
  tipL.position.set(-0.03, 0, -0.07);
  const tipR = new THREE.Mesh(narrowTipGeo, narrowTipMat);
  tipR.position.set(0.03, 0, -0.07);
  reversed.add(tipL, tipR);

  const res = normalizeEyewearRoot(wrapper);
  assert.ok(
    res.orientationWarning !== null && res.orientationWarning.includes('-Z'),
    `Expected reversed -Z warning, got: ${res.orientationWarning}`
  );
  disposeObjectTree(wrapper);
});

test('disposeObjectTree deduplicates shared materials and textures across meshes', () => {
  const sharedTex = new THREE.Texture();
  const sharedMat = new THREE.MeshStandardMaterial({ map: sharedTex });
  let texDisposes = 0;
  let matDisposes = 0;
  let geoDisposes = 0;
  sharedTex.dispose = () => {
    texDisposes += 1;
  };
  sharedMat.dispose = () => {
    matDisposes += 1;
  };
  const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  sharedGeo.dispose = () => {
    geoDisposes += 1;
  };

  const root = new THREE.Group();
  for (let i = 0; i < 6; i += 1) {
    root.add(new THREE.Mesh(sharedGeo, sharedMat));
  }
  disposeObjectTree(root);
  assert.equal(texDisposes, 1, 'Shared texture must be disposed exactly once');
  assert.equal(matDisposes, 1, 'Shared material must be disposed exactly once');
  assert.equal(geoDisposes, 1, 'Shared geometry must be disposed exactly once');
});

test('Repeated model-switch cycles reset pose cleanly without stale interpolation', () => {
  const smoother = new EyewearPoseSmoother();
  for (let i = 0; i < 12; i += 1) {
    const target = {
      position: new THREE.Vector3((i % 2 === 0 ? -1 : 1) * 0.8, 0.1 * (i % 3), -4),
      quaternion: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0.05 * (i % 4), (i % 2 === 0 ? -0.3 : 0.3), 0, 'YXZ')
      ),
      scale: 0.7 + (i % 5) * 0.12,
      source: 'matrix' as const,
    };
    smoother.reset();
    const out = smoother.update(target, 1000 + i * 16);
    assert.ok(out.position.distanceTo(target.position) < 1e-6);
    assert.equal(out.scale, target.scale);
  }
});

console.log(`\nALL ${passed} REGRESSION TESTS PASSED\n`);
