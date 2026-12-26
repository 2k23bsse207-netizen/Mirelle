import type { Metadata } from 'next';
import { DM_Serif_Display, Manrope } from 'next/font/google';
import type { ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { MotionProvider } from '@/components/MotionProvider';
import { PortraitProvider } from '@/context/PortraitContext';
import './globals.css';

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-dm-serif',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Mirelle — Face Shape & Personal Styling',
    template: '%s · Mirelle',
  },
  description:
    'Discover your face shape, understand your facial proportions, and explore tailored hairstyles, glasses, and grooming styles with Mirelle.',
  openGraph: {
    title: 'Mirelle — Face Shape & Personal Styling',
    description:
      'Discover your face shape, understand your facial proportions, and explore tailored hairstyles, glasses, and grooming styles with Mirelle.',
    type: 'website',
    siteName: 'Mirelle',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Mirelle — Face Shape & Personal Styling',
    description:
      'Discover your face shape, understand your facial proportions, and explore tailored hairstyles, glasses, and grooming styles with Mirelle.',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${dmSerif.variable} ${manrope.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('mirelle-theme');document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark')}catch(e){document.documentElement.setAttribute('data-theme','dark')}})();`,
          }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--text)] antialiased selection:bg-[var(--accent)]/25 selection:text-[var(--text)]">
        <MotionProvider>
          <PortraitProvider>
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </PortraitProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
