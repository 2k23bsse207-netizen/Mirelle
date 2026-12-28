'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { getCatalogMedia } from '@/data/catalogMedia';
import { FACE_SHAPES, FACE_SHAPE_MAP } from '@/data/faceShapes';
import { classifyFaceShape, PROTOTYPES } from '@/lib/faceGeometry';
import {
  generatePersonalizedStylingPlan,
  RECOMMENDED_SCORE_THRESHOLD,
} from '@/lib/recommendationEngine';
import { getAudienceBadgeLabel } from '@/lib/styleGrouping';
import {
  DEFAULT_STYLING_PREFERENCES,
  matchesStyleCategory,
  type FaceAnalysisResult,
  type FaceShapeId,
  type StyleCategory,
} from '@/types/styling';

const DUMMY_POINT = { x: 0.5, y: 0.5, z: 0 };

const DUMMY_ANCHORS = {
  foreheadTop: DUMMY_POINT,
  browCenter: DUMMY_POINT,
  noseBase: DUMMY_POINT,
  chin: DUMMY_POINT,
  foreheadLeft: DUMMY_POINT,
  foreheadRight: DUMMY_POINT,
  cheekLeft: DUMMY_POINT,
  cheekRight: DUMMY_POINT,
  jawLeft: DUMMY_POINT,
  jawRight: DUMMY_POINT,
  chinLeft: DUMMY_POINT,
  chinRight: DUMMY_POINT,
};

function buildPrototypeAnalysis(shapeId: FaceShapeId): FaceAnalysisResult {
  const p = PROTOTYPES[shapeId];
  const foreheadToJawRatio = Math.round((p.foreheadToCheek / p.jawToCheek) * 100) / 100;
  const maxSpan = Math.max(p.foreheadToCheek, 1, p.jawToCheek);
  const measurements = {
    faceHeightToWidthRatio: p.lengthToWidth,
    foreheadToCheekboneRatio: p.foreheadToCheek,
    jawToCheekboneRatio: p.jawToCheek,
    foreheadToJawRatio,
    chinTaperRatio: p.chinTaper,
    lowerFaceContourAngleDeg: p.lowerFaceContourAngle,
    verticalThirds: { upper: 33.3, middle: 33.3, lower: 33.4 },
    lowerToUpperRatio: 1,
    normalizedBars: {
      forehead: Math.round((p.foreheadToCheek / maxSpan) * 100),
      cheekbones: Math.round((1 / maxSpan) * 100),
      jawline: Math.round((p.jawToCheek / maxSpan) * 100),
      faceHeight: Math.round(
        Math.max(36, Math.min(100, ((p.lengthToWidth - 0.7) / 0.78) * 100))
      ),
    },
    landmarksCount: 478,
    anchors: DUMMY_ANCHORS,
  };
  const pose = {
    rollDeg: 0,
    yawAsymmetry: 0,
    status: 'centered' as const,
    note: 'Reference prototype proportions.',
  };
  const lighting = {
    meanLuma: 140,
    leftRightDiff: 4,
    status: 'optimal' as const,
    note: 'Reference prototype proportions.',
  };
  const classification = classifyFaceShape(measurements, pose, lighting);
  const faceBox = { minX: 200, minY: 150, maxX: 800, maxY: 850, width: 600, height: 700 };

  return {
    analyzedAt: 0,
    engine: 'reference-prototype',
    delegate: 'CPU',
    imageWidth: 1000,
    imageHeight: 1000,
    faceBox,
    faceResolution: {
      originalImageWidth: 1000,
      originalImageHeight: 1000,
      inferenceWidth: 1000,
      inferenceHeight: 1000,
      originalFaceBox: faceBox,
      effectiveFaceBox: faceBox,
    },
    landmarks: [],
    measurements,
    ...classification,
    lighting,
    pose,
    warnings: [],
  };
}

interface PreviewCardItem {
  id: string;
  categoryLabel: string;
  title: string;
  audienceLabel: string;
  score: number;
  why: string;
  href: string;
  ctaLabel: string;
  mediaCategory: 'hairstyle' | 'eyewear' | 'beard';
  mediaId: string;
}

const AUDIENCE_OPTIONS: readonly { id: StyleCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'women', label: 'Women' },
  { id: 'men', label: 'Men' },
] as const;

