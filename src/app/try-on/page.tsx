import type { Metadata } from 'next';
import { TryOnStudio } from '@/components/TryOnStudio';
import { findTryOnPreset } from '@/data/tryOnPresets';
import type { TryOnCategory } from '@/types/styling';

export const metadata: Metadata = {
  title: 'Virtual Try-On Studio',
  description:
    'Preview hairstyles, optical frames, and beard contours on your own portrait with identity-preserving edits connected to your Mirelle proportion brief.',
};

interface TryOnPageProps {
  searchParams: Promise<{ category?: string; style?: string }>;
}

const VALID_CATEGORIES = new Set<TryOnCategory>(['hairstyle', 'eyewear', 'beard']);

export default async function TryOnPage({ searchParams }: TryOnPageProps) {
  const params = await searchParams;
  const rawCategory = params.category?.toLowerCase();
  const initialCategory: TryOnCategory =
    rawCategory && VALID_CATEGORIES.has(rawCategory as TryOnCategory)
      ? (rawCategory as TryOnCategory)
      : 'hairstyle';

  const rawStyle = params.style?.trim();
  const initialStyleId =
    rawStyle && findTryOnPreset(initialCategory, rawStyle) ? rawStyle : undefined;

  return (
    <TryOnStudio
      initialCategory={initialCategory}
      initialStyleId={initialStyleId}
    />
  );
}
