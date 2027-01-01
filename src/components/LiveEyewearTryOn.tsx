'use client';

import {
  AlertTriangle,
  Camera,
  CameraOff,
  FlipHorizontal2,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ViewportBrackets } from '@/components/FacialGeometryArtwork';
import {
  classifyCameraAccessError,
  createEnvironmentCameraError,
  createPermissionBlockedError,
  getCameraConstraintsForContainer,
  inspectCameraEnvironment,
  type CameraErrorInfo,
  type CameraPermissionState,
} from '@/lib/cameraSupport';
import {
  detectLiveTryOnFrame,
  disposeLiveTryOnLandmarker,
  warmupLiveTryOnLandmarker,
} from '@/lib/faceLandmarker';
import type { PublicApprovedModelDTO } from '@/lib/storage/types';
import {
  applyFittingToGroup,
  applyMaterialOverrides,
  captureOriginalMaterials,
  disposeObjectTree,
  HEAD_OCCLUDER_CONFIG,
  normalizeEyewearRoot,
  validatePublicApprovedModel,
  type OriginalMaterialProps,
  type ValidatedApprovedModel,
} from '@/lib/three/eyewearModelUtils';
import {
  computeEyewearPose,
  DEFAULT_TRYON_PLANE_DEPTH,
  EyewearPoseSmoother,
  hasPoseChangedSignificantly,
} from '@/lib/three/facePoseTracker';

interface LiveEyewearTryOnProps {
  productId: string | null;
  productName: string | null;
  approvedModel: PublicApprovedModelDTO | null;
  onClearProduct: () => void;
  onFallbackTo2D: () => void;
}

const CAMERA_FOV_DEG = 45;
const FACE_LOST_GRACE_MS = 160;
const MAX_CACHED_GLB_ENTRIES = 4;
const MAX_CACHED_GLB_BYTES = 45 * 1024 * 1024;

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function buildDepthHeadOccluder(): THREE.Mesh {
  // Lightweight depth-only elliptical head volume placed behind the nose bridge
  // using shared constants so temple clearance matches Admin 3D Studio 1:1.
  const geometry = new THREE.SphereGeometry(
    HEAD_OCCLUDER_CONFIG.radius,
    HEAD_OCCLUDER_CONFIG.widthSegments,
    HEAD_OCCLUDER_CONFIG.heightSegments
  );
  const material = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'mirelle_depth_head_occluder';
  mesh.scale.set(...HEAD_OCCLUDER_CONFIG.scale);
  mesh.position.set(...HEAD_OCCLUDER_CONFIG.position);
  mesh.renderOrder = -1;
  return mesh;
}

function createTrackEndedCameraError(): CameraErrorInfo {
  return {
    code: 'in_use',
    title: 'Camera connection ended',
    message:
      'Your device paused or disconnected the live camera stream. Tap Try again to resume, or switch to 2D preview.',
    instructions: [
      'Ensure no other app took over the camera.',
      'Check that camera permission is still allowed for this site.',
    ],
    canRetry: true,
  };
}

