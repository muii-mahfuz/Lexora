import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-bangla/wdth.css';
import './globals.css';
import { themeScript } from '../lib/theme-script';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'Lexora', template: '%s | Lexora' },
  description: 'Legal operations for law firms.',
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#111815' }] };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
