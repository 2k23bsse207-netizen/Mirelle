'use client';

import { motion } from 'framer-motion';
import { ArrowRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Disclosure } from '@/components/Disclosure';
import { FrameSilhouette } from '@/components/FaceShapeDiagram';
import { CaliperRule } from '@/components/FacialGeometryArtwork';
import { BeardStageVisual, EyewearStageVisual } from '@/components/InteractiveVisuals';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import {
  RecommendationDetailDrawer,
  type AnyScoredRecommendation,
} from '@/components/RecommendationDetailDrawer';
import { StylingPreferencesBar } from '@/components/StylingPreferencesBar';
import { usePortrait } from '@/context/PortraitContext';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import { BEARD_ATTRIBUTES, EYEWEAR_ATTRIBUTES } from '@/data/recommendations';
import {
  DEFAULT_STYLING_PREFERENCES,
  type BeardPreference,
  type FaceShapeId,
  type FrameShapeId,
  type MaintenancePreference,
  type StyleDirection,
} from '@/types/styling';

interface GlassesBrowserProps {
  initialShape?: FaceShapeId | 'all';
  initialTab?: 'eyewear' | 'beards';
}

const STYLE_DIRECTIONS: Array<{ value: StyleDirection; label: string }> = [
  { value: 'all', label: 'All Styles' },
  { value: 'masculine', label: 'Masculine' },
  { value: 'feminine', label: 'Feminine' },
  { value: 'androgynous', label: 'Androgynous' },
];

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
  const { uploadedPhoto, preferences, updatePreference, resetPreferences, stylingPlan } =
    usePortrait();
  const analysisShape = uploadedPhoto?.analysis?.primaryShape ?? null;
  const hasRealAnalysis = Boolean(analysisShape);

  const [section, setSection] = useState<'eyewear' | 'beards'>(initialTab);
  const [directionFilter, setDirectionFilter] = useState<StyleDirection>('all');
  const [frameShapeFilter, setFrameShapeFilter] = useState<FrameShapeId | 'all'>('all');
  const [shapeFilter, setShapeFilter] = useState<FaceShapeId | 'all'>(initialShape);
  const [beardLengthFilter, setBeardLengthFilter] = useState<
    'all' | Exclude<BeardPreference, 'open' | 'clean'>
  >('all');
  const [beardMaintenanceFilter, setBeardMaintenanceFilter] =
    useState<MaintenancePreference>('any');
  const [selectedRec, setSelectedRec] = useState<AnyScoredRecommendation | null>(null);

  const handleSelectDirection = (dir: StyleDirection) => {
    setDirectionFilter(dir);
    updatePreference('styleDirection', dir);
  };

  const activePrefCount =
    section === 'eyewear'
      ? [
          preferences.styleDirection !== DEFAULT_STYLING_PREFERENCES.styleDirection,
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
      const matchesDirection =
        directionFilter === 'all' || entry.item.styleDirections.includes(directionFilter);
      const matchesFrameShape =
        frameShapeFilter === 'all' || entry.item.shape === frameShapeFilter;
      return matchesShape && matchesDirection && matchesFrameShape;
    });
  }, [stylingPlan.eyewear, shapeFilter, directionFilter, frameShapeFilter]);

  const filteredBeards = useMemo(() => {
    return stylingPlan.beards.filter((entry) => {
      const attrs = BEARD_ATTRIBUTES[entry.item.id];
      const matchesShape = shapeFilter === 'all' || entry.item.bestFor.includes(shapeFilter);
      const matchesLength =
        beardLengthFilter === 'all' || (attrs ? attrs.lengthCategory === beardLengthFilter : true);
      const matchesMaintenance =
        beardMaintenanceFilter === 'any' ||
        (attrs ? attrs.maintenance === beardMaintenanceFilter : true);
      return matchesShape && matchesLength && matchesMaintenance;
    });
  }, [stylingPlan.beards, shapeFilter, beardLengthFilter, beardMaintenanceFilter]);

  const [previewFrameId, setPreviewFrameId] = useState<string | null>(null);
  const [previewBeardId, setPreviewBeardId] = useState<string | null>(null);

  const previewFrame =
    filteredFrames.find((f) => f.item.id === previewFrameId) ??
    filteredFrames[0] ??
    stylingPlan.eyewear[0];
  const previewFrameAttrs = EYEWEAR_ATTRIBUTES[previewFrame.item.id];

  const previewBeard =
    filteredBeards.find((b) => b.item.id === previewBeardId) ??
    filteredBeards[0] ??
    stylingPlan.beards[0];

  const resetFrameFilters = () => {
    setDirectionFilter('all');
    setFrameShapeFilter('all');
    setShapeFilter('all');
    updatePreference('styleDirection', 'all');
  };

  const resetBeardFilters = () => {
    setShapeFilter('all');
    setBeardLengthFilter('all');
    setBeardMaintenanceFilter('any');
  };

  const hasFrameFilters =
    directionFilter !== 'all' || frameShapeFilter !== 'all' || shapeFilter !== 'all';
  const hasBeardFilters =
    shapeFilter !== 'all' || beardLengthFilter !== 'all' || beardMaintenanceFilter !== 'any';

  return (
    <div className="bg-[var(--background)]">
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1360px] px-6 lg:px-10 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3.5">
              <p className="text-[12px] font-medium tracking-[0.06em] text-[var(--accent-deep)]">
                {hasRealAnalysis
                  ? 'Personalized eyewear & optional grooming'
                  : 'Eyewear & optional grooming catalogue'}
              </p>
              <h1 className="font-serif text-[clamp(2.5rem,4.5vw,3.9rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)] text-balance">
                Balance built <em className="italic text-[var(--accent)]">through contrast</em>.
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-3">
              <CaliperRule color="var(--accent)" className="w-40 h-3" />
              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                {hasRealAnalysis && analysisShape
                  ? `12 frame silhouettes and 5 optional grooming styles ordered using your ${FACE_SHAPE_MAP[analysisShape].name} proportions.`
                  : 'Compare 12 illustrated optical frames with proportion rationale and reference dimensions, plus 5 optional beard silhouettes.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1360px] px-6 lg:px-10 py-8 lg:py-12 space-y-8">
        {hasRealAnalysis && (
          <div className="rounded-2xl bg-[var(--text)] text-[var(--background)] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[var(--accent)]">
                {stylingPlan.confidenceLabel} · Active proportion guide
              </p>
              <p className="text-[13.5px] text-[var(--background)]/82 max-w-[68ch]">
                {section === 'eyewear'
                  ? stylingPlan.eyewearStrategy.proportionRule
                  : stylingPlan.beardStrategy.recommendedDirection}
              </p>
            </div>
            <Link
              href="/results"
              className="text-[13px] font-medium text-[var(--accent)] hover:text-[var(--background)] inline-flex items-center gap-1.5 whitespace-nowrap min-h-[40px]"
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
              meta={frameShapeFilter !== 'all' ? cap(frameShapeFilter) : 'All 12 shapes'}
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
              onChange={(key, value) => {
                if (key === 'styleDirection') {
                  setDirectionFilter(value as StyleDirection);
                }
                updatePreference(key, value);
              }}
              onReset={() => {
                setDirectionFilter('all');
                resetPreferences();
              }}
              groups={
                section === 'eyewear'
                  ? ['styleDirection', 'desiredAppearance']
                  : ['beardPreference', 'maintenance', 'desiredAppearance']
              }
              heading={section === 'eyewear' ? 'Optical styling preferences' : 'Grooming preferences'}
              compact
            />
          </Disclosure>
        </div>

        {/* Eyewear style direction bar OR Optional grooming notice */}
        {section === 'eyewear' ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
            <div className="space-y-1.5">
              <div
                className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--surface)] p-1"
                role="tablist"
                aria-label="Eyewear style direction filter"
              >
                {STYLE_DIRECTIONS.map((dir) => {
                  const active = directionFilter === dir.value;
                  return (
                    <button
                      key={dir.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectDirection(dir.value)}
                      className={`min-h-[40px] px-4 py-2 rounded-full text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] ${
                        active
                          ? 'bg-[var(--text)] text-[var(--background)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                      }`}
                    >
                      {dir.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[12px] text-[var(--text-muted)] pl-1">
                Optional styling preference only—never inferred from your photo.
              </p>
            </div>

            <div className="flex items-center gap-4 text-[13px] text-[var(--text-muted)] tabular-nums">
              <p>
                Showing {filteredFrames.length} of {stylingPlan.eyewear.length}{' '}
                {filteredFrames.length === 1 ? 'frame' : 'frames'}
              </p>
              {hasFrameFilters && (
                <button
                  type="button"
                  onClick={resetFrameFilters}
                  className="text-[12.5px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-2 cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border)] text-[13px]">
            <p className="text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text)]">Grooming is optional.</span>{' '}
              Skip beard suggestions anytime if facial hair isn&apos;t relevant to your look.{' '}
              <button
                type="button"
                onClick={() => setSection('eyewear')}
                className="underline underline-offset-2 text-[var(--accent-deep)] hover:text-[var(--text)] cursor-pointer ml-1"
              >
                Browse eyewear instead
              </button>
            </p>
            <div className="flex items-center gap-4 text-[var(--text-muted)] tabular-nums shrink-0">
              <span>
                Showing {filteredBeards.length} of {stylingPlan.beards.length}{' '}
                {filteredBeards.length === 1 ? 'style' : 'styles'}
              </span>
              {hasBeardFilters && (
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
        )}

        {/* Main catalogue view */}
        {section === 'eyewear' ? (
          filteredFrames.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
                <EyewearStageVisual
                  shape={previewFrame.item.shape}
                  label={previewFrame.item.name}
                />

                <div className="rounded-2xl bg-[var(--text)] text-[var(--background)] p-6 space-y-2.5">
                  <p className="text-[12px] font-medium text-[var(--accent)]">
                    {hasRealAnalysis ? 'Aesthetic balance tip' : 'General balance tip'}
                  </p>
                  <p className="font-serif text-[21px] leading-snug">
                    {stylingPlan.eyewearStrategy.widthBalance}
                  </p>
                  <p className="text-[13.5px] text-[var(--background)]/75 leading-relaxed">
                    {stylingPlan.eyewearStrategy.bridgeGuidance}
                  </p>
                </div>

                {previewFrameAttrs?.fit && (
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

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {filteredFrames.map((entry) => {
                  const { item: frame } = entry;
                  const attrs = EYEWEAR_ATTRIBUTES[frame.id];
                  const selected = previewFrame.item.id === frame.id;
                  const directionsText = frame.styleDirections.map(cap).join(' · ');

                  return (
                    <article
                      key={frame.id}
                      onClick={() => setPreviewFrameId(frame.id)}
                      onMouseEnter={() => setPreviewFrameId(frame.id)}
                      className={`rounded-[22px] p-6 transition-colors duration-200 cursor-pointer flex flex-col justify-between gap-5 ${
                        selected
                          ? 'bg-[var(--text)] text-[var(--background)]'
                          : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                      }`}
                    >
                      <div className="space-y-4">
                        <div
                          className={`py-5 px-4 rounded-2xl flex items-center justify-center ${
                            selected ? 'bg-[var(--background)]/10' : 'bg-[var(--background)]'
                          }`}
                        >
                          <FrameSilhouette
                            shape={frame.shape}
                            color={selected ? 'var(--accent)' : 'var(--text)'}
                          />
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[12px] tabular-nums">
                            <p className={selected ? 'text-[var(--accent)]' : 'text-[var(--accent-deep)]'}>
                              {cap(frame.shape)}
                              <span aria-hidden="true"> · </span>
                              {attrs?.fit.visualWeight ?? 'Medium'} weight
                              <span aria-hidden="true"> · </span>
                              {entry.matchTier}
                            </p>
                            {hasRealAnalysis && (
                              <span
                                className={`font-semibold ${
                                  selected ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                                }`}
                              >
                                {entry.compatibilityScore}/100
                              </span>
                            )}
                          </div>
                          <h2 className="font-serif text-[25px] leading-tight">
                            {frame.name}
                          </h2>
                          <p
                            className={`text-[12px] ${
                              selected ? 'text-[var(--background)]/65' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {directionsText}
                          </p>
                          <p
                            className={`text-[13.5px] leading-relaxed ${
                              selected ? 'text-[var(--background)]/80' : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {entry.whyItSuits}
                          </p>
                          {entry.potentialDisadvantages[0] && (
                            <p
                              className={`text-[12.5px] leading-snug ${
                                selected ? 'text-[var(--background)]/65' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              <span className={selected ? 'font-medium text-[var(--accent)]' : 'font-medium text-[var(--text)]'}>
                                Tradeoff:{' '}
                              </span>
                              {entry.potentialDisadvantages[0]}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 pt-2 border-t border-current/10">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRec(entry);
                          }}
                          className={`flex-1 min-h-[40px] px-3.5 py-2 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            selected
                              ? 'bg-[var(--background)]/12 text-[var(--background)] hover:bg-[var(--background)]/20'
                              : 'bg-[var(--background)] text-[var(--text)] hover:bg-[var(--border)]'
                          }`}
                        >
                          Details
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          href={`/try-on?category=eyewear&style=${frame.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className={`flex-1 min-h-[40px] px-3.5 py-2 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center transition-colors whitespace-nowrap ${
                            selected
                              ? 'bg-[var(--background)] text-[var(--text)] hover:bg-[var(--accent)]'
                              : 'bg-[var(--text)] text-[var(--background)] hover:bg-[var(--text)]'
                          }`}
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
            <div className="rounded-[24px] bg-[var(--surface)] p-12 text-center space-y-4">
              <p className="font-serif text-[28px] text-[var(--text)]">
                No frames match that exact combination.
              </p>
              <p className="text-[14px] text-[var(--text-secondary)]">
                Reset filters to explore all 12 optical frame silhouettes.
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
              <BeardStageVisual
                beardId={previewBeard.item.id}
                label={previewBeard.item.name}
              />
              <div className="rounded-2xl bg-[var(--text)] text-[var(--background)] p-6 space-y-2.5 text-[13.5px]">
                <p className="text-[12px] font-medium text-[var(--accent)]">
                  {hasRealAnalysis ? 'Grooming balance tip' : 'General grooming tip'}
                </p>
                <p className="font-serif text-[21px] leading-snug">
                  {stylingPlan.beardStrategy.lengthRange}
                </p>
                <p className="text-[var(--background)]/75 leading-relaxed">
                  {stylingPlan.beardStrategy.jawlineEnhancement}
                </p>
                {stylingPlan.beardStrategy.cleanShavenNote && (
                  <p className="text-[var(--accent)] text-[12.5px] pt-1">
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
                        ? 'bg-[var(--text)] text-[var(--background)]'
                        : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums">
                      <p className={selected ? 'text-[var(--accent)]' : 'text-[var(--accent-deep)]'}>
                        0{index + 1}
                        <span aria-hidden="true"> · </span>
                        {attrs ? `${attrs.lengthMm} · ${cap(attrs.maintenance)} upkeep` : entry.matchTier}
                        <span aria-hidden="true"> · </span>
                        {entry.matchTier}
                      </p>
                      {hasRealAnalysis && (
                        <span
                          className={`font-semibold ${
                            selected ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                          }`}
                        >
                          {entry.compatibilityScore}/100
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="font-serif text-[28px] leading-tight">{beard.name}</h2>
                      <p
                        className={`text-[12px] ${
                          selected ? 'text-[var(--background)]/65' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        Traditional balance: {beard.bestFor.map((id) => FACE_SHAPE_MAP[id].name).join(', ')}
                      </p>
                      <p
                        className={`text-[14.5px] leading-relaxed pt-1 ${
                          selected ? 'text-[var(--background)]/80' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {entry.whyItSuits}
                      </p>
                    </div>

                    {entry.potentialDisadvantages[0] && (
                      <p
                        className={`text-[13px] leading-snug ${
                          selected ? 'text-[var(--background)]/68' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <span className={selected ? 'font-medium text-[var(--accent)]' : 'font-medium text-[var(--text)]'}>
                          Tradeoff:{' '}
                        </span>
                        {entry.potentialDisadvantages[0]}
                      </p>
                    )}

                    <div onClick={(e) => e.stopPropagation()}>
                      <Disclosure
                        title="Trim & balance tips"
                        variant={selected ? 'dark' : 'light'}
                        className="rounded-xl overflow-hidden"
                        contentClassName="p-4"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                          <div>
                            <span className="font-semibold block mb-1">Balance effect</span>
                            <span className={selected ? 'text-[var(--background)]/78' : 'text-[var(--text-secondary)]'}>
                              {beard.balanceEffect}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold block mb-1">Trim guidance</span>
                            <span className={selected ? 'text-[var(--background)]/78' : 'text-[var(--text-secondary)]'}>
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
                        className={`min-h-[40px] px-4 py-2 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          selected
                            ? 'bg-[var(--background)]/12 text-[var(--background)] hover:bg-[var(--background)]/20'
                            : 'bg-[var(--background)] text-[var(--text)] hover:bg-[var(--border)]'
                        }`}
                      >
                        Details &amp; coverage
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <Link
                        href={`/try-on?category=beard&style=${beard.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className={`min-h-[40px] px-5 py-2 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[var(--background)] text-[var(--text)] hover:bg-[var(--accent)]'
                            : 'bg-[var(--text)] text-[var(--background)] hover:bg-[var(--text)]'
                        }`}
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
          <div className="rounded-[24px] bg-[var(--surface)] p-12 text-center space-y-4">
            <p className="font-serif text-[28px] text-[var(--text)]">
              No grooming styles match those filters.
            </p>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Reset filters to see all 5 optional beard silhouettes, or switch back to eyewear.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={resetBeardFilters}
                className="btn-primary min-h-[44px] px-6 py-2.5 text-[13.5px] cursor-pointer"
              >
                Reset filters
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
      />
    </div>
  );
}
