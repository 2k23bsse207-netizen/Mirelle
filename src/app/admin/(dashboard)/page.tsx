import type { Metadata } from 'next';
import { ArrowRight, Box, Database, Glasses, Plus, Scissors, UploadCloud } from 'lucide-react';
import Link from 'next/link';
import { getAdminOverviewSnapshot } from '@/lib/admin/overviewData';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Overview',
};

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default async function AdminOverviewPage() {
  const snapshot = await getAdminOverviewSnapshot();

  const metrics = [
    {
      label: 'Total Glasses Products',
      value: snapshot.metrics.totalGlasses,
      note: `${snapshot.metrics.publishedGlasses} published · ${snapshot.metrics.draftGlasses} draft`,
      href: '/admin/glasses',
    },
    {
      label: 'Approved 3D Models',
      value: snapshot.metrics.approvedModels3d,
      note: snapshot.metrics.approvedModels3d > 0 ? 'Live for public try-on' : 'Upload GLBs in 3D Studio',
      href: '/admin/models',
    },
    {
      label: 'Pending 3D Reviews',
      value: snapshot.metrics.pendingModels3d,
      note: snapshot.metrics.pendingModels3d > 0 ? 'Awaiting approval decision' : 'No models in review queue',
      href: '/admin/models',
    },
    {
      label: 'Total Hairstyles',
      value: snapshot.metrics.totalHairstyles,
      note: 'Read-only static catalogue',
      href: '/admin/hairstyles',
    },
  ] as const;

  return (
    <div className="space-y-9">
      {/* Welcome header + Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#242424]">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A783]">
            Overview
          </p>
          <h1 className="font-serif text-[clamp(2rem,3.2vw,2.75rem)] leading-[1.06] tracking-[-0.015em] text-[#F2F0EC]">
            Welcome to Mirelle Studio
          </h1>
          <p className="max-w-[58ch] text-[14px] leading-[1.6] text-[#A5A19B]">
            Manage eyewear records, studio photography, variants, 3D GLB assets, and publication
            approvals using the replaceable local persistence adapter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/admin/glasses"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#C6A783] px-5 text-[13px] font-semibold text-[#080808] transition-colors hover:bg-[#D4B999] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Manage Glasses</span>
          </Link>
          <Link
            href="/admin/models"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#292929] bg-[#121212] px-5 text-[13px] font-medium text-[#F2F0EC] transition-colors hover:border-[#C6A783]/60 whitespace-nowrap"
          >
            <UploadCloud className="h-4 w-4 text-[#C6A783]" />
            <span>3D Model Studio</span>
          </Link>
        </div>
      </div>

      {/* Storage Adapter Notice */}
      <div className="rounded-[16px] border border-[#2A2621] bg-[#12100E] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
        <div className="flex items-center gap-2.5 text-[#D8D4CE]">
          <Database className="h-4 w-4 text-[#C6A783] shrink-0" />
          <span>
            Active adapter: <strong className="text-[#F2F0EC]">{snapshot.backend.label}</strong>
          </span>
        </div>
        <span className="text-[11.5px] text-[#8C8882]">
          Path: <code className="text-[#C6A783]">{snapshot.backend.dataLocationHint}</code> · Firebase postponed
        </span>
      </div>

      {/* 4 Core KPIs */}
      <section aria-label="Catalogue summary metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">
        {metrics.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="group rounded-[18px] border border-[#242424] bg-[#121212] p-5 sm:p-6 transition-colors hover:border-[#C6A783]/45 flex flex-col justify-between gap-5"
          >
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[#A5A19B]">{item.label}</p>
              <p className="font-serif text-[38px] leading-none tracking-[-0.02em] text-[#F2F0EC] tabular-nums">
                {item.value}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#7D7973]">
              <span className="truncate">{item.note}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C6A783] opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
            </div>
          </Link>
        ))}
      </section>

      {/* Live Activity Panels */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6">
        <div className="rounded-[20px] border border-[#242424] bg-[#121212] p-6 sm:p-7 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-serif text-[22px] leading-snug text-[#F2F0EC]">
                Recently updated eyewear
              </h2>
              <p className="text-[13px] text-[#8C8882]">
                Latest glasses records stored in the local database.
              </p>
            </div>
            <Glasses className="h-5 w-5 shrink-0 text-[#C6A783]/80" strokeWidth={1.6} />
          </div>

          <ul className="divide-y divide-[#1E1E1E]">
            {snapshot.recentProducts.map((p) => (
              <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href="/admin/glasses"
                    className="block truncate text-[13.5px] font-medium text-[#F2F0EC] hover:text-[#C6A783]"
                  >
                    {p.name}
                  </Link>
                  <p className="text-[11.5px] text-[#7D7973] truncate">
                    {p.shape} · {formatDateShort(p.updatedAt)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium capitalize ${
                    p.status === 'published'
                      ? 'bg-emerald-500/12 text-emerald-300'
                      : p.status === 'draft'
                        ? 'bg-[#C6A783]/15 text-[#C6A783]'
                        : 'bg-[#262626] text-[#A5A19B]'
                  }`}
                >
                  {p.status}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[20px] border border-[#242424] bg-[#121212] p-6 sm:p-7 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-serif text-[22px] leading-snug text-[#F2F0EC]">
                Recently updated 3D models
              </h2>
              <p className="text-[13px] text-[#8C8882]">
                GLB eyewear model versions and approval decisions.
              </p>
            </div>
            <Box className="h-5 w-5 shrink-0 text-[#C6A783]/80" strokeWidth={1.6} />
          </div>

          {snapshot.recentModels.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2C2C2C] bg-[#0B0B0B] px-5 py-9 text-center space-y-2">
              <p className="text-[13.5px] font-medium text-[#E6E3DD]">
                Not uploaded yet
              </p>
              <p className="mx-auto max-w-[36ch] text-[12.5px] leading-[1.55] text-[#7D7973]">
                Upload a binary `.glb` model in the 3D Model Studio to preview it in Three.js, configure fitting transforms, and approve it for public try-on.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#1E1E1E]">
              {snapshot.recentModels.map((m) => (
                <li key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/models?product=${encodeURIComponent(m.productId)}`}
                      className="block truncate text-[13.5px] font-medium text-[#F2F0EC] hover:text-[#C6A783]"
                    >
                      {m.productName} · {m.versionLabel}
                    </Link>
                    <p className="text-[11.5px] text-[#7D7973] truncate">
                      {formatDateShort(m.updatedAt)}
                      {m.isActivePublic ? ' · Active public model' : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium capitalize ${
                      m.status === 'approved'
                        ? 'bg-emerald-500/12 text-emerald-300'
                        : m.status === 'in_review'
                          ? 'bg-amber-500/15 text-amber-200'
                          : m.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-[#262626] text-[#A5A19B]'
                    }`}
                  >
                    {m.status.replace('_', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Catalogue Breakdown */}
      <section className="rounded-[20px] border border-[#242424] bg-[#121212] p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#222222] pb-4">
          <div>
            <h2 className="font-serif text-[21px] leading-snug text-[#F2F0EC]">
              Catalogue inventory
            </h2>
            <p className="text-[12.5px] text-[#8C8882]">
              Eyewear is backed by local persistent JSON; hairstyles and grooming remain static until Phase 3.
            </p>
          </div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#C6A783]">
            Phase 2 · Local Adapter
          </span>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-5">
          <div className="space-y-1">
            <dt className="text-[11.5px] text-[#8C8882] flex items-center gap-1.5">
              <Glasses className="h-3.5 w-3.5 text-[#C6A783]" />
              Eyewear styles
            </dt>
            <dd className="font-serif text-[26px] leading-none text-[#F2F0EC] tabular-nums">
              {snapshot.catalogueBreakdown.eyewearCount}
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-[11.5px] text-[#8C8882] flex items-center gap-1.5">
              <Scissors className="h-3.5 w-3.5 text-[#C6A783]" />
              Hairstyles
            </dt>
            <dd className="font-serif text-[26px] leading-none text-[#F2F0EC] tabular-nums">
              {snapshot.catalogueBreakdown.hairstylesCount}
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-[11.5px] text-[#8C8882]">Grooming styles</dt>
            <dd className="font-serif text-[26px] leading-none text-[#F2F0EC] tabular-nums">
              {snapshot.catalogueBreakdown.groomingCount}
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-[11.5px] text-[#8C8882]">Face shape profiles</dt>
            <dd className="font-serif text-[26px] leading-none text-[#F2F0EC] tabular-nums">
              {snapshot.catalogueBreakdown.faceShapesCount}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
