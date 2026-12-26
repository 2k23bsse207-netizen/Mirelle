'use client';

import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Disclosure } from '@/components/Disclosure';
import { CaliperRule } from '@/components/FacialGeometryArtwork';
import { HairstyleSilhouetteVisual } from '@/components/InteractiveVisuals';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import {
  RecommendationDetailDrawer,
  type AnyScoredRecommendation,
} from '@/components/RecommendationDetailDrawer';
import { StylingPreferencesBar } from '@/components/StylingPreferencesBar';
import { usePortrait } from '@/context/PortraitContext';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import { HAIRSTYLE_ATTRIBUTES } from '@/data/recommendations';
import {
  DEFAULT_STYLING_PREFERENCES,
  type FaceShapeId,
  type HairLength,
  type HairTexturePreference,
  type MaintenancePreference,
  type StyleDirection,
} from '@/types/styling';

interface HairstylesBrowserProps {
  initialShape?: FaceShapeId | 'all';
}

type FringeFilter = 'any' | 'fringe' | 'open';

const LENGTH_OPTIONS: HairLength[] = ['All', 'Short', 'Medium', 'Long'];

const STYLE_DIRECTIONS: Array<{ value: StyleDirection; label: string }> = [
  { value: 'all', label: 'All Styles' },
  { value: 'masculine', label: 'Masculine' },
  { value: 'feminine', label: 'Feminine' },
  { value: 'androgynous', label: 'Androgynous' },
];

const TEXTURE_FILTERS: Array<{ value: HairTexturePreference; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'straight', label: 'Straight' },
  { value: 'wavy', label: 'Wavy' },
  { value: 'curly', label: 'Curly' },
  { value: 'coily', label: 'Coily' },
];

const FRINGE_FILTERS: Array<{ value: FringeFilter; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'fringe', label: 'With bangs / fringe' },
  { value: 'open', label: 'Open brow / no fringe' },
];

const MAINTENANCE_FILTERS: Array<{ value: MaintenancePreference; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'low', label: 'Low' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'high', label: 'High' },
];

