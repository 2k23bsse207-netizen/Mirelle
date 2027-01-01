'use client';

import {
  Box,
  FileText,
  Glasses,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Scissors,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

interface AdminNavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  phaseBadge?: string;
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { label: 'Overview', href: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Glasses Catalogue', href: '/admin/glasses', icon: Glasses },
  { label: '3D Model Studio', href: '/admin/models', icon: Box },
  { label: 'Hairstyle Catalogue', href: '/admin/hairstyles', icon: Scissors, phaseBadge: 'Soon' },
  { label: 'Recommendations', href: '/admin/recommendations', icon: SlidersHorizontal, phaseBadge: 'Soon' },
  { label: 'Media Library', href: '/admin/media', icon: ImageIcon, phaseBadge: 'Soon' },
  { label: 'Website Content', href: '/admin/content', icon: FileText, phaseBadge: 'Soon' },
  { label: 'Settings', href: '/admin/settings', icon: Settings, phaseBadge: 'Soon' },
] as const;

interface AdminShellProps {
  adminEmail: string;
  children: ReactNode;
}

export function AdminShell({ adminEmail, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'mirelle-admin' },
        credentials: 'same-origin',
      });
    } finally {
      router.replace('/admin/login');
      router.refresh();
    }
  };

  const isActive = (item: AdminNavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0D0D0D] border-r border-[#242424]">
      {/* Brand header */}
      <div className="flex h-[72px] shrink-0 items-center justify-between px-5 border-b border-[#242424]">
        <Link href="/admin" className="inline-flex items-baseline gap-2.5 whitespace-nowrap">
          <span aria-hidden="true" className="font-serif text-[28px] leading-none tracking-[-0.04em] text-[#C6A783]">
            M
          </span>
          <span className="font-serif text-[21px] leading-none text-[#F2F0EC]">
            Mirelle
          </span>
          <span className="ml-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8C8882]">
            Admin
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#292929] text-[#A5A19B] hover:text-[#F2F0EC] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Admin sidebar navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6F6B65]">
          Workspace
        </p>
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-[#C6A783]/12 text-[#F2F0EC]'
                  : 'text-[#A5A19B] hover:bg-[#171717] hover:text-[#F2F0EC]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-[#C6A783]"
                />
              )}
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                    active ? 'text-[#C6A783]' : 'text-[#78746E] group-hover:text-[#A5A19B]'
                  }`}
                  strokeWidth={1.7}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.phaseBadge && (
                <span className="shrink-0 text-[9.5px] uppercase tracking-[0.12em] text-[#6F6B65]">
                  {item.phaseBadge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Signed-in admin footer */}
      <div className="shrink-0 border-t border-[#242424] p-4 space-y-3">
        <div className="px-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6F6B65]">
            Signed in
          </p>
          <p className="mt-0.5 truncate text-[12.5px] text-[#E6E3DD]" title={adminEmail}>
            {adminEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-full border border-[#292929] bg-transparent px-3 text-[12.5px] font-medium text-[#A5A19B] transition-colors hover:border-[#C6A783]/60 hover:text-[#F2F0EC] disabled:opacity-60 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#080808] text-[#F2F0EC]">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-[264px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 w-[276px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact top utility bar */}
        <header className="sticky top-0 z-30 flex h-[72px] shrink-0 items-center justify-between gap-4 border-b border-[#242424] bg-[#080808]/92 backdrop-blur-md px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#292929] bg-[#121212] text-[#F2F0EC] hover:border-[#C6A783]/60 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#C6A783] truncate">
                Studio Management
              </p>
              <p className="text-[13px] text-[#A5A19B] truncate lg:hidden">
                Mirelle Admin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#292929] bg-[#121212] px-3 py-1.5 text-[11.5px] text-[#A5A19B]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C6A783]" />
              <span className="max-w-[180px] truncate">{adminEmail}</span>
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-8 lg:py-10">
          <div className="mx-auto max-w-[1200px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
