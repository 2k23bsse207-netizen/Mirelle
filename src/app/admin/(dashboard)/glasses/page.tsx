import type { Metadata } from 'next';
import {
  GlassesCatalogueManager,
  type AdminEyewearListItem,
} from '@/components/admin/GlassesCatalogueManager';
import { getCatalogBackend } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Glasses Catalogue',
};

export default async function AdminGlassesPage() {
  const backend = getCatalogBackend();
  const [products, models, info, backups] = await Promise.all([
    backend.products.listProducts(),
    backend.models.listAllVersions(),
    backend.getInfo(),
    backend.backups.listBackups(),
  ]);

  const modelCount = new Map<string, number>();
  const approvedSet = new Set<string>();
  for (const m of models) {
    modelCount.set(m.productId, (modelCount.get(m.productId) ?? 0) + 1);
    if (m.status === 'approved' && m.isActivePublic) {
      approvedSet.add(m.productId);
    }
  }

  const enriched: AdminEyewearListItem[] = products.map((product) => ({
    ...product,
    modelCount: modelCount.get(product.id) ?? 0,
    hasApprovedModel: Boolean(product.approvedModelVersionId && approvedSet.has(product.id)),
  }));

  return (
    <GlassesCatalogueManager
      initialProducts={enriched}
      backendInfo={info}
      initialBackups={backups}
    />
  );
}
