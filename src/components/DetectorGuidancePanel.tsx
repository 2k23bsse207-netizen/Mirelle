'use client';

import { AlertCircle, Check, Circle, Loader2 } from 'lucide-react';
import type { GuidanceCheckItem, LiveGuidanceResult } from '@/lib/liveGuidance';

export type AutoCapturePhase = 'idle' | 'stabilizing' | 'countdown' | 'capturing';

export type StudioCaptureState =
  | 'waiting_face'
  | 'adjusting'
  | 'stabilizing'
  | 'countdown'
  | 'capturing'
  | 'ready';

interface DetectorGuidancePanelProps {
  guidance: LiveGuidanceResult;
  guidanceModelReady: boolean;
  autoCaptureEnabled: boolean;
  autoCapturePhase: AutoCapturePhase;
  countdownValue: number | null;
  stabilityProgress: number;
}

const CHECK_COPY: Record<
  GuidanceCheckItem['id'],
  { label: string; okText: string; pendingText: string }
> = {
  face: {
    label: 'Face visible',
    okText: 'Single face found',
    pendingText: 'Center one face',
  },
  framing: {
    label: 'Centered',
    okText: 'Aligned',
    pendingText: 'Shift to center',
  },
  distance: {
    label: 'Distance',
    okText: 'Good spacing',
    pendingText: 'Adjust distance',
  },
  pose: {
    label: 'Head straight',
    okText: 'Facing lens',
    pendingText: 'Level head',
  },
  visible: {
    label: 'Unobstructed',
    okText: 'Clear view',
    pendingText: 'Show full face',
  },
  lighting: {
    label: 'Lighting',
    okText: 'Even light',
    pendingText: 'Improve light',
  },
  sharpness: {
    label: 'Clear & stable',
    okText: 'In focus',
    pendingText: 'Hold still',
  },
};

const CAPTURE_STEPS: Array<{ id: StudioCaptureState; label: string }> = [
  { id: 'waiting_face', label: 'Waiting for face' },
  { id: 'adjusting', label: 'Adjusting' },
  { id: 'stabilizing', label: 'Holding steady' },
  { id: 'countdown', label: 'Countdown' },
  { id: 'capturing', label: 'Capturing' },
];

export function resolveCaptureState(
  guidance: LiveGuidanceResult,
  guidanceModelReady: boolean,
  autoCapturePhase: AutoCapturePhase
): StudioCaptureState {
  if (autoCapturePhase === 'capturing') return 'capturing';
  if (autoCapturePhase === 'countdown') return 'countdown';
  if (autoCapturePhase === 'stabilizing') return 'stabilizing';
  if (!guidanceModelReady || guidance.status === 'no_face') return 'waiting_face';
  if (guidance.status === 'ready') return 'stabilizing';
  return 'adjusting';
}

function resolveCheckDetail(
  check: GuidanceCheckItem,
  guidance: LiveGuidanceResult
): string {
  const copy = CHECK_COPY[check.id];
  if (check.ok) return copy.okText;
  switch (guidance.code) {
    case 'multiple_faces':
      return check.id === 'face' ? 'Multiple faces' : copy.pendingText;
    case 'too_far':
      return check.id === 'distance' ? 'Move closer' : copy.pendingText;
    case 'too_close':
      return check.id === 'distance' ? 'Step back' : copy.pendingText;
    case 'shift_left':
      return check.id === 'framing' ? 'Shift left' : copy.pendingText;
    case 'shift_right':
      return check.id === 'framing' ? 'Shift right' : copy.pendingText;
    case 'too_high':
      return check.id === 'framing' ? 'Move lower' : copy.pendingText;
    case 'too_low':
      return check.id === 'framing' ? 'Move higher' : copy.pendingText;
    case 'turn_left':
      return check.id === 'pose' ? 'Turn left' : copy.pendingText;
    case 'turn_right':
      return check.id === 'pose' ? 'Turn right' : copy.pendingText;
    case 'tilt_head':
      return check.id === 'pose' ? 'Level head' : copy.pendingText;
    case 'pitch_down':
      return check.id === 'pose' ? 'Lower chin' : copy.pendingText;
    case 'pitch_up':
      return check.id === 'pose' ? 'Raise chin' : copy.pendingText;
    case 'partial_crop':
      return check.id === 'visible' ? 'Edge clipped' : copy.pendingText;
    case 'poor_lighting':
      return check.id === 'lighting' ? 'Too dim' : copy.pendingText;
    case 'overexposed':
      return check.id === 'lighting' ? 'Too bright' : copy.pendingText;
    case 'uneven_lighting':
      return check.id === 'lighting' ? 'Uneven light' : copy.pendingText;
    case 'blurry':
      return check.id === 'sharpness' ? 'Slightly blurry' : copy.pendingText;
    case 'moving':
      return check.id === 'sharpness' ? 'Hold still' : copy.pendingText;
    default:
      return copy.pendingText;
  }
}

