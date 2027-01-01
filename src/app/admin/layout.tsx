import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'Admin Console',
    template: '%s · Mirelle Admin',
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-theme="dark"
      className="min-h-screen w-full bg-[#080808] text-[#F2F0EC] font-sans antialiased"
    >
      {children}
    </div>
  );
}
