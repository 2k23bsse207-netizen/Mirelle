import type { Metadata } from 'next';
import { HairstylesBrowser } from '@/components/HairstylesBrowser';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import type { FaceShapeId } from '@/types/styling';

export const metadata: Metadata = {
  title: 'Hairstyle Recommendations',
  description:
    'Browse 15 inclusive haircuts filtered by style direction, face shape, hair length, texture, and upkeep with clear proportion rationale.',
};

interface HairstylesPageProps {
  searchParams: Promise<{ shape?: string }>;
}

export default async function HairstylesPage({ searchParams }: HairstylesPageProps) {
  const params = await searchParams;
  const candidate = params.shape as FaceShapeId | undefined;
  const initialShape: FaceShapeId | 'all' =
    candidate && candidate in FACE_SHAPE_MAP ? candidate : 'all';

  return <HairstylesBrowser key={initialShape} initialShape={initialShape} />;
}
