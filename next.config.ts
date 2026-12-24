import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    // Serve high-resolution local assets directly without requiring runtime sharp binaries
    unoptimized: true,
  },
  // Allow Next.js 16 dev resources & HMR through the AI Studio preview proxy and local loopback
  allowedDevOrigins: [
    'ais-dev-apkasr7fwljbbk6xngmptg-1044093084780.asia-southeast1.run.app',
    'ais-pre-apkasr7fwljbbk6xngmptg-1044093084780.asia-southeast1.run.app',
    '*.run.app',
    '127.0.0.1',
    'localhost',
  ],
  reactStrictMode: true,
};

export default nextConfig;
