import { FirebaseCatalogBackendAdapter } from './adapters/firebase/firebaseAdapter';
import type { CatalogBackendAdapter, CatalogBackendInfo } from './adapters/interfaces';
import { LocalCatalogBackendAdapter } from './adapters/local/localAdapter';
import type { StorageBackendKind } from './types';

export type { CatalogBackendAdapter, CatalogBackendInfo };
export * from './types';
export { ValidationError } from './validation';

const globalStorageState = globalThis as typeof globalThis & {
  __mirelleLocalAdapter?: LocalCatalogBackendAdapter;
  __mirelleFirebaseAdapter?: FirebaseCatalogBackendAdapter;
};

export function resolveConfiguredBackendKind(): StorageBackendKind {
  const raw = process.env.DATA_BACKEND?.trim().toLowerCase();
  if (raw === 'firebase') return 'firebase';
  return 'local';
}

/**
 * Centralized catalog backend factory.
 * Defaults to the local JSON + filesystem adapter until Firebase is explicitly activated.
 */
export function getCatalogBackend(): CatalogBackendAdapter {
  const kind = resolveConfiguredBackendKind();
  if (kind === 'firebase') {
    if (!globalStorageState.__mirelleFirebaseAdapter) {
      globalStorageState.__mirelleFirebaseAdapter = new FirebaseCatalogBackendAdapter();
    }
    return globalStorageState.__mirelleFirebaseAdapter;
  }

  if (!globalStorageState.__mirelleLocalAdapter) {
    globalStorageState.__mirelleLocalAdapter = new LocalCatalogBackendAdapter();
  }
  return globalStorageState.__mirelleLocalAdapter;
}

export async function getActiveBackendInfo(): Promise<CatalogBackendInfo> {
  return getCatalogBackend().getInfo();
}
