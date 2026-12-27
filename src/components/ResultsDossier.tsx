'use client';

import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  Info,
  Lock,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { Disclosure } from '@/components/Disclosure';
import { CaliperRule, ContourProfileMark, ViewportBrackets } from '@/components/FacialGeometryArtwork';
import { PortraitAnalysisViewer } from '@/components/PortraitAnalysisViewer';
import { FrameSilhouette } from '@/components/FaceShapeDiagram';
import { BeardMiniVisual, HairstyleSilhouetteVisual } from '@/components/InteractiveVisuals';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import {
  RecommendationDetailDrawer,
  type AnyScoredRecommendation,
} from '@/components/RecommendationDetailDrawer';
import { StyleCategoryFilter } from '@/components/StyleCategoryFilter';
import { StylingPreferencesBar } from '@/components/StylingPreferencesBar';
import { usePortrait } from '@/context/PortraitContext';
import { BEARD_MEDIA, EYEWEAR_MEDIA, HAIRSTYLE_MEDIA } from '@/data/catalogMedia';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import {
  DEFAULT_STYLING_PREFERENCES,
  matchesStyleCategory,
  type AnalysisOverlayMode,
} from '@/types/styling';

export function ResultsDossier() {
  const {
    uploadedPhoto,
    preferences,
    updatePreference,
    resetPreferences,
    styleCategory,
    setStyleCategory,
    stylingPlan,
  } = usePortrait();
  const [overlayMode, setOverlayMode] = useState<AnalysisOverlayMode>('measurements');
  const [selectedRec, setSelectedRec] = useState<AnyScoredRecommendation | null>(null);

  const analysis = uploadedPhoto?.analysis ?? null;
  const primaryProfile =
    analysis?.primaryShape ? FACE_SHAPE_MAP[analysis.primaryShape] : null;
  const secondaryProfile =
    analysis?.secondaryShape ? FACE_SHAPE_MAP[analysis.secondaryShape] : null;

  const hasRealAnalysis = Boolean(analysis);

  // Best representative in each hair length band filtered by selected style category (never inferred from photo)
  const shortPick = stylingPlan.hairstylesByLength.short.find((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );
  const mediumPick = stylingPlan.hairstylesByLength.medium.find((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );
  const longPick = stylingPlan.hairstylesByLength.long.find((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );
  const lengthPicks = [shortPick, mediumPick, longPick].filter(
    (entry): entry is NonNullable<typeof entry> => Boolean(entry)
  );

  const filteredAvoidHairstyles = stylingPlan.avoidHairstyles.filter((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );
  const filteredEyewear = stylingPlan.eyewear.filter((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );
  const filteredAvoidEyewear = stylingPlan.avoidEyewear.filter((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );
  const filteredBeards = stylingPlan.beards.filter((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );
  const filteredAvoidBeards = stylingPlan.avoidBeards.filter((entry) =>
    matchesStyleCategory(entry.item.styleCategories, styleCategory)
  );

  const topHair =
    lengthPicks.slice().sort((a, b) => b.compatibilityScore - a.compatibilityScore)[0] ?? null;
  const topFrame = filteredEyewear[0] ?? null;
  const topBeard = filteredBeards[0] ?? null;

  const activePreferenceCount = [
    preferences.styleDirection !== DEFAULT_STYLING_PREFERENCES.styleDirection,
    preferences.hairLength !== DEFAULT_STYLING_PREFERENCES.hairLength,
    preferences.hairTexture !== DEFAULT_STYLING_PREFERENCES.hairTexture,
    preferences.maintenance !== DEFAULT_STYLING_PREFERENCES.maintenance,
    preferences.desiredAppearance !== DEFAULT_STYLING_PREFERENCES.desiredAppearance,
    preferences.beardPreference !== DEFAULT_STYLING_PREFERENCES.beardPreference,
  ].filter(Boolean).length;

  return (
    <div className="animate-page-enter bg-[var(--background)]">
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-10 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                {analysis ? 'Your Personal Results' : 'Face Shape Results'}
              </p>
              <h1 className="font-serif text-[clamp(2.5rem,4.5vw,3.9rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)]">
                {analysis ? (
                  <>
                    Your face shape &amp; <em className="italic text-[var(--accent)]">styling guide</em>.
                  </>
                ) : (
                  <>
                    Your results, <em className="italic text-[var(--accent)]">ready for your photo</em>.
                  </>
                )}
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-3">
              <CaliperRule color="var(--accent)" className="w-40 h-3" />
              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                {analysis
                  ? 'Start with your plain-English summary and top style picks. Open the expandable sections below anytime for full measurements and details.'
                  : 'Mirelle never guesses or simulates results. Analyze a clear front-facing photo to see your face shape and tailored styling ideas.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
        {!uploadedPhoto || !analysis || !primaryProfile ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="relative rounded-[28px] bg-[var(--surface)] min-h-[390px] lg:aspect-[4/4.1] flex items-center justify-center overflow-hidden">
                <ViewportBrackets
                  color={uploadedPhoto ? 'rgba(242, 240, 236, 0.72)' : 'rgba(198, 167, 131, 0.5)'}
                  size={18}
                />
                {uploadedPhoto ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={uploadedPhoto.previewUrl}
                    alt="Uploaded portrait awaiting valid single-face detection"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-10 text-center space-y-5 flex flex-col items-center">
                    <ContourProfileMark stroke="var(--accent)" className="w-24 h-32" />
                    <div className="space-y-2">
                      <p className="font-serif text-[26px] text-[var(--text)]">
                        No photo analyzed yet
                      </p>
                      <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed max-w-[260px]">
                        Upload a clear front-facing photo or use your camera in the detector studio.
                      </p>
                    </div>
                    <Link href="/detector" className="btn-primary px-6 py-3 text-[13.5px]">
                      <Upload className="w-3.5 h-3.5" />
                      Open detector studio
                    </Link>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)] px-2">
                <Lock className="w-3.5 h-3.5 text-[var(--accent-deep)]" />
                <span>Photos stay temporarily inside your browser only</span>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-[28px] border border-[var(--border)] p-8 sm:p-10 bg-[var(--surface)] text-[var(--text)] space-y-4">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                  Step 1 of 2
                </p>
                <h2 className="font-serif text-[34px] leading-tight text-[var(--text)]">
                  {analysis && !primaryProfile
                    ? 'Reliable measurements were too limited to assign a shape'
                    : uploadedPhoto
                      ? 'A clear single face could not be measured from this photo'
                      : 'Your personal styling brief appears here'}
                </h2>
                <p className="text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  {analysis && !primaryProfile
                    ? analysis.summary
                    : 'Once your photo is analyzed on-device, you’ll see your estimated face shape, plain-English notes, and matched haircut, glasses, and beard ideas.'}
                </p>
                <Link
                  href="/detector"
                  className="group btn-primary px-6 py-3 text-[13.5px] whitespace-nowrap mt-2"
                >
                  {uploadedPhoto ? 'Try another photo' : 'Analyze my face shape'}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>

              <Disclosure
                title="See what gets measured"
                subtitle="Technical landmark details included in every brief"
                variant="subtle"
                className="rounded-2xl overflow-hidden"
              >
                <dl className="space-y-2.5 text-[14px]">
                  {[
                    ['01', 'Face height vs. cheekbone width', 'Upper forehead #10 (not hairline) → chin #152 ÷ fixed cheek span #234–#454'],
                    ['02', 'Forehead vs. jaw width', 'Fixed forehead span #54–#284 and jaw contour #172–#397 relative to cheek #234–#454'],
                    ['03', 'Lower-face contour angle', 'Cheek → jaw contour corner → chin tip (not a gonial angle)'],
                    ['04', 'Upper, middle & lower thirds', 'Vertical balance from landmark #10 (below scalp hairline), not hairline-to-chin'],
                    ['05', 'Matched hair, eyewear & grooming', 'Personalized to your proportions'],
                  ].map(([num, label, state]) => (
                    <div
                      key={num}
                      className="rounded-xl bg-[var(--background)] px-4 py-3 flex flex-wrap items-baseline justify-between gap-2"
                    >
                      <dt className="flex items-baseline gap-3 text-[var(--text)]">
                        <span className="text-[12px] font-semibold text-[var(--accent-deep)] tabular-nums">
                          {num}
                        </span>
                        <span className="font-medium">{label}</span>
                      </dt>
                      <dd className="text-[var(--text-muted)] text-[12.5px]">{state}</dd>
                    </div>
                  ))}
                </dl>
              </Disclosure>
            </div>
          </div>
        ) : (
          <div className="space-y-14">
            {/* ============================================================== */}
            {/*  LEVEL 1 — Clear essential summary & top next actions          */}
            {/* ============================================================== */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left sticky portrait with interactive overlay toggle */}
              <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
                <PortraitAnalysisViewer
                  imageUrl={uploadedPhoto.previewUrl}
                  imageWidth={uploadedPhoto.width}
                  imageHeight={uploadedPhoto.height}
                  alt="Your analyzed portrait with detected facial landmarks and proportion measurements"
                  analysis={analysis}
                  mode={overlayMode}
                  onModeChange={setOverlayMode}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12.5px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[var(--accent-deep)]" />
                    Analyzed privately in your browser
                  </span>
                </div>

                <Link
                  href="/detector"
                  className="btn-secondary w-full py-3 px-5 text-[13.5px] whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retake or upload new photo
                </Link>
              </div>

              {/* Right Level-1 primary shape card + quick picks + Level-3 disclosures */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-[28px] border border-[var(--accent)]/40 p-8 sm:p-10 bg-[var(--surface)] text-[var(--text)] space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                      <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                        Estimated Face Shape
                      </p>
                      <h2 className="font-serif text-[clamp(2.5rem,4vw,3.5rem)] leading-none text-[var(--text)]">
                        {primaryProfile.name}
                        {secondaryProfile && (
                          <span className="block italic text-[var(--accent-deep)] font-normal text-[24px] mt-2">
                            with subtle {secondaryProfile.name.toLowerCase()} traits
                          </span>
                        )}
                      </h2>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                        Shape-call confidence
                      </p>
                      <p className="font-serif text-[26px] leading-none text-[var(--accent-deep)] capitalize mt-1">
                        {analysis.confidenceLevel}
                      </p>
                    </div>
                  </div>

                  <p className="text-[15.5px] leading-[1.7] text-[var(--text-secondary)]">
                    {analysis.summary}
                  </p>

                  <p className="text-[12.5px] text-[var(--text-muted)]">
                    Based on a 2D photo. Shape scores show relative geometric compatibility with each prototype — not probabilities or an attractiveness rating.
                  </p>

                  {(analysis.warnings.length > 0 ||
                    (analysis.reliability?.unreliableMeasurements.length ?? 0) > 0) && (
                    <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/35 p-4 space-y-2.5 text-[13px] text-[var(--text)]">
                      {analysis.warnings.map((warning) => (
                        <p key={warning} className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-deep)]" />
                          <span>{warning}</span>
                        </p>
                      ))}
                      {analysis.reliability &&
                        analysis.reliability.unreliableMeasurements.length > 0 && (
                          <div className="pt-1 border-t border-[var(--border)] space-y-1">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                              Measurements with lower reliability
                            </p>
                            <ul className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
                              {analysis.reliability.unreliableMeasurements.map((item) => (
                                <li key={item.id}>
                                  <span className="font-semibold text-[var(--text)]">{item.label}:</span>{' '}
                                  {item.reason}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      href="/try-on"
                      className="group btn-primary px-6 py-3 text-[13.5px] whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Try styles on my photo
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </Link>
                    <Link
                      href={`/guides?shape=${primaryProfile.id}`}
                      className="btn-secondary px-5 py-3 text-[13.5px] whitespace-nowrap"
                    >
                      Read {primaryProfile.name} guide
                    </Link>
                    {secondaryProfile && (
                      <Link
                        href={`/guides?shape=${secondaryProfile.id}`}
                        className="btn-secondary px-5 py-3 text-[13.5px] whitespace-nowrap"
                      >
                        Compare {secondaryProfile.name}
                      </Link>
                    )}
                  </div>
                </div>

                {/* Top 3 Quick Takeaways */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {topHair && (
                    <a
                      href="#rec-hair-heading"
                      className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-1 hover:border-[var(--accent)] transition-colors"
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                        Top Hairstyle
                      </p>
                      <p className="font-serif text-[20px] leading-snug text-[var(--text)]">
                        {topHair.item.name}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)]">See haircuts below ↓</p>
                    </a>
                  )}
                  {topFrame && (
                    <a
                      href="#rec-eyewear-heading"
                      className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-1 hover:border-[var(--accent)] transition-colors"
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                        Top Glasses
                      </p>
                      <p className="font-serif text-[20px] leading-snug text-[var(--text)]">
                        {topFrame.item.name}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)]">See frames below ↓</p>
                    </a>
                  )}
                  {topBeard && (
                    <a
                      href="#rec-beard-heading"
                      className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-1 hover:border-[var(--accent)] transition-colors"
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                        Top Grooming
                      </p>
                      <p className="font-serif text-[20px] leading-snug text-[var(--text)]">
                        {topBeard.item.name}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)]">See trims below ↓</p>
                    </a>
                  )}
                </div>

                {/* ========================================================== */}
                {/*  LEVEL 3 — Detailed technical disclosures (zero data lost) */}
                {/* ========================================================== */}
                <div className="space-y-3 pt-1">
                  <Disclosure
                    id="detailed-measurements"
                    title="See detailed facial measurements"
                    subtitle="Proportions grouped by area, with plain-English notes"
                    meta="4 groups · 2D estimates"
                    variant="subtle"
                    className="rounded-2xl overflow-hidden"
                  >
                    <div className="space-y-6">
                      {/* Normalized width bars from ACTUAL detected coordinates */}
                      <div className="space-y-3">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                          Width comparison (relative to your cheekbones)
                        </p>
                        {[
                          {
                            label: 'Forehead width',
                            bar: analysis.measurements.normalizedBars.forehead,
                            value: `${analysis.measurements.foreheadToCheekboneRatio}× cheek`,
                          },
                          {
                            label: 'Cheekbone width',
                            bar: analysis.measurements.normalizedBars.cheekbones,
                            value: '1.00× baseline',
                          },
                          {
                            label: 'Jaw width',
                            bar: analysis.measurements.normalizedBars.jawline,
                            value: `${analysis.measurements.jawToCheekboneRatio}× cheek`,
                          },
                          {
                            label: 'Face height',
                            bar: analysis.measurements.normalizedBars.faceHeight,
                            value: `${analysis.measurements.faceHeightToWidthRatio}× cheek`,
                          },
                        ].map((row) => (
                          <div
                            key={row.label}
                            className="grid grid-cols-[108px_1fr_82px] sm:grid-cols-[132px_1fr_98px] items-center gap-2.5 sm:gap-3 text-[12.5px] sm:text-[13px]"
                          >
                            <span className="font-medium text-[var(--text)]">{row.label}</span>
                            <div className="h-[6px] rounded-full bg-[var(--border)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--accent)] rounded-full transition-all duration-500"
                                style={{ width: `${row.bar}%` }}
                              />
                            </div>
                            <span className="text-right text-[var(--text-secondary)] tabular-nums">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* 4 clear grouped buckets containing all 6 measurements */}
                      {(() => {
                        const m = analysis.measurements;
                        const unreliableById = new Map(
                          (analysis.reliability?.unreliableMeasurements ?? []).map((item) => [
                            item.id,
                            item.reason,
                          ])
                        );
                        const hwNote =
                          m.faceHeightToWidthRatio >= 1.37
                            ? 'Your face reads taller than it is wide — common in Oblong profiles.'
                            : m.faceHeightToWidthRatio <= 1.18
                              ? 'Your face length and cheek width are close — common in Round or Square profiles.'
                              : 'Your face is moderately taller than wide — balanced across Oval, Heart, and Diamond shapes.';
                        const fhNote =
                          m.foreheadToCheekboneRatio >= 0.85
                            ? 'Your forehead is fairly broad compared to your cheeks (common in Heart or Square shapes).'
                            : m.foreheadToCheekboneRatio <= 0.74
                              ? 'Your temples narrow slightly inside your cheekbones (common in Diamond shapes).'
                              : 'Your forehead aligns smoothly with your cheekbones.';
                        const jwNote =
                          m.jawToCheekboneRatio >= 0.84
                            ? 'Your jawline sits close in width to your cheekbones for a defined lower edge.'
                            : m.jawToCheekboneRatio <= 0.72
                              ? 'Your jawline narrows noticeably below your cheekbones.'
                              : 'Your jawline tapers gently below your cheekbones.';
                        const chinNote =
                          m.chinTaperRatio >= 0.68
                            ? 'A broader chin base softens pointedness and adds steadiness.'
                            : m.chinTaperRatio <= 0.58
                              ? 'A narrower chin tip creates a delicate taper.'
                              : 'A medium chin taper bridges between rounded and sculpted shapes.';
                        const thirdsDiff =
                          Math.max(
                            m.verticalThirds.upper,
                            m.verticalThirds.middle,
                            m.verticalThirds.lower
                          ) -
                          Math.min(
                            m.verticalThirds.upper,
                            m.verticalThirds.middle,
                            m.verticalThirds.lower
                          );
                        const thirdsNote =
                          thirdsDiff <= 6
                            ? 'Your upper, middle, and lower face sections read evenly balanced.'
                            : m.verticalThirds.lower >= m.verticalThirds.upper + 4
                              ? 'Your lower third reads slightly taller than your upper forehead section (landmark #10 sits slightly below the scalp hairline).'
                              : 'Your upper and middle thirds carry slightly more height than your chin section.';

                        const groups = [
                          {
                            title: 'Overall face proportions',
                            items: [
                              {
                                label: 'Height-to-width ratio',
                                value: `${m.faceHeightToWidthRatio}`,
                                detail: hwNote,
                                caution:
                                  unreliableById.get('height_width') ??
                                  unreliableById.get('cheekbone_width'),
                              },
                            ],
                          },
                          {
                            title: 'Forehead & cheekbones',
                            items: [
                              {
                                label: 'Forehead ÷ cheekbone',
                                value: `${m.foreheadToCheekboneRatio}×`,
                                detail: fhNote,
                                caution:
                                  unreliableById.get('forehead_width') ??
                                  unreliableById.get('cheekbone_width'),
                              },
                            ],
                          },
                          {
                            title: 'Jawline & chin',
                            items: [
                              {
                                label: 'Jaw-to-cheekbone ratio',
                                value: `${m.jawToCheekboneRatio}×${m.lowerFaceContourAngleDeg === null ? ' · contour angle n/a' : ` · ${m.lowerFaceContourAngleDeg}° contour`}`,
                                detail: jwNote,
                                caution:
                                  unreliableById.get('jaw_width') ??
                                  unreliableById.get('lower_face_contour_angle') ??
                                  unreliableById.get('cheekbone_width'),
                              },
                              {
                                label: 'Forehead ÷ jaw ratio',
                                value: `${m.foreheadToJawRatio}×`,
                                detail:
                                  m.foreheadToJawRatio >= 1.15
                                    ? 'Your forehead is noticeably wider than your jaw (classic Heart tendency).'
                                    : m.foreheadToJawRatio <= 0.94
                                      ? 'Your jawline is slightly wider than your forehead.'
                                      : 'Your forehead and jaw widths sit closely matched.',
                                caution:
                                  unreliableById.get('forehead_width') ??
                                  unreliableById.get('jaw_width'),
                              },
                              {
                                label: 'Chin taper ratio',
                                value: `${m.chinTaperRatio}`,
                                detail: chinNote,
                                caution:
                                  unreliableById.get('chin_taper') ??
                                  unreliableById.get('jaw_width'),
                              },
                            ],
                          },
                          {
                            title: 'Vertical facial thirds',
                            items: [
                              {
                                label: 'Upper · Middle · Lower',
                                value: `${Math.round(m.verticalThirds.upper)}% · ${Math.round(m.verticalThirds.middle)}% · ${Math.round(m.verticalThirds.lower)}%`,
                                detail: thirdsNote,
                                caution: unreliableById.get('vertical_thirds'),
                              },
                            ],
                          },
                        ];

                        return (
                          <div className="space-y-5">
                            {groups.map((group) => (
                              <div key={group.title} className="space-y-2.5">
                                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                                  {group.title}
                                </p>
                                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                                  {group.items.map((item) => (
                                    <div
                                      key={item.label}
                                      className={`rounded-xl p-4 space-y-1.5 ${
                                        item.caution
                                          ? 'bg-[var(--background)] border border-[var(--accent)]/55'
                                          : 'bg-[var(--background)]'
                                      }`}
                                    >
                                      <div className="flex items-baseline justify-between gap-2">
                                        <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-deep)]">
                                          {item.label}
                                        </dt>
                                        <dd className="font-serif text-[20px] leading-none text-[var(--text)] tabular-nums shrink-0">
                                          {item.value}
                                        </dd>
                                      </div>
                                      <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                                        {item.detail}
                                      </p>
                                      {item.caution && (
                                        <p className="text-[11.5px] font-medium text-[var(--accent-deep)] flex items-start gap-1.5 pt-0.5">
                                          <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                                          <span>Lower reliability: {item.caution}</span>
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </dl>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
                        All values are estimated 2D proportions calculated from MediaPipe landmark coordinates in a single photo — camera lens perspective, head angle, and landmark #10 sitting below the scalp hairline differ from physical tape measurements. Width measurements use fixed landmark pairs (forehead #54–#284, cheekbones #234–#454, jaw contour #172–#397, chin base #149–#378); the lower-face contour angle is measured cheek → jaw contour corner → chin tip, not a clinical gonial angle. Forehead-to-jaw is algebraically derived from the forehead-to-cheek and jaw-to-cheek ratios, so those width traits are correlated. Measurements flagged as low-reliability are excluded from shape-fit scoring.
                      </p>
                    </div>
                  </Disclosure>

                  <Disclosure
                    id="shape-match-breakdown"
                    title={`Why your face reads as ${primaryProfile.name} & all 6 shape scores`}
                    subtitle="See the exact reasoning and how close the other five shapes are"
                    meta={`Confidence index ${analysis.confidenceScore}/100`}
                    variant="subtle"
                    className="rounded-2xl overflow-hidden"
                  >
                    <div className="space-y-6">
                      <div className="space-y-2.5">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                          Key reasons
                        </p>
                        <ul className="space-y-2 text-[14px] leading-relaxed text-[var(--text)]">
                          {analysis.classificationReasons.map((reason) => (
                            <li key={reason} className="flex items-start gap-3">
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-2 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                            Relative compatibility across all 6 shapes
                          </p>
                          <span className="text-[12px] text-[var(--text-muted)]">
                            Not probabilities · does not sum to 100
                          </span>
                        </div>
                        {analysis.shapeScores.map((entry, idx) => {
                          const shape = FACE_SHAPE_MAP[entry.shapeId];
                          return (
                            <div
                              key={entry.shapeId}
                              className="grid grid-cols-[90px_1fr_44px] items-center gap-3 text-[13.5px]"
                            >
                              <Link
                                href={`/guides?shape=${entry.shapeId}`}
                                className={`hover:text-[var(--accent-deep)] transition-colors ${
                                  idx === 0 ? 'font-semibold text-[var(--text)]' : 'text-[var(--text-secondary)]'
                                }`}
                              >
                                {shape.name}
                              </Link>
                              <div className="h-[6px] rounded-full bg-[var(--border)] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    idx === 0
                                      ? 'bg-[var(--text)]'
                                      : idx === 1
                                        ? 'bg-[var(--accent)]'
                                        : 'bg-[var(--border)]'
                                  }`}
                                  style={{ width: `${entry.score}%` }}
                                />
                              </div>
                              <span className="text-right tabular-nums text-[12.5px] text-[var(--text-secondary)]">
                                {entry.score}
                              </span>
                            </div>
                          );
                        })}
                        <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
                          Each bar is a 0–100 affinity score measuring how closely your reliable landmark ratios match that shape prototype. The confidence index combines leading compatibility, separation from the runner-up, reliable measurement coverage, and photo quality; its level and number always share the same band.
                        </p>
                      </div>
                    </div>
                  </Disclosure>

                  <Disclosure
                    id="photo-quality-limitations"
                    title="Photo quality, technical details & limitations"
                    subtitle="Lighting, head angle, focus, resolution & how scoring works"
                    variant="light"
                    className="rounded-2xl overflow-hidden"
                  >
                    <div className="space-y-5 text-[13.5px] text-[var(--text-secondary)]">
                      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12.5px]">
                        <div className="rounded-xl bg-[var(--surface)] p-3">
                          <dt className="text-[var(--text-muted)]">Resolution</dt>
                          <dd className="font-medium text-[var(--text)] tabular-nums mt-0.5">
                            {uploadedPhoto.width} × {uploadedPhoto.height}
                          </dd>
                        </div>
                        <div className="rounded-xl bg-[var(--surface)] p-3">
                          <dt className="text-[var(--text-muted)]">Head angle</dt>
                          <dd className="font-medium text-[var(--text)] capitalize mt-0.5">
                            {analysis.pose.status.replace('_', ' ')} ({analysis.pose.rollDeg}°)
                          </dd>
                        </div>
                        <div className="rounded-xl bg-[var(--surface)] p-3">
                          <dt className="text-[var(--text-muted)]">Lighting</dt>
                          <dd className="font-medium text-[var(--text)] capitalize mt-0.5">
                            {analysis.lighting.status === 'unavailable'
                              ? 'Unavailable'
                              : `${analysis.lighting.status} (luma ${analysis.lighting.meanLuma})`}
                          </dd>
                        </div>
                        <div className="rounded-xl bg-[var(--surface)] p-3">
                          <dt className="text-[var(--text-muted)]">Sharpness</dt>
                          <dd className="font-medium text-[var(--text)] capitalize mt-0.5">
                            {analysis.sharpness?.status ?? 'unavailable'}
                          </dd>
                        </div>
                      </dl>

                      <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
                        {analysis.measurements.landmarksCount} facial landmarks · Face span{' '}
                        {Math.round(analysis.faceBox.width)} × {Math.round(analysis.faceBox.height)} px
                        {(() => {
                          const r = analysis.faceResolution;
                          const isDownscaled =
                            r.inferenceWidth < r.originalImageWidth ||
                            r.inferenceHeight < r.originalImageHeight;
                          return isDownscaled
                            ? ` (effective ${Math.round(r.effectiveFaceBox.width)} × ${Math.round(r.effectiveFaceBox.height)} px at ${r.inferenceWidth} × ${r.inferenceHeight} analysis size)`
                            : '';
                        })()}{' '}
                        · {analysis.delegate} runtime · Held temporarily in browser memory only
                      </p>

                      <div className="space-y-2">
                        <p className="font-semibold text-[var(--text)] flex items-center gap-2">
                          <Info className="w-4 h-4 text-[var(--accent-deep)]" />
                          Limitations &amp; geometric assumptions
                        </p>
                        <ul className="space-y-1.5 text-[13px] leading-relaxed">
                          {analysis.limitations.map((item) => (
                            <li key={item}>· {item}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl bg-[var(--surface)] p-4 text-[12.5px] leading-relaxed">
                        <strong className="text-[var(--text)]">How scoring works: </strong>
                        Recommendations are computed deterministically inside your browser using your normalized MediaPipe measurements, relative six-shape compatibility scores, and selected preferences. No photographs are sent externally. Shape affinity scores express geometric similarity to prototypes (not probabilities and not summing to 100), and rule-based styling match scores (20–98) are editorial guides rather than validated scientific accuracy.
                      </div>
                    </div>
                  </Disclosure>
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/*  LEVEL 2 — Scannable personalized recommendations              */}
            {/* ============================================================== */}
            <div className="space-y-12 pt-4">
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                      Tailored For {primaryProfile.name}
                    </p>
                    <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] leading-[1.06] text-[var(--text)]">
                      Your styling recommendations.
                    </h2>
                  </div>
                  <p className="text-[14px] text-[var(--text-secondary)] max-w-md leading-relaxed">
                    {stylingPlan.confidenceNote}
                  </p>
                </div>

                {/* Optional Men / Women / All category filter */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <StyleCategoryFilter
                    value={styleCategory}
                    onChange={setStyleCategory}
                    showLabel
                    label="Show styles for"
                    ariaLabel="Filter results by Men, Women, or All"
                  />
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Optional filter — never inferred from your photo.
                  </p>
                </div>

                {/* Derived trait tags */}
                <div className="flex flex-wrap gap-2">
                  {stylingPlan.traitFlags.map((flag) => (
                    <span
                      key={flag}
                      className="px-3 py-1 rounded-full bg-[var(--surface)] text-[12px] font-medium text-[var(--text)]"
                    >
                      {flag}
                    </span>
                  ))}
                </div>

                {/* Collapsible personal preferences */}
                <Disclosure
                  id="results-preferences"
                  title="Personalize recommendations"
                  subtitle="Refine by category, hair length, texture, upkeep, styling goal, or beard preference"
                  meta={
                    activePreferenceCount > 0
                      ? `${activePreferenceCount} active`
                      : 'Optional'
                  }
                  variant="subtle"
                  className="rounded-2xl overflow-hidden"
                  contentClassName="p-2 sm:p-3"
                >
                  <StylingPreferencesBar
                    preferences={preferences}
                    onChange={updatePreference}
                    onReset={resetPreferences}
                    styleCategory={styleCategory}
                    onStyleCategoryChange={setStyleCategory}
                    compact
                  />
                </Disclosure>
              </div>

              {/* ---------------- Hairstyles ---------------- */}
              <section className="space-y-6" aria-labelledby="rec-hair-heading">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                      01 · Hairstyles
                    </p>
                    <h3
                      id="rec-hair-heading"
                      className="font-serif text-[clamp(1.75rem,3vw,2.35rem)] leading-tight text-[var(--text)]"
                    >
                      Top cuts by length
                    </h3>
                  </div>
                  <Link
                    href={`/hairstyles?shape=${primaryProfile.id}`}
                    className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] whitespace-nowrap"
                  >
                    Browse all 15 cuts
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>

                {lengthPicks.length === 0 ? (
                  <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-7 text-center space-y-3">
                    <p className="font-serif text-[22px] text-[var(--text)]">
                      No hairstyles match this category filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStyleCategory('all')}
                      className="btn-primary px-5 py-2.5 text-[13px] cursor-pointer"
                    >
                      Show All Styles
                    </button>
                  </div>
                ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {lengthPicks.map((entry) => {
                    const { item: style } = entry;
                    const preferred =
                      preferences.hairLength !== 'any' &&
                      style.length.toLowerCase() === preferences.hairLength;
                    return (
                      <article
                        key={style.id}
                        className={`group rounded-[24px] p-5 flex flex-col justify-between gap-4 transition-all ${
                          preferred
                            ? 'bg-[var(--surface-strong)] text-[var(--text)] ring-1 ring-[var(--accent)] shadow-[var(--plate-shadow)]'
                            : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                        }`}
                      >
                        <div className="space-y-4">
                          <button
                            type="button"
                            onClick={() => setSelectedRec(entry)}
                            className="block w-full text-left cursor-pointer rounded-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                            aria-label={`Open details for ${style.name}`}
                          >
                            {HAIRSTYLE_MEDIA[style.id] ? (
                              <CatalogPhoto
                                media={HAIRSTYLE_MEDIA[style.id]}
                                className="w-full aspect-[4/3] rounded-[18px]"
                                imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                              />
                            ) : (
                              <HairstyleSilhouetteVisual styleId={style.id} compact active={preferred} />
                            )}
                          </button>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                                Best {style.length}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums ${
                                  preferred
                                    ? 'bg-[var(--accent)] text-[var(--cta-fg)]'
                                    : 'bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                                }`}
                              >
                                Match {entry.compatibilityScore}
                              </span>
                            </div>
                            <h4 className="font-serif text-[23px] leading-snug">
                              {style.name}
                            </h4>
                            <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                              {entry.whyItSuits}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedRec(entry)}
                            className="inline-flex items-center gap-1 text-[12.5px] font-medium cursor-pointer text-[var(--accent-deep)] hover:text-[var(--text)]"
                          >
                            Why it works
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            href={`/try-on?category=hairstyle&style=${style.id}`}
                            className="inline-flex items-center gap-1 text-[12.5px] font-semibold whitespace-nowrap text-[var(--text)] hover:text-[var(--accent-deep)]"
                          >
                            <Sparkles className="w-3 h-3" />
                            Try on
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
                )}

                <div className="space-y-3">
                  <Disclosure
                    title="Hair styling guide for your shape"
                    subtitle="Fringe, parting, volume, and overall shape notes"
                    variant="light"
                    className="rounded-2xl overflow-hidden"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[13px]">
                      {[
                        ['Fringe', stylingPlan.hairstyleStrategy.fringe],
                        ['Parting', stylingPlan.hairstyleStrategy.parting],
                        ['Volume', stylingPlan.hairstyleStrategy.volume],
                        ['Silhouette', stylingPlan.hairstyleStrategy.silhouette],
                      ].map(([label, text]) => (
                        <div key={label} className="rounded-xl bg-[var(--surface)] p-4 space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                            {label}
                          </p>
                          <p className="text-[var(--text)] leading-relaxed">{text}</p>
                        </div>
                      ))}
                    </div>
                  </Disclosure>

                  {filteredAvoidHairstyles.length > 0 && (
                    <Disclosure
                      title="Hairstyles to approach with care"
                      meta={`${filteredAvoidHairstyles.length} cuts`}
                      variant="light"
                      className="rounded-2xl overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {filteredAvoidHairstyles.map((entry) => (
                          <button
                            key={entry.item.id}
                            type="button"
                            onClick={() => setSelectedRec(entry)}
                            className="text-left rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-strong)] p-4 transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-serif text-[19px] text-[var(--text)]">
                                {entry.item.name}
                              </span>
                              <span className="text-[11.5px] font-medium text-[var(--accent-deep)] tabular-nums">
                                Match {entry.compatibilityScore}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                              {entry.potentialDisadvantages[0]}
                            </p>
                          </button>
                        ))}
                      </div>
                    </Disclosure>
                  )}
                </div>
              </section>

              {/* ---------------- Eyewear ---------------- */}
              <section className="space-y-6" aria-labelledby="rec-eyewear-heading">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                      02 · Glasses
                    </p>
                    <h3
                      id="rec-eyewear-heading"
                      className="font-serif text-[clamp(1.75rem,3vw,2.35rem)] leading-tight text-[var(--text)]"
                    >
                      Recommended frame shapes
                    </h3>
                  </div>
                  <Link
                    href={`/glasses?shape=${primaryProfile.id}&tab=eyewear`}
                    className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] whitespace-nowrap"
                  >
                    Compare all 12 frames
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {filteredEyewear.slice(0, 3).map((entry) => (
                    <article
                      key={entry.item.id}
                      onClick={() => setSelectedRec(entry)}
                      className="group rounded-[24px] bg-[var(--surface)] hover:bg-[var(--surface-strong)] p-6 flex flex-col justify-between gap-4 cursor-pointer transition-colors"
                    >
                      <div className="space-y-4">
                        {EYEWEAR_MEDIA[entry.item.id] ? (
                          <CatalogPhoto
                            media={EYEWEAR_MEDIA[entry.item.id]}
                            className="w-full aspect-[4/3] rounded-2xl"
                            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="rounded-2xl bg-[var(--background)] py-6 px-4 flex items-center justify-center">
                            <FrameSilhouette
                              shape={entry.item.shape}
                              color="var(--text)"
                              className="w-full max-w-[160px] h-12"
                            />
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                              {entry.matchTier}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-deep)] text-[11.5px] font-semibold tabular-nums">
                              Match {entry.compatibilityScore}
                            </span>
                          </div>
                          <h4 className="font-serif text-[23px] leading-snug text-[var(--text)]">
                            {entry.item.name}
                          </h4>
                          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                            {entry.whyItSuits}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-deep)] group-hover:text-[var(--text)]">
                          Frame details
                          <ChevronRight className="w-3.5 h-3.5" />
                        </p>
                        <Link
                          href={`/try-on?category=eyewear&style=${entry.item.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--text)] hover:text-[var(--accent-deep)] whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3" />
                          Try on
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="space-y-3">
                  <Disclosure
                    title="How to pick the right frame fit"
                    subtitle="Proportions, width balance, and nose bridge notes"
                    variant="light"
                    className="rounded-2xl overflow-hidden"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
                      {[
                        ['Frame Proportions', stylingPlan.eyewearStrategy.proportionRule],
                        ['Width Balance', stylingPlan.eyewearStrategy.widthBalance],
                        ['Bridge Fit', stylingPlan.eyewearStrategy.bridgeGuidance],
                      ].map(([label, text]) => (
                        <div key={label} className="rounded-xl bg-[var(--surface)] p-4 space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                            {label}
                          </p>
                          <p className="text-[var(--text)] leading-relaxed">{text}</p>
                        </div>
                      ))}
                    </div>
                  </Disclosure>

                  {filteredAvoidEyewear.length > 0 && (
                    <Disclosure
                      title="Frames to approach with care"
                      meta={`${filteredAvoidEyewear.length} frames`}
                      variant="light"
                      className="rounded-2xl overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {filteredAvoidEyewear.map((entry) => (
                          <button
                            key={entry.item.id}
                            type="button"
                            onClick={() => setSelectedRec(entry)}
                            className="text-left rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-strong)] p-4 transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-serif text-[19px] text-[var(--text)]">
                                {entry.item.name}
                              </span>
                              <span className="text-[11.5px] font-medium text-[var(--accent-deep)] tabular-nums">
                                Match {entry.compatibilityScore}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                              {entry.potentialDisadvantages[0]}
                            </p>
                          </button>
                        ))}
                      </div>
                    </Disclosure>
                  )}
                </div>
              </section>

              {/* ---------------- Beard & Grooming ---------------- */}
              <section className="space-y-6" aria-labelledby="rec-beard-heading">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
                      03 · Beard &amp; Grooming
                    </p>
                    <h3
                      id="rec-beard-heading"
                      className="font-serif text-[clamp(1.75rem,3vw,2.35rem)] leading-tight text-[var(--text)]"
                    >
                      Recommended beard &amp; trim styles
                    </h3>
                  </div>
                  <Link
                    href={`/glasses?shape=${primaryProfile.id}&tab=beards`}
                    className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] whitespace-nowrap"
                  >
                    Open grooming guide
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>

                {stylingPlan.beardStrategy.cleanShavenNote && (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-5 text-[13.5px] leading-relaxed">
                    <span className="font-semibold text-[var(--accent-deep)]">Clean-shaven preference: </span>
                    <span className="text-[var(--text-secondary)]">{stylingPlan.beardStrategy.cleanShavenNote}</span>
                  </div>
                )}

                {filteredBeards.length === 0 ? (
                  <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-serif text-[22px] text-[var(--text)]">
                        Beard &amp; grooming trims are hidden under Women.
                      </p>
                      <p className="text-[13.5px] text-[var(--text-secondary)]">
                        Switch back to All or Men anytime to compare facial-hair grooming profiles for your face shape.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStyleCategory('all')}
                      className="btn-secondary px-5 py-2.5 text-[13px] cursor-pointer whitespace-nowrap"
                    >
                      Show All Styles
                    </button>
                  </div>
                ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {filteredBeards.slice(0, 3).map((entry) => (
                    <article
                      key={entry.item.id}
                      onClick={() => setSelectedRec(entry)}
                      className="group rounded-[24px] bg-[var(--surface)] hover:bg-[var(--surface-strong)] p-6 flex flex-col justify-between gap-4 cursor-pointer transition-colors"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          {BEARD_MEDIA[entry.item.id] ? (
                            <CatalogPhoto
                              media={BEARD_MEDIA[entry.item.id]}
                              className="w-[84px] h-[84px] shrink-0 rounded-2xl"
                              imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                            />
                          ) : (
                            <BeardMiniVisual beardId={entry.item.id} />
                          )}
                          <div className="text-right space-y-1">
                            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                              {entry.matchTier}
                            </span>
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-deep)] text-[11.5px] font-semibold tabular-nums">
                              Match {entry.compatibilityScore}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h4 className="font-serif text-[23px] leading-snug text-[var(--text)]">
                            {entry.item.name}
                          </h4>
                          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                            {entry.whyItSuits}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-deep)] group-hover:text-[var(--text)]">
                          Trim details
                          <ChevronRight className="w-3.5 h-3.5" />
                        </p>
                        <Link
                          href={`/try-on?category=beard&style=${entry.item.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--text)] hover:text-[var(--accent-deep)] whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3" />
                          Try on
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
                )}

                <div className="space-y-3">
                  <Disclosure
                    title="Beard length & trim guidelines"
                    subtitle="Length range, jawline shaping, and chin & cheek coverage"
                    variant="light"
                    className="rounded-2xl overflow-hidden"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
                      {[
                        ['Beard Length', stylingPlan.beardStrategy.lengthRange],
                        ['Jawline Shaping', stylingPlan.beardStrategy.jawlineEnhancement],
                        ['Chin & Cheek Coverage', stylingPlan.beardStrategy.chinAndCheekCoverage],
                      ].map(([label, text]) => (
                        <div key={label} className="rounded-xl bg-[var(--surface)] p-4 space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                            {label}
                          </p>
                          <p className="text-[var(--text)] leading-relaxed">{text}</p>
                        </div>
                      ))}
                    </div>
                  </Disclosure>

                  {filteredAvoidBeards.length > 0 && (
                    <Disclosure
                      title="Beard styles to approach with care"
                      meta={`${filteredAvoidBeards.length} styles`}
                      variant="light"
                      className="rounded-2xl overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {filteredAvoidBeards.map((entry) => (
                          <button
                            key={entry.item.id}
                            type="button"
                            onClick={() => setSelectedRec(entry)}
                            className="text-left rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-strong)] p-4 transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-serif text-[19px] text-[var(--text)]">
                                {entry.item.name}
                              </span>
                              <span className="text-[11.5px] font-medium text-[var(--accent-deep)] tabular-nums">
                                Match {entry.compatibilityScore}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                              {entry.potentialDisadvantages[0]}
                            </p>
                          </button>
                        ))}
                      </div>
                    </Disclosure>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </section>

      <RecommendationDetailDrawer
        recommendation={selectedRec}
        hasRealAnalysis={hasRealAnalysis}
        onClose={() => setSelectedRec(null)}
      />
    </div>
  );
}
