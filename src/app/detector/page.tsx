import type { Metadata } from 'next';
import { DetectorStudio } from '@/components/DetectorStudio';

export const metadata: Metadata = {
  title: 'Face Shape Detector Studio',
  description:
    'Upload a clear front-facing portrait or use your live camera privately inside your browser. Zero server uploads.',
};

export default function DetectorPage() {
  return <DetectorStudio />;
}
