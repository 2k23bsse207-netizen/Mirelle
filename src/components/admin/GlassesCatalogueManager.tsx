'use client';

import {
  Archive,
  Box,
  Copy,
  DatabaseBackup,
  Edit3,
  Eye,
  EyeOff,
  History,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { CatalogBackendInfo } from '@/lib/storage/adapters/interfaces';
import type {
  BackupRecord,
  EyewearProductRecord,
  PublicationStatus,
} from '@/lib/storage/types';
import { GlassesProductEditor } from './GlassesProductEditor';

export interface AdminEyewearListItem extends EyewearProductRecord {
  modelCount: number;
  hasApprovedModel: boolean;
}

interface GlassesCatalogueManagerProps {
  initialProducts: AdminEyewearListItem[];
  backendInfo: CatalogBackendInfo;
  initialBackups: BackupRecord[];
}

const STATUS_FILTERS: Array<{ value: PublicationStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'unpublished', label: 'Unpublished' },
  { value: 'archived', label: 'Archived' },
];

export function GlassesCatalogueManager({
  initialProducts,
  backendInfo,
  initialBackups,
}: GlassesCatalogueManagerProps) {
  const [products, setProducts] = useState<AdminEyewearListItem[]>(initialProducts);
  const [backups, setBackups] = useState<BackupRecord[]>(initialBackups);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PublicationStatus | 'all'>('all');
  const [editing, setEditing] = useState<{ mode: 'create' | 'edit'; product: EyewearProductRecord | null } | null>(null);
  const [showBackups, setShowBackups] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter !== 'all' && p.publicationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.shape.toLowerCase().includes(q) ||
        (p.sku ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, search, statusFilter]);

  const reloadProducts = async () => {
    const res = await fetch('/api/admin/products', { credentials: 'same-origin' });
    const json = (await res.json()) as { ok?: boolean; products?: AdminEyewearListItem[] };
    if (res.ok && json.ok && json.products) {
      setProducts(json.products);
    }
  };

  const reloadBackups = async () => {
    const res = await fetch('/api/admin/backups', { credentials: 'same-origin' });
    const json = (await res.json()) as { ok?: boolean; backups?: BackupRecord[] };
    if (res.ok && json.ok && json.backups) {
      setBackups(json.backups);
    }
  };

  const handleDuplicate = async (product: AdminEyewearListItem) => {
    setBusyId(product.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}/duplicate`, {
        method: 'POST',
        headers: { 'X-Requested-With': 'mirelle-admin' },
        credentials: 'same-origin',
      });
      const json = (await res.json()) as { ok?: boolean; product?: EyewearProductRecord; error?: string };
      if (!res.ok || !json.ok || !json.product) {
        setFeedback({ kind: 'error', text: json.error || 'Could not duplicate product.' });
        return;
      }
      await reloadProducts();
      setFeedback({ kind: 'success', text: `Duplicated "${product.name}" as draft.` });
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickPublish = async (product: AdminEyewearListItem, nextStatus: PublicationStatus) => {
    setBusyId(product.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'mirelle-admin',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ kind: 'error', text: json.error || 'Failed to update status.' });
        return;
      }
      await reloadProducts();
      setFeedback({ kind: 'success', text: `"${product.name}" is now ${nextStatus}.` });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (product: AdminEyewearListItem) => {
    setBusyId(product.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
        headers: { 'X-Requested-With': 'mirelle-admin' },
        credentials: 'same-origin',
      });
      const json = (await res.json()) as { ok?: boolean; backupId?: string; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ kind: 'error', text: json.error || 'Failed to delete product.' });
        return;
      }
      await Promise.all([reloadProducts(), reloadBackups()]);
      setFeedback({
        kind: 'success',
        text: `Deleted "${product.name}". Snapshot ${json.backupId ?? ''} saved for rollback.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateBackup = async () => {
    setFeedback(null);
    const res = await fetch('/api/admin/backups', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'mirelle-admin',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ reason: 'Manual Glasses Catalogue snapshot' }),
    });
    const json = (await res.json()) as { ok?: boolean; backup?: BackupRecord; error?: string };
    if (!res.ok || !json.ok || !json.backup) {
      setFeedback({ kind: 'error', text: json.error || 'Failed to create backup.' });
      return;
    }
    await reloadBackups();
    setFeedback({ kind: 'success', text: `Created backup ${json.backup.id}.` });
  };

  const handleRestoreBackup = async (backupId: string) => {
    setFeedback(null);
    const res = await fetch(`/api/admin/backups/${encodeURIComponent(backupId)}/restore`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'mirelle-admin' },
      credentials: 'same-origin',
    });
    const json = (await res.json()) as { ok?: boolean; safetyBackupId?: string; error?: string };
    if (!res.ok || !json.ok) {
      setFeedback({ kind: 'error', text: json.error || 'Failed to restore backup.' });
      return;
    }
    await Promise.all([reloadProducts(), reloadBackups()]);
    setFeedback({
      kind: 'success',
      text: `Restored ${backupId}. Pre-restore safety snapshot saved as ${json.safetyBackupId ?? ''}.`,
    });
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#242424]">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A783]">
            Catalogue · {backendInfo.activeBackend === 'local' ? 'Local Dev Storage' : 'Firebase'}
          </p>
          <h1 className="font-serif text-[clamp(2rem,3vw,2.6rem)] leading-[1.08] tracking-[-0.015em] text-[#F2F0EC]">
            Glasses Catalogue
          </h1>
          <p className="max-w-[58ch] text-[14px] leading-[1.6] text-[#A5A19B]">
            Add, edit, duplicate, publish, or archive optical frames. All 12 original IDs and recommendation attributes are preserved intact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowBackups(true)}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#2C2C2C] bg-[#121212] px-4 text-[13px] font-medium text-[#E6E3DD] hover:border-[#C6A783]/60 cursor-pointer"
          >
            <History className="h-4 w-4 text-[#C6A783]" />
            <span>Backups ({backups.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setEditing({ mode: 'create', product: null })}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#C6A783] px-5 text-[13px] font-semibold text-[#080808] hover:bg-[#D4B999] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Frame</span>
          </button>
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

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F6B65]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, shape, SKU..."
            className="h-10 w-full rounded-full border border-[#2A2A2A] bg-[#121212] pl-10 pr-4 text-[13px] text-[#F2F0EC] placeholder:text-[#66625C] focus:border-[#C6A783] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`h-8 rounded-full px-3.5 text-[12px] font-medium transition-colors cursor-pointer ${
                statusFilter === f.value
                  ? 'bg-[#C6A783] text-[#080808]'
                  : 'border border-[#282828] bg-[#121212] text-[#A5A19B] hover:text-[#F2F0EC]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Catalogue Table */}
      <div className="overflow-hidden rounded-[20px] border border-[#242424] bg-[#121212]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#222222] bg-[#0D0D0D] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7D7973]">
                <th className="px-5 py-3.5">Frame</th>
                <th className="px-4 py-3.5">Shape</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Variants</th>
                <th className="px-4 py-3.5">3D Model</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E1E]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-[13.5px] text-[#8C8882]">
                    No frames match your current search or status filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const primaryImg =
                    item.images.find((i) => i.id === item.primaryImageId) ?? item.images[0] ?? null;
                  const busy = busyId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-[#171717]/60 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-[#2A2A2A] bg-[#0B0B0B]">
                            {primaryImg ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={primaryImg.url}
                                alt={primaryImg.alt}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[10px] text-[#66625C]">
                                No photo
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-medium text-[#F2F0EC]">
                              {item.name}
                            </p>
                            <p className="truncate text-[11.5px] text-[#7D7973]">
                              {item.id}
                              {item.sku ? ` · ${item.sku}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-[13px] capitalize text-[#D8D4CE]">
                        {item.shape}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                            item.publicationStatus === 'published'
                              ? 'bg-emerald-500/12 text-emerald-300'
                              : item.publicationStatus === 'draft'
                                ? 'bg-[#C6A783]/15 text-[#C6A783]'
                                : item.publicationStatus === 'archived'
                                  ? 'bg-[#262626] text-[#8C8882]'
                                  : 'bg-amber-500/12 text-amber-200'
                          }`}
                        >
                          {item.publicationStatus}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-[13px] text-[#A5A19B] tabular-nums">
                        {item.variants.length}
                      </td>
                      <td className="px-4 py-4 text-[12px]">
                        {item.hasApprovedModel ? (
                          <span className="text-emerald-300">Approved</span>
                        ) : item.modelCount > 0 ? (
                          <span className="text-amber-200">{item.modelCount} uploaded</span>
                        ) : (
                          <span className="text-[#6F6B65]">Not uploaded</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            title="Edit product"
                            onClick={() => setEditing({ mode: 'edit', product: item })}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#D8D4CE] hover:border-[#C6A783]/70 hover:text-[#F2F0EC] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            href={`/admin/models?product=${encodeURIComponent(item.id)}`}
                            title="3D Model Studio"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#C6A783] hover:border-[#C6A783]/70"
                          >
                            <Box className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={busy}
                            title="Duplicate as draft"
                            onClick={() => handleDuplicate(item)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:border-[#C6A783]/70 hover:text-[#F2F0EC] cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          {item.publicationStatus === 'published' ? (
                            <button
                              type="button"
                              disabled={busy}
                              title="Unpublish"
                              onClick={() => handleQuickPublish(item, 'unpublished')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:border-amber-500/60 hover:text-amber-200 cursor-pointer"
                            >
                              <EyeOff className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              title="Publish"
                              onClick={() => handleQuickPublish(item, 'published')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:border-emerald-500/60 hover:text-emerald-200 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {item.publicationStatus !== 'archived' && (
                            <button
                              type="button"
                              disabled={busy}
                              title="Archive"
                              onClick={() => handleQuickPublish(item, 'archived')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:border-[#8C8882] hover:text-[#F2F0EC] cursor-pointer"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            title="Delete (creates backup snapshot first)"
                            onClick={() => handleDelete(item)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:border-rose-500/60 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Editor Modal */}
      {editing && (
        <GlassesProductEditor
          mode={editing.mode}
          initialProduct={editing.product}
          onClose={() => setEditing(null)}
          onSaved={async (_saved, message) => {
            setFeedback({ kind: 'success', text: message });
            await reloadProducts();
          }}
        />
      )}

      {/* Backups Drawer Modal */}
      {showBackups && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Catalogue backups and rollback"
        >
          <div className="w-full max-w-[640px] max-h-[85vh] flex flex-col overflow-hidden rounded-[22px] border border-[#2A2A2A] bg-[#111111] shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-[#242424] px-6 py-5">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#C6A783]">
                  Safety & Rollback
                </p>
                <h2 className="font-serif text-[24px] text-[#F2F0EC]">Local Backups</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowBackups(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:text-[#F2F0EC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 border-b border-[#222222] flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#8C8882]">
                Snapshots are written automatically before deletes and restores.
              </p>
              <button
                type="button"
                onClick={handleCreateBackup}
                className="inline-flex h-9 items-center gap-2 rounded-full bg-[#C6A783] px-4 text-[12.5px] font-semibold text-[#080808] hover:bg-[#D4B999] cursor-pointer"
              >
                <DatabaseBackup className="h-3.5 w-3.5" />
                Create Snapshot
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#1E1E1E]">
              {backups.length === 0 ? (
                <p className="px-6 py-10 text-center text-[13px] text-[#8C8882]">
                  No snapshots recorded yet.
                </p>
              ) : (
                backups.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#F2F0EC] truncate">{b.reason}</p>
                      <p className="text-[11.5px] text-[#7D7973] tabular-nums">
                        {new Date(b.createdAt).toLocaleString()} · {b.counts.products} products · {b.counts.models} models
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreBackup(b.id)}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#2E2E2E] px-3.5 text-[11.5px] font-medium text-[#E6E3DD] hover:border-[#C6A783]/70 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3 text-[#C6A783]" />
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