export function LiveEyewearTryOn({
  productId,
  productName,
  approvedModel,
  onClearProduct,
  onFallbackTo2D,
}: LiveEyewearTryOnProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeTrackRef = useRef<MediaStreamTrack | null>(null);
  const trackEndedHandlerRef = useRef<(() => void) | null>(null);
  const startingCameraRef = useRef(false);
  const startSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<CameraErrorInfo | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);

  const [webglReady, setWebglReady] = useState<boolean | null>(null);
  const [webglContextLost, setWebglContextLost] = useState(false);
  const [trackingState, setTrackingState] = useState<'idle' | 'loading' | 'tracking' | 'lost' | 'error'>('idle');
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const validatedModel = useMemo(
    () => validatePublicApprovedModel(approvedModel),
    [approvedModel]
  );

  const hasInvalidConfig = Boolean(productId && approvedModel && !validatedModel);

  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;

  const activeModelRef = useRef(validatedModel);
  activeModelRef.current = validatedModel;

  // Bounded LRU cache of fetched GLB binary buffers so switching frames never re-downloads.
  const glbCacheRef = useRef<Map<string, ArrayBuffer>>(new Map());
  const glbCacheBytesRef = useRef(0);

  const sceneApiRef = useRef<{
    syncModel: (model: ValidatedApprovedModel | null) => Promise<void>;
    resetPose: (nextUiState?: 'idle' | 'loading' | 'lost') => void;
    onMirrorChange: () => void;
    onCameraStreamChanged: (active: boolean) => void;
    onVideoGeometryChanged: () => void;
    resize: () => void;
  } | null>(null);

  const detachTrackListener = useCallback(() => {
    if (activeTrackRef.current && trackEndedHandlerRef.current) {
      activeTrackRef.current.removeEventListener('ended', trackEndedHandlerRef.current);
    }
    activeTrackRef.current = null;
    trackEndedHandlerRef.current = null;
  }, []);

  const stopCameraTracks = useCallback(
    (options?: { cancelPendingStart?: boolean; nextError?: CameraErrorInfo | null }) => {
      if (options?.cancelPendingStart !== false) {
        startSeqRef.current += 1;
        startingCameraRef.current = false;
      }

      // Detach 'ended' handler before intentional stop so it never fires an interruption error.
      detachTrackListener();

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // Ignore already stopped track
          }
        });
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      sceneApiRef.current?.onCameraStreamChanged(false);

      if (mountedRef.current) {
        setCameraActive(false);
        setCameraStarting(false);
        setTrackingState('idle');
        if (options?.nextError !== undefined) {
          setCameraError(options.nextError);
        }
      }
    },
    [detachTrackListener]
  );

  const cacheGlbBuffer = useCallback((url: string, buffer: ArrayBuffer) => {
    const cache = glbCacheRef.current;
    if (cache.has(url)) {
      cache.delete(url);
      cache.set(url, buffer);
      return;
    }
    const maxBytes = MAX_CACHED_GLB_BYTES;
    if (buffer.byteLength > maxBytes) return;

    while (
      (cache.size >= MAX_CACHED_GLB_ENTRIES ||
        glbCacheBytesRef.current + buffer.byteLength > maxBytes) &&
      cache.size > 0
    ) {
      const oldestKey = cache.keys().next().value;
      if (!oldestKey) break;
      const oldestBuf = cache.get(oldestKey);
      if (oldestBuf) glbCacheBytesRef.current -= oldestBuf.byteLength;
      cache.delete(oldestKey);
    }

    cache.set(url, buffer);
    glbCacheBytesRef.current += buffer.byteLength;
  }, []);

  const startCamera = useCallback(
    async (nextFacing: 'user' | 'environment' = facingMode) => {
      if (startingCameraRef.current) return;
      const reqSeq = ++startSeqRef.current;
      startingCameraRef.current = true;
      setCameraStarting(true);
      setCameraError(null);
      setTrackingError(null);

      let permissionStateBeforeRequest: CameraPermissionState = 'unknown';

      try {
        const env = inspectCameraEnvironment();
        const envError = createEnvironmentCameraError(env);
        if (envError) {
          if (mountedRef.current && reqSeq === startSeqRef.current) {
            setCameraError(envError);
          }
          return;
        }

        try {
          if (navigator.permissions?.query) {
            const status = await navigator.permissions.query({
              name: 'camera' as PermissionName,
            });
            permissionStateBeforeRequest = status.state;
            if (status.state === 'denied') {
              if (mountedRef.current && reqSeq === startSeqRef.current) {
                setCameraError(createPermissionBlockedError());
              }
              return;
            }
          }
        } catch {
          // Permissions API optional on Safari/iOS
        }

        if (!mountedRef.current || reqSeq !== startSeqRef.current) return;

        // Release any previous camera stream cleanly without cancelling this pending request.
        stopCameraTracks({ cancelPendingStart: false });

        const container = containerRef.current;
        const candidates = getCameraConstraintsForContainer(
          nextFacing,
          container?.clientWidth || 4,
          container?.clientHeight || 5
        );

        let stream: MediaStream | null = null;
        let lastConstraintError: unknown = null;
        for (const constraints of candidates) {
          try {
            stream = await navigator.mediaDevices.getUserMedia(constraints);
            break;
          } catch (err) {
            lastConstraintError = err;
            const errName =
              err && typeof err === 'object' && 'name' in err
                ? String((err as { name?: unknown }).name)
                : '';
            // Do not keep prompting if the user explicitly denied permission or policy blocked access.
            if (
              errName === 'NotAllowedError' ||
              errName === 'PermissionDeniedError' ||
              errName === 'SecurityError'
            ) {
              throw err;
            }
          }
        }

        if (!stream) {
          throw lastConstraintError ?? new Error('Unable to acquire camera stream.');
        }

        // Guard against unmount or Stop clicked while getUserMedia prompt was open.
        if (!mountedRef.current || reqSeq !== startSeqRef.current) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // Ignore
            }
          });
          return;
        }

        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings();
        const actualFacing =
          settings?.facingMode === 'environment'
            ? 'environment'
            : settings?.facingMode === 'user'
              ? 'user'
              : nextFacing;

        setFacingMode(actualFacing);
        setMirrored(actualFacing === 'user');
        streamRef.current = stream;

        if (track) {
          const onEnded = () => {
            if (!mountedRef.current) return;
            if (streamRef.current === stream) {
              stopCameraTracks({ nextError: createTrackEndedCameraError() });
            }
          };
          track.addEventListener('ended', onEnded);
          activeTrackRef.current = track;
          trackEndedHandlerRef.current = onEnded;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        if (!mountedRef.current || reqSeq !== startSeqRef.current) {
          stopCameraTracks({ cancelPendingStart: false });
          return;
        }

        setCameraActive(true);
        setTrackingState('loading');
        sceneApiRef.current?.onCameraStreamChanged(true);

        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          if (mountedRef.current && reqSeq === startSeqRef.current) {
            const videoInputs = devices.filter((d) => d.kind === 'videoinput');
            setHasMultipleCameras(videoInputs.length > 1);
          }
        } catch {
          if (mountedRef.current && reqSeq === startSeqRef.current) {
            setHasMultipleCameras(false);
          }
        }

        // Warm up the lazy VIDEO-mode MediaPipe instance using the shared WASM/model asset.
        void warmupLiveTryOnLandmarker().catch((err) => {
          if (!mountedRef.current || reqSeq !== startSeqRef.current) return;
          setTrackingState('error');
          setTrackingError(
            err instanceof Error
              ? err.message
              : 'Face tracking could not start on this device.'
          );
        });
      } catch (err) {
        if (!mountedRef.current || reqSeq !== startSeqRef.current) return;
        const env = inspectCameraEnvironment();
        setCameraError(
          classifyCameraAccessError(err, {
            permissionStateBeforeRequest,
            env,
          })
        );
      } finally {
        if (reqSeq === startSeqRef.current) {
          startingCameraRef.current = false;
          if (mountedRef.current) {
            setCameraStarting(false);
          }
        }
      }
    },
    [facingMode, stopCameraTracks]
  );

  // Stop camera tracks & release cached resources when unmounting.
  useEffect(() => {
    mountedRef.current = true;
    const cache = glbCacheRef.current;
    return () => {
      mountedRef.current = false;
      stopCameraTracks();
      disposeLiveTryOnLandmarker();
      cache.clear();
      glbCacheBytesRef.current = 0;
    };
  }, [stopCameraTracks]);

  // Listen to video metadata / dimension changes (e.g. mobile rotation).
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handleVideoGeometry = () => {
      sceneApiRef.current?.onVideoGeometryChanged();
    };
    video.addEventListener('loadedmetadata', handleVideoGeometry);
    video.addEventListener('resize', handleVideoGeometry);
    return () => {
      video.removeEventListener('loadedmetadata', handleVideoGeometry);
      video.removeEventListener('resize', handleVideoGeometry);
    };
  }, []);

  // Initialize transparent Three.js scene once while component is mounted.
  useEffect(() => {
    const mount = overlayRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    if (!isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }
    setWebglReady(true);

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, width / height, 0.05, 50);
    camera.position.set(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    let envTarget: THREE.WebGLRenderTarget | null = null;
    const rebuildEnvironment = () => {
      if (envTarget) {
        envTarget.dispose();
        envTarget = null;
      }
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      disposeObjectTree(roomEnv);
      pmrem.dispose();
    };
    rebuildEnvironment();

    // Balanced lighting tailored for natural eyewear reflections over live video.
    const hemi = new THREE.HemisphereLight(0xf6f8fc, 0x3b332b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.85);
    keyLight.position.set(2.2, 3.2, 4.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcdddf4, 0.75);
    rimLight.position.set(-2.6, 1.4, -2.0);
    scene.add(rimLight);

    // Head-anchored transform hierarchy (moves/rotates/scales with tracked face).
    const headGroup = new THREE.Group();
    headGroup.name = 'mirelle_head_anchor';
    headGroup.position.set(0, 0, -DEFAULT_TRYON_PLANE_DEPTH);
    headGroup.visible = false;
    scene.add(headGroup);

    // Depth-only head occluder enabled by default to hide rear temple arms cleanly.
    const occluder = buildDepthHeadOccluder();
    headGroup.add(occluder);

    // Fitting transform group (exact 1:1 with Admin Model3DViewport).
    const fittingGroup = new THREE.Group();
    fittingGroup.name = 'mirelle_eyewear_fitting_group';
    headGroup.add(fittingGroup);

    const originalMaterials = new WeakMap<THREE.Material, OriginalMaterialProps>();
    const loader = new GLTFLoader();
    const smoother = new EyewearPoseSmoother();

    let currentRoot: THREE.Object3D | null = null;
    let loadedUrl: string | null = null;
    let disposed = false;
    let contextLost = false;
    let loadSeq = 0;

    let lastVideoTime = -1;
    let lastTimestampMs = 0;
    let lastSeenMs = 0;
    let trackingInFlight = false;
    let currentTrackUi: 'idle' | 'loading' | 'tracking' | 'lost' | 'error' = 'idle';
    let rafId = 0;
    let renderDirty = true;

    // Reusable vectors/quaternion for dirty-flag pose comparison (zero GC).
    const lastRenderedPos = new THREE.Vector3();
    const lastRenderedQuat = new THREE.Quaternion();
    let lastRenderedScale = 1;
    let hasRenderedPose = false;

    const markDirty = () => {
      renderDirty = true;
    };

    const renderNowIfNeeded = () => {
      if (disposed || contextLost || !renderDirty) return;
      renderDirty = false;
      renderer.render(scene, camera);
    };

    const clearCurrentModel = () => {
      if (currentRoot) {
        fittingGroup.remove(currentRoot);
        disposeObjectTree(currentRoot);
        currentRoot = null;
      }
      loadedUrl = null;
      markDirty();
    };

    const setTrackUi = (next: 'idle' | 'loading' | 'tracking' | 'lost' | 'error') => {
      if (currentTrackUi !== next) {
        currentTrackUi = next;
        if (mountedRef.current) {
          setTrackingState(next);
        }
      }
    };

    const resetPose = (nextUiState: 'idle' | 'loading' | 'lost' = 'idle') => {
      smoother.reset();
      hasRenderedPose = false;
      lastSeenMs = 0;
      lastVideoTime = -1;
      if (headGroup.visible) {
        headGroup.visible = false;
        markDirty();
      }
      setTrackUi(nextUiState);
      renderNowIfNeeded();
    };

    const syncModel = async (model: ValidatedApprovedModel | null) => {
      if (!model) {
        loadSeq += 1;
        clearCurrentModel();
        resetPose(streamRef.current ? 'loading' : 'idle');
        if (mountedRef.current) {
          setModelLoading(false);
          setModelError(null);
        }
        renderNowIfNeeded();
        return;
      }

      // Apply fitting & material updates in-place when the underlying GLB URL is unchanged.
      if (currentRoot && loadedUrl === model.url) {
        applyFittingToGroup(fittingGroup, model.fittingConfig);
        applyMaterialOverrides(currentRoot, originalMaterials, model.materialConfig);
        if (mountedRef.current) {
          setModelError(null);
        }
        markDirty();
        renderNowIfNeeded();
        return;
      }

      const seq = ++loadSeq;
      // Reset tracking state when switching to a different frame model so there is no jump.
      resetPose(streamRef.current ? 'loading' : 'idle');
      if (mountedRef.current) {
        setModelLoading(true);
        setModelError(null);
      }

      try {
        let rawBuffer = glbCacheRef.current.get(model.url);
        if (!rawBuffer) {
          const res = await fetch(model.url, { credentials: 'same-origin' });
          if (!res.ok) {
            throw new Error(
              res.status === 404
                ? 'This 3D model is no longer published or approved.'
                : `Unable to load 3D model (${res.status}).`
            );
          }
          const fetched = await res.arrayBuffer();
          if (disposed || seq !== loadSeq) return;
          cacheGlbBuffer(model.url, fetched);
          rawBuffer = fetched;
        }

        // Parse a slice copy because GLTFLoader may detach/mutate ArrayBuffer internals.
        const parseBuffer = rawBuffer.slice(0);
        const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          loader.parse(parseBuffer, '', resolve, reject);
        });

        if (disposed || seq !== loadSeq) {
          disposeObjectTree(gltf.scene);
          return;
        }

        clearCurrentModel();
        const root = gltf.scene;
        normalizeEyewearRoot(root);
        captureOriginalMaterials(root, originalMaterials, {
          castShadow: false,
          receiveShadow: false,
        });
        applyFittingToGroup(fittingGroup, model.fittingConfig);
        applyMaterialOverrides(root, originalMaterials, model.materialConfig);

        // Ensure glasses render after the depth-only head occluder.
        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.renderOrder = 1;
          }
        });

        currentRoot = root;
        loadedUrl = model.url;
        fittingGroup.add(root);
        markDirty();
        renderNowIfNeeded();
      } catch (err) {
        if (!disposed && seq === loadSeq) {
          clearCurrentModel();
          if (mountedRef.current) {
            setModelError(
              err instanceof Error
                ? err.message
                : 'This 3D model file could not be rendered.'
            );
          }
          renderNowIfNeeded();
        }
      } finally {
        if (!disposed && seq === loadSeq && mountedRef.current) {
          setModelLoading(false);
        }
      }
    };

    const resize = () => {
      if (disposed) return;
      const w = Math.max(100, container.clientWidth);
      const h = Math.max(100, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      markDirty();
      renderNowIfNeeded();
    };

    const stopTick = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const scheduleTick = () => {
      if (disposed || contextLost || document.hidden || !streamRef.current) return;
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const tick = () => {
      rafId = 0;
      if (disposed || contextLost || document.hidden) return;

      const video = videoRef.current;
      const activeStream = streamRef.current;
      if (!activeStream) {
        if (headGroup.visible) {
          headGroup.visible = false;
          markDirty();
        }
        renderNowIfNeeded();
        return;
      }

      // Maintain a single rAF loop strictly while camera is active & tab is visible.
      rafId = window.requestAnimationFrame(tick);

      if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        if (headGroup.visible) {
          headGroup.visible = false;
          markDirty();
        }
        renderNowIfNeeded();
        return;
      }

      if (!activeModelRef.current || !currentRoot) {
        if (headGroup.visible) {
          headGroup.visible = false;
          markDirty();
        }
        renderNowIfNeeded();
        return;
      }

      if (!trackingInFlight && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const ts = Math.max(lastTimestampMs + 1, performance.now());
        lastTimestampMs = ts;
        trackingInFlight = true;
        const runMirrored = mirroredRef.current;
        const runUrl = loadedUrl;

        void detectLiveTryOnFrame(video, ts)
          .then((detection) => {
            if (disposed || contextLost || document.hidden) return;
            // Drop stale detections if the user toggled mirroring or swapped frames mid-inference.
            if (runMirrored !== mirroredRef.current || runUrl !== loadedUrl || !streamRef.current) {
              return;
            }

            const now = performance.now();

            if (!detection.landmarks) {
              if (now - lastSeenMs > FACE_LOST_GRACE_MS) {
                smoother.reset();
                hasRenderedPose = false;
                if (headGroup.visible) {
                  headGroup.visible = false;
                  markDirty();
                }
                setTrackUi('lost');
              }
              return;
            }

            const pose = computeEyewearPose(
              detection.landmarks,
              detection.transformationMatrix,
              {
                videoWidth: video.videoWidth,
                videoHeight: video.videoHeight,
                viewWidth: container.clientWidth || 1,
                viewHeight: container.clientHeight || 1,
                cameraFovDeg: CAMERA_FOV_DEG,
                mirrored: runMirrored,
                planeDepth: DEFAULT_TRYON_PLANE_DEPTH,
              }
            );

            if (!pose) {
              if (now - lastSeenMs > FACE_LOST_GRACE_MS) {
                smoother.reset();
                hasRenderedPose = false;
                if (headGroup.visible) {
                  headGroup.visible = false;
                  markDirty();
                }
                setTrackUi('lost');
              }
              return;
            }

            lastSeenMs = now;
            const smoothed = smoother.update(pose, now);
            const wasHidden = !headGroup.visible;
            const changed =
              wasHidden ||
              !hasRenderedPose ||
              hasPoseChangedSignificantly(
                smoothed.position,
                smoothed.quaternion,
                smoothed.scale,
                lastRenderedPos,
                lastRenderedQuat,
                lastRenderedScale
              );

            if (changed) {
              headGroup.position.copy(smoothed.position);
              headGroup.quaternion.copy(smoothed.quaternion);
              headGroup.scale.setScalar(smoothed.scale);
              headGroup.visible = true;
              lastRenderedPos.copy(smoothed.position);
              lastRenderedQuat.copy(smoothed.quaternion);
              lastRenderedScale = smoothed.scale;
              hasRenderedPose = true;
              markDirty();
            }
            setTrackUi('tracking');
          })
          .catch((err) => {
            if (disposed || contextLost) return;
            setTrackUi('error');
            if (mountedRef.current) {
              setTrackingError(
                err instanceof Error
                  ? err.message
                  : 'Face tracking encountered an error.'
              );
            }
          })
          .finally(() => {
            trackingInFlight = false;
          });
      }

      // Dirty-flag draw: skip renderer.render() when nothing changed since last draw.
      renderNowIfNeeded();
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        stopTick();
        resetPose(streamRef.current ? 'loading' : 'idle');
        return;
      }

      // Returned to foreground: verify track is still live (iOS/Android may revoke while locked).
      const stream = streamRef.current;
      if (stream) {
        const videoTrack = stream.getVideoTracks()[0];
        if (!videoTrack || videoTrack.readyState === 'ended') {
          stopCameraTracks({ nextError: createTrackEndedCameraError() });
          return;
        }
        const video = videoRef.current;
        if (video && video.paused) {
          void video.play().catch(() => {
            // Browser may require gesture to resume after suspension
          });
        }
        lastVideoTime = -1;
        markDirty();
        scheduleTick();
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      stopTick();
      if (mountedRef.current) {
        setWebglContextLost(true);
      }
    };

    const handleContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      rebuildEnvironment();
      // Force active model textures/buffers to re-upload cleanly on the restored context.
      const activeModel = activeModelRef.current;
      loadedUrl = null;
      if (mountedRef.current) {
        setWebglContextLost(false);
      }
      resetPose(streamRef.current ? 'loading' : 'idle');
      markDirty();
      void syncModel(activeModel);
      scheduleTick();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    sceneApiRef.current = {
      syncModel,
      resetPose,
      onMirrorChange: () => {
        resetPose(streamRef.current ? 'loading' : 'idle');
      },
      onCameraStreamChanged: (active) => {
        if (active) {
          resetPose('loading');
          scheduleTick();
        } else {
          stopTick();
          resetPose('idle');
        }
      },
      onVideoGeometryChanged: () => {
        lastVideoTime = -1;
        markDirty();
        renderNowIfNeeded();
      },
      resize,
    };

    // Load initially selected approved model (if any) and render once.
    void syncModel(activeModelRef.current);
    renderNowIfNeeded();

    return () => {
      disposed = true;
      sceneApiRef.current = null;
      stopTick();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      clearCurrentModel();
      occluder.geometry.dispose();
      (occluder.material as THREE.Material).dispose();
      if (envTarget) {
        envTarget.dispose();
        envTarget = null;
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [cacheGlbBuffer, stopCameraTracks]);

  // Swap approved GLB model or apply fitting/material changes without restarting the camera.
  useEffect(() => {
    void sceneApiRef.current?.syncModel(validatedModel);
  }, [validatedModel]);

  // Reset tracking smoother cleanly whenever selfie mirroring flips so glasses never jump.
  useEffect(() => {
    sceneApiRef.current?.onMirrorChange();
  }, [mirrored]);

  const handleToggleFacing = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    void startCamera(next);
  };

  const statusText = !cameraActive
    ? null
    : webglContextLost
      ? 'Restoring 3D view…'
      : !productId
        ? 'Camera preview'
        : hasInvalidConfig
          ? 'Fitting unavailable'
          : modelLoading
            ? 'Loading 3D frame…'
            : modelError
              ? 'Model unavailable'
              : trackingState === 'loading'
                ? 'Preparing tracker…'
                : trackingState === 'tracking'
                  ? 'Tracking face'
                  : trackingState === 'lost'
                    ? 'Center your face'
                    : trackingState === 'error'
                      ? 'Tracking offline'
                      : null;

  return (
    <div className="space-y-4">
      <div
        ref={containerRef}
        className="relative w-full aspect-[4/5] sm:aspect-[4/4.6] rounded-[28px] overflow-hidden bg-[#0E0D0C] shadow-[var(--plate-shadow)] border border-[var(--border)]"
      >
        <ViewportBrackets color="rgba(198, 167, 131, 0.55)" size={18} />

        {/* Live camera feed */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            cameraActive ? 'opacity-100' : 'opacity-0'
          } ${mirrored ? 'scale-x-[-1]' : ''}`}
        />

        {/* Transparent Three.js WebGL overlay synced directly over the video */}
        <div
          ref={overlayRef}
          className="pointer-events-none absolute inset-0 z-10"
          aria-hidden="true"
        />

        {/* Solid dark status chip (no backdrop-filter over WebGL) */}
        {statusText && (
          <div className="pointer-events-none absolute top-4 left-4 z-20 inline-flex items-center gap-2 rounded-full border border-[#2F2D2A] bg-[#111111]/90 px-3.5 py-1.5 text-[11px] font-medium text-[#EFECE7]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                webglContextLost
                  ? 'bg-amber-400'
                  : trackingState === 'tracking'
                    ? 'bg-[#C6A783]'
                    : trackingState === 'lost' || trackingState === 'error' || modelError
                      ? 'bg-amber-400'
                      : 'bg-[#8C8882]'
              }`}
            />
            <span>{statusText}</span>
          </div>
        )}

        {/* Active frame tag */}
        {cameraActive && productName && (
          <div className="pointer-events-none absolute top-4 right-4 z-20 max-w-[52%] truncate rounded-full border border-[#2F2D2A] bg-[#111111]/90 px-3.5 py-1.5 text-[11px] text-[#C6A783]">
            {productName}
            {validatedModel?.versionLabel ? ` · ${validatedModel.versionLabel}` : ''}
          </div>
        )}

        {/* Model loading badge */}
        {cameraActive && modelLoading && (
          <div className="pointer-events-none absolute inset-x-0 bottom-16 z-20 flex justify-center px-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2F2D2A] bg-[#111111]/92 px-4 py-2 text-[12px] text-[#EFECE7]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6A783]" />
              <span>Loading approved 3D frame…</span>
            </div>
          </div>
        )}

        {/* WebGL context-lost recovery overlay (never leave blank canvas) */}
        {cameraActive && webglContextLost && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-7 text-center bg-[#0E0D0C]/85">
            <div className="max-w-xs space-y-3">
              <Loader2 className="w-7 h-7 mx-auto animate-spin text-[#C6A783]" />
              <p className="font-serif text-[23px] leading-tight text-[#F2F0EC]">
                Restoring 3D graphics
              </p>
              <p className="text-[12.5px] leading-relaxed text-[#A5A19B]">
                Your device reset the 3D overlay context. Reconnecting automatically, or switch to 2D preview anytime.
              </p>
              <button
                type="button"
                onClick={onFallbackTo2D}
                className="rounded-full border border-[#36332F] bg-[#1A1917] px-5 py-2 text-[12.5px] font-medium text-[#EFECE7] hover:bg-[#24221F] cursor-pointer"
              >
                Use 2D preview
              </button>
            </div>
          </div>
        )}

        {/* Idle / WebGL unavailable / Camera error states */}
        {webglReady === false ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-7 text-center bg-[#0E0D0C]">
            <div className="max-w-xs space-y-4">
              <AlertTriangle className="w-8 h-8 mx-auto text-[#C6A783]" />
              <div className="space-y-1.5">
                <p className="font-serif text-[26px] leading-tight text-[#F2F0EC]">
                  3D unavailable on this browser
                </p>
                <p className="text-[13px] leading-relaxed text-[#A5A19B]">
                  WebGL is required for live 3D eyewear preview. Use 2D Portrait Preview instead.
                </p>
              </div>
              <button
                type="button"
                onClick={onFallbackTo2D}
                className="btn-primary px-5 py-2.5 text-[13px] cursor-pointer"
              >
                Switch to 2D preview
              </button>
            </div>
          </div>
        ) : !cameraActive ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-7 text-center">
            <div className="max-w-[330px] space-y-5">
              <div className="w-14 h-14 mx-auto rounded-full border border-[#3A352E] bg-[#161513] flex items-center justify-center">
                <Camera className="w-6 h-6 text-[#C6A783]" />
              </div>
              {cameraError ? (
                <div className="space-y-3">
                  <p className="font-serif text-[25px] leading-tight text-[#F2F0EC]">
                    {cameraError.title}
                  </p>
                  <p className="text-[13px] leading-relaxed text-[#B2AEA7]">
                    {cameraError.message}
                  </p>
                  <ul className="space-y-1 text-left text-[12px] text-[#9A958E] bg-[#151412] rounded-xl p-3.5 border border-[#282623]">
                    {cameraError.instructions.map((step) => (
                      <li key={step}>· {step}</li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                    {cameraError.canRetry && (
                      <button
                        type="button"
                        onClick={() => void startCamera(facingMode)}
                        className="btn-primary px-5 py-2.5 text-[13px] cursor-pointer"
                      >
                        Try again
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onFallbackTo2D}
                      className="rounded-full border border-[#36332F] bg-[#1A1917] px-5 py-2.5 text-[13px] font-medium text-[#EFECE7] hover:bg-[#24221F] cursor-pointer"
                    >
                      Use 2D preview
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="font-serif text-[28px] leading-tight text-[#F2F0EC]">
                    Live 3D Try-On
                  </p>
                  <p className="text-[13.5px] leading-relaxed text-[#A5A19B]">
                    {productName && validatedModel
                      ? `Preview ${productName} positioned live on your face. Camera frames stay strictly on your device.`
                      : 'Activate your camera to preview approved 3D eyewear directly on your face. Video stays strictly on your device.'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={cameraStarting}
                      onClick={() => void startCamera(facingMode)}
                      className="btn-primary px-6 py-3 text-[13.5px] cursor-pointer disabled:opacity-60"
                    >
                      {cameraStarting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Starting camera…
                        </>
                      ) : (
                        <>
                          <Camera className="w-4 h-4" />
                          Enable camera
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onFallbackTo2D}
                      className="rounded-full border border-[#36332F] bg-[#1A1917] px-5 py-3 text-[13px] font-medium text-[#EFECE7] hover:bg-[#24221F] cursor-pointer"
                    >
                      2D preview
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* Minimal inline control dock while camera is active */}
        {cameraActive && (
          <div className="absolute inset-x-0 bottom-3.5 z-20 flex justify-center px-3">
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-[#2F2D2A] bg-[#111111]/92 px-2.5 py-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => setMirrored((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium cursor-pointer ${
                  mirrored ? 'bg-[#C6A783]/20 text-[#C6A783]' : 'text-[#C8C3BC] hover:text-[#F2F0EC]'
                }`}
                title="Toggle mirror"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                Mirror
              </button>
              {hasMultipleCameras && (
                <button
                  type="button"
                  onClick={handleToggleFacing}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium text-[#C8C3BC] hover:text-[#F2F0EC] cursor-pointer"
                  title="Switch front or rear camera"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Flip
                </button>
              )}
              {productId && (
                <button
                  type="button"
                  onClick={onClearProduct}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium text-[#C8C3BC] hover:text-[#F2F0EC] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={() => stopCameraTracks()}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium text-rose-200 hover:bg-rose-500/15 cursor-pointer"
              >
                <CameraOff className="w-3.5 h-3.5" />
                Stop
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Honest runtime notices (missing fitting config / model load error / tracker error) */}
      {hasInvalidConfig && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface)] px-4 py-3 text-[12.5px] text-[var(--text-secondary)] flex items-start justify-between gap-3"
        >
          <p>
            <strong className="text-[var(--text)]">3D fitting configuration unavailable.</strong>{' '}
            This model does not have a valid approved fitting configuration saved yet.
          </p>
          <button
            type="button"
            onClick={onFallbackTo2D}
            className="text-[var(--accent-deep)] font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
          >
            2D preview
          </button>
        </div>
      )}

      {modelError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-[var(--surface)] px-4 py-3 text-[12.5px] text-[var(--text-secondary)] flex items-start justify-between gap-3"
        >
          <p>
            <strong className="text-[var(--text)]">Could not load 3D model:</strong> {modelError}
          </p>
          <button
            type="button"
            onClick={onFallbackTo2D}
            className="text-[var(--accent-deep)] font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
          >
            2D preview
          </button>
        </div>
      )}

      {trackingError && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface)] px-4 py-3 text-[12.5px] text-[var(--text-secondary)] flex items-start justify-between gap-3"
        >
          <p>
            <strong className="text-[var(--text)]">Face tracking paused:</strong> {trackingError}
          </p>
          <button
            type="button"
            onClick={onFallbackTo2D}
            className="text-[var(--accent-deep)] font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
          >
            2D preview
          </button>
        </div>
      )}
    </div>
  );
}
