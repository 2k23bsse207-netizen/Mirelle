import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    // Serve high-resolution local assets directly without requiring runtime sharp binaries
    unoptimized: true,
  },
  // Allow Next.js 16 dev resources & HMR through the AI Studio preview proxy and local loopback
  allowedDevOrigins: [
    '**.run.app',
    '127.0.0.1',
    'localhost',
  ],
  reactStrictMode: true,
};

export default nextConfig;
