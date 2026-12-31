'use client';

import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Loader2,
  RefreshCw,
  ShieldCheck,
  SwitchCamera,
  Trash2,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Disclosure } from '@/components/Disclosure';
import {
  DetectorGuidancePanel,
  type AutoCapturePhase,
} from '@/components/DetectorGuidancePanel';
import {
  CaliperRule,
  ContourProfileMark,
  ViewportBrackets,
} from '@/components/FacialGeometryArtwork';
import { ImageValidationAlert } from '@/components/ImageValidationAlert';
import { FaceAnalyzerGuide } from '@/components/FaceAnalyzerGuide';
import { PortraitAnalysisViewer } from '@/components/PortraitAnalysisViewer';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import { usePortrait } from '@/context/PortraitContext';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import {
  drawCroppedFrameToCanvas,
  getCanonicalCaptureDimensions,
} from '@/lib/imagePreprocessing';
import {
  analyzePortraitFromFrames,
  analyzePortraitFromUrl,
  detectLiveFrame,
  disposeFaceLandmarker,
  FacialAnalysisError,
  type AnalysisStage,
} from '@/lib/faceLandmarker';
import {
  classifyCameraAccessError,
  createEnvironmentCameraError,
  createPermissionBlockedError,
  getCameraErrorName,
  inspectCameraEnvironment,
  type CameraErrorInfo,
  type CameraPermissionState,
} from '@/lib/cameraSupport';
import {
  createInvalidDimensionsError,
  isImageDecodableSize,
  type ImageValidationError,
} from '@/lib/imageValidation';
import {
  createInitialGuidance,
  evaluateGuidanceFromCanvas,
  OVAL_GUIDE_GEOMETRY,
  type FacePoseSnapshot,
  type LiveGuidanceResult,
} from '@/lib/liveGuidance';
import type { AnalysisOverlayMode, UploadedPhotoState } from '@/types/styling';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const LIVE_GUIDANCE_INTERVAL_MS = 260; // ~3.8 fps — smooth on Intel Macs & iGPUs
const LIVE_GUIDANCE_MAX_DIM = 360;
const STABILITY_HOLD_MS = 1200; // ~1.2s steady hold before countdown starts
const COUNTDOWN_SECONDS = 3;
const COUNTDOWN_STEP_MS = 850;
const CAPTURE_FLASH_MS = 260;
const CAPTURE_FRAME_COUNT = 5; // 5-frame burst — best anchor selection + median cuts landmark jitter ~43%
const CAPTURE_FRAME_INTERVAL_MS = 160; // ~160 ms apart (~640 ms total while holding still)

const ANALYSIS_STEPS: Array<{ id: AnalysisStage; label: string }> = [
  { id: 'loading_model', label: 'Load on-device model' },
  { id: 'detecting_landmarks', label: 'Map 478 facial landmarks' },
  { id: 'calculating_proportions', label: 'Calculate facial ratios' },
];

const STAGE_COPY: Record<AnalysisStage, { title: string; detail: string }> = {
  loading_model: {
    title: 'Loading the on-device model',
    detail: 'Preparing MediaPipe Face Landmarker locally inside your browser.',
  },
  detecting_landmarks: {
    title: 'Mapping facial landmarks',
    detail: 'Tracing 478 anatomical points across brow, cheekbone, jaw, and chin planes.',
  },
  calculating_proportions: {
    title: 'Calculating your proportions',
    detail: 'Normalizing width spans, vertical thirds, and jaw contour angles.',
  },
};

