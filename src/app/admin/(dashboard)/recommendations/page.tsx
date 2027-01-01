import type { Metadata } from 'next';
import { AdminSectionPlaceholder } from '@/components/admin/AdminSectionPlaceholder';
import { FACE_SHAPES } from '@/data/faceShapes';

export const metadata: Metadata = { title: 'Recommendations' };

export default function AdminRecommendationsPage() {
  return (
    <AdminSectionPlaceholder
      eyebrow="Styling Engine"
      title="Recommendations"
      description="Review and govern how eyewear, hairstyles, and grooming entries pair with Mirelle’s six face-shape profiles."
      currentCountLabel={`${FACE_SHAPES.length} face shape profiles active`}
      plannedItems={[
        'Inspect current face-shape pairing rules without changing algorithms',
        'Preview recommendation coverage across all six shapes',
        'Edit plain-language rationale and caution guidance notes',
        'Audit Men, Women, and All filter balance per shape',
      ]}
    />
  );
}
