import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';

// Next restarts itself in development and Node refuses --env-file there, so load the root .env here.
// Values already set in the environment win.
const rootEnv = join(process.cwd(), '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const apiTarget = (process.env.LEXORA_API_PROXY_TARGET ?? 'http://localhost:4000').replace(/\/$/u, '');

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiTarget}/api/:path*` }];
  },
};

export default nextConfig;
