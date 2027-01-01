import * as THREE from 'three';
import type {
  MaterialFinishPreset,
  ModelFittingConfig,
  ModelMaterialConfig,
  PublicApprovedModelDTO,
} from '@/lib/storage/types';

export interface OriginalMaterialProps {
  color: THREE.Color;
  metalness: number;
  roughness: number;
  opacity: number;
  transparent: boolean;
  isLensCandidate: boolean;
}

export const NORMALIZED_EYEWEAR_MAX_DIM = 1.9;

/**
 * Shared depth-only head occluder dimensions (normalized eyewear space,
 * bridge anchored at origin). Both Public Live Try-On and Admin 3D Studio
 * reference these exact values so temple clearance matches 1:1.
 */
export const HEAD_OCCLUDER_CONFIG = {
  radius: 0.92,
  widthSegments: 24,
  heightSegments: 18,
  scale: [0.96, 1.24, 1.02] as const,
  position: [0, -0.05, -1.04] as const,
} as const;

export interface EyewearNormalizationResult {
  rawSize: THREE.Vector3;
  frontSize: THREE.Vector3;
  normScale: number;
  bridgeAnchorLocal: THREE.Vector3;
  widthScaleSource: 'front-slice' | 'full-box';
  orientationWarning: string | null;
}

const SAFE_MEDIA_URL_REGEX = /^\/api\/catalog\/media\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const VALID_FINISH_PRESETS = new Set<MaterialFinishPreset>([
  'original',
  'matte-acetate',
  'gloss-acetate',
  'brushed-metal',
  'translucent-acetate',
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface ValidatedApprovedModel {
  versionId: string;
  versionLabel: string;
  url: string;
  sizeBytes: number;
  fittingConfig: ModelFittingConfig;
  materialConfig: ModelMaterialConfig;
  approvedAt: string;
}

/**
 * Validates public approved 3D model metadata before passing it to Three.js.
 * Never guesses missing fitting configurations and strictly restricts URLs to
 * Mirelle's controlled public media delivery route.
 */
export function validatePublicApprovedModel(
  raw: PublicApprovedModelDTO | null | undefined
): ValidatedApprovedModel | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.url !== 'string' || !SAFE_MEDIA_URL_REGEX.test(raw.url)) return null;
  if (typeof raw.versionId !== 'string' || !raw.versionId.trim()) return null;

  const fc = raw.fittingConfig;
  if (!fc || typeof fc !== 'object') return null;
  if (!isFiniteNumber(fc.scale) || fc.scale <= 0) return null;
  if (
    !fc.position ||
    !isFiniteNumber(fc.position.x) ||
    !isFiniteNumber(fc.position.y) ||
    !isFiniteNumber(fc.position.z)
  ) {
    return null;
  }
  if (
    !fc.rotationDeg ||
    !isFiniteNumber(fc.rotationDeg.x) ||
    !isFiniteNumber(fc.rotationDeg.y) ||
    !isFiniteNumber(fc.rotationDeg.z)
  ) {
    return null;
  }
  if (
    !isFiniteNumber(fc.bridgeOffsetY) ||
    !isFiniteNumber(fc.templeWidthScale) ||
    !isFiniteNumber(fc.nosePadDepth)
  ) {
    return null;
  }

  const mc = raw.materialConfig;
  const finishPreset: MaterialFinishPreset =
    mc && VALID_FINISH_PRESETS.has(mc.finishPreset) ? mc.finishPreset : 'original';

  const sanitizedFitting: ModelFittingConfig = {
    scale: clamp(fc.scale, 0.1, 5),
    position: {
      x: clamp(fc.position.x, -5, 5),
      y: clamp(fc.position.y, -5, 5),
      z: clamp(fc.position.z, -5, 5),
    },
    rotationDeg: {
      x: clamp(fc.rotationDeg.x, -180, 180),
      y: clamp(fc.rotationDeg.y, -180, 180),
      z: clamp(fc.rotationDeg.z, -180, 180),
    },
    bridgeOffsetY: clamp(fc.bridgeOffsetY, -3, 3),
    templeWidthScale: clamp(fc.templeWidthScale, 0.5, 1.8),
    nosePadDepth: clamp(fc.nosePadDepth, -3, 3),
  };

  const sanitizedMaterial: ModelMaterialConfig = {
    overrideEnabled: Boolean(mc?.overrideEnabled),
    finishPreset,
    frameTintHex:
      mc?.frameTintHex && HEX_COLOR_REGEX.test(mc.frameTintHex) ? mc.frameTintHex : null,
    metalness: mc && isFiniteNumber(mc.metalness) ? clamp(mc.metalness, 0, 1) : 0.25,
    roughness: mc && isFiniteNumber(mc.roughness) ? clamp(mc.roughness, 0.04, 1) : 0.4,
    lensTintHex:
      mc?.lensTintHex && HEX_COLOR_REGEX.test(mc.lensTintHex) ? mc.lensTintHex : '#d8e4ec',
    lensOpacity: mc && isFiniteNumber(mc.lensOpacity) ? clamp(mc.lensOpacity, 0, 1) : 0.2,
  };

  return {
    versionId: raw.versionId,
    versionLabel: typeof raw.versionLabel === 'string' ? raw.versionLabel : 'Approved',
    url: raw.url,
    sizeBytes: isFiniteNumber(raw.sizeBytes) && raw.sizeBytes >= 0 ? raw.sizeBytes : 0,
    fittingConfig: sanitizedFitting,
    materialConfig: sanitizedMaterial,
    approvedAt: typeof raw.approvedAt === 'string' ? raw.approvedAt : '',
  };
}

