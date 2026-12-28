import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    // Keep resized photos cached for a month (the default is 60 seconds).
    // To swap a photo, give the new file a new name.
    minimumCacheTTL: 60 * 60 * 24 * 31,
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
