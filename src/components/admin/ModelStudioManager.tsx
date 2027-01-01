'use client';

import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
  Send,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import type { CatalogBackendInfo } from '@/lib/storage/adapters/interfaces';
import {
  DEFAULT_FITTING_CONFIG,
  DEFAULT_MATERIAL_CONFIG,
  type MaterialFinishPreset,
  type Model3DVersionRecord,
  type ModelApprovalStatus,
  type ModelFittingConfig,
  type ModelMaterialConfig,
  type ProductWithModelsSummary,
} from '@/lib/storage/types';
import { Model3DViewport, type LiveMeshStats } from './Model3DViewport';

interface ModelStudioManagerProps {
  initialItems: ProductWithModelsSummary[];
  backendInfo: CatalogBackendInfo;
  initialProductId?: string | null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function statusBadgeLabel(status: ProductWithModelsSummary['uploadStatus']): string {
  switch (status) {
    case 'not_uploaded':
      return 'Not uploaded';
    case 'in_review':
      return 'In review';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    default:
      return 'Draft';
  }
}

function statusBadgeClass(status: ProductWithModelsSummary['uploadStatus']): string {
  switch (status) {
    case 'approved':
      return 'bg-emerald-500/12 text-emerald-300';
    case 'in_review':
      return 'bg-amber-500/15 text-amber-200';
    case 'rejected':
      return 'bg-rose-500/15 text-rose-300';
    case 'draft':
      return 'bg-[#C6A783]/15 text-[#C6A783]';
    default:
      return 'bg-[#222222] text-[#7D7973]';
  }
}

export function ModelStudioManager({
  initialItems,
  backendInfo,
  initialProductId,
}: ModelStudioManagerProps) {
  const [items, setItems] = useState<ProductWithModelsSummary[]>(initialItems);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProductId && initialItems.some((i) => i.product.id === initialProductId)
      ? initialProductId
      : initialItems[0]?.product.id ?? ''
  );
  const selectedItem = useMemo(
    () => items.find((i) => i.product.id === selectedProductId) ?? items[0] ?? null,
    [items, selectedProductId]
  );

  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    selectedItem?.activeApprovedModel?.id ?? selectedItem?.latestModel?.id ?? null
  );

  const selectedVersion: Model3DVersionRecord | null = useMemo(() => {
    if (!selectedItem) return null;
    if (selectedVersionId) {
      const found = selectedItem.modelVersions.find((v) => v.id === selectedVersionId);
      if (found) return found;
    }
    return selectedItem.activeApprovedModel ?? selectedItem.latestModel ?? null;
  }, [selectedItem, selectedVersionId]);

  const [fitting, setFitting] = useState<ModelFittingConfig>(
    selectedVersion?.fittingConfig ?? DEFAULT_FITTING_CONFIG
  );
  const [materials, setMaterials] = useState<ModelMaterialConfig>(
    selectedVersion?.materialConfig ?? DEFAULT_MATERIAL_CONFIG
  );
  const [notes, setNotes] = useState(selectedVersion?.notes ?? '');
  const [reviewNote, setReviewNote] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [meshStats, setMeshStats] = useState<LiveMeshStats | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setFitting(
      selectedVersion
        ? {
            ...selectedVersion.fittingConfig,
            position: { ...selectedVersion.fittingConfig.position },
            rotationDeg: { ...selectedVersion.fittingConfig.rotationDeg },
          }
        : {
            ...DEFAULT_FITTING_CONFIG,
            position: { ...DEFAULT_FITTING_CONFIG.position },
            rotationDeg: { ...DEFAULT_FITTING_CONFIG.rotationDeg },
          }
    );
    setMaterials(
      selectedVersion ? { ...selectedVersion.materialConfig } : { ...DEFAULT_MATERIAL_CONFIG }
    );
    setNotes(selectedVersion?.notes ?? '');
    setMeshStats(null);
  }, [selectedVersion?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshAll = async (focusProductId?: string, focusVersionId?: string | null) => {
    const res = await fetch('/api/admin/models', { credentials: 'same-origin' });
    const json = (await res.json()) as { ok?: boolean; items?: ProductWithModelsSummary[] };
    if (res.ok && json.ok && json.items) {
      setItems(json.items);
      if (focusProductId) setSelectedProductId(focusProductId);
      if (focusVersionId !== undefined) setSelectedVersionId(focusVersionId);
    }
  };

  const handleSelectProduct = (productId: string) => {
    setSelectedProductId(productId);
    const nextItem = items.find((i) => i.product.id === productId);
    setSelectedVersionId(nextItem?.activeApprovedModel?.id ?? nextItem?.latestModel?.id ?? null);
    setFeedback(null);
  };

  const handleGlbUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedItem) return;

    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('productId', selectedItem.product.id);
      fd.append('file', file);
      if (uploadNotes.trim()) fd.append('notes', uploadNotes.trim());

      const res = await fetch('/api/admin/models/upload', {
        method: 'POST',
        headers: { 'X-Requested-With': 'mirelle-admin' },
        credentials: 'same-origin',
        body: fd,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        version?: Model3DVersionRecord;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.version) {
        setFeedback({ kind: 'error', text: json.error || 'GLB upload failed.' });
        return;
      }

      setUploadNotes('');
      await refreshAll(selectedItem.product.id, json.version.id);
      setFeedback({
        kind: 'success',
        text: `Uploaded ${json.version.versionLabel} as a new draft. Existing approved models remain untouched.`,
      });
    } catch {
      setFeedback({ kind: 'error', text: 'Network error while uploading GLB model.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!selectedItem || !selectedVersion) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/models/${encodeURIComponent(selectedItem.product.id)}/${encodeURIComponent(selectedVersion.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'mirelle-admin',
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            notes: notes.trim() || null,
            fittingConfig: fitting,
            materialConfig: materials,
          }),
        }
      );
      const json = (await res.json()) as { ok?: boolean; version?: Model3DVersionRecord; error?: string };
      if (!res.ok || !json.ok || !json.version) {
        setFeedback({ kind: 'error', text: json.error || 'Could not save configuration.' });
        return;
      }
      await refreshAll(selectedItem.product.id, json.version.id);
      setFeedback({
        kind: 'success',
        text: `Saved fitting & material configuration for ${json.version.versionLabel}.`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusTransition = async (status: ModelApprovalStatus) => {
    if (!selectedItem || !selectedVersion) return;
    setStatusBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/models/${encodeURIComponent(selectedItem.product.id)}/${encodeURIComponent(selectedVersion.id)}/status`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'mirelle-admin',
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            status,
            reviewNote: reviewNote.trim() || null,
          }),
        }
      );
      const json = (await res.json()) as { ok?: boolean; version?: Model3DVersionRecord; error?: string };
      if (!res.ok || !json.ok || !json.version) {
        setFeedback({ kind: 'error', text: json.error || 'Could not update approval status.' });
        return;
      }
      setReviewNote('');
      await refreshAll(selectedItem.product.id, json.version.id);
      setFeedback({
        kind: 'success',
        text: `${json.version.versionLabel} status updated to ${status.replace('_', ' ')}.`,
      });
    } finally {
      setStatusBusy(false);
    }
  };

  const handleDeleteVersion = async (version: Model3DVersionRecord) => {
    if (!selectedItem) return;
    setStatusBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/models/${encodeURIComponent(selectedItem.product.id)}/${encodeURIComponent(version.id)}`,
        {
          method: 'DELETE',
          headers: { 'X-Requested-With': 'mirelle-admin' },
          credentials: 'same-origin',
        }
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ kind: 'error', text: json.error || 'Could not delete version.' });
        return;
      }
      await refreshAll(selectedItem.product.id, null);
      setFeedback({ kind: 'success', text: `Deleted model version ${version.versionLabel}.` });
    } finally {
      setStatusBusy(false);
    }
  };

  const sliderRow = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (val: number) => void,
    unit = ''
  ) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="text-[#A5A19B]">{label}</span>
        <span className="font-mono text-[#E6E3DD] tabular-nums">
          {value.toFixed(step < 0.05 ? 2 : 1)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#C6A783] cursor-pointer"
      />
    </div>
  );

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#242424]">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A783]">
            3D Assets · {backendInfo.activeBackend === 'local' ? 'Local Dev Storage' : 'Firebase'}
          </p>
          <h1 className="font-serif text-[clamp(2rem,3vw,2.6rem)] leading-[1.08] tracking-[-0.015em] text-[#F2F0EC]">
            3D Model Studio
          </h1>
          <p className="max-w-[60ch] text-[14px] leading-[1.6] text-[#A5A19B]">
            Upload validated binary GLB models (up to 25 MB), inspect them in Three.js, calibrate fitting transforms and materials, and approve versions without overwriting active models.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] ${
            feedback.kind === 'error'
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-75 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Product List Rail */}
        <aside className="xl:col-span-3 rounded-[20px] border border-[#242424] bg-[#121212] overflow-hidden">
          <div className="border-b border-[#222222] px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7D7973]">
              Eyewear Frames ({items.length})
            </p>
          </div>
          <ul className="max-h-[540px] overflow-y-auto divide-y divide-[#1D1D1D]">
            {items.map((item) => {
              const active = selectedItem?.product.id === item.product.id;
              return (
                <li key={item.product.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectProduct(item.product.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#C6A783]/12' : 'hover:bg-[#171717]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-medium text-[#F2F0EC]">
                        {item.product.name}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${statusBadgeClass(item.uploadStatus)}`}>
                        {statusBadgeLabel(item.uploadStatus)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#7D7973] truncate">
                      {item.modelVersions.length === 0
                        ? 'Not uploaded'
                        : `${item.modelVersions.length} version${item.modelVersions.length === 1 ? '' : 's'}`}
                      {item.product.publicationStatus !== 'published'
                        ? ` · ${item.product.publicationStatus}`
                        : ''}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Main Studio Workspace */}
        {selectedItem && (
          <div className="xl:col-span-9 space-y-6">
            {/* Upload Bar */}
            <div className="rounded-[20px] border border-[#242424] bg-[#121212] p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-[23px] leading-tight text-[#F2F0EC]">
                    {selectedItem.product.name}
                  </h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusBadgeClass(selectedItem.uploadStatus)}`}>
                    {statusBadgeLabel(selectedItem.uploadStatus)}
                  </span>
                </div>
                <input
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  placeholder="Optional version note (e.g. Adjusted temple curvature)"
                  className="h-9 w-full max-w-md rounded-xl border border-[#2B2B2B] bg-[#0B0B0B] px-3 text-[12.5px] text-[#F2F0EC] placeholder:text-[#66625C] focus:border-[#C6A783] focus:outline-none"
                />
              </div>
              <label className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#C6A783] px-5 text-[13px] font-semibold text-[#080808] hover:bg-[#D4B999]">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UploadCloud className="h-4 w-4" />
                )}
                <span>{uploading ? 'Validating GLB...' : 'Upload GLB (max 25 MB)'}</span>
                <input
                  type="file"
                  accept=".glb,model/gltf-binary"
                  disabled={uploading}
                  className="sr-only"
                  onChange={handleGlbUpload}
                />
              </label>
            </div>

            {/* Interactive Three.js Viewport */}
            <Model3DViewport
              modelUrl={
                selectedVersion
                  ? `/api/admin/media/${encodeURIComponent(selectedVersion.mediaId)}`
                  : null
              }
              productName={selectedItem.product.name}
              versionLabel={selectedVersion?.versionLabel}
              fittingConfig={fitting}
              materialConfig={materials}
              onStatsLoaded={setMeshStats}
            />

            {/* Controls & Version History (only when a version exists) */}
            {selectedVersion ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Fitting Configuration */}
                <section className="rounded-[20px] border border-[#242424] bg-[#121212] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-[20px] text-[#F2F0EC]">Fitting Adjustments</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setFitting({
                          ...DEFAULT_FITTING_CONFIG,
                          position: { ...DEFAULT_FITTING_CONFIG.position },
                          rotationDeg: { ...DEFAULT_FITTING_CONFIG.rotationDeg },
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11.5px] text-[#A5A19B] hover:text-[#F2F0EC] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  </div>

                  <div className="space-y-3">
                    {sliderRow('Overall scale', fitting.scale, 0.3, 2.5, 0.01, (scale) => setFitting((f) => ({ ...f, scale })), '×')}
                    {sliderRow('Temple width scale', fitting.templeWidthScale, 0.6, 1.5, 0.01, (templeWidthScale) => setFitting((f) => ({ ...f, templeWidthScale })), '×')}
                    {sliderRow('Bridge vertical offset', fitting.bridgeOffsetY, -0.8, 0.8, 0.01, (bridgeOffsetY) => setFitting((f) => ({ ...f, bridgeOffsetY })))}
                    {sliderRow('Nose pad depth (Z)', fitting.nosePadDepth, -1.2, 1.2, 0.01, (nosePadDepth) => setFitting((f) => ({ ...f, nosePadDepth })))}
                    <div className="grid grid-cols-3 gap-3 pt-1">
                      {sliderRow('Pos X', fitting.position.x, -1, 1, 0.02, (x) => setFitting((f) => ({ ...f, position: { ...f.position, x } })))}
                      {sliderRow('Pos Y', fitting.position.y, -1, 1, 0.02, (y) => setFitting((f) => ({ ...f, position: { ...f.position, y } })))}
                      {sliderRow('Pos Z', fitting.position.z, -1, 1, 0.02, (z) => setFitting((f) => ({ ...f, position: { ...f.position, z } })))}
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {sliderRow('Pitch X', fitting.rotationDeg.x, -45, 45, 1, (x) => setFitting((f) => ({ ...f, rotationDeg: { ...f.rotationDeg, x } })), '°')}
                      {sliderRow('Yaw Y', fitting.rotationDeg.y, -180, 180, 1, (y) => setFitting((f) => ({ ...f, rotationDeg: { ...f.rotationDeg, y } })), '°')}
                      {sliderRow('Roll Z', fitting.rotationDeg.z, -45, 45, 1, (z) => setFitting((f) => ({ ...f, rotationDeg: { ...f.rotationDeg, z } })), '°')}
                    </div>
                  </div>
                </section>

                {/* Material Configuration */}
                <section className="rounded-[20px] border border-[#242424] bg-[#121212] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-[20px] text-[#F2F0EC]">Materials</h3>
                    <label className="inline-flex items-center gap-2 text-[12px] text-[#D8D4CE] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={materials.overrideEnabled}
                        onChange={(e) =>
                          setMaterials((m) => ({
                            ...m,
                            overrideEnabled: e.target.checked,
                            finishPreset:
                              e.target.checked && m.finishPreset === 'original'
                                ? 'matte-acetate'
                                : m.finishPreset,
                          }))
                        }
                        className="accent-[#C6A783]"
                      />
                      Enable override
                    </label>
                  </div>

                  <div className={`space-y-3.5 ${materials.overrideEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
                    <div>
                      <label className="block text-[11.5px] text-[#A5A19B] mb-1">Finish preset</label>
                      <select
                        value={materials.finishPreset}
                        onChange={(e) =>
                          setMaterials((m) => ({
                            ...m,
                            finishPreset: e.target.value as MaterialFinishPreset,
                          }))
                        }
                        className="w-full rounded-xl border border-[#2C2C2C] bg-[#0B0B0B] px-3 py-2 text-[13px] text-[#F2F0EC]"
                      >
                        <option value="original">Original GLB materials</option>
                        <option value="matte-acetate">Matte acetate</option>
                        <option value="gloss-acetate">Gloss acetate</option>
                        <option value="brushed-metal">Brushed metal</option>
                        <option value="translucent-acetate">Translucent acetate</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11.5px] text-[#A5A19B] mb-1">Frame tint</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={materials.frameTintHex ?? '#2B241E'}
                            onChange={(e) => setMaterials((m) => ({ ...m, frameTintHex: e.target.value }))}
                            className="h-9 w-11 rounded-lg border border-[#2C2C2C] bg-[#0B0B0B] p-0.5 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => setMaterials((m) => ({ ...m, frameTintHex: null }))}
                            className="text-[11px] text-[#8C8882] hover:text-[#F2F0EC] cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11.5px] text-[#A5A19B] mb-1">Lens tint</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={materials.lensTintHex ?? '#D8E4EC'}
                            onChange={(e) => setMaterials((m) => ({ ...m, lensTintHex: e.target.value }))}
                            className="h-9 w-11 rounded-lg border border-[#2C2C2C] bg-[#0B0B0B] p-0.5 cursor-pointer"
                          />
                          <span className="text-[11px] font-mono text-[#A5A19B]">{materials.lensTintHex ?? 'Auto'}</span>
                        </div>
                      </div>
                    </div>
                    {sliderRow('Metalness', materials.metalness, 0, 1, 0.02, (metalness) => setMaterials((m) => ({ ...m, metalness })))}
                    {sliderRow('Roughness', materials.roughness, 0.04, 1, 0.02, (roughness) => setMaterials((m) => ({ ...m, roughness })))}
                    {sliderRow('Lens opacity', materials.lensOpacity, 0, 1, 0.02, (lensOpacity) => setMaterials((m) => ({ ...m, lensOpacity })))}
                  </div>

                  <div className="pt-2 border-t border-[#222222] space-y-2.5">
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Configuration notes for this version"
                      className="h-9 w-full rounded-xl border border-[#2C2C2C] bg-[#0B0B0B] px-3 text-[12.5px] text-[#F2F0EC] placeholder:text-[#66625C]"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveConfig}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#C6A783] px-5 text-[13px] font-semibold text-[#080808] hover:bg-[#D4B999] disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
                    </button>
                  </div>
                </section>

                {/* Metadata & Approval Workflow */}
                <section className="lg:col-span-2 rounded-[20px] border border-[#242424] bg-[#121212] p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#222222] pb-4">
                    <div>
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#C6A783]">
                        Selected Version · {selectedVersion.versionLabel}
                        {selectedVersion.isActivePublic ? ' · Active Public Model' : ''}
                      </p>
                      <h3 className="mt-0.5 font-serif text-[22px] text-[#F2F0EC]">
                        Approval Workflow &amp; Geometry Summary
                      </h3>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-[11.5px] font-medium capitalize ${statusBadgeClass(selectedVersion.status)}`}>
                      {selectedVersion.status.replace('_', ' ')}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[12.5px]">
                    <div>
                      <dt className="text-[#7D7973]">File size</dt>
                      <dd className="mt-0.5 font-mono text-[#F2F0EC]">{formatBytes(selectedVersion.sizeBytes)}</dd>
                    </div>
                    <div>
                      <dt className="text-[#7D7973]">Meshes / Nodes</dt>
                      <dd className="mt-0.5 font-mono text-[#F2F0EC]">
                        {selectedVersion.metadata.meshCount} / {selectedVersion.metadata.nodeCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#7D7973]">Triangles (live)</dt>
                      <dd className="mt-0.5 font-mono text-[#F2F0EC]">
                        {meshStats ? meshStats.triangleCount.toLocaleString() : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#7D7973]">SHA-256</dt>
                      <dd className="mt-0.5 font-mono text-[#A5A19B] truncate">
                        {selectedVersion.sha256.slice(0, 12)}…
                      </dd>
                    </div>
                  </dl>

                  {meshStats && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11.5px] text-[#8C8882]">
                        Normalized by{' '}
                        <span className="text-[#E6E3DD]">
                          {meshStats.widthScaleSource === 'front-slice' ? 'front frame rim width' : 'full bounding box'}
                        </span>
                        {' · '}Front W×H×D:{' '}
                        <span className="font-mono text-[#C6A783]">
                          {meshStats.frontDimensions.x} × {meshStats.frontDimensions.y} × {meshStats.frontDimensions.z}
                        </span>
                        {' · '}Full:{' '}
                        <span className="font-mono text-[#A5A19B]">
                          {meshStats.rawDimensions.x} × {meshStats.rawDimensions.y} × {meshStats.rawDimensions.z}
                        </span>
                      </p>
                      {meshStats.orientationWarning && (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-[12px] text-amber-200">
                          {meshStats.orientationWarning}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <input
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Optional review note (saved when submitting, approving, or rejecting)"
                      className="h-10 flex-1 rounded-xl border border-[#2C2C2C] bg-[#0B0B0B] px-3.5 text-[13px] text-[#F2F0EC] placeholder:text-[#66625C]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={statusBusy || selectedVersion.status === 'in_review'}
                        onClick={() => handleStatusTransition('in_review')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-amber-500/40 px-4 text-[12.5px] font-medium text-amber-200 hover:bg-amber-500/12 disabled:opacity-40 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Review
                      </button>
                      <button
                        type="button"
                        disabled={statusBusy || (selectedVersion.status === 'approved' && selectedVersion.isActivePublic)}
                        onClick={() => handleStatusTransition('approved')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emerald-500/85 px-4 text-[12.5px] font-semibold text-[#08120B] hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={statusBusy || selectedVersion.status === 'rejected'}
                        onClick={() => handleStatusTransition('rejected')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-rose-500/40 px-4 text-[12.5px] font-medium text-rose-200 hover:bg-rose-500/12 disabled:opacity-40 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                </section>

                {/* Immutable Version History */}
                <section className="lg:col-span-2 rounded-[20px] border border-[#242424] bg-[#121212] overflow-hidden">
                  <div className="border-b border-[#222222] px-5 py-3.5">
                    <h3 className="font-serif text-[19px] text-[#F2F0EC]">
                      Version History ({selectedItem.modelVersions.length})
                    </h3>
                  </div>
                  <ul className="divide-y divide-[#1D1D1D]">
                    {selectedItem.modelVersions.map((v) => {
                      const active = v.id === selectedVersion.id;
                      return (
                        <li
                          key={v.id}
                          className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${
                            active ? 'bg-[#C6A783]/10' : 'hover:bg-[#171717]/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedVersionId(v.id)}
                            className="flex-1 min-w-[200px] text-left cursor-pointer"
                          >
                            <p className="text-[13.5px] font-medium text-[#F2F0EC]">
                              {v.versionLabel}
                              <span className="ml-2 text-[12px] font-normal text-[#8C8882]">
                                {v.originalFileName} · {formatBytes(v.sizeBytes)}
                              </span>
                            </p>
                            <p className="text-[11.5px] text-[#7D7973]">
                              {new Date(v.createdAt).toLocaleString()}
                              {v.isActivePublic ? ' · Active public try-on model' : ''}
                              {v.reviewNote ? ` · Note: ${v.reviewNote}` : ''}
                            </p>
                          </button>

                          <div className="flex items-center gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium capitalize ${statusBadgeClass(v.status)}`}>
                              {v.status.replace('_', ' ')}
                            </span>
                            {!(v.status === 'approved' && v.isActivePublic) && (
                              <button
                                type="button"
                                disabled={statusBusy}
                                title="Delete non-active version"
                                onClick={() => handleDeleteVersion(v)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            ) : (
              <div className="rounded-[20px] border border-dashed border-[#2C2C2C] bg-[#101010] px-6 py-10 text-center space-y-2">
                <p className="font-serif text-[22px] text-[#F2F0EC]">Not uploaded</p>
                <p className="mx-auto max-w-[46ch] text-[13px] text-[#8C8882]">
                  {selectedItem.product.name} does not have a 3D GLB model yet. Upload a validated glTF 2.0 binary (<code className="text-[#C6A783]">.glb</code>, max 25 MB) above to begin calibration and review.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