function cap(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function HairstylesBrowser({ initialShape = 'all' }: HairstylesBrowserProps) {
  const { uploadedPhoto, preferences, updatePreference, resetPreferences, stylingPlan } =
    usePortrait();
  const analysisShape = uploadedPhoto?.analysis?.primaryShape ?? null;
  const hasRealAnalysis = Boolean(analysisShape);

  const [directionFilter, setDirectionFilter] = useState<StyleDirection>('all');
  const [shapeFilter, setShapeFilter] = useState<FaceShapeId | 'all'>(initialShape);
  const [lengthFilter, setLengthFilter] = useState<HairLength>('All');
  const [textureFilter, setTextureFilter] = useState<HairTexturePreference>('any');
  const [fringeFilter, setFringeFilter] = useState<FringeFilter>('any');
  const [maintenanceFilter, setMaintenanceFilter] = useState<MaintenancePreference>('any');
  const [selectedRec, setSelectedRec] = useState<AnyScoredRecommendation | null>(null);

  const handleSelectDirection = (dir: StyleDirection) => {
    setDirectionFilter(dir);
    updatePreference('styleDirection', dir);
  };

  const activePrefCount = [
    preferences.styleDirection !== DEFAULT_STYLING_PREFERENCES.styleDirection,
    preferences.hairLength !== DEFAULT_STYLING_PREFERENCES.hairLength,
    preferences.hairTexture !== DEFAULT_STYLING_PREFERENCES.hairTexture,
    preferences.maintenance !== DEFAULT_STYLING_PREFERENCES.maintenance,
    preferences.desiredAppearance !== DEFAULT_STYLING_PREFERENCES.desiredAppearance,
  ].filter(Boolean).length;

  const activeFilterCount = [
    shapeFilter !== 'all',
    textureFilter !== 'any',
    fringeFilter !== 'any',
    maintenanceFilter !== 'any',
  ].filter(Boolean).length;

  const filtered = useMemo(() => {
    return stylingPlan.hairstyles.filter((entry) => {
      const { item } = entry;
      const attrs = HAIRSTYLE_ATTRIBUTES[item.id];
      const matchesDirection =
        directionFilter === 'all' || item.styleDirections.includes(directionFilter);
      const matchesShape = shapeFilter === 'all' || item.bestFor.includes(shapeFilter);
      const matchesLength = lengthFilter === 'All' || item.length === lengthFilter;
      const matchesTexture =
        textureFilter === 'any' || (attrs ? attrs.textures.includes(textureFilter) : true);
      const matchesFringe =
        fringeFilter === 'any' ||
        (attrs ? (fringeFilter === 'fringe' ? attrs.hasFringe : !attrs.hasFringe) : true);
      const matchesMaintenance =
        maintenanceFilter === 'any' || (attrs ? attrs.maintenance === maintenanceFilter : true);

      return (
        matchesDirection &&
        matchesShape &&
        matchesLength &&
        matchesTexture &&
        matchesFringe &&
        matchesMaintenance
      );
    });
  }, [
    stylingPlan.hairstyles,
    directionFilter,
    shapeFilter,
    lengthFilter,
    textureFilter,
    fringeFilter,
    maintenanceFilter,
  ]);

  const resetAllFilters = () => {
    setDirectionFilter('all');
    setShapeFilter('all');
    setLengthFilter('All');
    setTextureFilter('any');
    setFringeFilter('any');
    setMaintenanceFilter('any');
    updatePreference('styleDirection', 'all');
  };

  const hasAnyFilter =
    directionFilter !== 'all' ||
    lengthFilter !== 'All' ||
    shapeFilter !== 'all' ||
    textureFilter !== 'any' ||
    fringeFilter !== 'any' ||
    maintenanceFilter !== 'any';

  const featuredEntry = filtered.length >= 4 ? filtered[0] : null;
  const gridEntries = featuredEntry ? filtered.slice(1) : filtered;

  return (
    <div className="bg-[var(--background)]">
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1360px] px-6 lg:px-10 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3.5">
              <p className="text-[12px] font-medium tracking-[0.06em] text-[var(--accent-deep)]">
                {hasRealAnalysis ? 'Personalized hairstyle guide' : 'Hairstyle catalogue'}
              </p>
              <h1 className="font-serif text-[clamp(2.5rem,4.5vw,3.9rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)] text-balance">
                Cuts chosen for <em className="italic text-[var(--accent)]">line &amp; movement</em>.
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-3">
              <CaliperRule color="var(--accent)" className="w-40 h-3" />
              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                {hasRealAnalysis && analysisShape
                  ? `Ordered using your ${FACE_SHAPE_MAP[analysisShape].name} proportions (${uploadedPhoto!.analysis!.measurements.faceHeightToWidthRatio} H÷W) and optional preferences.`
                  : 'Fifteen illustrated cuts spanning short, medium, and long lengths, natural textures, fringe styles, and optional style directions.'}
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
                {stylingPlan.goalSummary} {stylingPlan.hairstyleStrategy.fringe}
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

        {/* Primary browse controls: Style Direction + Length */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2">
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--surface)] p-1"
              role="tablist"
              aria-label="Style direction filter"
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
              Optional preference only—never inferred from your photograph.
              {directionFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => handleSelectDirection('all')}
                  className="ml-2 underline underline-offset-2 text-[var(--accent-deep)] hover:text-[var(--text)] cursor-pointer"
                >
                  Show All Styles
                </button>
              )}
            </p>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--surface)] p-1 self-start shrink-0"
            role="group"
            aria-label="Hair length filter"
          >
            {LENGTH_OPTIONS.map((length) => (
              <button
                key={length}
                type="button"
                aria-pressed={lengthFilter === length}
                onClick={() => setLengthFilter(length)}
                className={`min-h-[40px] px-4 py-2 rounded-full text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] ${
                  lengthFilter === length
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {length}
              </button>
            ))}
          </div>
        </div>

        {/* Progressive-disclosure characteristic filters + ranking preferences */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <Disclosure
            id="hairstyles-more-filters"
            title="More filters"
            subtitle="Face shape, hair texture, fringe style, or maintenance"
            meta={activeFilterCount > 0 ? `${activeFilterCount} active` : 'Optional'}
            variant="subtle"
            className="rounded-2xl overflow-hidden"
            contentClassName="p-4 sm:p-5 space-y-5"
          >
            <div className="space-y-2">
              <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--accent-deep)]">
                Face shape
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={shapeFilter === 'all'}
                  onClick={() => setShapeFilter('all')}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    shapeFilter === 'all'
                      ? 'bg-[var(--text)] text-[var(--background)]'
                      : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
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
                        : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                    }`}
                  >
                    {shape.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--accent-deep)]">
                  Hair texture
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TEXTURE_FILTERS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={textureFilter === opt.value}
                      onClick={() => setTextureFilter(opt.value)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        textureFilter === opt.value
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
                <div className="flex flex-wrap gap-1.5">
                  {MAINTENANCE_FILTERS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={maintenanceFilter === opt.value}
                      onClick={() => setMaintenanceFilter(opt.value)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        maintenanceFilter === opt.value
                          ? 'bg-[var(--text)] text-[var(--background)]'
                          : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--accent-deep)]">
                Fringe &amp; bangs
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FRINGE_FILTERS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={fringeFilter === opt.value}
                    onClick={() => setFringeFilter(opt.value)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      fringeFilter === opt.value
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

          <Disclosure
            id="hairstyles-preferences"
            title="Personalize ranking"
            subtitle="Adjust length, texture, upkeep, or styling goal across Mirelle"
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
              groups={['styleDirection', 'hairLength', 'hairTexture', 'maintenance', 'desiredAppearance']}
              heading="Personal hair preferences"
              compact
            />
          </Disclosure>
        </div>

        {/* Quiet results count + clear note on line-art illustrations */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border)] text-[13px] text-[var(--text-muted)] tabular-nums">
          <p>
            Showing {filtered.length} of {stylingPlan.hairstyles.length}{' '}
            {filtered.length === 1 ? 'hairstyle' : 'hairstyles'}
            {directionFilter !== 'all' ? ` · ${cap(directionFilter)}` : ''}
            {lengthFilter !== 'All' ? ` · ${lengthFilter}` : ''}
            {shapeFilter !== 'all' ? ` · ${FACE_SHAPE_MAP[shapeFilter].name}` : ''}
            {textureFilter !== 'any' ? ` · ${cap(textureFilter)}` : ''}
            {fringeFilter !== 'any' ? ` · ${fringeFilter === 'fringe' ? 'With fringe' : 'Open brow'}` : ''}
            {maintenanceFilter !== 'any' ? ` · ${cap(maintenanceFilter)} upkeep` : ''}
          </p>
          <div className="flex items-center gap-4">
            <span className="text-[12px] text-[var(--text-muted)] hidden sm:inline">
              Illustrated proportion guides (not stock photos)
            </span>
            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[12.5px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-2 cursor-pointer"
              >
                Reset all filters
              </button>
            )}
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="space-y-8">
            {/* Editorial spotlight row for the top/lead style */}
            {featuredEntry && (() => {
              const { item: style } = featuredEntry;
              const attrs = HAIRSTYLE_ATTRIBUTES[style.id];
              const isCaution =
                featuredEntry.matchTier === 'Less suited' ||
                featuredEntry.matchTier === 'Consider with care';
              const texturesText = attrs ? attrs.textures.map(cap).join(', ') : '';
              const directionsText = style.styleDirections.map(cap).join(', ');

              return (
                <article className="rounded-[26px] bg-[var(--surface)] p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  <div className="lg:col-span-5">
                    <button
                      type="button"
                      onClick={() => setSelectedRec(featuredEntry)}
                      className="block w-full max-w-[360px] mx-auto cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--text)] rounded-[18px]"
                      aria-label={`Inspect details for ${style.name}`}
                    >
                      <HairstyleSilhouetteVisual styleId={style.id} active />
                    </button>
                  </div>

                  <div className="lg:col-span-7 space-y-5">
                    <div className="space-y-2">
                      <p className="text-[12px] text-[var(--accent-deep)] tabular-nums">
                        {hasRealAnalysis ? 'Top-ranked match' : 'Featured silhouette'}
                        <span aria-hidden="true"> · </span>
                        {style.length}
                        <span aria-hidden="true"> · </span>
                        {attrs?.hasFringe ? 'With bangs / fringe' : 'Open brow'}
                        {hasRealAnalysis && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className={isCaution ? 'text-[var(--accent-deep)]' : 'font-semibold text-[var(--text)]'}>
                              Guide {featuredEntry.compatibilityScore}/100
                            </span>
                          </>
                        )}
                      </p>
                      <h2 className="font-serif text-[clamp(2rem,3vw,2.65rem)] leading-tight text-[var(--text)]">
                        {style.name}
                      </h2>
                      <p className="text-[15px] leading-[1.68] text-[var(--text-secondary)] max-w-[54ch]">
                        {style.summary}
                      </p>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[var(--border)] pt-4 text-[13px]">
                      <div>
                        <dt className="text-[var(--text-muted)]">Textures</dt>
                        <dd className="font-medium text-[var(--text)] mt-0.5">{texturesText}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Style direction</dt>
                        <dd className="font-medium text-[var(--text)] mt-0.5">{directionsText}</dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Maintenance</dt>
                        <dd className="font-medium text-[var(--text)] mt-0.5">
                          {attrs ? `${cap(attrs.maintenance)} upkeep` : 'Varies'}
                        </dd>
                      </div>
                    </dl>

                    <div className="space-y-2 text-[13.5px] leading-relaxed">
                      <p className="text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text)]">
                          {hasRealAnalysis ? 'Why it complements your proportions: ' : 'Proportion rationale: '}
                        </span>
                        {featuredEntry.whyItSuits}
                      </p>
                      {featuredEntry.potentialDisadvantages[0] && (
                        <p className="text-[var(--text-muted)]">
                          <span className="font-semibold text-[var(--text)]">Tradeoff: </span>
                          {featuredEntry.potentialDisadvantages[0]}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link
                        href={`/try-on?category=hairstyle&style=${style.id}`}
                        className="group btn-primary min-h-[44px] px-6 py-2.5 text-[13.5px] whitespace-nowrap"
                      >
                        Preview in Try-On
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSelectedRec(featuredEntry)}
                        className="btn-secondary bg-[var(--background)] min-h-[44px] px-5 py-2.5 text-[13.5px] cursor-pointer whitespace-nowrap"
                      >
                        Styling details
                      </button>
                    </div>
                  </div>
                </article>
              );
            })()}

            {/* Curated catalogue grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {gridEntries.map((entry) => {
                const { item: style } = entry;
                const attrs = HAIRSTYLE_ATTRIBUTES[style.id];
                const isCaution =
                  entry.matchTier === 'Less suited' || entry.matchTier === 'Consider with care';
                const texturesText = attrs ? attrs.textures.map(cap).join(', ') : '';
                const directionsText = style.styleDirections.map(cap).join(' · ');

                return (
                  <motion.article
                    layout
                    key={style.id}
                    className="group rounded-[22px] bg-[var(--surface)] p-5 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => setSelectedRec(entry)}
                        className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] rounded-[16px]"
                        aria-label={`Inspect details for ${style.name}`}
                      >
                        <HairstyleSilhouetteVisual styleId={style.id} compact />
                      </button>

                      <div className="space-y-2 px-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums">
                          <p className="text-[var(--accent-deep)]">
                            {style.length}
                            <span aria-hidden="true"> · </span>
                            {attrs?.hasFringe ? 'Fringe' : 'Open brow'}
                            <span aria-hidden="true"> · </span>
                            {entry.matchTier}
                          </p>
                          {hasRealAnalysis && (
                            <span
                              className={`font-semibold ${
                                isCaution ? 'text-[var(--accent-deep)]' : 'text-[var(--text)]'
                              }`}
                            >
                              {entry.compatibilityScore}/100
                            </span>
                          )}
                        </div>
                        <h2 className="font-serif text-[25px] leading-tight text-[var(--text)]">
                          {style.name}
                        </h2>
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {texturesText}
                          {attrs ? ` · ${cap(attrs.maintenance)} upkeep` : ''}
                          {' · '}
                          {directionsText}
                        </p>
                        <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                          {style.summary}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="border-t border-[var(--border)] pt-3.5 space-y-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        <p>
                          <span className="font-semibold text-[var(--text)]">
                            {hasRealAnalysis ? 'Why it works for you: ' : 'Why it works: '}
                          </span>
                          {entry.whyItSuits}
                        </p>
                        {entry.potentialDisadvantages[0] && (
                          <p
                            className={`flex items-start gap-1.5 text-[12.5px] ${
                              isCaution && hasRealAnalysis ? 'text-[var(--accent-deep)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {isCaution && hasRealAnalysis && (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            )}
                            <span>
                              <span className="font-medium text-[var(--text)]">Tradeoff: </span>
                              {entry.potentialDisadvantages[0]}
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedRec(entry)}
                          className="flex-1 min-h-[42px] py-2 px-3.5 rounded-full bg-[var(--background)] hover:bg-[var(--surface-strong)] text-[13px] font-medium text-[var(--text)] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Details
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          href={`/try-on?category=hairstyle&style=${style.id}`}
                          className="flex-1 min-h-[42px] py-2 px-3.5 rounded-full bg-[var(--text)] hover:bg-[var(--text)] text-[13px] font-medium text-[var(--background)] inline-flex items-center justify-center transition-colors whitespace-nowrap"
                        >
                          Try on
                        </Link>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-[24px] bg-[var(--surface)] p-12 text-center space-y-4">
            <p className="font-serif text-[28px] text-[var(--text)]">
              No cuts match that exact combination.
            </p>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Reset filters or widen texture/fringe selection to explore all 15 cuts.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="btn-primary min-h-[44px] px-6 py-2.5 text-[13.5px] cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        )}

        <div className="rounded-[24px] bg-[var(--surface)] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[15.5px] font-medium text-[var(--text)]">
              {hasRealAnalysis
                ? 'Want to try another front-facing photo?'
                : 'Unsure which face shape matches your proportions?'}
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
