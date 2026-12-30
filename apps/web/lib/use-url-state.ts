'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/** Keeps filters and open panels in the address, so a view can be shared and Back works. */
export function useUrlState(): [URLSearchParams, (changes: Record<string, string | null>, options?: { push?: boolean }) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = useCallback((changes: Record<string, string | null>, options?: { push?: boolean }) => {
    // Work that ends after the reader moved on must not pull them back to this page.
    if (window.location.pathname !== pathname) return;
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    const url = next.size ? `${pathname}?${next.toString()}` : pathname;
    if (options?.push) router.push(url, { scroll: false }); else router.replace(url, { scroll: false });
  }, [pathname, router]);
  return [params, set];
}
