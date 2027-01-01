export type CameraIssueCode =
  | 'insecure_context'
  | 'policy_blocked'
  | 'unsupported'
  | 'permission_blocked'
  | 'permission_declined'
  | 'not_found'
  | 'in_use'
  | 'overconstrained'
  | 'unknown';

export type CameraPermissionState = 'unknown' | 'prompt' | 'granted' | 'denied';

export interface CameraErrorInfo {
  code: CameraIssueCode;
  title: string;
  message: string;
  instructions: string[];
  canRetry: boolean;
}

export interface CameraEnvironmentCheck {
  supported: boolean;
  isSecureContext: boolean;
  isEmbeddedFrame: boolean;
  policyAllowsCamera: boolean | null;
}

type DocumentWithPolicy = Document & {
  permissionsPolicy?: {
    allowsFeature?: (feature: string) => boolean;
  };
  featurePolicy?: {
    allowsFeature?: (feature: string) => boolean;
  };
};

export function inspectCameraEnvironment(): CameraEnvironmentCheck {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      isSecureContext: true,
      isEmbeddedFrame: false,
      policyAllowsCamera: null,
    };
  }

  const isSecureContext = Boolean(window.isSecureContext);
  let isEmbeddedFrame = false;
  try {
    isEmbeddedFrame = window.self !== window.top;
  } catch {
    isEmbeddedFrame = true;
  }

  const doc = document as DocumentWithPolicy;
  let policyAllowsCamera: boolean | null = null;
  try {
    if (typeof doc.permissionsPolicy?.allowsFeature === 'function') {
      policyAllowsCamera = doc.permissionsPolicy.allowsFeature('camera');
    } else if (typeof doc.featurePolicy?.allowsFeature === 'function') {
      policyAllowsCamera = doc.featurePolicy.allowsFeature('camera');
    }
  } catch {
    policyAllowsCamera = null;
  }

  const supported = Boolean(
    navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'
  );

  return {
    supported,
    isSecureContext,
    isEmbeddedFrame,
    policyAllowsCamera,
  };
}

export function getCameraErrorName(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = (err as { name?: unknown }).name;
    if (typeof name === 'string') return name;
  }
  return '';
}

export function createEnvironmentCameraError(
  env: CameraEnvironmentCheck
): CameraErrorInfo | null {
  if (!env.isSecureContext) {
    return {
      code: 'insecure_context',
      title: 'Secure connection required',
      message:
        'Browsers only allow live camera access over HTTPS or localhost. This page is currently open on an insecure HTTP connection.',
      instructions: [
        'Open Mirelle using an https:// URL or http://localhost.',
        'Or switch to Upload photo to analyze a portrait directly on your device.',
      ],
      canRetry: false,
    };
  }

  if (env.policyAllowsCamera === false) {
    return {
      code: 'policy_blocked',
      title: 'Camera blocked by preview frame',
      message:
        'This embedded preview frame disables camera permissions via Permissions-Policy, so the browser will not show a camera prompt inside this window.',
      instructions: [
        'Open the app in its own browser tab or standalone HTTPS URL to use your webcam.',
        'You can still upload a photograph right here for full on-device analysis.',
      ],
      canRetry: false,
    };
  }

  if (!env.supported) {
    return {
      code: 'unsupported',
      title: 'Live camera unavailable',
      message:
        'This browser does not expose camera access (navigator.mediaDevices.getUserMedia).',
      instructions: [
        'Try a current version of Chrome, Safari, Edge, or Firefox.',
        'Or switch to Upload photo to select a portrait from your device.',
      ],
      canRetry: false,
    };
  }

  return null;
}

export function createPermissionBlockedError(): CameraErrorInfo {
  return {
    code: 'permission_blocked',
    title: 'Camera permission is blocked',
    message:
      'Your browser currently blocks camera access for this site, so Mirelle cannot prompt you again automatically.',
    instructions: [
      'Click the lock, tune, or camera icon next to the address bar.',
      'Set Camera to Allow (or reset site permissions).',
      'Return here and click Try again — or switch to Upload photo anytime.',
    ],
    canRetry: true,
  };
}

