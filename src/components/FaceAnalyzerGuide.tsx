'use client';

import {
  ArrowRight,
  Camera,
  Check,
  Glasses,
  Info,
  Minus,
  ScanFace,
  Scissors,
  Sparkles,
  Sun,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { Disclosure } from '@/components/Disclosure';
import { FaceShapeDiagram } from '@/components/FaceShapeDiagram';
import { CaliperRule } from '@/components/FacialGeometryArtwork';
import { FACE_SHAPE_MEDIA } from '@/data/catalogMedia';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import { PROTOTYPES, TOTAL_FEATURE_WEIGHT, WEIGHTS } from '@/lib/faceGeometry';
import type { FaceAnalysisResult, FaceShapeId } from '@/types/styling';

const MEASUREMENT_GUIDES = [
  {
    code: 'FH',
    title: 'Forehead Width',
    landmarks: '#54 – #284',
    formula: 'Forehead span ÷ Cheekbone span',
    summary:
      'Measures the frontotemporal width just above the outer brow arches relative to the widest cheek plane.',
    caveat: 'Fixed below the scalp hairline; bangs or side-swept hair covering temples can shift placement.',
  },
  {
    code: 'CB',
    title: 'Cheekbone Width',
    landmarks: '#234 – #454',
    formula: '1.00× Baseline',
    summary:
      'The bizygomatic span across the outer cheek plane serves as the anchor for every horizontal comparison.',
    caveat: 'Strong side turns compress the far cheek, so straight-on framing matters most here.',
  },
  {
    code: 'JW',
    title: 'Jawline Width',
    landmarks: '#172 – #397',
    formula: 'Jaw span ÷ Cheekbone span',
    summary:
      'Tracks the width of the lower jaw contour angles below the cheeks to distinguish square from tapered silhouettes.',
    caveat: 'Heavy shadows, scarves, or full beards can soften where the underlying contour corner sits.',
  },
  {
    code: 'L/W',
    title: 'Face Length & Vertical Thirds',
    landmarks: '#10 → #9 → #2 → #152',
    formula: 'Upper-forehead height ÷ Cheekbone span',
    summary:
      'Divides visible facial height into upper forehead, midface, and lower chin sections summing to 100%.',
    caveat: 'Landmark #10 sits at the top of the modeled skin surface below the scalp hairline, so values read shorter than tape measurements.',
  },
  {
    code: 'CT',
    title: 'Chin Taper Ratio',
    landmarks: '#149 – #378 ÷ #172 – #397',
    formula: 'Lower chin span ÷ Jaw contour span',
    summary:
      'Compares the lower chin base to the jaw contour corners to quantify whether the lower face tapers sharply or stays broad.',
    caveat: 'Sensitivity increases on small or soft-focus photos where lower landmarks sit close together.',
  },
  {
    code: 'CA',
    title: 'Lower-Face Contour Angle',
    landmarks: 'Cheek → Jaw → Chin',
    formula: 'Mean bilateral vertex angle (°)',
    summary:
      'Estimates how crisply or smoothly the cheek transitions past the jaw corner toward the chin apex.',
    caveat: 'This is a 2D contour angle, not a clinical gonial angle measured against the ear-side ramus.',
  },
] as const;

const FEATURE_WEIGHT_ROWS = [
  {
    key: 'lengthToWidth' as const,
    label: 'Height-to-width ratio',
    weight: WEIGHTS.lengthToWidth,
    note: 'Separates compact shapes (Round, Square) from elongated profiles (Oblong).',
  },
  {
    key: 'jawToCheek' as const,
    label: 'Jaw-to-cheekbone ratio',
    weight: WEIGHTS.jawToCheek,
    note: 'Distinguishes broad jaws (Square) from tapered lower thirds (Heart, Diamond).',
  },
  {
    key: 'foreheadToCheek' as const,
    label: 'Forehead-to-cheekbone ratio',
    weight: WEIGHTS.foreheadToCheek,
    note: 'Separates wider brows (Heart, Square) from slender upper temples (Diamond).',
  },
  {
    key: 'lowerFaceContourAngle' as const,
    label: 'Lower-face contour angle',
    weight: WEIGHTS.lowerFaceContourAngle,
    note: 'Helps differentiate crisp corner definition from smooth, curved contours.',
  },
  {
    key: 'chinTaper' as const,
    label: 'Chin taper ratio',
    weight: WEIGHTS.chinTaper,
    note: 'Refines pointed versus softly squared chin proportions.',
  },
] as const;

const PHOTO_CHECKLIST = [
  {
    title: 'Face straight on',
    good: 'Look directly into the lens with a relaxed, neutral expression and level chin.',
    avoid: 'Side turns, strong tilts, or looking steeply up/down skew horizontal widths.',
  },
  {
    title: 'Keep lighting even',
    good: 'Stand facing soft frontal daylight from a window to illuminate both cheeks equally.',
    avoid: 'Harsh overhead shadows, dim rooms, or bright backlight obscuring jaw edges.',
  },
  {
    title: 'Clear key contours',
    good: 'Pull hair lightly back from temples and remove glasses briefly if comfortable.',
    avoid: 'Frames, hats, hands, or heavy fringe masking brow, cheek, or jaw landmarks.',
  },
  {
    title: 'Frame full head & chin',
    good: 'Keep comfortable margin above the forehead, outside both cheeks, and below the chin.',
    avoid: 'Tight crops cutting edges, heavy motion blur, or tiny distant faces in group shots.',
  },
] as const;

const ANALYZER_FAQS = [
  {
    id: 'faq-privacy',
    q: 'Are my photos uploaded to a server when I analyze my face shape?',
    a: 'No. Face shape detection runs completely locally in your browser using MediaPipe Face Landmarker. Your photo stays in temporary browser tab memory and is cleared when you remove the image or close the page. Only the separate Virtual Try-On feature sends a photo externally—and only after your explicit consent.',
  },
  {
    id: 'faq-hairline',
    q: 'Why does Mirelle’s height-to-width ratio look slightly shorter than a mirror or tape measurement?',
    a: 'MediaPipe’s upper forehead landmark (#10) sits at the top of the modeled forehead skin surface, slightly below the true scalp hairline. Measuring consistently from #10 to chin (#152) prevents hairstyle or bangs from throwing off comparisons, and the six shape prototypes are calibrated specifically for that topology.',
  },
  {
    id: 'faq-between',
    q: 'What does it mean if my result mentions two face shapes?',
    a: 'Most real faces share proportions from more than one classic silhouette. When the second-closest prototype sits within 14 compatibility points of the leader, Mirelle reports it as a secondary nuance and recommends exploring both guides before choosing a haircut or frame.',
  },
  {
    id: 'faq-confidence',
    q: 'Is the confidence score a percentage chance that the shape is right?',
    a: 'No. Both shape compatibility scores and the confidence index are deterministic heuristics calibrated on defined anthropometric ranges, not probabilities. Confidence reflects how cleanly the leading shape separates from the runner-up, how many measurements stayed reliable, and your photo’s pose, focus, lighting, and framing.',
  },
  {
    id: 'faq-gender',
    q: 'Does the analyzer guess my gender from my photo?',
    a: 'Never. Style categories (All, Men, Women) are strictly optional catalogue filters that you choose yourself. Analysis and recommendations stay grounded only in measured proportions and the preferences you explicitly select.',
  },
  {
    id: 'faq-scores',
    q: 'Does Mirelle give attractiveness scores or beauty ratings?',
    a: 'No. Mirelle never rates attractiveness, symmetry perfection, or aesthetic worth. It measures facial geometry to suggest hairstyles, optical frames, and optional grooming directions that balance or complement your natural proportions.',
  },
] as const;

export function FaceAnalyzerGuide({
  analysis = null,
}: {
  analysis?: FaceAnalysisResult | null;
} = {}) {
  const detectedPrimary = analysis?.primaryShape ?? null;
  const detectedSecondary = analysis?.secondaryShape ?? null;
  const [selectedShapeId, setSelectedShapeId] = useState<FaceShapeId>(
    detectedPrimary ?? 'oval'
  );
  const [visualMode, setVisualMode] = useState<'portrait' | 'diagram'>('portrait');
  const [activeTableShape, setActiveTableShape] = useState<FaceShapeId | 'all'>(
    detectedPrimary ?? 'all'
  );

  useEffect(() => {
    if (detectedPrimary) {
      setSelectedShapeId(detectedPrimary);
      setActiveTableShape(detectedPrimary);
    }
  }, [detectedPrimary]);

  const selectedShape = FACE_SHAPE_MAP[selectedShapeId];
  const selectedPrototype = PROTOTYPES[selectedShapeId];
  const unreliableIds = new Set(
    (analysis?.reliability?.unreliableMeasurements ?? []).map((item) => item.id)
  );

  const handleSelectShape = (id: FaceShapeId) => {
    setSelectedShapeId(id);
    setActiveTableShape(id);
  };

  return (
    <div className="bg-[var(--background)] border-t border-[var(--border)]">
      {/* Chapter 1: Six Face Shapes Visual Encyclopedia */}
      <section
        id="six-face-shapes"
        aria-labelledby="six-shapes-heading"
        className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-14 lg:py-20 space-y-10"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
              01 · Face Shape Library
            </p>
            <h2
              id="six-shapes-heading"
              className="font-serif text-[clamp(2rem,3.6vw,3rem)] leading-[1.06] tracking-[-0.015em] text-[var(--text)]"
            >
              Six classic silhouettes, <em className="italic text-[var(--accent)]">visually compared</em>.
            </h2>
            <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">
              Explore the six reference shapes Mirelle compares your landmarks against. Switch between real studio portraits and proportional wireframes.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] border border-[var(--border)] p-1 self-start lg:self-auto"
            role="tablist"
            aria-label="Face shape reference view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={visualMode === 'portrait'}
              onClick={() => setVisualMode('portrait')}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                visualMode === 'portrait'
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              Portrait
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={visualMode === 'diagram'}
              onClick={() => setVisualMode('diagram')}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                visualMode === 'diagram'
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              Diagram
            </button>
          </div>
        </div>

        {/* Interactive 6-shape cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {FACE_SHAPES.map((shape) => {
            const active = shape.id === selectedShapeId;
            return (
              <button
                key={shape.id}
                type="button"
                onClick={() => handleSelectShape(shape.id)}
                className={`group text-left rounded-[22px] border p-3 transition-colors cursor-pointer flex flex-col gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  active
                    ? 'bg-[var(--surface-strong)] border-[var(--accent)]'
                    : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)]/60'
                }`}
              >
                {visualMode === 'portrait' ? (
                  <CatalogPhoto
                    media={FACE_SHAPE_MEDIA[shape.id]}
                    className="w-full aspect-[4/5] rounded-[14px]"
                    imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full aspect-[4/5] rounded-[14px] bg-[var(--background)] border border-[var(--border)] flex items-center justify-center p-3">
                    <FaceShapeDiagram
                      shape={shape.id}
                      className="w-full max-w-[92px] h-auto"
                      strokeColor={active ? 'var(--accent)' : 'var(--text-secondary)'}
                    />
                  </div>
                )}
                <div className="space-y-0.5 px-0.5">
                  <p className="text-[10.5px] font-medium text-[var(--accent-deep)] tabular-nums">
                    {shape.index}
                  </p>
                  <p className="font-serif text-[20px] leading-tight text-[var(--text)]">
                    {shape.name}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected shape editorial breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 rounded-[26px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 lg:p-10 items-start">
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col items-start gap-6">
            <div className="w-full sm:w-[220px] lg:w-full grid grid-cols-2 gap-3 shrink-0">
              <CatalogPhoto
                media={FACE_SHAPE_MEDIA[selectedShape.id]}
                className="aspect-[4/5] rounded-[18px] border border-[var(--border)]"
              />
              <div className="aspect-[4/5] rounded-[18px] bg-[var(--background)] border border-[var(--border)] flex flex-col items-center justify-center gap-2 p-4">
                <FaceShapeDiagram
                  shape={selectedShape.id}
                  className="w-full max-w-[96px] h-auto"
                  strokeColor="var(--accent)"
                />
                <p className="text-[11px] text-[var(--text-muted)] text-center tabular-nums">
                  L/W {selectedPrototype.lengthToWidth.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                Profile {selectedShape.index} · {selectedShape.shortLine}
              </p>
              <h3 className="font-serif text-[clamp(1.85rem,3vw,2.5rem)] leading-tight text-[var(--text)]">
                {selectedShape.name} face shape
              </h3>
              <p className="text-[14.5px] leading-[1.7] text-[var(--text-secondary)] max-w-2xl">
                {selectedShape.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1 border-t border-[var(--border)]">
              <div className="space-y-2.5 pt-4 sm:pt-5">
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                  Defining traits
                </p>
                <ul className="space-y-2 text-[13.5px] leading-relaxed text-[var(--text)]">
                  {selectedShape.keyTraits.map((trait) => (
                    <li key={trait} className="flex items-start gap-2.5">
                      <Check className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0 mt-1" strokeWidth={2.2} />
                      <span>{trait}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 pt-4 sm:pt-5">
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                  Styling direction
                </p>
                <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  {selectedShape.stylingGoal}
                </p>
                <dl className="space-y-1.5 text-[12.5px] pt-1">
                  <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-1.5">
                    <dt className="text-[var(--text-muted)]">Haircuts</dt>
                    <dd className="text-[var(--text)] text-right">{selectedShape.bestHairHighlights[0]}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-1.5">
                    <dt className="text-[var(--text-muted)]">Frames</dt>
                    <dd className="text-[var(--text)] text-right">{selectedShape.bestFrameShapes.join(', ')}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-muted)]">Grooming</dt>
                    <dd className="text-[var(--text)] text-right">{selectedShape.bestBeardStyles[0]}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={`/guides?shape=${selectedShape.id}`}
                className="btn-primary px-5 py-2.5 text-[13px] whitespace-nowrap"
              >
                Explore {selectedShape.name} guide
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href={`/hairstyles?shape=${selectedShape.id}`}
                className="btn-secondary px-4 py-2.5 text-[13px] whitespace-nowrap"
              >
                Hairstyles
              </Link>
              <Link
                href={`/glasses?shape=${selectedShape.id}`}
                className="btn-secondary px-4 py-2.5 text-[13px] whitespace-nowrap"
              >
                Glasses &amp; grooming
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 2: Interactive Face-Shape Comparison Table */}
      <section
        id="comparison-table"
        aria-labelledby="comparison-heading"
        className="border-t border-[var(--border)]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-14 lg:py-20 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                02 · Side-by-Side Comparison
              </p>
              <h2
                id="comparison-heading"
                className="font-serif text-[clamp(2rem,3.4vw,2.8rem)] leading-[1.08] text-[var(--text)]"
              >
                Reference ratios across all six shapes.
              </h2>
              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                Prototype midpoints below are read directly from Mirelle’s MediaPipe classifier (landmark #10 upper forehead to chin #152) so you can compare how each shape separates in feature space.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-full bg-[var(--surface)] border border-[var(--border)] p-1 self-start">
              <button
                type="button"
                onClick={() => setActiveTableShape('all')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTableShape === 'all'
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                All six
              </button>
              {FACE_SHAPES.map((shape) => (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => {
                    setActiveTableShape(shape.id);
                    setSelectedShapeId(shape.id);
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeTableShape === shape.id
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  {shape.name}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-[24px] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                  <th scope="col" className="py-4 px-5">Face Shape</th>
                  <th scope="col" className="py-4 px-4">Height ÷ Width</th>
                  <th scope="col" className="py-4 px-4">Forehead ÷ Cheek</th>
                  <th scope="col" className="py-4 px-4">Jaw ÷ Cheek</th>
                  <th scope="col" className="py-4 px-4">Chin Taper</th>
                  <th scope="col" className="py-4 px-4">Contour Angle</th>
                  <th scope="col" className="py-4 px-5">Jaw Contour &amp; Frames</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-[13.5px]">
                {analysis && (
                  <tr className="bg-[var(--accent-soft)] border-b-2 border-[var(--accent)]/45">
                    <th scope="row" className="py-4 px-5 font-medium text-[var(--text)] whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-9 shrink-0 rounded-lg border border-[var(--accent)]/60 bg-[var(--background)] flex items-center justify-center text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-deep)]">
                          You
                        </span>
                        <div>
                          <span className="font-serif text-[18px] leading-none block text-[var(--text)]">
                            Your measurements
                          </span>
                          <span className="text-[11px] font-normal text-[var(--accent-deep)]">
                            {detectedPrimary
                              ? `Closest: ${FACE_SHAPE_MAP[detectedPrimary].name}${
                                  detectedSecondary
                                    ? ` + ${FACE_SHAPE_MAP[detectedSecondary].name}`
                                    : ''
                                }`
                              : 'Insufficient evidence for shape call'}
                          </span>
                        </div>
                      </div>
                    </th>
                    <td className="py-4 px-4 tabular-nums font-semibold text-[var(--text)]">
                      {analysis.measurements.faceHeightToWidthRatio.toFixed(2)}
                      {(unreliableIds.has('height_width') || unreliableIds.has('cheekbone_width')) && (
                        <span className="block text-[10px] font-normal text-[var(--accent-deep)]">Uncertain</span>
                      )}
                    </td>
                    <td className="py-4 px-4 tabular-nums font-semibold text-[var(--text)]">
                      {analysis.measurements.foreheadToCheekboneRatio.toFixed(2)}×
                      {(unreliableIds.has('forehead_width') || unreliableIds.has('cheekbone_width')) && (
                        <span className="block text-[10px] font-normal text-[var(--accent-deep)]">Uncertain</span>
                      )}
                    </td>
                    <td className="py-4 px-4 tabular-nums font-semibold text-[var(--text)]">
                      {analysis.measurements.jawToCheekboneRatio.toFixed(2)}×
                      {(unreliableIds.has('jaw_width') || unreliableIds.has('cheekbone_width')) && (
                        <span className="block text-[10px] font-normal text-[var(--accent-deep)]">Uncertain</span>
                      )}
                    </td>
                    <td className="py-4 px-4 tabular-nums font-semibold text-[var(--text)]">
                      {analysis.measurements.chinTaperRatio.toFixed(2)}
                      {(unreliableIds.has('chin_taper') || unreliableIds.has('jaw_width')) && (
                        <span className="block text-[10px] font-normal text-[var(--accent-deep)]">Uncertain</span>
                      )}
                    </td>
                    <td className="py-4 px-4 tabular-nums font-semibold text-[var(--text)]">
                      {analysis.measurements.lowerFaceContourAngleDeg === null
                        ? 'Unavailable'
                        : `${analysis.measurements.lowerFaceContourAngleDeg}°`}
                      {analysis.measurements.lowerFaceContourAngleDeg !== null &&
                        (unreliableIds.has('lower_face_contour_angle') ||
                          unreliableIds.has('jaw_width') ||
                          unreliableIds.has('cheekbone_width')) && (
                          <span className="block text-[10px] font-normal text-[var(--accent-deep)]">Uncertain</span>
                        )}
                    </td>
                    <td className="py-4 px-5 text-[12.5px] text-[var(--text-secondary)]">
                      Thirds {Math.round(analysis.measurements.verticalThirds.upper)}% /{' '}
                      {Math.round(analysis.measurements.verticalThirds.middle)}% /{' '}
                      {Math.round(analysis.measurements.verticalThirds.lower)}% · Confidence{' '}
                      <span className="font-semibold text-[var(--text)] tabular-nums">
                        {analysis.confidenceScore}/100
                      </span>
                    </td>
                  </tr>
                )}
                {FACE_SHAPES.map((shape) => {
                  const p = PROTOTYPES[shape.id];
                  const highlighted = activeTableShape === shape.id;
                  const isDetected = detectedPrimary === shape.id;
                  const isSecondary = detectedSecondary === shape.id;
                  const dimmed = activeTableShape !== 'all' && !highlighted && !isSecondary;
                  return (
                    <tr
                      key={shape.id}
                      onClick={() => handleSelectShape(shape.id)}
                      className={`cursor-pointer transition-colors ${
                        highlighted
                          ? 'bg-[var(--surface-strong)]'
                          : 'hover:bg-[var(--surface-strong)]/60'
                      } ${dimmed ? 'opacity-55 hover:opacity-100' : ''}`}
                    >
                      <th scope="row" className="py-4 px-5 font-medium text-[var(--text)] whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <FaceShapeDiagram
                            shape={shape.id}
                            showAxes={false}
                            className="w-7 h-9 shrink-0"
                            strokeColor={highlighted || isDetected ? 'var(--accent)' : 'var(--text-secondary)'}
                          />
                          <div>
                            <span className="font-serif text-[18px] leading-none block">
                              {shape.name}
                            </span>
                            <span className="text-[11px] font-normal text-[var(--text-muted)]">
                              {isDetected
                                ? 'Primary match'
                                : isSecondary
                                  ? 'Secondary nuance'
                                  : `Guide ${shape.index}`}
                            </span>
                          </div>
                        </div>
                      </th>
                      <td className="py-4 px-4 tabular-nums font-medium text-[var(--text)]">
                        {p.lengthToWidth.toFixed(2)}
                      </td>
                      <td className="py-4 px-4 tabular-nums text-[var(--text-secondary)]">
                        {p.foreheadToCheek.toFixed(2)}×
                      </td>
                      <td className="py-4 px-4 tabular-nums text-[var(--text-secondary)]">
                        {p.jawToCheek.toFixed(2)}×
                      </td>
                      <td className="py-4 px-4 tabular-nums text-[var(--text-secondary)]">
                        {p.chinTaper.toFixed(2)}
                      </td>
                      <td className="py-4 px-4 tabular-nums text-[var(--text-secondary)]">
                        {p.lowerFaceContourAngle}°
                      </td>
                      <td className="py-4 px-5 text-[13px] text-[var(--text-secondary)]">
                        <span className="text-[var(--text)]">{shape.proportions.jawContour}.</span>{' '}
                        Best: {shape.bestFrameShapes.slice(0, 2).join(', ')}.
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[12.5px] leading-relaxed text-[var(--text-muted)] max-w-4xl">
            Note: Classic tape-measure charts list oval length-to-width around 1.35–1.50 from the scalp hairline. Mirelle’s MediaPipe prototypes are calibrated to landmark #10 below the hairline, so midpoints sit proportionally lower. Prototypes represent defined geometric reference points—not clinically validated population norms.
          </p>
        </div>
      </section>

      {/* Chapter 3: How Proportions Are Measured & How Classification Works */}
      <section
        id="methodology"
        aria-labelledby="methodology-heading"
        className="border-t border-[var(--border)] bg-[var(--surface)]/45"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-14 lg:py-20 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                03 · Measurement &amp; Classification
              </p>
              <h2
                id="methodology-heading"
                className="font-serif text-[clamp(2rem,3.4vw,2.8rem)] leading-[1.08] text-[var(--text)]"
              >
                Transparent geometry, <em className="italic text-[var(--accent)]">zero guesswork</em>.
              </h2>
            </div>
            <div className="lg:col-span-4 space-y-2.5">
              <CaliperRule color="var(--accent)" className="w-36 h-3" />
              <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                Every number in your report traces directly to fixed MediaPipe landmark pairs after roll-correcting along your eye axis.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {MEASUREMENT_GUIDES.map((item) => (
              <div
                key={item.code}
                className="rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-[11.5px] tabular-nums">
                    <span className="font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      {item.code}
                    </span>
                    <span className="text-[var(--text-muted)]">{item.landmarks}</span>
                  </div>
                  <h3 className="font-serif text-[23px] leading-snug text-[var(--text)]">
                    {item.title}
                  </h3>
                  <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                    {item.formula}
                  </p>
                  <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)] pt-1">
                    {item.summary}
                  </p>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--text-muted)] pt-3 border-t border-[var(--border)]">
                  {item.caveat}
                </p>
              </div>
            ))}
          </div>

          {/* Classification weighting visual + honest limitations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-7 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                  How Classification Works
                </p>
                <h3 className="font-serif text-[26px] leading-snug text-[var(--text)]">
                  Five independent weighted features (total {TOTAL_FEATURE_WEIGHT.toFixed(1)})
                </h3>
                <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  Mirelle computes weighted distance against all six prototypes and converts distance into a 0–100 compatibility index. Forehead-to-jaw is reported for reading clarity but excluded from scoring because it derives directly from forehead-to-cheek and jaw-to-cheek.
                </p>
              </div>

              <div className="space-y-4">
                {FEATURE_WEIGHT_ROWS.map((row) => {
                  const pct = Math.round((row.weight / TOTAL_FEATURE_WEIGHT) * 100);
                  return (
                    <div key={row.key} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className="font-medium text-[var(--text)]">{row.label}</span>
                        <span className="tabular-nums text-[var(--accent-deep)] font-semibold">
                          {row.weight.toFixed(1)} · {pct}%
                        </span>
                      </div>
                      <div className="h-[6px] rounded-full bg-[var(--border)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${Math.max(12, Math.round((row.weight / 3.0) * 100))}%` }}
                        />
                      </div>
                      <p className="text-[12px] text-[var(--text-muted)]">{row.note}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                  Accuracy &amp; Limits
                </p>
                <h3 className="font-serif text-[26px] leading-snug text-[var(--text)]">
                  What affects your reading
                </h3>
              </div>

              <ul className="space-y-3.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                {[
                  ['2D lens compression', 'Single photographs flatten depth; close wide-angle selfies can widen the nose/midface relative to the jaw.'],
                  ['Head pose & expression', 'Smiling lifts cheeks and widens the midface; turning past ~15° foreshortens the far temple and jaw.'],
                  ['Hair, eyewear & lighting', 'Side-lit shadows, thick rims, or bangs hiding temples trigger automatic reliability flags and lower confidence caps.'],
                  ['Real faces blend shapes', 'When the runner-up sits within 14 points, Mirelle displays both silhouettes instead of forcing a single rigid label.'],
                ].map(([title, desc]) => (
                  <li key={title} className="space-y-0.5 pb-3 border-b border-[var(--border)] last:border-b-0 last:pb-0">
                    <p className="font-semibold text-[var(--text)]">{title}</p>
                    <p>{desc}</p>
                  </li>
                ))}
              </ul>

              <p className="text-[12px] leading-relaxed text-[var(--text-muted)] flex items-start gap-2 pt-1">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-deep)]" />
                <span>
                  Geometry compatibility only—Mirelle never calculates beauty scores, attractiveness ratings, or medical assessments.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 4: Photo Preparation Guide */}
      <section
        id="photo-guide"
        aria-labelledby="photo-guide-heading"
        className="border-t border-[var(--border)]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-14 lg:py-20 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                04 · Portrait Preparation
              </p>
              <h2
                id="photo-guide-heading"
                className="font-serif text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.08] text-[var(--text)]"
              >
                How to take a photograph that measures cleanly.
              </h2>
            </div>
            {analysis ? (
              <Link
                href="/detector"
                className="btn-secondary px-5 py-2.5 text-[13px] whitespace-nowrap self-start sm:self-auto"
              >
                <Camera className="w-3.5 h-3.5" />
                Analyze another photo
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="btn-secondary px-5 py-2.5 text-[13px] cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                <Camera className="w-3.5 h-3.5" />
                Back to studio
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {PHOTO_CHECKLIST.map((item, idx) => (
              <div
                key={item.title}
                className="rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)] tabular-nums">
                    0{idx + 1}
                  </p>
                  <h3 className="font-serif text-[22px] leading-snug text-[var(--text)]">
                    {item.title}
                  </h3>
                </div>
                <div className="space-y-3 text-[13px] leading-relaxed">
                  <p className="flex items-start gap-2 text-[var(--text)]">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-1 text-[var(--accent-deep)]" strokeWidth={2.2} />
                    <span>{item.good}</span>
                  </p>
                  <p className="flex items-start gap-2 text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
                    <Minus className="w-3.5 h-3.5 shrink-0 mt-1" strokeWidth={2} />
                    <span>{item.avoid}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Chapter 5: FAQs & Related Styling Guides */}
      <section
        id="analyzer-faq"
        aria-labelledby="faq-heading"
        className="border-t border-[var(--border)] bg-[var(--surface)]/45"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10 py-14 lg:py-20 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                05 · Questions &amp; Clarity
              </p>
              <h2
                id="faq-heading"
                className="font-serif text-[clamp(2rem,3.2vw,2.6rem)] leading-[1.08] text-[var(--text)]"
              >
                Frequently asked questions.
              </h2>
              <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                Plain answers on privacy, how landmarks are calibrated, and how to read borderline results.
              </p>
            </div>

            <div className="lg:col-span-8 space-y-3">
              {ANALYZER_FAQS.map((faq, idx) => (
                <Disclosure
                  key={faq.id}
                  id={faq.id}
                  title={faq.q}
                  defaultOpen={idx === 0}
                  variant="light"
                  className="rounded-2xl overflow-hidden"
                  contentClassName="text-[14px] leading-[1.7] text-[var(--text-secondary)]"
                >
                  {faq.a}
                </Disclosure>
              ))}
            </div>
          </div>

          {/* Related Styling Guides & Tools */}
          <div className="pt-10 border-t border-[var(--border)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <h3 className="font-serif text-[26px] leading-tight text-[var(--text)]">
                Continue exploring your styling options
              </h3>
              <p className="text-[13px] text-[var(--text-muted)]">
                All / Men / Women filters remain optional across every catalogue.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  href: '/guides',
                  icon: ScanFace,
                  title: 'Face Shape Guides',
                  text: 'Deep dives on all six silhouettes with styling goals and traits.',
                },
                {
                  href: '/hairstyles',
                  icon: Scissors,
                  title: 'Hairstyle Catalogue',
                  text: 'Filter 15 photographed cuts by shape, length, texture, and category.',
                },
                {
                  href: '/glasses',
                  icon: Glasses,
                  title: 'Glasses & Grooming',
                  text: 'Compare 12 optical frames and 5 beard trims by balance effect.',
                },
                {
                  href: '/try-on',
                  icon: Sparkles,
                  title: 'Virtual Try-On',
                  text: 'Preview recommended looks directly on your portrait with consent.',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.href}
                    href={card.href}
                    className="group rounded-[22px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] p-5 space-y-3 transition-colors"
                  >
                    <div className="flex items-center justify-between text-[var(--accent-deep)]">
                      <Icon className="w-4 h-4" strokeWidth={1.7} />
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-serif text-[21px] leading-snug text-[var(--text)]">
                        {card.title}
                      </p>
                      <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {card.text}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)] pt-2">
            <Sun className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0" />
            <span>
              Tip: Re-run your photo in natural window daylight if lighting or sharpness flags reduce confidence.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
