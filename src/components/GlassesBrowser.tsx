'use client';

import { motion } from 'framer-motion';
import { ArrowRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { Disclosure } from '@/components/Disclosure';
import { FrameSilhouette } from '@/components/FaceShapeDiagram';
import { CaliperRule } from '@/components/FacialGeometryArtwork';
import { BeardStageVisual, EyewearStageVisual } from '@/components/InteractiveVisuals';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import {
  RecommendationDetailDrawer,
  type AnyScoredRecommendation,
} from '@/components/RecommendationDetailDrawer';
import { StyleCategoryFilter } from '@/components/StyleCategoryFilter';
import { StylingPreferencesBar } from '@/components/StylingPreferencesBar';
import { usePortrait } from '@/context/PortraitContext';
import { BEARD_MEDIA, EYEWEAR_MEDIA } from '@/data/catalogMedia';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import { BEARD_ATTRIBUTES, EYEWEAR_ATTRIBUTES } from '@/data/recommendations';
import { getAudienceBadgeLabel, groupByAudience } from '@/lib/styleGrouping';
import {
  DEFAULT_STYLING_PREFERENCES,
  formatStyleCategoryLabel,
  matchesStyleCategory,
  type BeardPreference,
  type FaceShapeId,
  type FrameShapeId,
  type MaintenancePreference,
} from '@/types/styling';

interface GlassesBrowserProps {
  initialShape?: FaceShapeId | 'all';
  initialTab?: 'eyewear' | 'beards';
}

const FRAME_SHAPE_FILTERS: Array<{ value: FrameShapeId | 'all'; label: string }> = [
  { value: 'all', label: 'All frames' },
  { value: 'round', label: 'Round' },
  { value: 'square', label: 'Square' },
  { value: 'rectangular', label: 'Rectangle' },
  { value: 'oval', label: 'Oval' },
  { value: 'aviator', label: 'Aviator' },
  { value: 'cat-eye', label: 'Cat-eye' },
  { value: 'browline', label: 'Browline' },
  { value: 'geometric', label: 'Geometric' },
  { value: 'butterfly', label: 'Butterfly' },
  { value: 'oversized', label: 'Oversized' },
  { value: 'transparent', label: 'Transparent' },
  { value: 'minimalist', label: 'Rimless' },
];

const BEARD_LENGTH_FILTERS: Array<{
  value: 'all' | Exclude<BeardPreference, 'open' | 'clean'>;
  label: string;
}> = [
  { value: 'all', label: 'All lengths' },
  { value: 'stubble', label: 'Stubble' },
  { value: 'short', label: 'Short' },
  { value: 'full', label: 'Full' },
];

const BEARD_MAINTENANCE_FILTERS: Array<{ value: MaintenancePreference; label: string }> = [
  { value: 'any', label: 'Any upkeep' },
  { value: 'low', label: 'Low' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'high', label: 'High' },
];

function cap(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function GlassesBrowser({
  initialShape = 'all',
  initialTab = 'eyewear',
}: GlassesBrowserProps) {
  const {
    uploadedPhoto,
    preferences,
    updatePreference,
    resetPreferences,
    styleCategory,
    setStyleCategory,
    stylingPlan,
    publicEyewearMedia,
    publicEyewearAttributes,
    approvedModels3dByProductId,
  } = usePortrait();
  const resolveFrameMedia = (id: string) => publicEyewearMedia[id] ?? EYEWEAR_MEDIA[id];
  const resolveFrameAttrs = (id: string) => publicEyewearAttributes[id] ?? EYEWEAR_ATTRIBUTES[id];
  const analysisShape = uploadedPhoto?.analysis?.primaryShape ?? null;
  const hasRealAnalysis = Boolean(analysisShape);

  const [section, setSection] = useState<'eyewear' | 'beards'>(initialTab);
  const [frameShapeFilter, setFrameShapeFilter] = useState<FrameShapeId | 'all'>('all');
  const [shapeFilter, setShapeFilter] = useState<FaceShapeId | 'all'>(initialShape);
  const [beardLengthFilter, setBeardLengthFilter] = useState<
    'all' | Exclude<BeardPreference, 'open' | 'clean'>
  >('all');
  const [beardMaintenanceFilter, setBeardMaintenanceFilter] =
    useState<MaintenancePreference>('any');
  const [selectedRec, setSelectedRec] = useState<AnyScoredRecommendation | null>(null);

  const activePrefCount =
    section === 'eyewear'
      ? [
          preferences.desiredAppearance !== DEFAULT_STYLING_PREFERENCES.desiredAppearance,
        ].filter(Boolean).length
      : [
          preferences.beardPreference !== DEFAULT_STYLING_PREFERENCES.beardPreference,
          preferences.maintenance !== DEFAULT_STYLING_PREFERENCES.maintenance,
          preferences.desiredAppearance !== DEFAULT_STYLING_PREFERENCES.desiredAppearance,
        ].filter(Boolean).length;

  const filteredFrames = useMemo(() => {
    return stylingPlan.eyewear.filter((entry) => {
      const matchesShape = shapeFilter === 'all' || entry.item.bestFor.includes(shapeFilter);
      const matchesCategory = matchesStyleCategory(entry.item.styleCategories, styleCategory);
      const matchesFrameShape =
        frameShapeFilter === 'all' || entry.item.shape === frameShapeFilter;
      return matchesShape && matchesCategory && matchesFrameShape;
    });
  }, [stylingPlan.eyewear, shapeFilter, styleCategory, frameShapeFilter]);

  const groupedFrames = useMemo(
    () => (styleCategory === 'all' ? groupByAudience(filteredFrames) : []),
    [filteredFrames, styleCategory]
  );

  const filteredBeards = useMemo(() => {
    return stylingPlan.beards.filter((entry) => {
      const attrs = BEARD_ATTRIBUTES[entry.item.id];
      const matchesCategory = matchesStyleCategory(entry.item.styleCategories, styleCategory);
      const matchesShape = shapeFilter === 'all' || entry.item.bestFor.includes(shapeFilter);
      const matchesLength =
        beardLengthFilter === 'all' || (attrs ? attrs.lengthCategory === beardLengthFilter : true);
      const matchesMaintenance =
        beardMaintenanceFilter === 'any' ||
        (attrs ? attrs.maintenance === beardMaintenanceFilter : true);
      return matchesCategory && matchesShape && matchesLength && matchesMaintenance;
    });
  }, [stylingPlan.beards, styleCategory, shapeFilter, beardLengthFilter, beardMaintenanceFilter]);

  const [previewFrameId, setPreviewFrameId] = useState<string | null>(null);
  const [previewBeardId, setPreviewBeardId] = useState<string | null>(null);

  const previewFrame =
    filteredFrames.find((f) => f.item.id === previewFrameId) ??
    filteredFrames[0] ??
    stylingPlan.eyewear[0] ??
    null;
  const previewFrameAttrs = previewFrame ? resolveFrameAttrs(previewFrame.item.id) : undefined;
  const previewFrameMedia = previewFrame ? resolveFrameMedia(previewFrame.item.id) : undefined;

  const previewBeard =
    filteredBeards.find((b) => b.item.id === previewBeardId) ??
    filteredBeards[0] ??
    stylingPlan.beards[0];

  const resetFrameFilters = () => {
    setStyleCategory('all');
    setFrameShapeFilter('all');
    setShapeFilter('all');
  };

  const resetBeardFilters = () => {
    setStyleCategory('all');
    setShapeFilter('all');
    setBeardLengthFilter('all');
    setBeardMaintenanceFilter('any');
  };

  const hasFrameFilters =
    styleCategory !== 'all' || frameShapeFilter !== 'all' || shapeFilter !== 'all';
  const hasBeardFilters =
    styleCategory !== 'all' ||
    shapeFilter !== 'all' ||
    beardLengthFilter !== 'all' ||
    beardMaintenanceFilter !== 'any';

  return (
    <div className="bg-[var(--background)]">
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3.5">
              <p className="text-[12px] font-medium tracking-[0.06em] text-[var(--accent-deep)]">
                {hasRealAnalysis
                  ? 'Personalized eyewear & optional grooming'
                  : 'Eyewear & optional grooming catalogue'}
              </p>
              <h1 className="font-serif text-[clamp(2.25rem,4.5vw,3.9rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)] text-balance">
                Balance built <em className="italic text-[var(--accent)]">through contrast</em>.
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-3">
              <CaliperRule color="var(--accent)" className="w-40 h-3" />
              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                {hasRealAnalysis && analysisShape
                  ? `${stylingPlan.eyewear.length} frame silhouettes and ${stylingPlan.beards.length} optional grooming styles ordered using your ${FACE_SHAPE_MAP[analysisShape].name} proportions.`
                  : `Compare ${stylingPlan.eyewear.length} optical frames with proportion rationale and reference dimensions, plus ${stylingPlan.beards.length} optional beard silhouettes.`}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-8 lg:py-12 space-y-8">
        {hasRealAnalysis && (
          <div className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface)] text-[var(--text)] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[var(--accent-deep)]">
                {stylingPlan.confidenceLabel} · Active proportion guide
              </p>
              <p className="text-[13.5px] text-[var(--text-secondary)] max-w-[68ch]">
                {section === 'eyewear'
                  ? stylingPlan.eyewearStrategy.proportionRule
                  : stylingPlan.beardStrategy.recommendedDirection}
              </p>
            </div>
            <Link
              href="/results"
              className="text-[13px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] inline-flex items-center gap-1.5 whitespace-nowrap min-h-[40px]"
            >
              Back to my results
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Category switch + Face shape quick filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div
            className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] p-1 self-start"
            role="tablist"
            aria-label="Styling category"
          >
            {(
              [
                { id: 'eyewear', label: 'Eyewear frames' },
                { id: 'beards', label: 'Beard & grooming' },
              ] as const
            ).map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSection(tab.id)}
                  className={`relative min-h-[42px] px-5 py-2 rounded-full text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-[var(--background)]' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="glassesCategoryPill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[var(--text)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by face shape">
            <button
              type="button"
              aria-pressed={shapeFilter === 'all'}
              onClick={() => setShapeFilter('all')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                shapeFilter === 'all'
                  ? 'bg-[var(--text)] text-[var(--background)]'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              All shapes
            </button>
            {FACE_SHAPES.map((shape) => (
              <button
                key={shape.id}
                type="button"
                aria-pressed={shapeFilter === shape.id}
                onClick={() => setShapeFilter(shape.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  shapeFilter === shape.id
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {shape.name}
              </button>
            ))}
          </div>
        </div>

        {/* Category-specific filters + Personalize disclosure */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {section === 'eyewear' ? (
            <Disclosure
              id="eyewear-more-filters"
              title="Frame shape filter"
              subtitle="Jump straight to Round, Square, Rectangle, Cat-eye, Aviator, and more"
              meta={
                frameShapeFilter !== 'all'
                  ? cap(frameShapeFilter)
                  : `All ${stylingPlan.eyewear.length} frames`
              }
              variant="subtle"
              className="rounded-2xl overflow-hidden"
              contentClassName="p-4 sm:p-5"
            >
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by frame shape">
                {FRAME_SHAPE_FILTERS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={frameShapeFilter === opt.value}
                    onClick={() => setFrameShapeFilter(opt.value)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      frameShapeFilter === opt.value
                        ? 'bg-[var(--text)] text-[var(--background)]'
                        : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </Disclosure>
          ) : (
            <Disclosure
              id="grooming-more-filters"
              title="Length & upkeep filters"
              subtitle="Filter optional grooming silhouettes by beard length or maintenance"
              meta={
                beardLengthFilter !== 'all' || beardMaintenanceFilter !== 'any'
                  ? 'Filtered'
                  : 'All 5 styles'
              }
              variant="subtle"
              className="rounded-2xl overflow-hidden"
              contentClassName="p-4 sm:p-5 space-y-4"
            >
              <div className="space-y-2">
                <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--accent-deep)]">
                  Beard length
                </p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by beard length">
                  {BEARD_LENGTH_FILTERS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={beardLengthFilter === opt.value}
                      onClick={() => setBeardLengthFilter(opt.value)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        beardLengthFilter === opt.value
                          ? 'bg-[var(--text)] text-[var(--background)]'
                          : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--accent-deep)]">
                  Maintenance
                </p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by grooming maintenance">
                  {BEARD_MAINTENANCE_FILTERS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={beardMaintenanceFilter === opt.value}
                      onClick={() => setBeardMaintenanceFilter(opt.value)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        beardMaintenanceFilter === opt.value
                          ? 'bg-[var(--text)] text-[var(--background)]'
                          : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </Disclosure>
          )}

          <Disclosure
            id="glasses-preferences"
            title="Personalize ranking"
            subtitle={
              section === 'eyewear'
                ? 'Adjust optional style direction or desired balance goal'
                : 'Adjust beard preference, maintenance, or styling goal'
            }
            meta={activePrefCount > 0 ? `${activePrefCount} active` : 'Optional'}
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
              groups={
                section === 'eyewear'
                  ? ['styleDirection', 'desiredAppearance']
                  : ['styleDirection', 'beardPreference', 'maintenance', 'desiredAppearance']
              }
              heading={section === 'eyewear' ? 'Optical styling preferences' : 'Grooming preferences'}
              compact
            />
          </Disclosure>
        </div>

        {/* Shared Men / Women / All category filter bar (applies to both Eyewear and Beard & Grooming) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <div className="space-y-1.5">
            <StyleCategoryFilter
              value={styleCategory}
              onChange={setStyleCategory}
              ariaLabel={
                section === 'eyewear'
                  ? 'Eyewear category filter'
                  : 'Beard and grooming category filter'
              }
            />
            <p className="text-[12px] text-[var(--text-muted)] pl-1">
              {section === 'eyewear' ? (
                'Optional filter only—never inferred from your photo.'
              ) : (
                <>
                  Grooming is optional. Skip anytime or{' '}
                  <button
                    type="button"
                    onClick={() => setSection('eyewear')}
                    className="underline underline-offset-2 text-[var(--accent-deep)] hover:text-[var(--text)] cursor-pointer"
                  >
                    browse eyewear instead
                  </button>
                  .
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-4 text-[13px] text-[var(--text-muted)] tabular-nums shrink-0">
            <p>
              {section === 'eyewear'
                ? `Showing ${filteredFrames.length} of ${stylingPlan.eyewear.length} ${filteredFrames.length === 1 ? 'frame' : 'frames'}`
                : `Showing ${filteredBeards.length} of ${stylingPlan.beards.length} ${filteredBeards.length === 1 ? 'style' : 'styles'}`}
              {styleCategory !== 'all' ? ` · ${cap(styleCategory)}` : ''}
            </p>
            {section === 'eyewear' && hasFrameFilters && (
              <button
                type="button"
                onClick={resetFrameFilters}
                className="text-[12.5px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-2 cursor-pointer"
              >
                Reset filters
              </button>
            )}
            {section === 'beards' && hasBeardFilters && (
              <button
                type="button"
                onClick={resetBeardFilters}
                className="text-[12.5px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-2 cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Main catalogue view */}
        {section === 'eyewear' ? (
          filteredFrames.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
                {previewFrame && previewFrameMedia ? (
                  <div className="relative rounded-[22px] overflow-hidden border border-[var(--border)] bg-[var(--surface)] shadow-[var(--plate-shadow)]">
                    <CatalogPhoto
                      media={previewFrameMedia}
                      priority
                      className="w-full aspect-[4/3]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[var(--photo-scrim)] to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-5 pb-4 pt-6 flex items-end justify-between gap-3 text-[var(--photo-overlay-ink)]">
                      <div className="min-w-0">
                        <p className="text-[10.5px] uppercase tracking-[0.16em] text-[var(--photo-overlay-accent)]">
                          {cap(previewFrame.item.shape)} silhouette
                          {approvedModels3dByProductId[previewFrame.item.id] ? ' · 3D ready' : ''}
                        </p>
                        <p className="font-serif text-[21px] leading-tight truncate">
                          {previewFrame.item.name}
                        </p>
                      </div>
                      <span className="text-[11px] tabular-nums text-[var(--photo-overlay-ink)]/85 shrink-0">
                        {previewFrameAttrs?.fit.lensDimensions ?? ''}
                      </span>
                    </div>
                  </div>
                ) : previewFrame ? (
                  <EyewearStageVisual
                    shape={previewFrame.item.shape}
                    label={previewFrame.item.name}
                  />
                ) : null}

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-6 space-y-2.5">
                  <p className="text-[12px] font-medium text-[var(--accent-deep)]">
                    {hasRealAnalysis ? 'Aesthetic balance tip' : 'General balance tip'}
                  </p>
                  <p className="font-serif text-[21px] leading-snug text-[var(--text)]">
                    {stylingPlan.eyewearStrategy.widthBalance}
                  </p>
                  <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                    {stylingPlan.eyewearStrategy.bridgeGuidance}
                  </p>
                </div>

                {previewFrame && previewFrameAttrs?.fit && (
                  <div className="rounded-2xl bg-[var(--surface)] p-6 space-y-4">
                    <div className="space-y-1">
                      <p className="text-[12px] font-medium text-[var(--accent-deep)]">
                        Reference physical specs (verify in person)
                      </p>
                      <h3 className="font-serif text-[22px] leading-snug text-[var(--text)]">
                        {previewFrame.item.name}
                      </h3>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12.5px]">
                      <div>
                        <dt className="text-[var(--text-muted)]">Frame width</dt>
                        <dd className="font-medium text-[var(--text)] tabular-nums">{previewFrameAttrs.fit.frameWidth}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Lens dimensions</dt>
                        <dd className="font-medium text-[var(--text)] tabular-nums">{previewFrameAttrs.fit.lensDimensions}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Bridge fit</dt>
                        <dd className="font-medium text-[var(--text)]">{previewFrame.item.bridgeFit}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Temple length</dt>
                        <dd className="font-medium text-[var(--text)] tabular-nums">{previewFrameAttrs.fit.templeLength}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Rim thickness</dt>
                        <dd className="font-medium text-[var(--text)]">{previewFrameAttrs.fit.rimThickness}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Visual weight</dt>
                        <dd className="font-medium text-[var(--text)]">{previewFrameAttrs.fit.visualWeight}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-[var(--text-muted)]">Best proportions</dt>
                        <dd className="font-medium text-[var(--text)]">{previewFrameAttrs.fit.bestProportions}</dd>
                      </div>
                    </dl>

                    <p className="text-[12px] leading-relaxed text-[var(--text-secondary)] border-t border-[var(--border)] pt-3">
                      <span className="font-semibold text-[var(--text)]">Aesthetic match vs. physical fit: </span>
                      {previewFrameAttrs.fit.physicalFitNote}
                    </p>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 space-y-8">
                {(() => {
                  const renderFrameCard = (entry: (typeof filteredFrames)[number]) => {
                    const { item: frame } = entry;
                    const attrs = resolveFrameAttrs(frame.id);
                    const media = resolveFrameMedia(frame.id);
                    const hasApproved3d = Boolean(approvedModels3dByProductId[frame.id]);
                    const selected = previewFrame?.item.id === frame.id;
                    const directionsText = formatStyleCategoryLabel(frame.styleCategories);

                    return (
                      <article
                        key={frame.id}
                        onClick={() => setPreviewFrameId(frame.id)}
                        onMouseEnter={() => setPreviewFrameId(frame.id)}
                        className={`group rounded-[22px] p-5 sm:p-6 transition-colors duration-200 cursor-pointer flex flex-col justify-between gap-5 ${
                          selected
                            ? 'bg-[var(--surface-strong)] text-[var(--text)] ring-1 ring-[var(--accent)] shadow-[var(--plate-shadow)]'
                            : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                        }`}
                      >
                        <div className="space-y-4">
                          {media ? (
                            <CatalogPhoto
                              media={media}
                              className={`w-full aspect-[4/3] rounded-2xl border ${
                                selected ? 'border-[var(--accent)]/50' : 'border-[var(--border)]/70'
                              }`}
                              imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div
                              className={`py-5 px-4 rounded-2xl flex items-center justify-center ${
                                selected ? 'bg-[var(--background)] border border-[var(--accent)]/30' : 'bg-[var(--background)]'
                              }`}
                            >
                              <FrameSilhouette
                                shape={frame.shape}
                                color={selected ? 'var(--accent-deep)' : 'var(--text)'}
                              />
                            </div>
                          )}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[12px] tabular-nums">
                              <p className="text-[var(--accent-deep)]">
                                {getAudienceBadgeLabel(frame.styleCategories)}
                                <span aria-hidden="true"> · </span>
                                {cap(frame.shape)}
                                <span aria-hidden="true"> · </span>
                                {entry.matchTier}
                              </p>
                              {hasRealAnalysis && (
                                <span
                                  className={`font-semibold ${
                                    selected ? 'text-[var(--accent-deep)]' : 'text-[var(--text)]'
                                  }`}
                                >
                                  {entry.compatibilityScore}/100
                                </span>
                              )}
                            </div>
                            <h2 className="font-serif text-[25px] leading-tight">
                              {frame.name}
                            </h2>
                            <p className="text-[12px] text-[var(--text-muted)]">
                              {attrs?.fit.visualWeight ?? 'Medium'} weight · {directionsText}
                              {hasApproved3d ? ' · 3D ready' : ''}
                            </p>
                            <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                              {entry.whyItSuits}
                            </p>
                            {entry.potentialDisadvantages[0] && (
                              <p className="text-[12.5px] leading-snug text-[var(--text-muted)]">
                                <span className="font-medium text-[var(--text)]">
                                  Tradeoff:{' '}
                                </span>
                                {entry.potentialDisadvantages[0]}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 pt-2 border-t border-[var(--border)]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRec(entry);
                            }}
                            className="flex-1 min-h-[40px] px-3.5 py-2 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap bg-[var(--background)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--border)]"
                          >
                            Details
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            href={`/try-on?category=eyewear&style=${frame.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 min-h-[40px] px-3.5 py-2 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap bg-[var(--cta-bg)] text-[var(--cta-fg)] hover:bg-[var(--cta-hover)]"
                          >
                            Try on
                          </Link>
                        </div>
                      </article>
                    );
                  };

                  if (styleCategory === 'all') {
                    return groupedFrames.map((group) => (
                      <section key={group.key} className="space-y-4" aria-label={`${group.label} eyewear`}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
                          <h2 className="font-serif text-[24px] leading-none text-[var(--text)]">
                            {group.label}{' '}
                            <span className="font-sans text-[12.5px] font-normal text-[var(--text-muted)] tabular-nums">
                              · {group.items.length} {group.items.length === 1 ? 'frame' : 'frames'}
                            </span>
                          </h2>
                          <span className="text-[12px] text-[var(--text-muted)]">{group.description}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          {group.items.map((entry) => renderFrameCard(entry))}
                        </div>
                      </section>
                    ));
                  }

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {filteredFrames.map((entry) => renderFrameCard(entry))}
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            <div className="rounded-[24px] bg-[var(--surface)] p-12 text-center space-y-4">
              <p className="font-serif text-[28px] text-[var(--text)]">
                No frames match that exact combination.
              </p>
              <p className="text-[14px] text-[var(--text-secondary)]">
                Reset filters to explore all {stylingPlan.eyewear.length} optical frame silhouettes.
              </p>
              <button
                type="button"
                onClick={resetFrameFilters}
                className="btn-primary min-h-[44px] px-6 py-2.5 text-[13.5px] cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          )
        ) : filteredBeards.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
              {BEARD_MEDIA[previewBeard.item.id] ? (
                <div className="relative rounded-[22px] overflow-hidden border border-[var(--border)] bg-[var(--surface)] shadow-[var(--plate-shadow)]">
                  <CatalogPhoto
                    media={BEARD_MEDIA[previewBeard.item.id]}
                    priority
                    className="w-full aspect-[4/3]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[var(--photo-scrim)] to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 px-5 pb-4 pt-6 flex items-end justify-between gap-3 text-[var(--photo-overlay-ink)]">
                    <div className="min-w-0">
                      <p className="text-[10.5px] uppercase tracking-[0.16em] text-[var(--photo-overlay-accent)]">
                        Grooming study
                      </p>
                      <p className="font-serif text-[21px] leading-tight truncate">
                        {previewBeard.item.name}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <BeardStageVisual
                  beardId={previewBeard.item.id}
                  label={previewBeard.item.name}
                />
              )}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-6 space-y-2.5 text-[13.5px]">
                <p className="text-[12px] font-medium text-[var(--accent-deep)]">
                  {hasRealAnalysis ? 'Grooming balance tip' : 'General grooming tip'}
                </p>
                <p className="font-serif text-[21px] leading-snug text-[var(--text)]">
                  {stylingPlan.beardStrategy.lengthRange}
                </p>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {stylingPlan.beardStrategy.jawlineEnhancement}
                </p>
                {stylingPlan.beardStrategy.cleanShavenNote && (
                  <p className="text-[var(--accent-deep)] text-[12.5px] pt-1">
                    {stylingPlan.beardStrategy.cleanShavenNote}
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              {filteredBeards.map((entry, index) => {
                const { item: beard } = entry;
                const attrs = BEARD_ATTRIBUTES[beard.id];
                const selected = previewBeard.item.id === beard.id;
                return (
                  <article
                    key={beard.id}
                    onClick={() => setPreviewBeardId(beard.id)}
                    onMouseEnter={() => setPreviewBeardId(beard.id)}
                    className={`rounded-[22px] p-6 sm:p-7 transition-colors duration-200 cursor-pointer space-y-4 ${
                      selected
                        ? 'bg-[var(--surface-strong)] text-[var(--text)] ring-1 ring-[var(--accent)] shadow-[var(--plate-shadow)]'
                        : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums">
                      <p className="text-[var(--accent-deep)]">
                        0{index + 1}
                        <span aria-hidden="true"> · </span>
                        {attrs ? `${attrs.lengthMm} · ${cap(attrs.maintenance)} upkeep` : entry.matchTier}
                        <span aria-hidden="true"> · </span>
                        {entry.matchTier}
                      </p>
                      {hasRealAnalysis && (
                        <span
                          className={`font-semibold ${
                            selected ? 'text-[var(--accent-deep)]' : 'text-[var(--text)]'
                          }`}
                        >
                          {entry.compatibilityScore}/100
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 items-start">
                      {BEARD_MEDIA[beard.id] && (
                        <CatalogPhoto
                          media={BEARD_MEDIA[beard.id]}
                          className={`w-full sm:w-[132px] aspect-[4/3] sm:aspect-square shrink-0 rounded-2xl border ${
                            selected ? 'border-[var(--accent)]/50' : 'border-[var(--border)]/70'
                          }`}
                        />
                      )}
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <h2 className="font-serif text-[26px] sm:text-[28px] leading-tight">{beard.name}</h2>
                        <p className="text-[12px] text-[var(--text-muted)]">
                          Traditional balance: {beard.bestFor.map((id) => FACE_SHAPE_MAP[id].name).join(', ')}
                        </p>
                        <p className="text-[14.5px] leading-relaxed pt-1 text-[var(--text-secondary)]">
                          {entry.whyItSuits}
                        </p>
                      </div>
                    </div>

                    {entry.potentialDisadvantages[0] && (
                      <p className="text-[13px] leading-snug text-[var(--text-muted)]">
                        <span className="font-medium text-[var(--text)]">
                          Tradeoff:{' '}
                        </span>
                        {entry.potentialDisadvantages[0]}
                      </p>
                    )}

                    <div onClick={(e) => e.stopPropagation()}>
                      <Disclosure
                        title="Trim & balance tips"
                        variant="light"
                        className="rounded-xl overflow-hidden"
                        contentClassName="p-4"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                          <div>
                            <span className="font-semibold block mb-1">Balance effect</span>
                            <span className="text-[var(--text-secondary)]">
                              {beard.balanceEffect}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold block mb-1">Trim guidance</span>
                            <span className="text-[var(--text-secondary)]">
                              {beard.trimGuidance}
                            </span>
                          </div>
                        </div>
                      </Disclosure>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRec(entry);
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap bg-[var(--background)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--border)]"
                      >
                        Details &amp; coverage
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <Link
                        href={`/try-on?category=beard&style=${beard.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="min-h-[40px] px-5 py-2 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap bg-[var(--cta-bg)] text-[var(--cta-fg)] hover:bg-[var(--cta-hover)]"
                      >
                        Try on
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-[24px] bg-[var(--surface)] border border-[var(--border)] p-10 sm:p-12 text-center space-y-4">
            <p className="font-serif text-[28px] text-[var(--text)]">
              {styleCategory === 'women'
                ? 'Facial hair grooming styles are optional.'
                : 'No grooming styles match those filters.'}
            </p>
            <p className="text-[14px] text-[var(--text-secondary)] max-w-md mx-auto">
              {styleCategory === 'women'
                ? 'Switch the category to All or Men to browse beard silhouettes, or continue exploring eyewear frames.'
                : 'Reset filters to see all 5 optional beard silhouettes, or switch back to eyewear.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={resetBeardFilters}
                className="btn-primary min-h-[44px] px-6 py-2.5 text-[13.5px] cursor-pointer"
              >
                {styleCategory === 'women' ? 'Show All Styles' : 'Reset filters'}
              </button>
              <button
                type="button"
                onClick={() => setSection('eyewear')}
                className="btn-secondary bg-[var(--background)] min-h-[44px] px-6 py-2.5 text-[13.5px] cursor-pointer"
              >
                Browse eyewear
              </button>
            </div>
          </div>
        )}

        <div className="rounded-[24px] bg-[var(--surface)] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[15.5px] font-medium text-[var(--text)]">
              {hasRealAnalysis
                ? 'Want to re-frame or analyze a second portrait?'
                : 'Ready to measure your own facial proportions?'}
            </p>
            <p className="text-[13px] text-[var(--text-muted)]">
              On-device analysis takes under a minute—no account required.
            </p>
          </div>
          <Link
            href="/detector"
            className="group btn-primary min-h-[44px] px-6 py-2.5 text-[13.5px] whitespace-nowrap self-start sm:self-auto"
          >
            Analyze Your Face
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      <RecommendationDetailDrawer
        recommendation={selectedRec}
        hasRealAnalysis={hasRealAnalysis}
        onClose={() => setSelectedRec(null)}
        eyewearMediaOverride={publicEyewearMedia}
        eyewearAttributesOverride={publicEyewearAttributes}
      />
    </div>
  );
}