/**
 * Helper to iterate world-space vertices of all meshes under `root` without
 * allocating arrays of Vector3 instances. High-poly assets are stride-sampled.
 */
function forEachSampledWorldVertex(
  root: THREE.Object3D,
  maxSamples: number,
  visitor: (x: number, y: number, z: number) => void
): number {
  let totalVertices = 0;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    const pos = mesh.isMesh ? mesh.geometry?.attributes?.position : undefined;
    if (pos) totalVertices += pos.count;
  });
  if (totalVertices === 0) return 0;

  const stride = Math.max(1, Math.ceil(totalVertices / maxSamples));
  const v = new THREE.Vector3();
  let seen = 0;
  let visited = 0;

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    const pos = mesh.isMesh ? mesh.geometry?.attributes?.position : undefined;
    if (!pos) return;
    const matrix = mesh.matrixWorld;
    for (let i = 0; i < pos.count; i += 1) {
      if (seen % stride === 0) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(matrix);
        if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
          visitor(v.x, v.y, v.z);
          visited += 1;
        }
      }
      seen += 1;
    }
  });

  return visited;
}

/**
 * Uniformly normalizes an eyewear GLB scene by its FRONT-FRAME WIDTH (excluding
 * long rear temple arms) and anchors its nose-bridge contact plane at z = 0.
 *
 * Preserves exact mesh proportions, symmetry, and temple geometry (uniform scale
 * only — no axis stretching or vertex mutation). Both the Admin 3D Studio and
 * Public Live Try-On call this exact function so saved fitting configurations
 * match 1:1.
 */
