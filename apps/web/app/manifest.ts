import type { MetadataRoute } from 'next';

import { TAGLINE } from '../lib/brand';

/** Gives phones a proper icon and name when someone adds Lexora to the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Lexora',
    short_name: 'Lexora',
    description: TAGLINE,
    start_url: '/',
    display: 'browser',
    background_color: '#0a3a2c',
    theme_color: '#0a3a2c',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
