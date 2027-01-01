import {
  BEARD_RECOMMENDATIONS,
  HAIRSTYLE_RECOMMENDATIONS,
} from '@/data/recommendations';
import { FACE_SHAPES } from '@/data/faceShapes';
import { getCatalogBackend, type CatalogBackendInfo } from '@/lib/storage';

export interface AdminOverviewSnapshot {
  backend: CatalogBackendInfo;
  metrics: {
    totalGlasses: number;
    publishedGlasses: number;
    draftGlasses: number;
    approvedModels3d: number;
    pendingModels3d: number;
    totalHairstyles: number;
  };
  catalogueBreakdown: {
    eyewearCount: number;
    hairstylesCount: number;
    groomingCount: number;
    faceShapesCount: number;
  };
  recentProducts: Array<{
    id: string;
    name: string;
    shape: string;
    status: string;
    updatedAt: string;
  }>;
  recentModels: Array<{
    id: string;
    productId: string;
    productName: string;
    versionLabel: string;
    status: string;
    isActivePublic: boolean;
    updatedAt: string;
  }>;
}

export async function getAdminOverviewSnapshot(): Promise<AdminOverviewSnapshot> {
  const backend = getCatalogBackend();
  const [info, products, models] = await Promise.all([
    backend.getInfo(),
    backend.products.listProducts(),
    backend.models.listAllVersions(),
  ]);

  const productNameById = new Map(products.map((p) => [p.id, p.name]));
  const publishedGlasses = products.filter((p) => p.publicationStatus === 'published').length;
  const draftGlasses = products.filter((p) => p.publicationStatus === 'draft').length;
  const approvedModels3d = models.filter((m) => m.status === 'approved' && m.isActivePublic).length;
  const pendingModels3d = models.filter((m) => m.status === 'in_review').length;

  const recentProducts = [...products]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      name: p.name,
      shape: p.shape,
      status: p.publicationStatus,
      updatedAt: p.updatedAt,
    }));

  const recentModels = models.slice(0, 5).map((m) => ({
    id: m.id,
    productId: m.productId,
    productName: productNameById.get(m.productId) ?? m.productId,
    versionLabel: m.versionLabel,
    status: m.status,
    isActivePublic: m.isActivePublic,
    updatedAt: m.updatedAt,
  }));

  return {
    backend: info,
    metrics: {
      totalGlasses: products.length,
      publishedGlasses,
      draftGlasses,
      approvedModels3d,
      pendingModels3d,
      totalHairstyles: HAIRSTYLE_RECOMMENDATIONS.length,
    },
    catalogueBreakdown: {
      eyewearCount: products.length,
      hairstylesCount: HAIRSTYLE_RECOMMENDATIONS.length,
      groomingCount: BEARD_RECOMMENDATIONS.length,
      faceShapesCount: FACE_SHAPES.length,
    },
    recentProducts,
    recentModels,
  };
}
