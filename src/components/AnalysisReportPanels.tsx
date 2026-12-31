'use client';

import { AlertTriangle, Check, Info } from 'lucide-react';
import Link from 'next/link';
import { FaceShapeDiagram } from '@/components/FaceShapeDiagram';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import { PROTOTYPES, TOTAL_FEATURE_WEIGHT, WEIGHTS } from '@/lib/faceGeometry';
import type { FaceAnalysisResult, FaceShapeId } from '@/types/styling';

interface AnalysisReportPanelsProps {
  analysis: FaceAnalysisResult;
  primaryProfileName: string;
}

export function AnalysisQualityStrip({ analysis }: { analysis: FaceAnalysisResult }) {
  const reliability = analysis.reliability;
  const poseLabel =
    analysis.pose.status === 'centered'
      ? `Centered (${analysis.pose.rollDeg}°)`
      : analysis.pose.status === 'mild_tilt'
        ? `Mild tilt (${analysis.pose.rollDeg}°)`
        : `Strong turn (${analysis.pose.rollDeg}°)`;
  const lightingLabel =
    analysis.lighting.status === 'unavailable'
      ? 'Unavailable'
      : `${analysis.lighting.status[0].toUpperCase()}${analysis.lighting.status.slice(1)} (luma ${analysis.lighting.meanLuma})`;
  const sharpnessLabel = analysis.sharpness
    ? `${analysis.sharpness.status[0].toUpperCase()}${analysis.sharpness.status.slice(1)}`
    : 'Unavailable';
  const cropLabel = reliability
    ? `${reliability.cropStatus[0].toUpperCase()}${reliability.cropStatus.slice(1)}`
    : 'Unavailable';
  const overallLabel = reliability
    ? reliability.overall === 'good'
      ? 'Good reliability'
      : reliability.overall === 'limited'
        ? 'Limited reliability'
        : 'Low reliability'
    : 'Unverified';

  const items = [
    { label: 'Overall quality', value: overallLabel, ok: reliability?.overall === 'good' },
    { label: 'Head pose', value: poseLabel, ok: analysis.pose.status === 'centered' },
    { label: 'Lighting', value: lightingLabel, ok: analysis.lighting.status === 'optimal' },
    { label: 'Sharpness', value: sharpnessLabel, ok: analysis.sharpness?.status === 'sharp' },
    { label: 'Framing crop', value: cropLabel, ok: reliability?.cropStatus === 'clear' },
  ];

  const hasFlagged = items.some((item) => !item.ok);

  return (
    <div className="space-y-2.5 pt-1">
      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {items.map((item) => (
          <div
            key={item.label}
            className={`rounded-xl border px-3.5 py-3 space-y-1 ${
              item.ok
                ? 'border-[var(--border)] bg-[var(--background)]'
                : 'border-[var(--accent)]/45 bg-[var(--accent-soft)]'
            }`}
          >
            <dt className="text-[11px] font-medium text-[var(--text-muted)]">{item.label}</dt>
            <dd className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text)] tabular-nums">
              {item.ok ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0" strokeWidth={2.2} />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0" strokeWidth={2} />
              )}
              <span className="truncate">{item.value}</span>
            </dd>
          </div>
        ))}
      </dl>
      {hasFlagged && (
        <p className="text-[12px] text-[var(--text-secondary)]">
          One or more portrait checks capped confidence conservatively.{' '}
          <Link
            href="/detector#photo-guide"
            className="font-medium text-[var(--accent-deep)] underline underline-offset-4 hover:text-[var(--text)]"
          >
            See photo preparation tips
          </Link>
          .
        </p>
      )}
    </div>
  );
}

