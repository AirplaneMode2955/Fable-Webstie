import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Games taken off the site: old links go to the Arcade.
  async redirects() {
    return ['/play/fairway-chess', '/arcade/fairway-chess/:path*'].map((source) => ({ source, destination: '/play', permanent: false }));
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
    ],
  },
};

export default nextConfig;
