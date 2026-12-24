'use client';

import { AlertTriangle, ArrowRight, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { Disclosure } from '@/components/Disclosure';
import {
  BeardStageVisual,
  EyewearStageVisual,
  HairstyleSilhouetteVisual,
} from '@/components/InteractiveVisuals';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import {
  BEARD_ATTRIBUTES,
  EYEWEAR_ATTRIBUTES,
  HAIRSTYLE_ATTRIBUTES,
} from '@/data/recommendations';
import type {
  BeardRecommendation,
  EyewearRecommendation,
  HairstyleRecommendation,
  ScoredRecommendation,
} from '@/types/styling';

export type AnyScoredRecommendation =
  | (ScoredRecommendation<HairstyleRecommendation> & { category: 'hairstyle' })
  | (ScoredRecommendation<EyewearRecommendation> & { category: 'eyewear' })
  | (ScoredRecommendation<BeardRecommendation> & { category: 'beard' });

interface RecommendationDetailDrawerProps {
  recommendation: AnyScoredRecommendation | null;
  hasRealAnalysis: boolean;
  onClose: () => void;
}

export function RecommendationDetailDrawer({
  recommendation,
  hasRealAnalysis,
  onClose,
}: RecommendationDetailDrawerProps) {
  useEffect(() => {
    if (!recommendation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [recommendation, onClose]);

  if (!recommendation) return null;

  const title = recommendation.item.name;
  const bestForText = recommendation.item.bestFor
    .map((id) => FACE_SHAPE_MAP[id].name)
    .join(', ');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rec-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close recommendation details"
        onClick={onClose}
        className="absolute inset-0 bg-[#242522]/45 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Panel */}
      <div className="relative z-10 w-full max-w-[540px] h-full bg-[#FAF9F6] text-[#242522] shadow-2xl overflow-y-auto flex flex-col">
        {/* Sticky header */}
        <div className="sticky top-0 z-20 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#EAE5DC] px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7A6142]">
              {recommendation.category === 'hairstyle'
                ? 'Hairstyle Recommendation'
                : recommendation.category === 'eyewear'
                  ? 'Eyewear Recommendation'
                  : 'Beard & Grooming'}
            </p>
            <h2
              id="rec-drawer-title"
              className="font-serif text-[26px] leading-tight text-[#242522] truncate"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="w-10 h-10 shrink-0 rounded-full bg-[#F3F0EA] hover:bg-[#EAE5DC] flex items-center justify-center text-[#242522] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Visual stage */}
          {recommendation.category === 'hairstyle' && (
            <div className="max-w-[320px] mx-auto">
              <HairstyleSilhouetteVisual styleId={recommendation.item.id} active />
            </div>
          )}
          {recommendation.category === 'eyewear' && (
            <EyewearStageVisual
              shape={(recommendation.item as EyewearRecommendation).shape}
              label={recommendation.item.name}
            />
          )}
          {recommendation.category === 'beard' && (
            <BeardStageVisual
              beardId={recommendation.item.id}
              label={recommendation.item.name}
            />
          )}

          {/* Compatibility readout */}
          <div className="rounded-2xl bg-[#242522] text-[#FAF9F6] p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[#E4CFAF]">
                {hasRealAnalysis ? 'Heuristic Fit Guide' : 'Reference Preview'}
              </p>
              <p className="font-serif text-[24px] leading-none">
                {recommendation.matchTier}
              </p>
              <p className="text-[11.5px] text-[#FAF9F6]/70">
                Rule-based proportion guide — not a probability or physical-fit guarantee.
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-serif text-[40px] leading-none text-[#E4CFAF] tabular-nums">
                {hasRealAnalysis ? recommendation.compatibilityScore : '—'}
              </p>
              <p className="text-[11px] text-[#FAF9F6]/62 mt-1">
                {hasRealAnalysis ? 'out of 100' : 'no photo yet'}
              </p>
            </div>
          </div>

          {/* Why it suits */}
          <div className="space-y-2">
            <h3 className="font-serif text-[22px] text-[#242522]">
              Why it suits {hasRealAnalysis ? 'your proportions' : 'balanced silhouettes'}
            </h3>
            <p className="text-[14.5px] leading-relaxed text-[#565752]">
              {recommendation.whyItSuits}
            </p>
            <p className="text-[12.5px] text-[#7A6142]">
              Traditional silhouette fit: {bestForText}
            </p>
          </div>

          {/* Expected visual effect */}
          <div className="space-y-1.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#7A6142]">
              Visual effect
            </h3>
            <p className="text-[14px] leading-relaxed text-[#565752]">
              {recommendation.expectedEffect}
            </p>
          </div>

          {/* Progressive disclosure for detailed specs, measurements & cautions */}
          <div className="space-y-3">
            <Disclosure
              title="Exact measurements & scoring signals"
              subtitle="Which facial ratios shaped this heuristic fit guide"
              variant="subtle"
              className="rounded-2xl overflow-hidden"
            >
              <ul className="space-y-2.5 text-[13px]">
                {recommendation.influencedBy.map((inf, idx) => (
                  <li key={`${inf.metric}-${idx}`} className="flex items-start gap-2.5">
                    {inf.impact === 'positive' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#7A6142] shrink-0 mt-0.5" />
                    ) : inf.impact === 'caution' ? (
                      <AlertTriangle className="w-4 h-4 text-[#9A5B2A] shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-[#6C6D67] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <p className="font-medium text-[#242522]">
                        {inf.metric}{' '}
                        <span className="font-normal text-[#7A6142] tabular-nums">
                          ({inf.value})
                        </span>
                      </p>
                      <p className="text-[#565752] leading-snug">{inf.note}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Disclosure>

            <Disclosure
              title={
                recommendation.category === 'hairstyle'
                  ? 'Salon & styling specifications'
                  : recommendation.category === 'eyewear'
                    ? 'Frame fit specifications'
                    : 'Trim & coverage specifications'
              }
              subtitle="Detailed practical guidance for your stylist, optician, or barber"
              variant="light"
              className="rounded-2xl overflow-hidden"
            >
              <div className="space-y-4">
                {recommendation.category === 'hairstyle' && (() => {
                  const attrs = HAIRSTYLE_ATTRIBUTES[recommendation.item.id];
                  const hairItem = recommendation.item as HairstyleRecommendation;
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Fringe</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.fringeGuidance}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Parting</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.partingGuidance}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Volume</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.volumeGuidance}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Care &amp; Texture</p>
                        <p className="text-[#242522] leading-relaxed capitalize">
                          {attrs.maintenance} upkeep · {attrs.textures.join(', ')}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1 sm:col-span-2">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Style Directions</p>
                        <p className="text-[#242522] leading-relaxed capitalize">
                          {hairItem.styleDirections.join(' · ')}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {recommendation.category === 'eyewear' && (() => {
                  const attrs = EYEWEAR_ATTRIBUTES[recommendation.item.id];
                  const frameItem = recommendation.item as EyewearRecommendation;
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Frame Width</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.fit.frameWidth}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Lens Dimensions</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.fit.lensDimensions}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Bridge Fit</p>
                        <p className="text-[#242522] leading-relaxed">{frameItem.bridgeFit}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Temple Length</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.fit.templeLength}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Rim Thickness</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.fit.rimThickness}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Visual Weight</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.fit.visualWeight}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1 sm:col-span-2">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Best Proportions &amp; Directions</p>
                        <p className="text-[#242522] leading-relaxed">
                          {attrs.fit.bestProportions}{' '}
                          <span className="text-[#7A6142] capitalize">
                            ({frameItem.styleDirections.join(' · ')})
                          </span>
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#FAF9F6] border border-[#E5DFD5] p-4 space-y-1 sm:col-span-2">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Aesthetic compatibility vs. physical fit</p>
                        <p className="text-[#565752] leading-relaxed">{attrs.fit.physicalFitNote}</p>
                      </div>
                    </div>
                  );
                })()}

                {recommendation.category === 'beard' && (() => {
                  const attrs = BEARD_ATTRIBUTES[recommendation.item.id];
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Length Range</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.lengthMm} · {attrs.maintenance} upkeep</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Jawline Enhancement</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.jawEnhancement}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Chin Coverage</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.chinCoverage}</p>
                      </div>
                      <div className="rounded-xl bg-[#F3F0EA] p-4 space-y-1">
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#7A6142] font-semibold">Cheek Coverage</p>
                        <p className="text-[#242522] leading-relaxed">{attrs.cheekCoverage}</p>
                      </div>
                    </div>
                  );
                })()}

                {recommendation.preferenceFitNotes.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A6142]">
                      Preference alignment
                    </h3>
                    <ul className="space-y-1 text-[13px] text-[#242522]">
                      {recommendation.preferenceFitNotes.map((note) => (
                        <li key={note}>· {note}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Disclosure>

            <Disclosure
              title="Things to keep in mind"
              subtitle="Trade-offs and cautions before committing"
              variant="light"
              className="rounded-2xl overflow-hidden"
            >
              <ul className="space-y-1.5 text-[13px] leading-relaxed text-[#565752]">
                {recommendation.potentialDisadvantages.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </Disclosure>
          </div>

          {/* Footer actions */}
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href={`/try-on?category=${recommendation.category}&style=${recommendation.item.id}`}
              onClick={onClose}
              className="group btn-primary px-6 py-3 text-[13.5px] whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              Preview in Try-On Studio
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              href={
                recommendation.category === 'hairstyle'
                  ? '/hairstyles'
                  : recommendation.category === 'eyewear'
                    ? '/glasses?tab=eyewear'
                    : '/glasses?tab=beards'
              }
              onClick={onClose}
              className="btn-secondary px-5 py-3 text-[13.5px] whitespace-nowrap"
            >
              Open{' '}
              {recommendation.category === 'hairstyle'
                ? 'hairstyles'
                : recommendation.category === 'eyewear'
                  ? 'eyewear'
                  : 'grooming'}{' '}
              catalog
            </Link>
            {!hasRealAnalysis && (
              <Link
                href="/detector"
                onClick={onClose}
                className="btn-secondary px-5 py-3 text-[13.5px] whitespace-nowrap"
              >
                Analyze a photo
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