export function CaptureStabilityPanel({ analysis }: { analysis: FaceAnalysisResult }) {
  const stability = analysis.captureStability;
  if (!stability) return null;

  const isMultiFrame = stability.source === 'camera' && stability.framesCaptured > 1;
  const isReliable = stability.status === 'reliable';
  const isBorderline = stability.status === 'borderline';
  const pct = Math.round(stability.frameAgreementRatio * 100);

  const heading = isMultiFrame
    ? isReliable
      ? 'Reliable multi-frame capture'
      : 'Borderline stability — retry recommended'
    : stability.perspectiveRisk === 'close_up'
      ? 'Single photo · close-up perspective caution'
      : 'Single uploaded photograph';

  const spreadItems = isMultiFrame
    ? [
        { label: 'H ÷ W spread', value: `±${(stability.metricSpread.heightToWidth / 2).toFixed(2)}` },
        { label: 'FH ÷ CB spread', value: `±${(stability.metricSpread.foreheadToCheek / 2).toFixed(2)}` },
        { label: 'JW ÷ CB spread', value: `±${(stability.metricSpread.jawToCheek / 2).toFixed(2)}` },
        {
          label: 'Contour spread',
          value:
            stability.metricSpread.contourAngleDeg === null
              ? '—'
              : `±${(stability.metricSpread.contourAngleDeg / 2).toFixed(1)}°`,
        },
      ]
    : [];

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
        isBorderline || stability.perspectiveRisk === 'close_up'
          ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]'
          : 'border-[var(--border)] bg-[var(--background)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text)]">
          {isReliable ? (
            <Check className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0" strokeWidth={2.4} />
          ) : (
            <Info className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0" />
          )}
          <span>{heading}</span>
        </p>

        {isMultiFrame && (
          <span className="text-[11.5px] font-medium text-[var(--text-secondary)] tabular-nums">
            {stability.framesAccepted}/{stability.framesCaptured} frames steady · {pct}% agreement
          </span>
        )}
      </div>

      <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
        {stability.note}
      </p>

      {isMultiFrame && spreadItems.length > 0 && (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-[11.5px]">
          {spreadItems.map((item) => (
            <div key={item.label} className="rounded-xl bg-[var(--surface)] px-3 py-2">
              <dt className="text-[var(--text-muted)]">{item.label}</dt>
              <dd className="font-semibold text-[var(--text)] tabular-nums mt-0.5">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {stability.rejectionReasons.length > 0 && (
        <p className="text-[12px] text-[var(--text-muted)]">
          Excluded frames: {stability.rejectionReasons.join(' · ')}.
        </p>
      )}
    </div>
  );
}

export function AnalysisMeasurementsBoard({ analysis }: { analysis: FaceAnalysisResult }) {
  const m = analysis.measurements;
  const unreliableById = new Map(
    (analysis.reliability?.unreliableMeasurements ?? []).map((item) => [item.id, item.reason])
  );
  const primaryId: FaceShapeId | null = analysis.primaryShape;
  const primaryProto = primaryId ? PROTOTYPES[primaryId] : null;

  const widthRows = [
    {
      code: 'FH',
      label: 'Forehead width',
      bar: m.normalizedBars.forehead,
      value: `${m.foreheadToCheekboneRatio.toFixed(2)}× cheek`,
      note: '#54–#284',
      caution: unreliableById.get('forehead_width') ?? unreliableById.get('cheekbone_width'),
    },
    {
      code: 'CB',
      label: 'Cheekbone width',
      bar: m.normalizedBars.cheekbones,
      value: '1.00× base',
      note: '#234–#454',
      caution: unreliableById.get('cheekbone_width'),
    },
    {
      code: 'JW',
      label: 'Jawline width',
      bar: m.normalizedBars.jawline,
      value: `${m.jawToCheekboneRatio.toFixed(2)}× cheek`,
      note: '#172–#397',
      caution: unreliableById.get('jaw_width') ?? unreliableById.get('cheekbone_width'),
    },
    {
      code: 'L/W',
      label: 'Face height',
      bar: m.normalizedBars.faceHeight,
      value: `${m.faceHeightToWidthRatio.toFixed(2)}× cheek`,
      note: '#10–#152',
      caution: unreliableById.get('height_width') ?? unreliableById.get('cheekbone_width'),
    },
  ];

  const hwNote =
    m.faceHeightToWidthRatio >= 1.37
      ? 'Noticeably taller than wide — common in Oblong silhouettes.'
      : m.faceHeightToWidthRatio <= 1.18
        ? 'Length sits close to cheekbone width — common in Round or Square silhouettes.'
        : 'Moderately taller than wide — balanced across Oval, Heart, and Diamond silhouettes.';
  const fhNote =
    m.foreheadToCheekboneRatio >= 0.85
      ? 'Relatively broad forehead compared to cheeks (seen in Heart and Square).'
      : m.foreheadToCheekboneRatio <= 0.74
        ? 'Narrower temples inside the cheekbones (seen in Diamond).'
        : 'Forehead aligns evenly with cheekbones.';
  const jwNote =
    m.jawToCheekboneRatio >= 0.84
      ? 'Jawline stays close to cheekbone width for a structured lower edge.'
      : m.jawToCheekboneRatio <= 0.72
        ? 'Jawline tapers noticeably inward below the cheeks.'
        : 'Jawline narrows gently below the cheeks.';
  const fjNote =
    m.foreheadToJawRatio >= 1.15
      ? 'Forehead sits noticeably wider than jawline (reference only — excluded from distance scoring).'
      : m.foreheadToJawRatio <= 0.94
        ? 'Jawline reads slightly wider than forehead (reference only).'
        : 'Forehead and jaw track closely in width (reference only).';
  const chinNote =
    m.chinTaperRatio >= 0.68
      ? 'Broader chin base softens pointedness.'
      : m.chinTaperRatio <= 0.58
        ? 'Narrower chin tip emphasizes taper.'
        : 'Balanced chin width bridging curved and angular profiles.';
  const angleNote =
    m.lowerFaceContourAngleDeg === null
      ? 'Geometry could not produce a valid contour angle on this image.'
      : m.lowerFaceContourAngleDeg <= 139
        ? 'Crisper corner transition from cheek through jaw to chin.'
        : m.lowerFaceContourAngleDeg >= 150
          ? 'Softer, more obtuse curve along the lower contour.'
          : 'Moderate lower-contour angle without extreme sharpness or roundness.';

  const metrics = [
    {
      label: 'Height-to-width ratio',
      value: m.faceHeightToWidthRatio.toFixed(2),
      target: primaryProto ? `ref ${primaryProto.lengthToWidth.toFixed(2)}` : null,
      detail: hwNote,
      caution: unreliableById.get('height_width') ?? unreliableById.get('cheekbone_width'),
      excluded: false,
      unavailable: false,
    },
    {
      label: 'Forehead-to-cheekbone',
      value: `${m.foreheadToCheekboneRatio.toFixed(2)}×`,
      target: primaryProto ? `ref ${primaryProto.foreheadToCheek.toFixed(2)}×` : null,
      detail: fhNote,
      caution: unreliableById.get('forehead_width') ?? unreliableById.get('cheekbone_width'),
      excluded: false,
      unavailable: false,
    },
    {
      label: 'Jaw-to-cheekbone',
      value: `${m.jawToCheekboneRatio.toFixed(2)}×`,
      target: primaryProto ? `ref ${primaryProto.jawToCheek.toFixed(2)}×` : null,
      detail: jwNote,
      caution: unreliableById.get('jaw_width') ?? unreliableById.get('cheekbone_width'),
      excluded: false,
      unavailable: false,
    },
    {
      label: 'Forehead-to-jaw (reference)',
      value: `${m.foreheadToJawRatio.toFixed(2)}×`,
      target: null,
      detail: fjNote,
      caution: unreliableById.get('forehead_width') ?? unreliableById.get('jaw_width'),
      excluded: true,
      unavailable: false,
    },
    {
      label: 'Chin taper ratio',
      value: m.chinTaperRatio.toFixed(2),
      target: primaryProto ? `ref ${primaryProto.chinTaper.toFixed(2)}` : null,
      detail: chinNote,
      caution: unreliableById.get('chin_taper') ?? unreliableById.get('jaw_width'),
      excluded: false,
      unavailable: false,
    },
    {
      label: 'Lower-face contour angle',
      value: m.lowerFaceContourAngleDeg === null ? 'Unavailable' : `${m.lowerFaceContourAngleDeg}°`,
      target: primaryProto ? `ref ${primaryProto.lowerFaceContourAngle}°` : null,
      detail: angleNote,
      caution:
        unreliableById.get('lower_face_contour_angle') ??
        unreliableById.get('jaw_width') ??
        unreliableById.get('cheekbone_width'),
      excluded: false,
      unavailable: m.lowerFaceContourAngleDeg === null,
    },
  ];

  const thirdsCaution = unreliableById.get('vertical_thirds');

  return (
    <section
      id="measurement-report"
      aria-labelledby="measurement-report-heading"
      className="space-y-8 pt-6 border-t border-[var(--border)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
            Measurement Report
          </p>
          <h2
            id="measurement-report-heading"
            className="font-serif text-[clamp(1.85rem,3vw,2.5rem)] leading-tight text-[var(--text)]"
          >
            Your measured facial proportions
          </h2>
        </div>
        <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
          {m.landmarksCount} landmarks detected · 2D eye-axis aligned
        </p>
      </div>

      {/* Visual comparison charts: horizontal spans + vertical thirds */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-serif text-[22px] leading-tight text-[var(--text)]">
              Horizontal spans &amp; face length
            </h3>
            <span className="text-[12px] text-[var(--text-muted)]">Relative to cheekbones</span>
          </div>

          <div className="space-y-4">
            {widthRows.map((row) => (
              <div key={row.code} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                  <span className="font-medium text-[var(--text)]">
                    <span className="text-[var(--accent-deep)] font-semibold mr-2 tabular-nums">
                      {row.code}
                    </span>
                    {row.label}
                    <span className="text-[var(--text-muted)] font-normal ml-2 text-[11.5px]">
                      {row.note}
                    </span>
                  </span>
                  <span className="tabular-nums text-[var(--text)] font-medium">
                    {row.value}
                    {row.caution && (
                      <span className="ml-2 text-[11px] font-semibold text-[var(--accent-deep)]">
                        Lower reliability
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-[8px] rounded-full bg-[var(--background)] border border-[var(--border)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      row.code === 'CB' ? 'bg-[var(--text)]' : 'bg-[var(--accent)]'
                    }`}
                    style={{ width: `${row.bar}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-serif text-[22px] leading-tight text-[var(--text)]">
                Vertical facial thirds
              </h3>
              <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                L/U {m.lowerToUpperRatio.toFixed(2)}×
              </span>
            </div>

            {/* Stacked visual bar */}
            <div
              className="flex h-10 w-full rounded-xl overflow-hidden border border-[var(--border)]"
              role="img"
              aria-label={`Upper third ${m.verticalThirds.upper} percent, middle third ${m.verticalThirds.middle} percent, lower third ${m.verticalThirds.lower} percent`}
            >
              <div
                className="flex items-center justify-center bg-[var(--surface-strong)] text-[11.5px] font-semibold text-[var(--text)] tabular-nums border-r border-[var(--border)]"
                style={{ width: `${m.verticalThirds.upper}%` }}
              >
                {Math.round(m.verticalThirds.upper)}%
              </div>
              <div
                className="flex items-center justify-center bg-[var(--accent-soft)] text-[11.5px] font-semibold text-[var(--accent-deep)] tabular-nums border-r border-[var(--border)]"
                style={{ width: `${m.verticalThirds.middle}%` }}
              >
                {Math.round(m.verticalThirds.middle)}%
              </div>
              <div
                className="flex items-center justify-center bg-[var(--accent)] text-[11.5px] font-semibold text-[var(--cta-fg)] tabular-nums"
                style={{ width: `${m.verticalThirds.lower}%` }}
              >
                {Math.round(m.verticalThirds.lower)}%
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-3 text-[12.5px]">
              <div className="space-y-0.5">
                <dt className="text-[var(--text-muted)]">Upper</dt>
                <dd className="font-serif text-[22px] leading-none text-[var(--text)] tabular-nums">
                  {m.verticalThirds.upper.toFixed(1)}%
                </dd>
                <dd className="text-[11px] text-[var(--text-muted)]">#10 → #9</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[var(--text-muted)]">Middle</dt>
                <dd className="font-serif text-[22px] leading-none text-[var(--text)] tabular-nums">
                  {m.verticalThirds.middle.toFixed(1)}%
                </dd>
                <dd className="text-[11px] text-[var(--text-muted)]">#9 → #2</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[var(--text-muted)]">Lower</dt>
                <dd className="font-serif text-[22px] leading-none text-[var(--text)] tabular-nums">
                  {m.verticalThirds.lower.toFixed(1)}%
                </dd>
                <dd className="text-[11px] text-[var(--text-muted)]">#2 → #152</dd>
              </div>
            </dl>
          </div>

          <p className="text-[12px] leading-relaxed text-[var(--text-muted)] pt-3 border-t border-[var(--border)]">
            {thirdsCaution
              ? `Lower reliability: ${thirdsCaution} `
              : ''}
            Upper third begins at landmark #10 below the scalp hairline, so it typically reads shorter than hairline-to-brow tape measurements.
          </p>
        </div>
      </div>

      {/* Detailed ratio cards with explicit reliability status */}
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((item) => (
          <div
            key={item.label}
            className={`rounded-[20px] border p-5 space-y-2 ${
              item.unavailable || item.caution
                ? 'border-[var(--accent)]/55 bg-[var(--surface)]'
                : 'border-[var(--border)] bg-[var(--surface)]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <dt className="text-[12px] font-medium text-[var(--text-secondary)] leading-snug">
                {item.label}
              </dt>
              <span className="text-[11px] font-semibold text-[var(--accent-deep)] shrink-0 inline-flex items-center gap-1">
                {item.unavailable ? (
                  'Unavailable'
                ) : item.caution ? (
                  <>
                    <AlertTriangle className="w-3 h-3" />
                    Uncertain
                  </>
                ) : item.excluded ? (
                  'Reference'
                ) : (
                  <>
                    <Check className="w-3 h-3" strokeWidth={2.2} />
                    Reliable
                  </>
                )}
              </span>
            </div>

            <dd className="flex items-baseline gap-2.5">
              <span className="font-serif text-[30px] leading-none text-[var(--text)] tabular-nums">
                {item.value}
              </span>
              {item.target && (
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  {FACE_SHAPE_MAP[primaryId ?? 'oval'].name} {item.target}
                </span>
              )}
            </dd>

            <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              {item.detail}
            </p>

            {item.caution && (
              <p className="text-[11.5px] leading-snug text-[var(--accent-deep)] pt-1 border-t border-[var(--border)]">
                Flagged: {item.caution}
              </p>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AnalysisShapeComparison({
  analysis,
  primaryProfileName,
}: AnalysisReportPanelsProps) {
  const primaryScore = analysis.shapeScores[0];
  const runnerUp = analysis.shapeScores[1];
  const margin = primaryScore && runnerUp ? primaryScore.score - runnerUp.score : null;
  const isClose = Boolean(analysis.secondaryShape || (margin !== null && margin <= 14));
  const primaryId = analysis.primaryShape ?? primaryScore?.shapeId ?? 'oval';
  const primaryProto = PROTOTYPES[primaryId];
  const secondaryId = isClose && runnerUp ? runnerUp.shapeId : null;
  const secondaryProto = secondaryId ? PROTOTYPES[secondaryId] : null;
  const unreliableById = new Map(
    (analysis.reliability?.unreliableMeasurements ?? []).map((item) => [item.id, item.reason])
  );
  const allProtos = Object.values(PROTOTYPES);
  const m = analysis.measurements;

  const featureComparisons = [
    {
      key: 'lengthToWidth' as const,
      label: 'Height ÷ Width',
      weight: WEIGHTS.lengthToWidth,
      measured: m.faceHeightToWidthRatio,
      primaryVal: primaryProto.lengthToWidth,
      secondaryVal: secondaryProto?.lengthToWidth ?? null,
      unit: '',
      decimals: 2,
      min: Math.min(...allProtos.map((p) => p.lengthToWidth)),
      max: Math.max(...allProtos.map((p) => p.lengthToWidth)),
      caution: unreliableById.get('height_width') ?? unreliableById.get('cheekbone_width'),
    },
    {
      key: 'jawToCheek' as const,
      label: 'Jaw ÷ Cheek',
      weight: WEIGHTS.jawToCheek,
      measured: m.jawToCheekboneRatio,
      primaryVal: primaryProto.jawToCheek,
      secondaryVal: secondaryProto?.jawToCheek ?? null,
      unit: '×',
      decimals: 2,
      min: Math.min(...allProtos.map((p) => p.jawToCheek)),
      max: Math.max(...allProtos.map((p) => p.jawToCheek)),
      caution: unreliableById.get('jaw_width') ?? unreliableById.get('cheekbone_width'),
    },
    {
      key: 'foreheadToCheek' as const,
      label: 'Forehead ÷ Cheek',
      weight: WEIGHTS.foreheadToCheek,
      measured: m.foreheadToCheekboneRatio,
      primaryVal: primaryProto.foreheadToCheek,
      secondaryVal: secondaryProto?.foreheadToCheek ?? null,
      unit: '×',
      decimals: 2,
      min: Math.min(...allProtos.map((p) => p.foreheadToCheek)),
      max: Math.max(...allProtos.map((p) => p.foreheadToCheek)),
      caution: unreliableById.get('forehead_width') ?? unreliableById.get('cheekbone_width'),
    },
    {
      key: 'lowerFaceContourAngle' as const,
      label: 'Contour angle',
      weight: WEIGHTS.lowerFaceContourAngle,
      measured: m.lowerFaceContourAngleDeg,
      primaryVal: primaryProto.lowerFaceContourAngle,
      secondaryVal: secondaryProto?.lowerFaceContourAngle ?? null,
      unit: '°',
      decimals: 1,
      min: Math.min(...allProtos.map((p) => p.lowerFaceContourAngle)),
      max: Math.max(...allProtos.map((p) => p.lowerFaceContourAngle)),
      caution:
        unreliableById.get('lower_face_contour_angle') ??
        unreliableById.get('jaw_width') ??
        unreliableById.get('cheekbone_width'),
    },
    {
      key: 'chinTaper' as const,
      label: 'Chin taper',
      weight: WEIGHTS.chinTaper,
      measured: m.chinTaperRatio,
      primaryVal: primaryProto.chinTaper,
      secondaryVal: secondaryProto?.chinTaper ?? null,
      unit: '',
      decimals: 2,
      min: Math.min(...allProtos.map((p) => p.chinTaper)),
      max: Math.max(...allProtos.map((p) => p.chinTaper)),
      caution: unreliableById.get('chin_taper') ?? unreliableById.get('jaw_width'),
    },
  ];

  const toPct = (val: number, min: number, max: number) => {
    const pad = (max - min) * 0.25 || 0.05;
    const lo = min - pad;
    const hi = max + pad;
    return Math.max(4, Math.min(96, ((val - lo) / (hi - lo)) * 100));
  };

  return (
    <section
      id="shape-compatibility"
      aria-labelledby="shape-compatibility-heading"
      className="space-y-6 pt-6 border-t border-[var(--border)]"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
            Classification Reasoning
          </p>
          <h2
            id="shape-compatibility-heading"
            className="font-serif text-[clamp(1.85rem,3vw,2.5rem)] leading-tight text-[var(--text)]"
          >
            Why your face reads closest to {primaryProfileName}
          </h2>
        </div>
        <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
          Confidence index {analysis.confidenceScore}/100 · {analysis.confidenceLevel}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Plain-English reasoning + hybrid explanation */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <h3 className="font-serif text-[21px] leading-snug text-[var(--text)]">
              Measured evidence
            </h3>
            <ul className="space-y-3 text-[13.5px] leading-relaxed text-[var(--text)]">
              {analysis.classificationReasons.map((reason) => (
                <li key={reason} className="flex items-start gap-2.5">
                  <Check className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0 mt-1" strokeWidth={2.2} />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          {isClose && runnerUp && (
            <div className="rounded-[24px] border border-[var(--accent)]/45 bg-[var(--accent-soft)] p-5 space-y-2 text-[13.5px]">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                Blended Characteristics
              </p>
              <p className="text-[var(--text)] leading-relaxed">
                <strong>{primaryProfileName}</strong> and{' '}
                <strong>{FACE_SHAPE_MAP[runnerUp.shapeId].name}</strong> sit within{' '}
                <span className="tabular-nums font-semibold">{margin}</span> compatibility points. Real faces frequently sit between two silhouettes—combining hairstyle or frame ideas from both guides often gives the most natural balance.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href={`/guides?shape=${analysis.primaryShape ?? 'oval'}`}
                  className="text-[12.5px] font-semibold text-[var(--text)] underline underline-offset-4 hover:text-[var(--accent-deep)]"
                >
                  {primaryProfileName} guide
                </Link>
                <Link
                  href={`/guides?shape=${runnerUp.shapeId}`}
                  className="text-[12.5px] font-semibold text-[var(--accent-deep)] underline underline-offset-4 hover:text-[var(--text)]"
                >
                  {FACE_SHAPE_MAP[runnerUp.shapeId].name} guide
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* All 6 shape compatibility bars */}
        <div className="lg:col-span-7 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-serif text-[21px] leading-snug text-[var(--text)]">
              Compatibility across all six silhouettes
            </h3>
            <span className="text-[12px] text-[var(--text-muted)]">
              Relative fit · does not sum to 100
            </span>
          </div>

          <div className="space-y-4">
            {analysis.shapeScores.map((entry, idx) => {
              const shape = FACE_SHAPE_MAP[entry.shapeId];
              const isPrimary = idx === 0;
              const isSecond = idx === 1 && isClose;
              return (
                <div key={entry.shapeId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href={`/guides?shape=${entry.shapeId}`}
                      className="inline-flex items-center gap-2.5 group"
                    >
                      <FaceShapeDiagram
                        shape={entry.shapeId}
                        showAxes={false}
                        className="w-6 h-7 shrink-0"
                        strokeColor={isPrimary ? 'var(--accent)' : 'var(--text-muted)'}
                      />
                      <span
                        className={`text-[14px] group-hover:text-[var(--accent-deep)] transition-colors ${
                          isPrimary ? 'font-semibold text-[var(--text)]' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {shape.name}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {isPrimary ? 'Primary match' : isSecond ? 'Close nuance' : `distance ${entry.distance}`}
                      </span>
                    </Link>
                    <span className="tabular-nums text-[14px] font-semibold text-[var(--text)]">
                      {entry.score}
                    </span>
                  </div>
                  <div className="h-[7px] rounded-full bg-[var(--background)] border border-[var(--border)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isPrimary
                          ? 'bg-[var(--accent)]'
                          : isSecond
                            ? 'bg-[var(--text-secondary)]'
                            : 'bg-[var(--border-strong)]'
                      }`}
                      style={{ width: `${entry.score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[12px] leading-relaxed text-[var(--text-muted)] flex items-start gap-2 pt-3 border-t border-[var(--border)]">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-deep)]" />
            <span>
              Weighted across {TOTAL_FEATURE_WEIGHT.toFixed(1)} total points: H/W ({WEIGHTS.lengthToWidth}), Jaw/Cheek ({WEIGHTS.jawToCheek}), Forehead/Cheek ({WEIGHTS.foreheadToCheek}), Contour angle ({WEIGHTS.lowerFaceContourAngle}), Chin taper ({WEIGHTS.chinTaper}). Lower feature-space distance yields higher compatibility.
            </span>
          </p>
        </div>
      </div>

      {/* Measured values vs prototype midpoints across the 5 weighted features */}
      <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-serif text-[22px] leading-snug text-[var(--text)]">
              Your measurements vs. {primaryProfileName} prototype
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Shows where each measured feature sits across the calibrated span of all six reference silhouettes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[var(--text-secondary)] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] ring-2 ring-[var(--background)]" aria-hidden="true" />
              You
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-0.5 h-3.5 bg-[var(--text)]" aria-hidden="true" />
              {primaryProfileName}
            </span>
            {secondaryId && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-0.5 h-3.5 bg-[var(--text-muted)]" aria-hidden="true" />
                {FACE_SHAPE_MAP[secondaryId].name}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {featureComparisons.map((f) => {
            const delta = f.measured !== null ? f.measured - f.primaryVal : null;
            const deltaLabel =
              delta === null
                ? 'Unavailable'
                : `${delta >= 0 ? '+' : ''}${delta.toFixed(f.decimals)}${f.unit}`;
            const primaryPos = toPct(f.primaryVal, f.min, f.max);
            const secondaryPos =
              f.secondaryVal !== null ? toPct(f.secondaryVal, f.min, f.max) : null;
            const userPos = f.measured !== null ? toPct(f.measured, f.min, f.max) : null;

            return (
              <div key={f.key} className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-center">
                <div className="md:col-span-3 flex md:flex-col items-baseline justify-between gap-1">
                  <span className="text-[13px] font-medium text-[var(--text)]">{f.label}</span>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    Weight {f.weight.toFixed(1)}
                    {f.caution ? ' · Excluded' : ''}
                  </span>
                </div>

                <div className="md:col-span-6 py-1">
                  <div className="relative h-2 rounded-full bg-[var(--background)] border border-[var(--border)]">
                    {/* Secondary prototype tick when blended */}
                    {secondaryPos !== null && (
                      <span
                        title={`${secondaryId ? FACE_SHAPE_MAP[secondaryId].name : ''} midpoint ${f.secondaryVal}${f.unit}`}
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[2px] h-4 bg-[var(--text-muted)] rounded-full"
                        style={{ left: `${secondaryPos}%` }}
                      />
                    )}
                    {/* Primary prototype tick */}
                    <span
                      title={`${primaryProfileName} midpoint ${f.primaryVal}${f.unit}`}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[2.5px] h-5 bg-[var(--text)] rounded-full"
                      style={{ left: `${primaryPos}%` }}
                    />
                    {/* Measured user marker */}
                    {userPos !== null && (
                      <span
                        title={`Your measured value: ${f.measured}${f.unit}`}
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full ring-2 ring-[var(--surface)] ${
                          f.caution ? 'bg-[var(--text-muted)]' : 'bg-[var(--accent)]'
                        }`}
                        style={{ left: `${userPos}%` }}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] text-[var(--text-muted)] tabular-nums mt-1">
                    <span>{f.min.toFixed(f.decimals)}{f.unit}</span>
                    <span>{f.max.toFixed(f.decimals)}{f.unit}</span>
                  </div>
                </div>

                <div className="md:col-span-3 flex md:flex-col items-baseline md:items-end justify-between gap-0.5 tabular-nums">
                  <span className="text-[13.5px] font-semibold text-[var(--text)]">
                    {f.measured === null ? 'Unavailable' : `${f.measured.toFixed(f.decimals)}${f.unit}`}
                  </span>
                  <span className="text-[11.5px] text-[var(--text-secondary)]">
                    {f.measured === null
                      ? `ref ${f.primaryVal.toFixed(f.decimals)}${f.unit}`
                      : `Δ ${deltaLabel} vs ref`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
