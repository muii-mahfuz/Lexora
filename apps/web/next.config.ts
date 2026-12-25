import type { NextConfig } from 'next';

const apiTarget = (process.env.LEXORA_API_PROXY_TARGET ?? 'http://localhost:4000').replace(/\/$/u, '');

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiTarget}/api/:path*` }];
  },
};

export default nextConfig;
