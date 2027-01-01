import type { Metadata } from 'next';
import { AdminSectionPlaceholder } from '@/components/admin/AdminSectionPlaceholder';
import { HAIRSTYLE_RECOMMENDATIONS } from '@/data/recommendations';

export const metadata: Metadata = { title: 'Hairstyle Catalogue' };

export default function AdminHairstylesPage() {
  return (
    <AdminSectionPlaceholder
      eyebrow="Catalogue"
      title="Hairstyle Catalogue"
      description="Manage haircut silhouettes, length categories, texture tags, styling rationale, and curated studio photography."
      currentCountLabel={`${HAIRSTYLE_RECOMMENDATIONS.length} static styles indexed`}
      plannedItems={[
        'Create and edit hairstyle entries with length and texture tags',
        'Configure fringe, parting, and volume guidance copy',
        'Map hairstyles to Men, Women, or Unisex styling filters',
        'Link curated portrait imagery from the Media Library',
      ]}
    />
  );
}
