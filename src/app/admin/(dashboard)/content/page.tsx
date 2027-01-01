import type { Metadata } from 'next';
import { AdminSectionPlaceholder } from '@/components/admin/AdminSectionPlaceholder';

export const metadata: Metadata = { title: 'Website Content' };

export default function AdminContentPage() {
  return (
    <AdminSectionPlaceholder
      eyebrow="Editorial"
      title="Website Content"
      description="Update public homepage copy, face-shape educational guides, FAQs, and featured showcase selections."
      plannedItems={[
        'Edit hero headings, featured portraits, and section copy',
        'Manage educational text across the six face-shape guides',
        'Choose default showcase shapes and featured style cards',
        'Preview editorial copy updates before publishing',
      ]}
    />
  );
}
