import { RECOMMENDED_SCORE_THRESHOLD } from '@/lib/recommendationEngine';
import type { ScoredRecommendation, StyleAudience } from '@/types/styling';

export type AudienceGroupKey = 'men' | 'women' | 'unisex';

export interface AudienceGroup<T> {
  key: AudienceGroupKey;
  label: string;
  description: string;
  items: T[];
}

export function getAudienceGroupKey(categories: StyleAudience[]): AudienceGroupKey {
  const hasMen = categories.includes('men');
  const hasWomen = categories.includes('women');
  if (hasMen && hasWomen) return 'unisex';
  if (hasMen) return 'men';
  return 'women';
}

export function getAudienceBadgeLabel(categories: StyleAudience[]): string {
  const key = getAudienceGroupKey(categories);
  if (key === 'unisex') return 'Unisex';
  return key === 'men' ? 'Men' : 'Women';
}

export function groupByAudience<T extends { item: { styleCategories: StyleAudience[] } }>(
  entries: T[]
): AudienceGroup<T>[] {
  const men: T[] = [];
  const women: T[] = [];
  const unisex: T[] = [];

  for (const entry of entries) {
    const key = getAudienceGroupKey(entry.item.styleCategories);
    if (key === 'men') men.push(entry);
    else if (key === 'women') women.push(entry);
    else unisex.push(entry);
  }

  const groups: AudienceGroup<T>[] = [
    {
      key: 'men',
      label: 'Men',
      description: 'Styles tagged for men',
      items: men,
    },
    {
      key: 'women',
      label: 'Women',
      description: 'Styles tagged for women',
      items: women,
    },
    {
      key: 'unisex',
      label: 'Unisex',
      description: 'Shared styles tagged for both men and women',
      items: unisex,
    },
  ];

  return groups.filter((group) => group.items.length > 0);
}

export function splitRecommendedAndExplore<
  T,
  C extends 'hairstyle' | 'eyewear' | 'beard',
>(
  entries: ScoredRecommendation<T, C>[],
  threshold = RECOMMENDED_SCORE_THRESHOLD
): {
  recommended: ScoredRecommendation<T, C>[];
  exploreMore: ScoredRecommendation<T, C>[];
} {
  const recommended: ScoredRecommendation<T, C>[] = [];
  const exploreMore: ScoredRecommendation<T, C>[] = [];

  for (const entry of entries) {
    if (entry.compatibilityScore >= threshold) {
      recommended.push(entry);
    } else {
      exploreMore.push(entry);
    }
  }

  return { recommended, exploreMore };
}