export function normalizeEyewearRoot(root: THREE.Object3D): EyewearNormalizationResult {
  root.position.set(0, 0, 0);
  root.scale.setScalar(1);
  root.updateMatrixWorld(true);

  const fullBox = new THREE.Box3().setFromObject(root);
  const rawSize = new THREE.Vector3();
  const fullCenter = new THREE.Vector3();

  if (fullBox.isEmpty()) {
    return {
      rawSize,
      frontSize: new THREE.Vector3(),
      normScale: 1,
      bridgeAnchorLocal: new THREE.Vector3(),
      widthScaleSource: 'full-box',
      orientationWarning: 'Model contains no renderable mesh geometry.',
    };
  }

  fullBox.getSize(rawSize);
  fullBox.getCenter(fullCenter);

  const hasDeepTemples = rawSize.z >= rawSize.x * 0.35 && rawSize.x > 0;
  // Isolate the front rim/lens slice (toward +Z) while excluding long rear temple arms.
  const frontSliceDepth = Math.min(
    rawSize.z * 0.28,
    Math.max(rawSize.y * 0.65, rawSize.x * 0.14)
  );
  const frontZThreshold = fullBox.max.z - frontSliceDepth;
  const backZThreshold = fullBox.min.z + frontSliceDepth;

  let frontCount = 0;
  let frontMinX = Infinity;
  let frontMaxX = -Infinity;
  let frontMinY = Infinity;
  let frontMaxY = -Infinity;
  let frontMinZ = Infinity;
  let frontMaxZ = -Infinity;

  let backCount = 0;
  let backMinX = Infinity;
  let backMaxX = -Infinity;

  // Tighter Z threshold for bridge seating so temple hinges never pull the anchor rearward.
  const bridgeZThreshold =
    fullBox.max.z - Math.min(rawSize.z * 0.16, Math.max(rawSize.x * 0.11, 1e-4));

  if (hasDeepTemples) {
    forEachSampledWorldVertex(root, 60000, (x, y, z) => {
      if (z >= frontZThreshold) {
        frontCount += 1;
        if (x < frontMinX) frontMinX = x;
        if (x > frontMaxX) frontMaxX = x;
        if (y < frontMinY) frontMinY = y;
        if (y > frontMaxY) frontMaxY = y;
        if (z < frontMinZ) frontMinZ = z;
        if (z > frontMaxZ) frontMaxZ = z;
      }
      if (z <= backZThreshold) {
        backCount += 1;
        if (x < backMinX) backMinX = x;
        if (x > backMaxX) backMaxX = x;
      }
    });
  }

  const frontSpanX = frontCount >= 4 ? frontMaxX - frontMinX : 0;
  const useFrontSlice =
    hasDeepTemples && frontCount >= 4 && frontSpanX >= rawSize.x * 0.55;

  const frontWidth = useFrontSlice ? frontSpanX : rawSize.x;
  const frontHeight = useFrontSlice ? frontMaxY - frontMinY : rawSize.y;
  const frontDepth = useFrontSlice ? frontMaxZ - frontMinZ : rawSize.z;
  const frontSize = new THREE.Vector3(frontWidth, frontHeight, frontDepth);

  const anchorX = useFrontSlice ? (frontMinX + frontMaxX) * 0.5 : fullCenter.x;
  const anchorY = useFrontSlice ? (frontMinY + frontMaxY) * 0.5 : fullCenter.y;

  // Estimate bridge contact plane along Z inside the central nose-bridge band.
  let anchorZ: number;
  if (hasDeepTemples) {
    const halfBridgeBand = Math.max(frontWidth * 0.18, 1e-4);
    let bridgeCount = 0;
    let bridgeMinZ = Infinity;
    let bridgeMaxZ = -Infinity;
    let bridgeSumZ = 0;

    forEachSampledWorldVertex(root, 60000, (x, _y, z) => {
      if (z >= bridgeZThreshold && Math.abs(x - anchorX) <= halfBridgeBand) {
        bridgeCount += 1;
        if (z < bridgeMinZ) bridgeMinZ = z;
        if (z > bridgeMaxZ) bridgeMaxZ = z;
        bridgeSumZ += z;
      }
    });

    if (bridgeCount >= 2 && Number.isFinite(bridgeMinZ) && Number.isFinite(bridgeMaxZ)) {
      // Blend centroid slightly toward the midpoint of the inner/outer bridge surface
      // so nose pads seat naturally near z = 0 without pulling lenses behind the occluder.
      const bridgeMeanZ = bridgeSumZ / bridgeCount;
      const bridgeMidZ = (bridgeMinZ + bridgeMaxZ) * 0.5;
      anchorZ = bridgeMeanZ * 0.5 + bridgeMidZ * 0.5;
    } else {
      // Fallback for sparse or hollow front boxes with no central bridge vertices.
      anchorZ = fullBox.max.z - Math.min(rawSize.z * 0.05, rawSize.x * 0.03);
    }
  } else {
    // Thin front-only asset: center cleanly on its own Z midpoint.
    anchorZ = fullCenter.z;
  }

  let orientationWarning: string | null = null;
  if (rawSize.z < rawSize.x * 0.15) {
    orientationWarning =
      'Model depth is very flat relative to width — verify temple arms are included and front faces +Z.';
  } else if (rawSize.z > rawSize.x * 1.45) {
    orientationWarning =
      'Model depth exceeds 1.45× width — check for rotated axes or stray background geometry.';
  } else if (
    hasDeepTemples &&
    backCount >= 8 &&
    frontCount >= 4 &&
    backMaxX - backMinX > frontSpanX * 1.18
  ) {
    orientationWarning =
      'Rear slice is noticeably wider than front slice — model may be exported facing -Z instead of +Z. Adjust Yaw Y by 180° if reversed.';
  }

  const normScale = NORMALIZED_EYEWEAR_MAX_DIM / Math.max(frontWidth, 0.001);
  const bridgeAnchorLocal = new THREE.Vector3(anchorX, anchorY, anchorZ);

  root.position.set(
    -bridgeAnchorLocal.x * normScale,
    -bridgeAnchorLocal.y * normScale,
    -bridgeAnchorLocal.z * normScale
  );
  root.scale.setScalar(normScale);
  root.updateMatrixWorld(true);

  return {
    rawSize,
    frontSize,
    normScale,
    bridgeAnchorLocal,
    widthScaleSource: useFrontSlice ? 'front-slice' : 'full-box',
    orientationWarning,
  };
}

