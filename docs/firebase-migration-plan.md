# Mirelle — Firebase Migration Plan

This document describes how to transition Mirelle's active local persistence layer (`.mirelle-data/`) to **Firebase Firestore** and **Firebase Storage** when you are ready to connect a real Firebase project.

Currently, `DATA_BACKEND=local` is active. Zero Firebase credentials, SDK initialization, or billing resources are used at runtime.

---

## 1. Architecture Readiness

All admin API routes and public catalogue loaders talk exclusively to the adapter interfaces in `src/lib/storage/adapters/interfaces.ts`:

- `ProductDatabaseAdapter`
- `ProductVariantAdapter`
- `ModelVersionAdapter`
- `MediaStorageAdapter`
- `PublishingAdapter`
- `BackupAdapter`

Switching providers later requires completing `src/lib/storage/adapters/firebase/firebaseAdapter.ts` and setting `DATA_BACKEND=firebase` — no UI rewrites required.

---

## 2. Prerequisites (User-Owned Firebase Project)

1. Create or select a Firebase project owned by your organisation.
2. Enable **Cloud Firestore** in your preferred region.
3. Enable **Firebase Storage** (requires the Blaze plan; US regions `us-central1`, `us-west1`, or `us-east1` include the free tier quota).
4. Configure **Application Default Credentials (ADC)** on the server runtime with minimal IAM roles (Firestore read/write + Storage object admin for the configured bucket). Do **not** commit service-account JSON private keys into Git or expose credentials to browser code.
5. Set environment variables on the server:
   - `DATA_BACKEND=firebase`
   - `FIREBASE_PROJECT_ID=<your-project-id>`
   - `FIREBASE_STORAGE_BUCKET=<your-bucket-name>`
   - `FIRESTORE_DATABASE_ID=(default)` (or your named database ID)
   - `FIREBASE_MAX_GLB_MB=25`
   - `FIREBASE_MAX_IMAGE_MB=8`
6. Install `firebase-admin` on the server only when activating the adapter.

---

## 3. Data Mapping (Local → Firebase)

### Firestore Collections

| Local File | Firestore Collection | Document ID | Notes |
| --- | --- | --- | --- |
| `.mirelle-data/db/products.json` | `eyewearProducts` | `product.id` | Stores product specs, variants, publication status, `approvedModelVersionId`, image references (no binary blobs). |
| `.mirelle-data/db/models.json` | `eyewearModels3d` | `model.id` | Stores immutable 3D model version history, `storageKey`, `sha256`, `sizeBytes`, `fittingConfig`, `materialConfig`, `status`, and `isActivePublic`. |
| `.mirelle-data/db/media.json` | `mediaAssets` | `media.id` | Stores content type, size, checksum, `storageKey`, and original sanitized filename. |
| `.mirelle-data/db/config.json` | `systemConfig` | `catalog` | Schema version and metadata timestamps. |
| `.mirelle-data/backups/*.json` | `catalogBackups` | `backup.id` | Optional snapshot metadata for rollback auditing. |

### Firebase Storage Paths

| Local File | Firebase Storage Prefix | Access Model |
| --- | --- | --- |
| `.mirelle-data/uploads/images/*` | `eyewear/images/<mediaId>.<ext>` | Uploaded & mutated server-side via Admin SDK; served to public only if linked to a `published` product. |
| `.mirelle-data/uploads/models/*` | `eyewear/models/<mediaId>.glb` | Immutable versioned objects; served to public only if `status === 'approved' && isActivePublic === true` for a `published` product. |

---

## 4. Migration Execution Steps

1. **Freeze admin writes** temporarily and trigger a fresh backup from `/admin/glasses` → **Backups**.
2. **Dry-run validation**: Run a one-time migration script (server-side, authenticated via ADC) that reads:
   - `.mirelle-data/db/{products,models,media,config}.json`
   - `.mirelle-data/uploads/{images,models}/*`
   Validate every record against `src/lib/storage/validation.ts` and verify every `storageKey` exists with matching SHA-256 checksum.
3. **Upload binary assets first**:
   - Stream each image to `eyewear/images/...` and each GLB to `eyewear/models/...`.
   - Record custom metadata (`sha256`, `mediaId`, `kind`) on each Storage object.
   - Do **not** delete or overwrite existing local files.
4. **Import Firestore documents**:
   - Write `mediaAssets`, then `eyewearModels3d`, then `eyewearProducts`, then `systemConfig`.
   - Preserve exact product IDs (including all 12 baseline IDs), variant IDs, version labels, approval statuses, and `approvedModelVersionId`.
   - Do **not** rewrite `isActivePublic` flags; copy verbatim so the approved model remains active and drafts stay hidden.
5. **Apply Security Rules**:
   - Lock Firestore and Storage rules so client SDKs cannot write or read draft/unapproved records.
   - Keep all privileged mutations inside Next.js server API routes protected by Mirelle admin session + CSRF checks.

---

## 5. Verification Checklist

Before switching production traffic:

- Compare document counts between local JSON and Firestore (`eyewearProducts`, `eyewearModels3d`, `mediaAssets`).
- Verify SHA-256 checksums for 100% of uploaded images and GLB files in Storage.
- Confirm `GET /api/catalog/eyewear` returns identical published products and active approved 3D models.
- Confirm draft products and non-approved model versions return `404` from `GET /api/catalog/media/<id>`.
- Confirm unauthenticated requests to `/api/admin/*` return `401`.
- Test uploading a replacement GLB in `/admin/models` as `draft` and confirm the previously approved version remains live.

---

## 6. Cutover & Rollback

### Cutover
1. Set `DATA_BACKEND=firebase` in the server environment.
2. Restart the Next.js server.
3. Verify `/admin` overview reports **Firebase** as the active backend and complete a smoke test (read catalogue, preview a 3D model, verify public `/glasses`).

### Rollback
Because `.mirelle-data/` and the pre-migration backup snapshot are preserved untouched:
1. Revert `DATA_BACKEND=local` in the server environment.
2. Restart the Next.js server.
3. Restore the pre-migration snapshot from `/admin/glasses` → **Backups** if any local rollback is needed.
