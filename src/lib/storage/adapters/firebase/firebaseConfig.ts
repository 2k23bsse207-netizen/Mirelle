/**
 * Dormant Firebase configuration reader.
 * Does NOT initialize firebase-admin or open any network connections.
 */
export interface FirebaseEnvConfig {
  projectId: string | null;
  storageBucket: string | null;
  databaseId: string;
  maxGlbBytes: number;
  maxImageBytes: number;
  isConfigured: boolean;
}

export function readFirebaseEnvConfig(): FirebaseEnvConfig {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || null;
  const storageBucket = process.env.FIREBASE_STORAGE_BUCKET?.trim() || null;
  const databaseId = process.env.FIRESTORE_DATABASE_ID?.trim() || '(default)';
  const maxGlbMb = Number(process.env.FIREBASE_MAX_GLB_MB || '25');
  const maxImageMb = Number(process.env.FIREBASE_MAX_IMAGE_MB || '8');

  return {
    projectId,
    storageBucket,
    databaseId,
    maxGlbBytes: (Number.isFinite(maxGlbMb) && maxGlbMb > 0 ? maxGlbMb : 25) * 1024 * 1024,
    maxImageBytes: (Number.isFinite(maxImageMb) && maxImageMb > 0 ? maxImageMb : 8) * 1024 * 1024,
    isConfigured: Boolean(projectId && storageBucket),
  };
}

/**
 * Planned Firestore collection paths and Firebase Storage object key layout
 * for Phase 2b migration (kept centralized so the local adapter and future
 * Firebase adapter share the same record IDs and hierarchy).
 */
export const FIREBASE_COLLECTION_PATHS = {
  products: 'eyewearProducts',
  models: 'eyewearModels3d',
  media: 'mediaAssets',
  config: 'systemConfig',
  backups: 'catalogBackups',
} as const;

export const FIREBASE_STORAGE_PREFIXES = {
  productImages: 'eyewear/images',
  modelGlbVersions: 'eyewear/models',
} as const;
