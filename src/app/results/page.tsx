import type { Metadata } from 'next';
import { ResultsDossier } from '@/components/ResultsDossier';

export const metadata: Metadata = {
  title: 'Facial Proportion Brief',
  description:
    'Review your measured facial proportions, landmark overlay, explainable face shape fit, and matched styling starting points.',
};

export default function ResultsPage() {
  return <ResultsDossier />;
}
