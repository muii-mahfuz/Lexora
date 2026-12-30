'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { Tooltip } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';

import { ApiClientError } from '../lib/api-client';
import { clearDrafts } from '../lib/drafts';
import { useTheme } from '../lib/theme';

function createClient() {
  let leaving = false;
  const onError = (error: unknown) => {
    if (!(error instanceof ApiClientError) || error.status !== 401 || leaving || !window.location.pathname.startsWith('/orgs/')) return;
    leaving = true;
    clearDrafts();
    const next = window.location.pathname + window.location.search;
    // A full load drops every cached record along with the ended session.
    window.location.replace(`/session-ended?next=${encodeURIComponent(next)}`);
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: (count, error) => count < 2 && !(error instanceof ApiClientError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createClient);
  const [theme] = useTheme();
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}>
        <Tooltip.Provider delayDuration={300}>
          {children}
          {/* Beside the sidebar, where it covers neither the account menu nor the buttons of a panel. */}
          <Toaster theme={theme} position="bottom-left" offset={{ left: 264, bottom: 24 }} closeButton toastOptions={{
            classNames: { toast: 'pointer-events-auto !rounded-lg !border-line !bg-raised !text-ink !font-sans !text-sm !shadow-lift', description: '!text-muted', success: '[&_[data-icon]]:!text-primary', error: '[&_[data-icon]]:!text-red', closeButton: '!size-6 max-md:!size-8 !border-line !bg-raised !text-muted', actionButton: '!h-8 max-md:!h-11 !rounded-md !bg-tint !px-3 !text-sm !font-[600] !text-primary' },
          }} />
        </Tooltip.Provider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
