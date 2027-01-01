import type { Metadata } from 'next';
import { ModelStudioManager } from '@/components/admin/ModelStudioManager';
import { getCatalogBackend } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '3D Model Studio',
};

interface AdminModelsPageProps {
  searchParams: Promise<{ product?: string }>;
}

export default async function AdminModelsPage({ searchParams }: AdminModelsPageProps) {
  const params = await searchParams;
  const backend = getCatalogBackend();
  const [items, info] = await Promise.all([
    backend.models.listProductsWithModelSummary(),
    backend.getInfo(),
  ]);

  return (
    <ModelStudioManager
      initialItems={items}
      backendInfo={info}
      initialProductId={params.product ?? null}
    />
  );
}
