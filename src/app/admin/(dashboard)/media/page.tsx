import type { Metadata } from 'next';
import { AdminSectionPlaceholder } from '@/components/admin/AdminSectionPlaceholder';

export const metadata: Metadata = { title: 'Media Library' };

export default function AdminMediaPage() {
  return (
    <AdminSectionPlaceholder
      eyebrow="Assets"
      title="Media Library"
      description="Centralized archive for studio portraits, eyewear photography, editorial visuals, and reusable image metadata."
      plannedItems={[
        'Browse and filter studio portraits by framing and aspect ratio',
        'Upload new editorial and catalogue photography',
        'Manage alt text, focal points, and attribution notes',
        'Track which catalogue entries reference each asset',
      ]}
    />
  );
}
