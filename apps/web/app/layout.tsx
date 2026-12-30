import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-bangla/wdth.css';
import './globals.css';
import { TAGLINE } from '../lib/brand';
import { themeScript } from '../lib/theme-script';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'Lexora', template: '%s | Lexora' },
  description: `${TAGLINE}. Legal operations for law firms.`,
  applicationName: 'Lexora',
  appleWebApp: { title: 'Lexora' },
};
export const viewport: Viewport = { viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#0a3a2c' }, { media: '(prefers-color-scheme: dark)', color: '#082a20' }] };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