/**
 * Applies saved admin fitting transform (scale, position, rotation, bridge,
 * temple width, nose pad depth) to a group wrapping the normalized GLB root.
 */
export function applyFittingToGroup(group: THREE.Group, cfg: ModelFittingConfig): void {
  const s = clamp(cfg.scale, 0.1, 5);
  const tw = clamp(cfg.templeWidthScale, 0.5, 1.8);
  group.scale.set(s * tw, s, s);
  group.position.set(
    cfg.position.x,
    cfg.position.y + cfg.bridgeOffsetY,
    cfg.position.z + cfg.nosePadDepth
  );
  group.rotation.set(
    THREE.MathUtils.degToRad(cfg.rotationDeg.x),
    THREE.MathUtils.degToRad(cfg.rotationDeg.y),
    THREE.MathUtils.degToRad(cfg.rotationDeg.z)
  );
}

/**
 * Records original PBR material values for a loaded GLB hierarchy so material
 * overrides can always be toggled or reverted cleanly.
 */
export function captureOriginalMaterials(
  modelRoot: THREE.Object3D,
  originals: WeakMap<THREE.Material, OriginalMaterialProps>,
  options?: {
    castShadow?: boolean;
    receiveShadow?: boolean;
  }
): {
  meshCount: number;
  triangleCount: number;
  materialNames: string[];
} {
  let meshCount = 0;
  let triangleCount = 0;
  const materialNames = new Set<string>();

  modelRoot.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    if (options?.castShadow !== undefined) mesh.castShadow = options.castShadow;
    if (options?.receiveShadow !== undefined) mesh.receiveShadow = options.receiveShadow;

    const geo = mesh.geometry;
    if (geo) {
      if (geo.index) {
        triangleCount += Math.round(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangleCount += Math.round(geo.attributes.position.count / 3);
      }
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.name) materialNames.add(mat.name);
      const std = mat as THREE.MeshStandardMaterial;
      if ('color' in std && !originals.has(mat)) {
        const nameHint = `${mesh.name} ${mat.name}`.toLowerCase();
        const isLensCandidate =
          nameHint.includes('lens') ||
          nameHint.includes('glass') ||
          std.transparent ||
          std.opacity < 0.95;
        originals.set(mat, {
          color: std.color.clone(),
          metalness: 'metalness' in std ? std.metalness : 0,
          roughness: 'roughness' in std ? std.roughness : 0.5,
          opacity: std.opacity,
          transparent: std.transparent,
          isLensCandidate,
        });
      }
    }
  });

  return {
    meshCount,
    triangleCount,
    materialNames: Array.from(materialNames),
  };
}

