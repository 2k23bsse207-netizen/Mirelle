'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';

interface PublicChromeProps {
  children: ReactNode;
}

export function PublicChrome({ children }: PublicChromeProps) {
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname?.startsWith('/admin/');

  if (isAdminRoute) {
    return <main className="flex-1 min-h-screen">{children}</main>;
  }

  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