export function HomeRecommendationsShowcase() {
  const [shapeId, setShapeId] = useState<FaceShapeId>('heart');
  const [category, setCategory] = useState<StyleCategory>('all');

  const { analysis, cards } = useMemo(() => {
    const prototypeAnalysis = buildPrototypeAnalysis(shapeId);
    const plan = generatePersonalizedStylingPlan(
      prototypeAnalysis,
      DEFAULT_STYLING_PREFERENCES
    );

    const eligibleHair = plan.hairstyles.filter(
      (entry) =>
        entry.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD &&
        matchesStyleCategory(entry.item.styleCategories, category)
    );
    const eligibleEyewear = plan.eyewear.filter(
      (entry) =>
        entry.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD &&
        matchesStyleCategory(entry.item.styleCategories, category)
    );
    const eligibleBeards = plan.beards.filter(
      (entry) =>
        entry.compatibilityScore >= RECOMMENDED_SCORE_THRESHOLD &&
        matchesStyleCategory(entry.item.styleCategories, category)
    );

    const list: PreviewCardItem[] = [];

    if (eligibleHair[0]) {
      const top = eligibleHair[0];
      list.push({
        id: `h-${top.item.id}`,
        categoryLabel: 'Hairstyle',
        title: top.item.name,
        audienceLabel: getAudienceBadgeLabel(top.item.styleCategories),
        score: top.compatibilityScore,
        why: top.whyItSuits,
        href: '/hairstyles',
        ctaLabel: 'Browse hairstyles',
        mediaCategory: 'hairstyle',
        mediaId: top.item.id,
      });
    }

    if (eligibleEyewear[0]) {
      const top = eligibleEyewear[0];
      list.push({
        id: `e-${top.item.id}`,
        categoryLabel: 'Glasses',
        title: top.item.name,
        audienceLabel: getAudienceBadgeLabel(top.item.styleCategories),
        score: top.compatibilityScore,
        why: top.whyItSuits,
        href: '/glasses?tab=eyewear',
        ctaLabel: 'Browse glasses',
        mediaCategory: 'eyewear',
        mediaId: top.item.id,
      });
    }

    if (eligibleBeards[0]) {
      const top = eligibleBeards[0];
      list.push({
        id: `b-${top.item.id}`,
        categoryLabel: 'Beard & Grooming',
        title: top.item.name,
        audienceLabel: getAudienceBadgeLabel(top.item.styleCategories),
        score: top.compatibilityScore,
        why: top.whyItSuits,
        href: '/glasses?tab=beards',
        ctaLabel: 'Browse grooming',
        mediaCategory: 'beard',
        mediaId: top.item.id,
      });
    } else if (eligibleHair[1]) {
      // Keep the 3-card editorial grid balanced when Women filter omits beard items.
      const alt = eligibleHair[1];
      list.push({
        id: `h2-${alt.item.id}`,
        categoryLabel: 'Alternative Hairstyle',
        title: alt.item.name,
        audienceLabel: getAudienceBadgeLabel(alt.item.styleCategories),
        score: alt.compatibilityScore,
        why: alt.whyItSuits,
        href: '/hairstyles',
        ctaLabel: 'Browse hairstyles',
        mediaCategory: 'hairstyle',
        mediaId: alt.item.id,
      });
    }

    return { analysis: prototypeAnalysis, cards: list };
  }, [shapeId, category]);

  const shape = FACE_SHAPE_MAP[shapeId];

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2.5 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
            Personalized Recommendations
          </p>
          <h2 className="font-serif text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.08] text-[var(--text)]">
            Why this style suits you.
          </h2>
        </div>

        <p className="text-[14px] leading-[1.6] text-[var(--text-secondary)] max-w-[38ch]">
          Every suggestion is scored directly from facial ratios by Mirelle’s recommendation engine. Explore example proportions below.
        </p>
      </div>

      {/* Controls: Face shape selector + optional Men / Women / All toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[var(--border)]">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Select example face shape proportions"
        >
          {FACE_SHAPES.map((item) => {
            const active = item.id === shapeId;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                data-rec-shape={item.id}
                onClick={() => setShapeId(item.id)}
                className={`min-h-[40px] rounded-full px-4 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text)] border border-[var(--border)]'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>

        <div
          className="inline-flex self-start md:self-auto items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
          role="group"
          aria-label="Filter example styles by category"
        >
          {AUDIENCE_OPTIONS.map((option) => {
            const active = category === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                data-rec-category={option.id}
                onClick={() => setCategory(option.id)}
                className={`min-h-[36px] rounded-full px-3.5 text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Honest Reference Label + Prototype Ratios */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px] text-[var(--text-muted)]">
        <p>
          Showing reference guide for{' '}
          <strong className="font-medium text-[var(--text)]">{shape.name}</strong>{' '}
          example proportions (not a personal scan).
        </p>
        <p className="tabular-nums">
          H÷W {analysis.measurements.faceHeightToWidthRatio}
          <span aria-hidden="true" className="mx-2">·</span>
          FH÷CB {analysis.measurements.foreheadToCheekboneRatio}
          <span aria-hidden="true" className="mx-2">·</span>
          JW÷CB {analysis.measurements.jawToCheekboneRatio}
        </p>
      </div>

      {/* 3-Card Real Engine Output */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 items-stretch">
        {cards.map((card) => {
          const media = getCatalogMedia(card.mediaCategory, card.mediaId);
          return (
            <article
              key={card.id}
              className="flex flex-col overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-card)]"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--surface-strong)]">
                {media && (
                  <CatalogPhoto
                    media={media}
                    className="h-full w-full"
                  />
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-3 text-[11.5px]">
                    <span className="font-medium uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                      {card.categoryLabel}
                      <span aria-hidden="true" className="mx-1.5 text-[var(--text-muted)]">·</span>
                      <span className="normal-case tracking-normal text-[var(--text-muted)]">
                        {card.audienceLabel}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--text)] shrink-0">
                      {card.score}/100
                    </span>
                  </div>

                  <h3 className="font-serif text-[22px] leading-snug text-[var(--text)]">
                    {card.title}
                  </h3>

                  <p className="text-[13.5px] leading-[1.6] text-[var(--text-secondary)]">
                    {card.why}
                  </p>
                </div>

                <Link
                  href={card.href}
                  className="group inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-[var(--text)] hover:text-[var(--accent-deep)] transition-colors whitespace-nowrap pt-2 border-t border-[var(--border)]"
                >
                  {card.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
