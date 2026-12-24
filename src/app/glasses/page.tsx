import type { Metadata } from 'next';
import { GlassesBrowser } from '@/components/GlassesBrowser';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import type { FaceShapeId } from '@/types/styling';

export const metadata: Metadata = {
  title: 'Glasses & Beard Recommendations',
  description:
    'Discover 12 inclusive optical frame silhouettes with reference fit measurements and tailored beard styles matched to facial geometry.',
};

interface GlassesPageProps {
  searchParams: Promise<{ shape?: string; tab?: string }>;
}

export default async function GlassesPage({ searchParams }: GlassesPageProps) {
  const params = await searchParams;
  const candidate = params.shape as FaceShapeId | undefined;
  const initialShape: FaceShapeId | 'all' =
    candidate && candidate in FACE_SHAPE_MAP ? candidate : 'all';
  const initialTab: 'eyewear' | 'beards' =
    params.tab === 'beards' ? 'beards' : 'eyewear';

  return (
    <GlassesBrowser
      key={`${initialTab}-${initialShape}`}
      initialShape={initialShape}
      initialTab={initialTab}
    />
  );
}
