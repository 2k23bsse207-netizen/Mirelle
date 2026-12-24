import type { Metadata } from 'next';
import { GuidesBrowser } from '@/components/GuidesBrowser';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import type { FaceShapeId } from '@/types/styling';

export const metadata: Metadata = {
  title: 'Face Shape Guides',
  description:
    'Explore detailed proportion guides for Oval, Round, Square, Heart, Diamond, and Oblong face shapes.',
};

interface GuidesPageProps {
  searchParams: Promise<{ shape?: string }>;
}

export default async function GuidesPage({ searchParams }: GuidesPageProps) {
  const params = await searchParams;
  const candidate = params.shape as FaceShapeId | undefined;
  const initialShape: FaceShapeId =
    candidate && candidate in FACE_SHAPE_MAP ? candidate : 'oval';

  return <GuidesBrowser key={initialShape} initialShape={initialShape} />;
}
