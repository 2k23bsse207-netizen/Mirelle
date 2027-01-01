import type { Metadata } from 'next';
import { AdminSectionPlaceholder } from '@/components/admin/AdminSectionPlaceholder';
import { getAdminAuthConfigStatus } from '@/lib/admin/auth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Settings' };

export default function AdminSettingsPage() {
  const status = getAdminAuthConfigStatus();
  const sourceLabel =
    status.source === 'env'
      ? 'Configured via environment variables'
      : status.source === 'claimed'
        ? 'Active preview session credential'
        : 'Not yet configured';

  return (
    <AdminSectionPlaceholder
      eyebrow="Configuration"
      title="Settings"
      description="Manage administrator access preferences, database connectivity, asset storage configuration, and studio environment defaults."
      currentCountLabel={`Auth source: ${sourceLabel}`}
      plannedItems={[
        'Configure persistent database and media storage connections',
        'Manage administrator credentials and session lifetime',
        'Control private preview and virtual try-on feature flags',
        'View environment readiness checks (read-only)',
      ]}
    />
  );
}