export function applyMaterialOverrides(
  modelRoot: THREE.Object3D,
  originals: WeakMap<THREE.Material, OriginalMaterialProps>,
  cfg: ModelMaterialConfig
): void {
  modelRoot.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!('color' in std)) continue;

      const orig = originals.get(mat);
      if (!orig) continue;

      if (!cfg.overrideEnabled || cfg.finishPreset === 'original') {
        std.color.copy(orig.color);
        if ('metalness' in std) std.metalness = orig.metalness;
        if ('roughness' in std) std.roughness = orig.roughness;
        std.opacity = orig.opacity;
        std.transparent = orig.transparent;
        std.depthWrite = orig.opacity >= 0.98 || !orig.transparent;
        std.needsUpdate = true;
        continue;
      }

      if (orig.isLensCandidate) {
        if (cfg.lensTintHex) std.color.set(cfg.lensTintHex);
        std.opacity = cfg.lensOpacity;
        std.transparent = cfg.lensOpacity < 0.99;
        if ('metalness' in std) std.metalness = 0.05;
        if ('roughness' in std) std.roughness = 0.06;
        std.depthWrite = cfg.lensOpacity >= 0.98;
      } else {
        if (cfg.frameTintHex) std.color.set(cfg.frameTintHex);
        if (cfg.finishPreset === 'matte-acetate') {
          if ('metalness' in std) std.metalness = Math.min(cfg.metalness, 0.12);
          if ('roughness' in std) std.roughness = Math.max(cfg.roughness, 0.58);
          std.opacity = 1;
          std.transparent = false;
          std.depthWrite = true;
        } else if (cfg.finishPreset === 'gloss-acetate') {
          if ('metalness' in std) std.metalness = Math.min(cfg.metalness, 0.18);
          if ('roughness' in std) std.roughness = Math.min(cfg.roughness, 0.22);
          std.opacity = 1;
          std.transparent = false;
          std.depthWrite = true;
        } else if (cfg.finishPreset === 'brushed-metal') {
          if ('metalness' in std) std.metalness = Math.max(cfg.metalness, 0.85);
          if ('roughness' in std) std.roughness = THREE.MathUtils.clamp(cfg.roughness, 0.18, 0.42);
          std.opacity = 1;
          std.transparent = false;
          std.depthWrite = true;
        } else if (cfg.finishPreset === 'translucent-acetate') {
          if ('metalness' in std) std.metalness = 0.05;
          if ('roughness' in std) std.roughness = 0.18;
          std.opacity = 0.74;
          std.transparent = true;
          std.depthWrite = false;
        }
      }
      std.needsUpdate = true;
    }
  });
}

/**
 * Releases GPU geometries, materials, and texture maps on a Three.js subtree.
 * Uses deduplication so shared materials/textures are never double-disposed.
 */
export function disposeObjectTree(obj: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  obj.traverse((child) => {
    const mesh = child as THREE.Mesh | THREE.Line;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const mat = (mesh as THREE.Mesh).material;
    if (!mat) return;
    const list = Array.isArray(mat) ? mat : [mat];
    for (const m of list) {
      materials.add(m);
      for (const value of Object.values(m)) {
        if (value && typeof value === 'object' && 'isTexture' in value && (value as THREE.Texture).isTexture) {
          textures.add(value as THREE.Texture);
        }
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}