export function classifyCameraAccessError(
  err: unknown,
  options: {
    permissionStateBeforeRequest: CameraPermissionState;
    env: CameraEnvironmentCheck;
  }
): CameraErrorInfo {
  const { permissionStateBeforeRequest, env } = options;
  const name = getCameraErrorName(err);
  const rawMessage =
    err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message
      : '';

  if (!env.isSecureContext) {
    return createEnvironmentCameraError(env)!;
  }

  if (env.policyAllowsCamera === false) {
    return createEnvironmentCameraError(env)!;
  }

  if (name === 'SecurityError' || /permissions policy|feature policy/i.test(rawMessage)) {
    return {
      code: 'policy_blocked',
      title: 'Camera blocked by browser policy',
      message: env.isEmbeddedFrame
        ? 'The embedded preview frame is blocking camera access via browser policy, even if your webcam works in other tabs.'
        : 'Browser security policy blocked access to the camera on this page.',
      instructions: env.isEmbeddedFrame
        ? [
            'Open Mirelle directly in its own browser tab (HTTPS or localhost) to enable live camera capture.',
            'Or switch to Upload photo to analyze a portrait immediately.',
          ]
        : [
            'Reload the page over HTTPS or localhost and try again.',
            'Or switch to Upload photo to select a portrait file.',
          ],
      canRetry: !env.isEmbeddedFrame,
    };
  }

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    if (permissionStateBeforeRequest === 'denied') {
      return createPermissionBlockedError();
    }

    if (
      env.isEmbeddedFrame &&
      permissionStateBeforeRequest === 'unknown' &&
      /permission denied|not allowed/i.test(rawMessage)
    ) {
      return {
        code: 'permission_declined',
        title: 'Camera permission not granted',
        message:
          'Camera access was denied or blocked by the embedded preview frame. Mirelle never accesses your camera until you approve it.',
        instructions: [
          'If you saw a browser prompt, click Try again and choose Allow.',
          'If no prompt appeared, this preview frame may restrict camera access — open Mirelle in its own tab or upload a photo.',
        ],
        canRetry: true,
      };
    }

    return {
      code: 'permission_declined',
      title: 'Camera permission was declined',
      message:
        'You dismissed or declined the camera permission prompt. No video stream was opened.',
      instructions: [
        'Click Try again and choose Allow when your browser asks for camera access.',
        'If no prompt appears, click the site settings icon in the address bar and set Camera to Allow.',
      ],
      canRetry: true,
    };
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      code: 'not_found',
      title: 'No camera detected',
      message:
        'Your browser could not find an available camera device on this computer or phone.',
      instructions: [
        'Check that your webcam is connected and enabled in system settings.',
        'Or switch to Upload photo to analyze an existing portrait.',
      ],
      canRetry: true,
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return {
      code: 'in_use',
      title: 'Camera is currently unavailable',
      message:
        'Another app or browser tab may be using the camera right now, or the device could not start.',
      instructions: [
        'Close other apps/tabs using your webcam (such as Zoom, Meet, or Photo Booth).',
        'Click Try again once the camera is free, or switch to Upload photo.',
      ],
      canRetry: true,
    };
  }

  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return {
      code: 'overconstrained',
      title: 'Camera mode not supported',
      message:
        'The requested camera resolution or lens could not be matched by your hardware.',
      instructions: [
        'Click Try again to connect using your default camera.',
        'Or switch to Upload photo to analyze a portrait file.',
      ],
      canRetry: true,
    };
  }

  return {
    code: 'unknown',
    title: 'Could not start camera',
    message: rawMessage
      ? `Unable to start the camera (${rawMessage}).`
      : 'Unable to start the camera right now.',
    instructions: [
      'Click Try again, or switch to Upload photo to select a portrait file.',
    ],
    canRetry: true,
  };
}

/**
 * Builds ordered getUserMedia constraint candidates tuned to the display
 * container's orientation so portrait viewports (e.g. mobile 4:5 try-on frame)
 * request portrait-friendly streams rather than cropping ~55% of a 16:9 feed.
 * Always ends with a minimal facingMode-only fallback for hardware compatibility.
 */
export function getCameraConstraintsForContainer(
  facingMode: 'user' | 'environment',
  viewWidth: number,
  viewHeight: number
): MediaStreamConstraints[] {
  const safeW = viewWidth > 0 ? viewWidth : 4;
  const safeH = viewHeight > 0 ? viewHeight : 5;
  const aspect = safeW / safeH;

  if (aspect < 0.92) {
    const clampedAspect = Math.max(0.45, Math.min(0.95, Number(aspect.toFixed(3))));
    return [
      {
        audio: false,
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 720, max: 1280 },
          height: { ideal: 960, max: 1440 },
          aspectRatio: { ideal: clampedAspect },
        },
      },
      {
        audio: false,
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 960, max: 1920 },
          height: { ideal: 720, max: 1080 },
        },
      },
      {
        audio: false,
        video: { facingMode: { ideal: facingMode } },
      },
    ];
  }

  return [
    {
      audio: false,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280, max: 1920 },
        height: { ideal: 720, max: 1080 },
      },
    },
    {
      audio: false,
      video: { facingMode: { ideal: facingMode } },
    },
  ];
}