const INITIAL_GUIDANCE: LiveGuidanceResult = createInitialGuidance();

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DetectorStudio() {
  const router = useRouter();
  const { uploadedPhoto, setUploadedPhoto } = usePortrait();

  const [mode, setMode] = useState<'upload' | 'camera'>('upload');
  const [overlayMode, setOverlayMode] = useState<AnalysisOverlayMode>('measurements');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>('loading_model');
  const [validationError, setValidationError] = useState<ImageValidationError | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<{
    code: string;
    message: string;
  } | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraSupported, setCameraSupported] = useState<boolean>(true);
  const [cameraPermissionState, setCameraPermissionState] =
    useState<CameraPermissionState>('unknown');
  const [cameraError, setCameraError] = useState<CameraErrorInfo | null>(null);
  const [streamVersion, setStreamVersion] = useState(0);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<LiveGuidanceResult>(INITIAL_GUIDANCE);
  const [guidanceModelReady, setGuidanceModelReady] = useState(false);
  const [autoCaptureEnabled, setAutoCaptureEnabled] = useState(true);
  const [autoCapturePhase, setAutoCapturePhase] = useState<AutoCapturePhase>('idle');
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [stabilityProgress, setStabilityProgress] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [captureWarning, setCaptureWarning] = useState<string | null>(null);
  const [isPortraitStream, setIsPortraitStream] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const guidanceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sharpnessCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackEndedCleanupRef = useRef<(() => void) | null>(null);
  const guidanceTimerRef = useRef<number | null>(null);
  const guidanceInFlightRef = useRef(false);
  const cameraInFlightRef = useRef(false);
  const cameraActiveRef = useRef(false);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastGuidanceAtRef = useRef<number | null>(null);

  const guidanceRef = useRef<LiveGuidanceResult>(INITIAL_GUIDANCE);
  const prevPoseSnapshotRef = useRef<FacePoseSnapshot | null>(null);
  const autoCaptureEnabledRef = useRef(true);
  const autoCapturePhaseRef = useRef<AutoCapturePhase>('idle');
  const stableSinceRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const captureInProgressRef = useRef(false);

  const cameraRequestIdRef = useRef(0);
  const fileRequestIdRef = useRef(0);
  const analysisRequestIdRef = useRef(0);
  const analysisInFlightRef = useRef<number | null>(null);

  useEffect(() => {
    cameraActiveRef.current = cameraActive;
  }, [cameraActive]);

  useEffect(() => {
    autoCaptureEnabledRef.current = autoCaptureEnabled;
  }, [autoCaptureEnabled]);

  // Passive environment & permission check (never triggers a camera prompt)
  useEffect(() => {
    const env = inspectCameraEnvironment();
    setCameraSupported(env.supported && env.isSecureContext && env.policyAllowsCamera !== false);

    let statusRef: PermissionStatus | null = null;
    let active = true;
    const handleChange = () => {
      if (!active || !statusRef) return;
      const nextState = statusRef.state as CameraPermissionState;
      setCameraPermissionState(nextState);
      if (nextState === 'granted' || nextState === 'prompt') {
        setCameraError((prev) =>
          prev?.code === 'permission_blocked' || prev?.code === 'permission_declined'
            ? null
            : prev
        );
      }
    };

    if (
      env.supported &&
      env.isSecureContext &&
      typeof navigator.permissions?.query === 'function'
    ) {
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then((status) => {
          if (!active) return;
          statusRef = status;
          setCameraPermissionState(status.state as CameraPermissionState);
          status.addEventListener('change', handleChange);
        })
        .catch(() => {
          // Safari/some WebViews do not support querying 'camera' permission
        });
    }

    return () => {
      active = false;
      if (statusRef) {
        statusRef.removeEventListener('change', handleChange);
      }
    };
  }, []);

  const resetAutoCapture = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    stableSinceRef.current = null;
    autoCapturePhaseRef.current = 'idle';
    setAutoCapturePhase('idle');
    setCountdownValue(null);
    setStabilityProgress(0);
  }, []);

  const clearFlashTimer = useCallback(() => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    setShutterFlash(false);
  }, []);

  const stopGuidanceLoop = useCallback(() => {
    if (guidanceTimerRef.current !== null) {
      window.clearInterval(guidanceTimerRef.current);
      guidanceTimerRef.current = null;
    }
    guidanceInFlightRef.current = false;
    lastVideoTimeRef.current = -1;
    lastGuidanceAtRef.current = null;
    prevPoseSnapshotRef.current = null;
    guidanceRef.current = INITIAL_GUIDANCE;
    resetAutoCapture();
    setGuidance(INITIAL_GUIDANCE);
  }, [resetAutoCapture]);

  const stopStreamTracks = useCallback(() => {
    if (trackEndedCleanupRef.current) {
      trackEndedCleanupRef.current();
      trackEndedCleanupRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore already-ended tracks
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    cameraRequestIdRef.current += 1;
    cameraInFlightRef.current = false;
    cameraActiveRef.current = false;
    captureInProgressRef.current = false;
    clearFlashTimer();
    stopGuidanceLoop();
    stopStreamTracks();
    setCameraActive(false);
    setCameraStarting(false);
    setCaptureWarning(null);
  }, [clearFlashTimer, stopGuidanceLoop, stopStreamTracks]);

  useEffect(() => {
    const handlePageHide = () => {
      stopCamera();
      disposeFaceLandmarker();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [stopCamera]);

  // Always re-attach stream whenever cameraActive or streamVersion changes (fixes switch-camera freeze)
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      const video = videoRef.current;
      video.srcObject = streamRef.current;
      lastVideoTimeRef.current = -1;
      void video.play().catch(() => {});
    }
  }, [cameraActive, streamVersion]);

  useEffect(() => {
    return () => {
      analysisRequestIdRef.current += 1;
      analysisInFlightRef.current = null;
      stopCamera();
    };
  }, [stopCamera]);

  // Throttled live face positioning guidance loop reusing the single MediaPipe instance
  useEffect(() => {
    if (!cameraActive || isProcessing) {
      stopGuidanceLoop();
      return;
    }

    if (!guidanceCanvasRef.current) {
      guidanceCanvasRef.current = document.createElement('canvas');
    }
    if (!lightingCanvasRef.current) {
      lightingCanvasRef.current = document.createElement('canvas');
    }
    if (!sharpnessCanvasRef.current) {
      sharpnessCanvasRef.current = document.createElement('canvas');
    }
    const scratchCanvas = guidanceCanvasRef.current;
    const lightingCanvas = lightingCanvasRef.current;
    const sharpnessCanvas = sharpnessCanvasRef.current;
    let active = true;
    const isMirrored = facingMode === 'user';

    const startCountdown = () => {
      if (
        countdownTimerRef.current !== null ||
        !autoCaptureEnabledRef.current ||
        captureInProgressRef.current
      ) {
        return;
      }

      let remaining = COUNTDOWN_SECONDS;
      autoCapturePhaseRef.current = 'countdown';
      setAutoCapturePhase('countdown');
      setStabilityProgress(1);
      setCountdownValue(remaining);

      countdownTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        const stillValid =
          active &&
          cameraActiveRef.current &&
          autoCaptureEnabledRef.current &&
          !captureInProgressRef.current &&
          guidanceRef.current.canAutoCapture &&
          Boolean(video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0);

        if (!stillValid) {
          resetAutoCapture();
          return;
        }

        remaining -= 1;
        if (remaining > 0) {
          setCountdownValue(remaining);
          return;
        }

        // Countdown finished: re-verify live readiness and capture the exact current video frame
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        autoCapturePhaseRef.current = 'capturing';
        setAutoCapturePhase('capturing');
        setCountdownValue(null);
        setShutterFlash(true);
        if (flashTimerRef.current !== null) {
          window.clearTimeout(flashTimerRef.current);
        }
        flashTimerRef.current = window.setTimeout(() => {
          flashTimerRef.current = null;
          setShutterFlash(false);
        }, CAPTURE_FLASH_MS);

        captureSnapshotRef.current(false, true);
      }, COUNTDOWN_STEP_MS);
    };

    const syncAutoCapture = (evaluated: LiveGuidanceResult) => {
      if (
        !active ||
        !cameraActiveRef.current ||
        !autoCaptureEnabledRef.current ||
        captureInProgressRef.current
      ) {
        if (autoCapturePhaseRef.current !== 'idle' && !captureInProgressRef.current) {
          resetAutoCapture();
        }
        return;
      }

      if (!evaluated.canAutoCapture) {
        if (autoCapturePhaseRef.current !== 'idle' || stableSinceRef.current !== null) {
          resetAutoCapture();
        }
        return;
      }

      if (
        autoCapturePhaseRef.current === 'countdown' ||
        autoCapturePhaseRef.current === 'capturing'
      ) {
        return;
      }

      const now = performance.now();
      if (stableSinceRef.current === null) {
        stableSinceRef.current = now;
      }
      const elapsed = now - stableSinceRef.current;
      const progress = Math.min(1, elapsed / STABILITY_HOLD_MS);
      autoCapturePhaseRef.current = 'stabilizing';
      setAutoCapturePhase('stabilizing');
      setStabilityProgress(progress);

      if (elapsed >= STABILITY_HOLD_MS) {
        startCountdown();
      }
    };

    const runTick = async () => {
      if (!active || guidanceInFlightRef.current || captureInProgressRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return;
      }
      if (video.currentTime === lastVideoTimeRef.current) return;
      lastVideoTimeRef.current = video.currentTime;

      const canonical = getCanonicalCaptureDimensions(
        video.videoWidth,
        video.videoHeight,
        LIVE_GUIDANCE_MAX_DIM
      );
      const nextIsPortrait = video.videoHeight > video.videoWidth;
      setIsPortraitStream((prev) => (prev === nextIsPortrait ? prev : nextIsPortrait));
      const w = canonical.width;
      const h = canonical.height;
      if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
        scratchCanvas.width = w;
        scratchCanvas.height = h;
      }

      const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      drawCroppedFrameToCanvas(ctx, video, canonical.crop, w, h, { mirrored: isMirrored });

      guidanceInFlightRef.current = true;
      try {
        const detection = await detectLiveFrame(scratchCanvas);
        if (!active || captureInProgressRef.current) return;
        setGuidanceModelReady(true);
        const nowAt = performance.now();
        const elapsedMs =
          lastGuidanceAtRef.current !== null ? nowAt - lastGuidanceAtRef.current : undefined;
        lastGuidanceAtRef.current = nowAt;
        const evaluated = evaluateGuidanceFromCanvas({
          sourceCanvas: scratchCanvas,
          facesCount: detection.facesCount,
          landmarks: detection.landmarks,
          previousPose: prevPoseSnapshotRef.current,
          elapsedMs,
          isMirrored,
          lightingCanvas,
          sharpnessCanvas,
        });
        prevPoseSnapshotRef.current = evaluated.poseSnapshot;
        guidanceRef.current = evaluated;
        setGuidance(evaluated);
        syncAutoCapture(evaluated);
      } catch {
        // Keep preview smooth if a transient frame fails
      } finally {
        guidanceInFlightRef.current = false;
      }
    };

    void runTick();
    guidanceTimerRef.current = window.setInterval(() => {
      void runTick();
    }, LIVE_GUIDANCE_INTERVAL_MS);

    return () => {
      active = false;
      if (guidanceTimerRef.current !== null) {
        window.clearInterval(guidanceTimerRef.current);
        guidanceTimerRef.current = null;
      }
      guidanceInFlightRef.current = false;
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      stableSinceRef.current = null;
    };
  }, [cameraActive, isProcessing, facingMode, streamVersion, resetAutoCapture, stopGuidanceLoop]);

  const refreshCameraDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videos = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(videos);
    } catch {
      // Ignore device enumeration errors
    }
  }, []);

  const runAnalysis = useCallback(
    async (photo: UploadedPhotoState) => {
      // One in-flight analysis at a time; repeated clicks must never cancel or duplicate work.
      if (analysisInFlightRef.current !== null) return;

      const reqId = ++analysisRequestIdRef.current;
      analysisInFlightRef.current = reqId;
      let navigatingToResults = false;

      setAnalysisError(null);
      setIsAnalyzing(true);
      setAnalysisStage('loading_model');

      try {
        // Paint the analysis overlay before the model work occupies the main thread.
        await new Promise<void>((resolve) => {
          if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(() => resolve());
          } else {
            setTimeout(resolve, 0);
          }
        });
        if (reqId !== analysisRequestIdRef.current) return;

        // Camera captures carry up to four extra frames for best-anchor selection
        // and median stabilization; uploads use the same pipeline on one frame.
        const frameUrls = photo.analysisFrameUrls?.length
          ? [photo.previewUrl, ...photo.analysisFrameUrls]
          : null;
        const analysisOptions = {
          onStage: (stage: AnalysisStage) => {
            if (reqId === analysisRequestIdRef.current) {
              setAnalysisStage(stage);
            }
          },
          isCancelled: () => reqId !== analysisRequestIdRef.current,
          manualOverrideWarning: photo.source === 'camera' ? captureWarning : null,
          source: photo.source,
        };
        const result = frameUrls
          ? await analyzePortraitFromFrames(frameUrls, analysisOptions)
          : await analyzePortraitFromUrl(photo.previewUrl, analysisOptions);

        if (reqId !== analysisRequestIdRef.current) return;

        const anchorIdx = result.captureStability?.anchorFrameIndex ?? 0;
        const hasSwappedAnchor =
          frameUrls !== null &&
          anchorIdx > 0 &&
          anchorIdx < frameUrls.length;
        const selectedPreviewUrl = hasSwappedAnchor
          ? frameUrls[anchorIdx]
          : photo.previewUrl;
        const remainingFrameUrls = hasSwappedAnchor
          ? frameUrls.filter((_, idx) => idx !== anchorIdx)
          : photo.analysisFrameUrls;

        setUploadedPhoto({
          ...photo,
          previewUrl: selectedPreviewUrl,
          analysisFrameUrls: remainingFrameUrls,
          width: result.imageWidth,
          height: result.imageHeight,
          analysis: result,
        });
        setOverlayMode('measurements');

        // Results reads the completed analysis from PortraitContext.
        navigatingToResults = true;
        router.prefetch('/results');
        router.push('/results');
      } catch (err) {
        if (reqId !== analysisRequestIdRef.current) return;

        if (err instanceof FacialAnalysisError) {
          setAnalysisError({
            code: err.code,
            message: err.message,
          });
        } else {
          setAnalysisError({
            code: 'model_error',
            message:
              'Facial analysis could not complete on this image. Please try another front-facing portrait.',
          });
        }
        setUploadedPhoto({
          ...photo,
          analysis: null,
        });
        setOverlayMode('original');
      } finally {
        if (analysisInFlightRef.current === reqId) {
          analysisInFlightRef.current = null;
        }
        if (reqId === analysisRequestIdRef.current) {
          if (!navigatingToResults) {
            setIsAnalyzing(false);
          } else {
            // Safety net: if navigation is interrupted, reveal the summary card instead of holding the overlay.
            window.setTimeout(() => {
              if (reqId === analysisRequestIdRef.current) setIsAnalyzing(false);
            }, 5000);
          }
        }
      }
    },
    [captureWarning, router, setUploadedPhoto]
  );

  const loadImageDimensions = (url: string): Promise<{ width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error('Could not read image dimensions.'));
      img.src = url;
    });
  };

  const processFile = async (file: File) => {
    setValidationError(null);
    setErrorMessage(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setValidationError({
        kind: 'format',
        title: 'Unsupported file format',
        message: 'Please choose a JPEG, PNG, or WebP photograph.',
        allowChooseAnother: true,
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setValidationError({
        kind: 'size',
        title: 'Image file is too large',
        message: 'Please select an image smaller than 15 MB.',
        allowChooseAnother: true,
      });
      return;
    }

    const requestId = ++fileRequestIdRef.current;
    analysisRequestIdRef.current += 1;
    analysisInFlightRef.current = null;
    setIsAnalyzing(false);
    setIsProcessing(true);

    try {
      const objectUrl = URL.createObjectURL(file);
      const { width, height } = await loadImageDimensions(objectUrl);

      if (requestId !== fileRequestIdRef.current) {
        URL.revokeObjectURL(objectUrl);
        return;
      }

      if (!isImageDecodableSize(width, height)) {
        URL.revokeObjectURL(objectUrl);
        setIsProcessing(false);
        setValidationError(createInvalidDimensionsError(width, height));
        return;
      }

      const nextPhoto: UploadedPhotoState = {
        previewUrl: objectUrl,
        fileName: file.name,
        width,
        height,
        sizeBytes: file.size,
        source: 'upload',
        mimeType: file.type,
        analysis: null,
      };

      setAnalysisError(null);
      setCaptureWarning(null);
      setOverlayMode('measurements');
      setUploadedPhoto(nextPhoto);
      setIsProcessing(false);
    } catch {
      if (requestId === fileRequestIdRef.current) {
        setValidationError({
          kind: 'decode',
          title: 'Could not open image',
          message:
            'We could not open that image file. Try exporting it as a standard JPEG or PNG.',
          allowChooseAnother: true,
        });
        setIsProcessing(false);
      }
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const startCamera = useCallback(
    async (options?: { nextFacing?: 'user' | 'environment'; deviceId?: string | null }) => {
      // Prevent simultaneous getUserMedia requests on rapid clicks or switches
      if (cameraInFlightRef.current) {
        return;
      }

      setErrorMessage(null);
      setCameraError(null);
      setCaptureWarning(null);

      const env = inspectCameraEnvironment();
      const envError = createEnvironmentCameraError(env);
      if (envError) {
        setCameraSupported(false);
        setCameraError(envError);
        return;
      }

      // Lock synchronously BEFORE any await (prevents overlapping getUserMedia during permissions.query)
      const requestId = ++cameraRequestIdRef.current;
      cameraInFlightRef.current = true;
      setCameraStarting(true);

      // Check current permission state without prompting
      let permissionStateBeforeRequest: CameraPermissionState = cameraPermissionState;
      if (typeof navigator.permissions?.query === 'function') {
        try {
          const status = await navigator.permissions.query({
            name: 'camera' as PermissionName,
          });
          if (requestId !== cameraRequestIdRef.current) {
            return;
          }
          permissionStateBeforeRequest = status.state as CameraPermissionState;
          setCameraPermissionState(permissionStateBeforeRequest);
        } catch {
          // Permissions API query unavailable for camera in this browser
        }
      }

      if (requestId !== cameraRequestIdRef.current) {
        return;
      }

      if (permissionStateBeforeRequest === 'denied') {
        stopCamera();
        setCameraError(createPermissionBlockedError());
        return;
      }

      const desiredFacing = options?.nextFacing ?? facingMode;
      const desiredDeviceId = options?.deviceId ?? null;

      // Stop any existing tracks cleanly before opening the next stream
      stopGuidanceLoop();
      stopStreamTracks();

      const facingConstraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: desiredFacing },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      };

      const primaryConstraints: MediaStreamConstraints = desiredDeviceId
        ? {
            video: {
              deviceId: { exact: desiredDeviceId },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          }
        : facingConstraints;

      const isConstraintError = (err: unknown) => {
        const name = getCameraErrorName(err);
        return (
          name === 'OverconstrainedError' ||
          name === 'ConstraintNotSatisfiedError'
        );
      };

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
        } catch (firstErr) {
          const firstName = getCameraErrorName(firstErr);
          if (
            desiredDeviceId &&
            (isConstraintError(firstErr) || firstName === 'NotFoundError')
          ) {
            try {
              stream = await navigator.mediaDevices.getUserMedia(facingConstraints);
            } catch (secondErr) {
              if (isConstraintError(secondErr)) {
                stream = await navigator.mediaDevices.getUserMedia({
                  video: true,
                  audio: false,
                });
              } else {
                throw secondErr;
              }
            }
          } else if (isConstraintError(firstErr)) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw firstErr;
          }
        }

        if (requestId !== cameraRequestIdRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const videoTracks = stream.getVideoTracks();
        if (videoTracks.length === 0) {
          stream.getTracks().forEach((track) => track.stop());
          throw Object.assign(new Error('No video track available.'), {
            name: 'NotFoundError',
          });
        }

        const track = videoTracks[0];
        const settings = track?.getSettings?.();
        const resolvedFacing =
          settings?.facingMode === 'environment'
            ? 'environment'
            : settings?.facingMode === 'user'
              ? 'user'
              : desiredFacing;

        const handleTrackEnded = () => {
          if (requestId !== cameraRequestIdRef.current) return;
          stopCamera();
          setCameraError({
            code: 'unknown',
            title: 'Camera disconnected',
            message:
              'Your camera stream ended unexpectedly. Check that your webcam is connected and not taken over by another app, then try again.',
            instructions: [
              'Reconnect your camera if using an external webcam.',
              'Close other apps that may have claimed the camera, then click Retry camera.',
              'Or switch to Upload photo to continue.',
            ],
            canRetry: true,
          });
        };
        track.addEventListener?.('ended', handleTrackEnded);
        trackEndedCleanupRef.current = () => {
          track.removeEventListener?.('ended', handleTrackEnded);
        };

        setCameraPermissionState('granted');
        setFacingMode(resolvedFacing);
        setActiveDeviceId(settings?.deviceId ?? null);
        streamRef.current = stream;
        setCameraActive(true);
        setStreamVersion((v) => v + 1);
        void refreshCameraDevices();
      } catch (err) {
        if (requestId !== cameraRequestIdRef.current) {
          return;
        }
        const classified = classifyCameraAccessError(err, {
          permissionStateBeforeRequest,
          env,
        });
        if (classified.code === 'permission_blocked') {
          setCameraPermissionState('denied');
        }
        stopCamera();
        setCameraError(classified);
      } finally {
        if (requestId === cameraRequestIdRef.current) {
          cameraInFlightRef.current = false;
          setCameraStarting(false);
        }
      }
    },
    [
      cameraPermissionState,
      facingMode,
      refreshCameraDevices,
      stopCamera,
      stopGuidanceLoop,
      stopStreamTracks,
    ]
  );

  const handleSwitchCamera = () => {
    if (cameraInFlightRef.current) return;
    if (videoDevices.length > 1) {
      const currentIdx = videoDevices.findIndex((d) => d.deviceId === activeDeviceId);
      const nextDevice = videoDevices[(currentIdx + 1) % videoDevices.length];
      void startCamera({ deviceId: nextDevice.deviceId });
    } else {
      const nextFacing = facingMode === 'user' ? 'environment' : 'user';
      void startCamera({ nextFacing });
    }
  };

  const captureSnapshotRef = useRef<(manualOverride?: boolean, fromAuto?: boolean) => void>(
    () => {}
  );

  const captureSnapshot = useCallback(
    (manualOverride = false, fromAuto = false) => {
      if (captureInProgressRef.current && !fromAuto) return;
      const video = videoRef.current;
      if (!cameraActiveRef.current || !video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        captureInProgressRef.current = false;
        resetAutoCapture();
        setErrorMessage('Camera frame is still warming up. Please try again in a moment.');
        return;
      }

      const currentGuidance = guidanceRef.current;
      if (fromAuto && !currentGuidance.canAutoCapture) {
        captureInProgressRef.current = false;
        resetAutoCapture();
        return;
      }

      captureInProgressRef.current = true;
      resetAutoCapture();

      const warningNote =
        manualOverride && currentGuidance.isSuboptimal
          ? `Captured manually while: ${currentGuidance.primaryMessage} Measurements may be less reliable if pose, focus, or lighting are uneven.`
          : null;

      setIsProcessing(true);
      setErrorMessage(null);
      setAnalysisError(null);
      setCaptureWarning(warningNote);

      const canonical = getCanonicalCaptureDimensions(video.videoWidth, video.videoHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canonical.width;
      canvas.height = canonical.height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        captureInProgressRef.current = false;
        setErrorMessage('Unable to capture a snapshot on this device.');
        setIsProcessing(false);
        return;
      }

      const captureSessionId = cameraRequestIdRef.current;
      const sessionLive = () =>
        cameraRequestIdRef.current === captureSessionId &&
        cameraActiveRef.current &&
        Boolean(
          videoRef.current &&
            videoRef.current.readyState >= 2 &&
            videoRef.current.videoWidth
        );

      // Draws the exact same centered crop rectangle shown in preview and live
      // guidance (mirrored for the front camera) at standardized resolution.
      const grabFrame = (): Promise<Blob | null> =>
        new Promise((resolve) => {
          const live = videoRef.current;
          if (!sessionLive() || !live) {
            resolve(null);
            return;
          }
          const liveCanonical = getCanonicalCaptureDimensions(live.videoWidth, live.videoHeight);
          drawCroppedFrameToCanvas(ctx, live, liveCanonical.crop, canvas.width, canvas.height, {
            mirrored: facingMode === 'user',
          });
          canvas.toBlob((blob) => {
            resolve(cameraRequestIdRef.current === captureSessionId ? blob : null);
          }, 'image/jpeg', 0.95);
        });

      // Grab CAPTURE_FRAME_COUNT frames ~CAPTURE_FRAME_INTERVAL_MS apart so the
      // analysis can median-combine them and cancel landmark jitter. The
      // camera stays live until every frame is collected.
      void (async () => {
        const blobs: Array<Blob | null> = [await grabFrame()];
        for (let i = 1; i < CAPTURE_FRAME_COUNT; i += 1) {
          await new Promise((resolve) =>
            window.setTimeout(resolve, CAPTURE_FRAME_INTERVAL_MS)
          );
          if (cameraRequestIdRef.current !== captureSessionId) break;
          blobs.push(await grabFrame());
        }

        // Camera stopped / switched / retaken while frames were being
        // collected: discard this capture so stale frames can never land.
        if (cameraRequestIdRef.current !== captureSessionId) {
          captureInProgressRef.current = false;
          setIsProcessing(false);
          return;
        }

        const primaryBlob = blobs[0];
        if (!primaryBlob) {
          captureInProgressRef.current = false;
          setErrorMessage('Could not encode snapshot image. Please try again.');
          setIsProcessing(false);
          return;
        }

        // Cancel any in-flight file load or analysis so stale results cannot overwrite this capture
        fileRequestIdRef.current += 1;
        analysisRequestIdRef.current += 1;
        analysisInFlightRef.current = null;

        const previewUrl = URL.createObjectURL(primaryBlob);
        const analysisFrameUrls = blobs
          .slice(1)
          .filter((blob): blob is Blob => blob !== null)
          .map((blob) => URL.createObjectURL(blob));

        stopCamera();
        const nextPhoto: UploadedPhotoState = {
          previewUrl,
          analysisFrameUrls: analysisFrameUrls.length > 0 ? analysisFrameUrls : undefined,
          fileName: fromAuto ? 'camera-auto-portrait.jpg' : 'camera-portrait.jpg',
          width: canvas.width,
          height: canvas.height,
          sizeBytes: primaryBlob.size,
          source: 'camera',
          mimeType: 'image/jpeg',
          analysis: null,
        };
        setIsAnalyzing(false);
        setOverlayMode('measurements');
        setUploadedPhoto(nextPhoto);
        setIsProcessing(false);
      })();
    },
    [facingMode, resetAutoCapture, setUploadedPhoto, stopCamera]
  );

  useEffect(() => {
    captureSnapshotRef.current = captureSnapshot;
  }, [captureSnapshot]);

  const handleToggleAutoCapture = () => {
    setAutoCaptureEnabled((prev) => {
      const next = !prev;
      autoCaptureEnabledRef.current = next;
      if (!next) {
        resetAutoCapture();
      }
      return next;
    });
  };

  const handleModeSwitch = (nextMode: 'upload' | 'camera') => {
    setValidationError(null);
    setCameraError(null);
    setErrorMessage(null);
    setCaptureWarning(null);
    if (nextMode !== 'camera') {
      stopCamera();
    }
    setMode(nextMode);
  };

  const handleChooseAnotherImage = () => {
    // Open the always-mounted file input synchronously so mobile browsers preserve user gesture activation
    fileInputRef.current?.click();
    if (mode !== 'upload') {
      handleModeSwitch('upload');
    }
  };

  const handleRetake = () => {
    const wasCamera = uploadedPhoto?.source === 'camera';
    fileRequestIdRef.current += 1;
    analysisRequestIdRef.current += 1;
    analysisInFlightRef.current = null;
    setIsProcessing(false);
    setIsAnalyzing(false);
    setValidationError(null);
    setCameraError(null);
    setErrorMessage(null);
    setAnalysisError(null);
    setCaptureWarning(null);
    setOverlayMode('measurements');
    setUploadedPhoto(null);

    if (wasCamera) {
      setMode('camera');
      void startCamera({ nextFacing: facingMode });
    } else {
      setMode('upload');
    }
  };

  const handleRemove = () => {
    fileRequestIdRef.current += 1;
    analysisRequestIdRef.current += 1;
    analysisInFlightRef.current = null;
    stopCamera();
    setIsProcessing(false);
    setIsAnalyzing(false);
    setValidationError(null);
    setCameraError(null);
    setErrorMessage(null);
    setAnalysisError(null);
    setCaptureWarning(null);
    setOverlayMode('measurements');
    setUploadedPhoto(null);
  };

  const analysis = uploadedPhoto?.analysis ?? null;
  const primaryProfile = analysis?.primaryShape
    ? FACE_SHAPE_MAP[analysis.primaryShape]
    : null;
  const secondaryProfile =
    analysis?.secondaryShape ? FACE_SHAPE_MAP[analysis.secondaryShape] : null;

  const activeStageIndex = Math.max(
    0,
    ANALYSIS_STEPS.findIndex((s) => s.id === analysisStage)
  );

  const statusTone =
    autoCapturePhase === 'countdown' || autoCapturePhase === 'capturing'
      ? {
          dot: 'bg-[var(--accent)]',
          pill: 'bg-[var(--background)] text-[var(--text)]',
          oval: 'border-[var(--accent)]',
        }
      : guidance.status === 'ready'
        ? {
            dot: 'bg-[var(--accent)]',
            pill: 'bg-[var(--background)] text-[var(--text)]',
            oval: 'border-[var(--accent)]',
          }
        : guidance.status === 'adjusting'
          ? {
              dot: 'bg-[var(--photo-overlay-accent)]',
              pill: 'bg-[var(--photo-scrim)] text-[var(--photo-overlay-ink)] border border-[var(--photo-overlay-accent)]/40',
              oval: 'border-[var(--accent)]/85',
            }
          : {
              dot: 'bg-[var(--text-muted)]',
              pill: 'bg-[var(--photo-scrim)] text-[var(--photo-overlay-ink)]/92 border border-[var(--photo-overlay-ink)]/18',
              oval: 'border-[var(--photo-overlay-ink)]/50',
            };

  const liveStatusLabel = !guidanceModelReady
    ? 'Initializing guidance…'
    : autoCapturePhase === 'countdown'
      ? 'Hold still'
      : autoCapturePhase === 'stabilizing'
        ? "You're ready"
        : autoCapturePhase === 'capturing'
          ? 'Capturing'
          : guidance.statusLabel;

  const liveInstructionMessage = !guidanceModelReady
    ? 'Preparing on-device face alignment…'
    : autoCapturePhase === 'countdown' && countdownValue !== null
      ? `Capturing in ${countdownValue}…`
      : autoCapturePhase === 'stabilizing'
        ? "You're ready — hold still"
        : autoCapturePhase === 'capturing'
          ? 'Captured — preparing your photo…'
          : guidance.primaryMessage;

  const ringProgress =
    autoCapturePhase === 'capturing'
      ? 1
      : autoCapturePhase === 'countdown' && countdownValue !== null
        ? (COUNTDOWN_SECONDS - countdownValue + 1) / COUNTDOWN_SECONDS
        : autoCapturePhase === 'stabilizing'
          ? stabilityProgress * 0.25
          : 0;

  const currentStage: 1 | 2 | 3 = uploadedPhoto
    ? 3
    : cameraActive || isProcessing
      ? 2
      : 1;

  const videoResolution =
    cameraActive && videoRef.current?.videoWidth
      ? `${videoRef.current.videoWidth} × ${videoRef.current.videoHeight} px`
      : null;

  return (
    <div className="animate-page-enter bg-[var(--background)]">
      {/* Always-mounted file input so Replace Photo works from any stage */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelect}
        className="sr-only"
        aria-label="Upload portrait photograph"
      />

      {/* Calm studio header with unboxed metadata and quick chapter links */}
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-9 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                Private Face Analysis Studio
              </p>
              <h1 className="font-serif text-[clamp(2.3rem,4.2vw,3.5rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)]">
                Analyze your proportions <em className="italic text-[var(--accent)]">on-device</em>.
              </h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[var(--text-secondary)] pt-1 tabular-nums">
                <span>478 MediaPipe landmarks</span>
                <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
                <span>6 reference silhouettes</span>
                <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
                <span>Zero server uploads</span>
              </p>
            </div>
            <div className="lg:col-span-4 space-y-3">
              <CaliperRule color="var(--accent)" className="w-36 h-3" />
              <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                Upload a front-facing photo or use guided live camera capture. Full landmark overlays, ratios, and styling guidance stay privately in your browser.
              </p>
              <nav
                aria-label="Analyzer guide sections"
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] font-medium text-[var(--text)]"
              >
                <a href="#six-face-shapes" className="hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap">
                  Six shapes
                </a>
                <a href="#comparison-table" className="hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap">
                  Comparison
                </a>
                <a href="#methodology" className="hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap">
                  Methodology
                </a>
                <a href="#analyzer-faq" className="hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap">
                  FAQ
                </a>
              </nav>
            </div>
          </div>

          {/* At-a-glance report contents (compact so upload/camera workspace stays immediately visible) */}
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-7 pt-6 border-t border-[var(--border)] text-[12.5px]">
            {[
              ['Annotated overlay', '478 landmarks, FH/CB/JW spans & contour angle'],
              ['6 ratios & thirds', 'Reliability flags mark uncertain measurements'],
              ['6-shape comparison', 'Relative fit scores & blended-shape nuance'],
              ['Tailored styling', 'Optional Men / Women / All hair, frames & beards'],
            ].map(([title, note]) => (
              <div key={title} className="space-y-0.5 min-w-0">
                <dt className="font-semibold text-[var(--text)]">{title}</dt>
                <dd className="text-[var(--text-secondary)] leading-snug">{note}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Main studio workspace */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-8 lg:py-12 space-y-8">
        {/* Stage indicator + Stage 1 method switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-[var(--border)]">
          <ol className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]" aria-label="Studio steps">
            {[
              { id: 1, label: 'Choose method' },
              { id: 2, label: 'Capture' },
              { id: 3, label: 'Analyze' },
            ].map((step) => {
              const active = currentStage === step.id;
              const complete = currentStage > step.id;
              return (
                <li
                  key={step.id}
                  className={`inline-flex items-center gap-2 ${
                    active
                      ? 'text-[var(--text)] font-semibold'
                      : complete
                        ? 'text-[var(--accent-deep)]'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] tabular-nums inline-flex items-center justify-center ${
                      active
                        ? 'bg-[var(--text)] text-[var(--background)]'
                        : complete
                          ? 'bg-[var(--accent)]/25 text-[var(--accent-deep)]'
                          : 'bg-[var(--surface-strong)] text-[var(--text-muted)]'
                    }`}
                  >
                    {complete ? <Check className="w-3 h-3" strokeWidth={2.4} /> : step.id}
                  </span>
                  <span>{step.label}</span>
                </li>
              );
            })}
          </ol>

          {!uploadedPhoto && (
            <div
              className="grid grid-cols-2 sm:inline-flex items-center gap-1 rounded-full bg-[var(--surface)] p-1 w-full sm:w-auto"
              role="tablist"
              aria-label="Capture method"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'upload'}
                onClick={() => handleModeSwitch('upload')}
                className={`justify-center min-h-[42px] px-4 sm:px-5 py-2.5 rounded-full text-[13px] font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] ${
                  mode === 'upload'
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                Upload a Photo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'camera'}
                onClick={() => handleModeSwitch('camera')}
                className={`justify-center min-h-[42px] px-4 sm:px-5 py-2.5 rounded-full text-[13px] font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] ${
                  mode === 'camera'
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                <Camera className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                Use Live Camera
              </button>
            </div>
          )}
        </div>

        {/* Relevant validation / camera / capture alerts (Level 2 — never hidden) */}
        {validationError && (
          <ImageValidationAlert
            error={validationError}
            onChooseAnother={handleChooseAnotherImage}
          />
        )}

        {cameraError && (
          <div
            role="alert"
            className="rounded-2xl border border-[var(--accent)]/55 bg-[var(--surface)] p-5 sm:p-6 text-[var(--text)]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-deep)]" strokeWidth={1.8} />
              <div className="min-w-0 flex-1 space-y-2.5">
                <p className="text-[14.5px] font-semibold text-[var(--text)]">
                  {cameraError.title}
                </p>
                <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  {cameraError.message}
                </p>
                {cameraError.instructions.length > 0 && (
                  <ol className="list-decimal list-inside space-y-1 text-[13px] leading-relaxed text-[var(--text)]/85">
                    {cameraError.instructions.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                )}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {cameraError.canRetry && (
                    <button
                      type="button"
                      onClick={() => void startCamera({ nextFacing: facingMode })}
                      disabled={cameraStarting}
                      className="btn-primary px-5 py-2.5 text-[13px] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Try again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('upload')}
                    className="btn-secondary bg-[var(--background)] px-5 py-2.5 text-[13px] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload a Photo
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 p-5 rounded-2xl border border-[var(--accent)]/50 bg-[var(--surface)] text-[var(--text)] text-[14px]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-deep)]" />
            <p>{errorMessage}</p>
          </div>
        )}

        {/* STAGE 3 — Post-capture / Photo ready / Analyzing / Results summary */}
        {uploadedPhoto ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start animate-fade-up">
            {/* Portrait preview (clean before analysis; overlays unlock after analysis) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="relative">
                <PortraitAnalysisViewer
                  imageUrl={uploadedPhoto.previewUrl}
                  imageWidth={uploadedPhoto.width}
                  imageHeight={uploadedPhoto.height}
                  alt="Selected portrait photograph"
                  analysis={analysis}
                  mode={overlayMode}
                  onModeChange={setOverlayMode}
                  showModeToggle={Boolean(analysis)}
                />
                {isAnalyzing && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-4 sm:inset-6 rounded-2xl overflow-hidden"
                  >
                    <div className="w-full h-full relative">
                      <div className="animate-scan-hairline absolute inset-x-0 top-0 h-[1.5px] bg-[var(--accent)]" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Single focused stage panel beside preview */}
            <div className="lg:col-span-5 space-y-5">
              {isAnalyzing ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="p-7 sm:p-8 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] space-y-6"
                >
                  <div className="flex items-start gap-3.5">
                    <Loader2 className="w-5 h-5 text-[var(--accent-deep)] animate-spin shrink-0 mt-1" />
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                        Analyzing on-device
                      </p>
                      <h2 className="font-serif text-[26px] leading-tight text-[var(--text)]">
                        {STAGE_COPY[analysisStage].title}
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                        {STAGE_COPY[analysisStage].detail}
                      </p>
                    </div>
                  </div>

                  <ol className="grid grid-cols-3 gap-2 pt-1 text-[11.5px]">
                    {ANALYSIS_STEPS.map((step, idx) => {
                      const completed = idx < activeStageIndex;
                      const current = idx === activeStageIndex;
                      return (
                        <li key={step.id} className="space-y-2">
                          <span
                            className={`block h-[2px] rounded-full transition-colors duration-300 ${
                              completed
                                ? 'bg-[var(--accent)]'
                                : current
                                  ? 'bg-[var(--text)]'
                                  : 'bg-[var(--border-strong)]'
                            }`}
                          />
                          <span
                            className={`block truncate ${
                              completed || current ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {step.label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : analysisError ? (
                <div
                  role="alert"
                  className="p-7 sm:p-8 rounded-[24px] border border-[var(--accent)]/40 bg-[var(--surface)] text-[var(--text)] space-y-5"
                >
                  <div className="flex items-start gap-3.5">
                    <AlertCircle className="w-5 h-5 text-[var(--accent-deep)] shrink-0 mt-1" />
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                        Needs another photo
                      </p>
                      <h2 className="font-serif text-[28px] leading-snug text-[var(--text)]">
                        {analysisError.code === 'multiple_faces'
                          ? 'Multiple faces detected'
                          : analysisError.code === 'no_face'
                            ? 'No clear face found'
                            : analysisError.code === 'partial_crop'
                              ? 'Face is partially cropped'
                              : analysisError.code === 'extreme_pose'
                                ? 'Head angle is too turned'
                                : analysisError.code === 'unstable_capture'
                                  ? 'Capture wasn’t steady enough'
                                  : analysisError.code === 'incomplete_landmarks'
                                    ? 'Insufficient facial landmarks'
                                    : analysisError.code === 'small_face'
                                      ? 'Face span is too small'
                                      : 'Analysis needs another try'}
                      </h2>
                      <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                        {analysisError.message}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {analysisError.code === 'model_error' ? (
                      <button
                        type="button"
                        onClick={() => void runAnalysis(uploadedPhoto)}
                        className="btn-primary px-6 py-3 text-[13.5px] cursor-pointer whitespace-nowrap"
                      >
                        Retry Analysis
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRetake}
                        className="btn-primary px-6 py-3 text-[13.5px] cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {uploadedPhoto.source === 'camera' ? 'Retake' : 'Replace Photo'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleChooseAnotherImage}
                      className="btn-secondary inline-flex items-center gap-1.5 px-4 py-3 text-[13px] cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload another
                    </button>
                    <button
                      type="button"
                      onClick={handleRemove}
                      className="inline-flex items-center gap-1.5 px-3 py-3 rounded-full text-[13px] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : analysis ? (
                <div className="p-7 sm:p-8 rounded-[24px] border border-[var(--accent)]/40 bg-[var(--surface)] text-[var(--text)] space-y-6">
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      {primaryProfile ? 'Analysis Complete' : 'Insufficient reliable measurements'}
                    </p>
                    <h2 className="font-serif text-[34px] leading-none text-[var(--text)]">
                      {primaryProfile ? primaryProfile.name : 'No definitive shape assigned'}
                      {secondaryProfile && (
                        <span className="italic text-[var(--accent-deep)] font-normal text-[22px] block mt-1.5">
                          with {secondaryProfile.name} nuance
                        </span>
                      )}
                    </h2>
                    <p className="text-[13px] text-[var(--accent-deep)] tabular-nums">
                      {primaryProfile
                        ? `${
                            analysis.confidenceLevel === 'high'
                              ? 'High'
                              : analysis.confidenceLevel === 'moderate'
                                ? 'Moderate'
                                : 'Borderline'
                          } shape-call confidence · ${analysis.confidenceScore}/100`
                        : 'Measurements too limited for a shape call'}
                    </p>
                  </div>

                  <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                    {analysis.summary}
                  </p>

                  <dl className="grid grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
                      <dt className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                        Height ÷ Width
                      </dt>
                      <dd className="text-[20px] font-serif text-[var(--text)] tabular-nums mt-0.5">
                        {analysis.measurements.faceHeightToWidthRatio}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
                      <dt className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                        Forehead ÷ Cheek
                      </dt>
                      <dd className="text-[20px] font-serif text-[var(--text)] tabular-nums mt-0.5">
                        {analysis.measurements.foreheadToCheekboneRatio}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
                      <dt className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                        Jaw ÷ Cheek
                      </dt>
                      <dd className="text-[20px] font-serif text-[var(--text)] tabular-nums mt-0.5">
                        {analysis.measurements.jawToCheekboneRatio}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
                      <dt className="text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                        Thirds (U/M/L)
                      </dt>
                      <dd className="text-[15px] font-medium text-[var(--text)] tabular-nums mt-1.5">
                        {Math.round(analysis.measurements.verticalThirds.upper)}/
                        {Math.round(analysis.measurements.verticalThirds.middle)}/
                        {Math.round(analysis.measurements.verticalThirds.lower)}
                      </dd>
                    </div>
                  </dl>

                  {(analysis.warnings.length > 0 ||
                    (analysis.reliability?.unreliableMeasurements.length ?? 0) > 0) && (
                    <div
                      role="status"
                      className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/35 p-4 space-y-2 text-[12.5px] text-[var(--text)]"
                    >
                      {analysis.warnings.map((warning) => (
                        <p key={warning} className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-deep)]" />
                          <span>{warning}</span>
                        </p>
                      ))}
                      {analysis.reliability &&
                        analysis.reliability.unreliableMeasurements.length > 0 && (
                          <p className="pt-0.5 text-[var(--text-secondary)]">
                            Reduced reliability on:{' '}
                            <span className="font-semibold text-[var(--text)]">
                              {analysis.reliability.unreliableMeasurements
                                .map((item) => item.label)
                                .join(' · ')}
                            </span>
                          </p>
                        )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      href="/results"
                      className="group btn-primary px-6 py-3 text-[13.5px] whitespace-nowrap"
                    >
                      View Full Report
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </Link>
                    <button
                      type="button"
                      onClick={handleRetake}
                      className="btn-secondary inline-flex items-center gap-1.5 px-4 py-3 text-[13px] cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {uploadedPhoto.source === 'camera' ? 'Retake' : 'Replace Photo'}
                    </button>
                    <Link
                      href="/results#measurement-report"
                      className="text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap"
                    >
                      Jump to ratios
                    </Link>
                  </div>
                </div>
              ) : (
                /* Photo Ready review state — clear status + single obvious primary action */
                <div className="p-7 sm:p-8 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] space-y-6">
                  <div className="space-y-2.5">
                    <p className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--cta-fg)] inline-flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" strokeWidth={2.6} />
                      </span>
                      Photo Ready
                    </p>
                    <h2 className="font-serif text-[30px] leading-tight text-[var(--text)]">
                      {captureWarning
                        ? 'Ready to analyze with caution.'
                        : 'Your photo is ready for analysis.'}
                    </h2>
                    <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                      {uploadedPhoto.source === 'camera'
                        ? 'Check that your full face is clear and straight on, then continue to measure your proportions.'
                        : 'Make sure your face is well lit and facing forward, then start your on-device analysis.'}
                    </p>
                  </div>

                  {captureWarning && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 p-4 rounded-xl bg-[var(--background)] border border-[var(--accent)]/45 text-[13px] leading-relaxed text-[var(--text-secondary)]"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-deep)]" />
                      <p>{captureWarning}</p>
                    </div>
                  )}

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => void runAnalysis(uploadedPhoto)}
                      disabled={isAnalyzing}
                      className="group btn-primary w-full py-3.5 px-6 text-[14.5px] cursor-pointer whitespace-nowrap"
                    >
                      Analyze Photo
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={
                          uploadedPhoto.source === 'camera'
                            ? handleRetake
                            : handleChooseAnotherImage
                        }
                        className="btn-secondary bg-[var(--background)] py-2.5 px-4 text-[13px] cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {uploadedPhoto.source === 'camera' ? 'Retake' : 'Replace Photo'}
                      </button>
                      <button
                        type="button"
                        onClick={handleRemove}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-transparent text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-strong)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : mode === 'upload' ? (
          /* STAGE 2A — Upload workspace */
          <div className="space-y-8">
            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              className={`relative px-8 py-14 lg:py-20 min-h-[420px] rounded-[26px] flex flex-col items-center justify-center text-center border-2 border-dashed transition-colors duration-200 ${
                isDragging
                  ? 'border-[var(--accent)] bg-[var(--surface-strong)]'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]/75'
              }`}
            >
              <ViewportBrackets
                color={isDragging ? 'var(--accent)' : 'rgba(198, 167, 131, 0.45)'}
                size={20}
              />

              {isProcessing ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="space-y-4 flex flex-col items-center"
                >
                  <Loader2 className="w-8 h-8 text-[var(--accent)] animate-spin" strokeWidth={1.6} />
                  <p className="font-serif text-[28px] text-[var(--text)]">
                    Preparing your photo…
                  </p>
                  <p className="text-[13.5px] text-[var(--text-secondary)]">
                    Checking format and dimensions locally inside your browser.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center max-w-md space-y-5">
                  <ContourProfileMark stroke="var(--accent)" className="w-24 h-30" />
                  <div className="space-y-2">
                    <h2 className="font-serif text-[32px] leading-tight text-[var(--text)]">
                      {isDragging ? 'Drop your photo here' : 'Upload a front-facing photo'}
                    </h2>
                    <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                      Drag and drop an image here, or choose one from your device.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-primary px-8 py-3.5 text-[14px] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" strokeWidth={1.7} />
                    Select Photo
                  </button>
                  <p className="text-[12.5px] text-[var(--text-muted)]">
                    JPEG, PNG, or WebP · Up to 15 MB · Smaller photos accepted when your face is clear
                  </p>
                </div>
              )}
            </div>

            {/* Quiet, unboxed 4-tip strip (Level 2 — helpful without clutter) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
              {[
                {
                  index: '01',
                  title: 'Face straight on',
                  text: 'Keep your chin level and look directly at the camera.',
                },
                {
                  index: '02',
                  title: 'Keep contours visible',
                  text: 'Pull hair back slightly so hairline and jaw edges show.',
                },
                {
                  index: '03',
                  title: 'Use even daylight',
                  text: 'Stand facing soft window light to reduce harsh shadows.',
                },
                {
                  index: '04',
                  title: 'Remove glasses briefly',
                  text: 'Frames can cover cheekbone and brow boundaries.',
                },
              ].map((tip) => (
                <div key={tip.index} className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)] tabular-nums">
                    {tip.index}
                  </p>
                  <h3 className="text-[14.5px] font-semibold text-[var(--text)]">{tip.title}</h3>
                  <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">{tip.text}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* STAGE 2B — Live camera workspace */
          <div className="space-y-6">
            {!cameraActive ? (
              <div className="relative rounded-[26px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-8 py-16 lg:py-20 min-h-[420px] flex flex-col items-center justify-center text-center overflow-hidden">
                <ViewportBrackets color="rgba(198, 167, 131, 0.45)" size={20} />
                <ContourProfileMark stroke="var(--accent)" className="w-24 h-30 mb-6" />
                <h2 className="font-serif text-[32px] leading-tight text-[var(--text)] mb-2">
                  Live camera studio
                </h2>
                <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-md mb-7">
                  {!cameraSupported
                    ? 'Live camera access is unavailable in this browser or window. Switch to Upload a Photo to continue.'
                    : cameraPermissionState === 'denied'
                      ? 'Camera access is currently blocked. Enable it in your browser settings, then check again below.'
                      : 'We guide your framing in real time and capture automatically once you hold steady. Permission is requested only when you click below.'}
                </p>
                <button
                  type="button"
                  onClick={() => void startCamera({ nextFacing: 'user' })}
                  disabled={!cameraSupported || cameraStarting}
                  className="btn-primary px-8 py-3.5 text-[14px] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {cameraStarting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Starting camera…
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      {cameraPermissionState === 'denied'
                        ? 'Check permission & try again'
                        : 'Enable Camera'}
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                {/* Main camera preview (visual priority) */}
                <div className="lg:col-span-7 xl:col-span-8 rounded-[26px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] overflow-hidden">
                  <div
                    className={`relative bg-[var(--surface)] overflow-hidden ${
                      isPortraitStream ? 'aspect-[3/4] max-w-[540px] mx-auto' : 'aspect-[4/3]'
                    }`}
                  >
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${
                        facingMode === 'user' ? 'scale-x-[-1]' : ''
                      }`}
                    />
                    <ViewportBrackets color="rgba(198, 167, 131, 0.55)" size={20} />

                    {shutterFlash && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-[var(--background)] pointer-events-none animate-shutter-flash z-20"
                      />
                    )}

                    {/* Minimal top status & switch button */}
                    <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none z-10">
                      <span
                        role="status"
                        aria-live="polite"
                        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12px] font-semibold tracking-[0.02em] ${statusTone.pill}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${statusTone.dot}`} />
                        {liveStatusLabel}
                      </span>

                      {videoDevices.length > 1 && (
                        <button
                          type="button"
                          onClick={handleSwitchCamera}
                          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--photo-scrim)] text-[var(--photo-overlay-ink)] text-[12px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
                          aria-label="Switch camera"
                        >
                          <SwitchCamera className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Switch camera</span>
                        </button>
                      )}
                    </div>

                    {/* Standardized framing oval aligned to targetCenterY & canonical height band */}
                    <div className="absolute inset-0 pointer-events-none">
                      <div
                        className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 aspect-[3/4] rounded-[50%] border-2 transition-colors duration-300 ${statusTone.oval} shadow-[0_0_0_9999px_rgba(8,8,8,0.52)]`}
                        style={{
                          top: `${OVAL_GUIDE_GEOMETRY.targetCenterY * 100}%`,
                          height: `${OVAL_GUIDE_GEOMETRY.targetHeightRatio * 100}%`,
                        }}
                      >
                        <svg
                          viewBox="0 0 200 266"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                          className="absolute -inset-[4px] w-[calc(100%+8px)] h-[calc(100%+8px)]"
                        >
                          <path
                            d="M 100 3 A 97 130 0 1 1 99.99 3 Z"
                            fill="none"
                            stroke="rgba(198, 167, 131, 0.2)"
                            strokeWidth="3"
                          />
                          {ringProgress > 0 && (
                            <path
                              d="M 100 3 A 97 130 0 1 1 99.99 3 Z"
                              pathLength={100}
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth="4"
                              strokeLinecap="round"
                              strokeDasharray={100}
                              strokeDashoffset={100 * (1 - ringProgress)}
                              className="transition-[stroke-dashoffset] duration-300 ease-out"
                            />
                          )}
                        </svg>

                        <span className="absolute left-1/2 top-4 bottom-4 w-px -translate-x-1/2 bg-[var(--background)]/18" />
                        <span className="absolute top-[42%] left-4 right-4 h-px bg-[var(--background)]/18" />

                        {autoCapturePhase === 'countdown' && countdownValue !== null && (
                          <div
                            aria-live="assertive"
                            aria-atomic="true"
                            className="absolute inset-0 flex items-center justify-center"
                          >
                            <span
                              key={countdownValue}
                              className="w-20 h-20 rounded-full bg-[var(--photo-scrim)] border border-[var(--photo-overlay-accent)]/75 flex items-center justify-center font-serif text-[46px] leading-none text-[var(--photo-overlay-ink)] tabular-nums animate-countdown-tick"
                            >
                              {countdownValue}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Concise single instruction line */}
                    <div className="absolute bottom-4 inset-x-4 flex justify-center pointer-events-none z-10">
                      <p
                        role="status"
                        aria-live="polite"
                        className="px-4 py-2 rounded-full bg-[var(--photo-scrim)] text-[var(--photo-overlay-ink)] text-[13px] font-medium text-center max-w-[92%]"
                      >
                        {liveInstructionMessage}
                      </p>
                    </div>
                  </div>

                  {/* Calm camera controls toolbar — single primary action */}
                  <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)] border-t border-[var(--border)]">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleToggleAutoCapture}
                        role="switch"
                        aria-checked={autoCaptureEnabled}
                        className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                          autoCaptureEnabled
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent-deep)]'
                            : 'bg-[var(--background)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full transition-colors ${
                            autoCaptureEnabled ? 'bg-[var(--accent-deep)]' : 'bg-[var(--text-muted)]'
                          }`}
                        />
                        Auto-capture {autoCaptureEnabled ? 'on' : 'off'}
                      </button>

                      <button
                        type="button"
                        onClick={stopCamera}
                        className="min-h-[40px] px-3.5 py-2 rounded-full text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-strong)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Stop camera
                      </button>
                    </div>

                    {guidance.status === 'ready' || !guidanceModelReady ? (
                      <button
                        type="button"
                        onClick={() => captureSnapshot(false, false)}
                        disabled={isProcessing || !guidanceModelReady}
                        className="btn-primary px-6 py-2.5 text-[13.5px] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        {isProcessing ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Camera className="w-4 h-4" />
                        )}
                        Capture Photo
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => captureSnapshot(true, false)}
                        disabled={isProcessing}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium text-[var(--text)] bg-[var(--background)] border border-[var(--border)] hover:bg-[var(--surface-strong)] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        <Camera className="w-4 h-4" />
                        Capture Manually
                      </button>
                    )}
                  </div>
                </div>

                {/* Organized 7-check live guidance & capture state panel */}
                <div className="lg:col-span-5 xl:col-span-4">
                  <DetectorGuidancePanel
                    guidance={guidance}
                    guidanceModelReady={guidanceModelReady}
                    autoCaptureEnabled={autoCaptureEnabled}
                    autoCapturePhase={autoCapturePhase}
                    countdownValue={countdownValue}
                    stabilityProgress={stabilityProgress}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Level 2 privacy assurance + Level 3 expandable technical details */}
        <div className="space-y-3 pt-4 border-t border-[var(--border)]">
          <div className="flex items-start gap-3 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-deep)] shrink-0 mt-0.5" strokeWidth={1.7} />
            <p>
              <span className="font-semibold text-[var(--text)]">On-device privacy.</span>{' '}
              Your camera feed and uploaded photo stay in temporary browser tab memory and are cleared when you remove the image or close the page.
            </p>
          </div>

          <Disclosure
            title="Technical details & limitations"
            subtitle="Camera info, landmark detection, and accuracy notes"
            variant="light"
            className="rounded-2xl overflow-hidden"
            contentClassName="p-5 space-y-4 text-[13.5px] leading-[1.66] text-[var(--text-secondary)]"
          >
            <p>
              Mirelle runs MediaPipe Face Landmarker directly inside your browser to map 478 facial landmarks for proportion ratios (height-to-width, forehead/cheek/jaw balance, and vertical thirds). Camera preview, live framing checks, and captured images share a single standardized crop rectangle. Each capture records five frames about 160 ms apart, selects the clearest frontal frame as the anchor, rejects frames where pose or chin angle shifted, and combines proportions using the median to reduce landmark jitter.
            </p>

            {(uploadedPhoto || cameraActive) && (
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl bg-[var(--surface)] p-4 text-[12.5px]">
                {uploadedPhoto && (
                  <>
                    <div className="min-w-0">
                      <dt className="text-[var(--text-muted)]">Source</dt>
                      <dd className="font-medium text-[var(--text)] truncate">
                        {uploadedPhoto.source === 'camera' ? 'Live camera' : uploadedPhoto.fileName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-muted)]">Dimensions</dt>
                      <dd className="font-medium text-[var(--text)] tabular-nums">
                        {uploadedPhoto.width} × {uploadedPhoto.height} px
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-muted)]">File size</dt>
                      <dd className="font-medium text-[var(--text)] tabular-nums">
                        {formatBytes(uploadedPhoto.sizeBytes)}
                      </dd>
                    </div>
                  </>
                )}
                {cameraActive && (
                  <>
                    <div>
                      <dt className="text-[var(--text-muted)]">Camera mode</dt>
                      <dd className="font-medium text-[var(--text)] capitalize">
                        {facingMode === 'user' ? 'Front (mirrored)' : 'Rear'}
                      </dd>
                    </div>
                    {videoResolution && (
                      <div>
                        <dt className="text-[var(--text-muted)]">Stream size</dt>
                        <dd className="font-medium text-[var(--text)] tabular-nums">{videoResolution}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-[var(--text-muted)]">Devices detected</dt>
                      <dd className="font-medium text-[var(--text)] tabular-nums">
                        {videoDevices.length || 1}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            )}

            <p className="text-[12.5px] text-[var(--text-muted)]">
              Limitations: 2D photos are affected by lens perspective, head tilt, hair covering temples, eyewear frames, and uneven lighting. Separate Virtual Try-On previews only send a photo once to Google Gemini after your explicit consent and never store it.
            </p>
          </Disclosure>
        </div>
      </section>

      <FaceAnalyzerGuide />

      {isAnalyzing &&
        uploadedPhoto &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6">
            <div
              aria-hidden="true"
              className="animate-overlay-in absolute inset-0 bg-[var(--background)]/78 backdrop-blur-md"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Analyzing your portrait"
              aria-busy="true"
              className="animate-dialog-in relative w-full max-w-[820px] overflow-hidden rounded-[28px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-float)]"
            >
              <div className="grid md:grid-cols-[0.88fr_1.12fr]">
                {/* Portrait preview with live scan hairline */}
                <div className="relative hidden min-h-[380px] overflow-hidden bg-[var(--surface-strong)] md:block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadedPhoto.previewUrl}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[linear-gradient(to_top,var(--background)_0%,transparent_38%,rgba(8,8,8,0.18)_100%)]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-5 rounded-[18px] border border-[var(--accent)]/35"
                  >
                    <span className="absolute left-3 top-3 h-4 w-4 border-l border-t border-[var(--accent)]" />
                    <span className="absolute right-3 top-3 h-4 w-4 border-r border-t border-[var(--accent)]" />
                    <span className="absolute bottom-3 left-3 h-4 w-4 border-b border-l border-[var(--accent)]" />
                    <span className="absolute bottom-3 right-3 h-4 w-4 border-b border-r border-[var(--accent)]" />
                  </div>
                  <span
                    aria-hidden="true"
                    className="animate-scan-hairline absolute inset-x-6 top-5 h-px bg-[var(--accent)] shadow-[0_0_16px_var(--accent)]"
                  />
                  <div className="absolute inset-x-5 bottom-5 flex items-center justify-between gap-3 text-[11px] font-medium text-[var(--photo-overlay-ink)]">
                    <span className="truncate rounded-full bg-[var(--photo-scrim)] px-3 py-1.5 backdrop-blur-sm">
                      {uploadedPhoto.fileName}
                    </span>
                    <span className="shrink-0 rounded-full bg-[var(--photo-scrim)] px-3 py-1.5 tabular-nums backdrop-blur-sm">
                      {uploadedPhoto.width} × {uploadedPhoto.height}
                    </span>
                  </div>
                </div>

                {/* Real stage progress, driven only by landmark pipeline callbacks */}
                <div
                  role="status"
                  aria-live="polite"
                  className="space-y-7 p-7 sm:p-9"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                        On-device analysis
                      </p>
                      <h2 className="font-serif text-[28px] leading-[1.08] text-[var(--text)] sm:text-[34px]">
                        {STAGE_COPY[analysisStage].title}
                      </h2>
                      <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                        {STAGE_COPY[analysisStage].detail}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--accent)]/45 bg-[var(--background)] text-[var(--accent-deep)]"
                    >
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} />
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex gap-1.5" aria-hidden="true">
                      {ANALYSIS_STEPS.map((step, idx) => (
                        <span
                          key={step.id}
                          className={`analysis-segment h-[3px] flex-1 rounded-full ${
                            idx < activeStageIndex
                              ? 'bg-[var(--accent)]'
                              : idx === activeStageIndex
                                ? 'analysis-segment-active bg-[var(--accent)]/35'
                                : 'bg-[var(--border)]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] tabular-nums">
                      Step {activeStageIndex + 1} of {ANALYSIS_STEPS.length}
                    </p>
                  </div>

                  <ol className="space-y-2">
                    {ANALYSIS_STEPS.map((step, idx) => {
                      const done = idx < activeStageIndex;
                      const currentStep = idx === activeStageIndex;
                      return (
                        <li
                          key={step.id}
                          className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-[13.5px] ${
                            currentStep
                              ? 'border border-[var(--accent)]/45 bg-[var(--background)] text-[var(--text)]'
                              : 'border border-transparent text-[var(--text-secondary)]'
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                              done
                                ? 'bg-[var(--accent)] text-[var(--background)]'
                                : currentStep
                                  ? 'bg-[var(--text)] text-[var(--background)]'
                                  : 'bg-[var(--surface-strong)] text-[var(--text-muted)]'
                            }`}
                          >
                            {done ? (
                              <Check className="h-3 w-3" strokeWidth={2.6} />
                            ) : currentStep ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <span className="font-medium">{step.label}</span>
                          {currentStep && (
                            <span className="ml-auto text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                              Working
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>

                  <div className="flex items-start gap-2.5 border-t border-[var(--border)] pt-4 text-[12px] leading-relaxed text-[var(--text-muted)]">
                    <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-[var(--accent-deep)]" strokeWidth={1.7} />
                    <p>
                      MediaPipe Face Landmarker runs inside this browser tab. Your photo is never
                      uploaded.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