export function DetectorGuidancePanel({
  guidance,
  guidanceModelReady,
  autoCaptureEnabled,
  autoCapturePhase,
  countdownValue,
  stabilityProgress,
}: DetectorGuidancePanelProps) {
  const captureState = resolveCaptureState(guidance, guidanceModelReady, autoCapturePhase);
  const activeStepIdx = CAPTURE_STEPS.findIndex((s) => s.id === captureState);

  const headline = !guidanceModelReady
    ? 'Preparing camera guidance…'
    : autoCapturePhase === 'capturing'
      ? 'Capturing your photo…'
      : autoCapturePhase === 'countdown' && countdownValue !== null
        ? `Hold still — capturing in ${countdownValue}`
        : autoCapturePhase === 'stabilizing'
          ? autoCaptureEnabled
            ? 'Position looks good — holding steady'
            : 'Position looks good — ready to capture'
          : guidance.status === 'no_face'
            ? 'Waiting for a face'
            : guidance.primaryMessage;

  const subline = !guidanceModelReady
    ? 'Loading local framing checks inside your browser.'
    : autoCapturePhase === 'countdown'
      ? 'Move anytime to cancel automatically.'
      : autoCapturePhase === 'stabilizing'
        ? autoCaptureEnabled
          ? 'Countdown starts automatically once steady.'
          : 'Auto-capture is off. Press Capture Photo when ready.'
        : guidance.status === 'no_face'
          ? "Step into frame facing the camera at eye level."
          : "Keep the camera at eye level, about arm's length away.";

  const passedCount = guidanceModelReady
    ? guidance.checks.filter((c) => c.ok).length
    : 0;

  return (
    <div className="rounded-[22px] bg-[var(--surface)] p-5 sm:p-6 space-y-5">
      {/* Live state header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
            Live Framing Check
          </p>
          <span className="text-[12px] font-medium text-[var(--text-secondary)] tabular-nums">
            {guidanceModelReady ? `${passedCount} of ${guidance.checks.length} ready` : 'Starting'}
          </span>
        </div>

        <div className="flex items-start gap-2.5">
          {!guidanceModelReady || autoCapturePhase === 'capturing' ? (
            <Loader2 className="w-4 h-4 text-[var(--accent-deep)] animate-spin shrink-0 mt-1" />
          ) : guidance.status === 'ready' || autoCapturePhase === 'countdown' ? (
            <Check className="w-4 h-4 text-[var(--accent-deep)] shrink-0 mt-1" strokeWidth={2.2} />
          ) : (
            <AlertCircle className="w-4 h-4 text-[var(--accent-deep)] shrink-0 mt-1" strokeWidth={1.9} />
          )}
          <div className="space-y-0.5 min-w-0">
            <p className="text-[15px] font-semibold text-[var(--text)] leading-snug" aria-live="polite">
              {headline}
            </p>
            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{subline}</p>
          </div>
        </div>

        {/* Calm linear stability bar during holding steady */}
        {autoCapturePhase === 'stabilizing' && autoCaptureEnabled && (
          <div className="pt-1">
            <div className="h-1 w-full rounded-full bg-[var(--border)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200 ease-out"
                style={{ width: `${Math.round(stabilityProgress * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Organized 7-point readiness checklist (unboxed rows, calm indicators) */}
      <ul
        className="divide-y divide-[var(--border)] border-t border-b border-[var(--border)]"
        aria-label="Positioning checks"
      >
        {guidance.checks.map((check) => {
          const copy = CHECK_COPY[check.id];
          const passed = check.ok && guidanceModelReady;
          const waiting = !guidanceModelReady || guidance.status === 'no_face';
          const detailText = waiting ? 'Waiting' : resolveCheckDetail(check, guidance);

          return (
            <li
              key={check.id}
              className="py-2.5 flex items-center justify-between gap-3 text-[13px]"
            >
              <span className="inline-flex items-center gap-2.5 text-[var(--text)] font-medium">
                {passed ? (
                  <span className="w-4 h-4 rounded-full bg-[var(--text)] text-[var(--accent)] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5" strokeWidth={2.6} />
                  </span>
                ) : waiting ? (
                  <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.8} />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-[var(--accent)]/25 flex items-center justify-center shrink-0">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                  </span>
                )}
                <span>{copy.label}</span>
              </span>

              <span
                className={`text-[12px] whitespace-nowrap ${
                  passed
                    ? 'text-[var(--accent-deep)] font-medium'
                    : waiting
                      ? 'text-[var(--text-muted)]'
                      : 'text-[var(--text-secondary)]'
                }`}
              >
                {detailText}
              </span>
            </li>
          );
        })}
      </ul>

      {/* Quiet 5-state capture progress (6th state "Photo ready" shown after capture) */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
          Capture Flow
        </p>
        <ol className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px]">
          {CAPTURE_STEPS.map((step, idx) => {
            const isCurrent = idx === activeStepIdx;
            const isPast = idx < activeStepIdx;
            return (
              <li
                key={step.id}
                className={`inline-flex items-center gap-1.5 ${
                  isCurrent
                    ? 'text-[var(--text)] font-semibold'
                    : isPast
                      ? 'text-[var(--accent-deep)]'
                      : 'text-[var(--text-muted)]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isCurrent
                      ? 'bg-[var(--text)]'
                      : isPast
                        ? 'bg-[var(--accent)]'
                        : 'bg-[var(--border)]'
                  }`}
                />
                <span>{step.label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
