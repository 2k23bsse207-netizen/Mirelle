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
    <html lang="en" className={`${dmSerif.variable} ${manrope.variable}`}>
      <body suppressHydrationWarning className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#242522] antialiased selection:bg-[#B99A72]/25 selection:text-[#242522]">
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
