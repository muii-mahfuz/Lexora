'use client';

import { useCallback, useState } from 'react';

// Unsaved form text, kept in memory only. Case notes must never reach browser storage.
const drafts = new Map<string, unknown>();
let watching = false;

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (drafts.size > 0) event.preventDefault();
}

/** Call before leaving on purpose, such as signing out. */
export function clearDrafts() {
  drafts.clear();
}

/** Form state that survives opening another page and coming back. Reset it once the form is saved. */
export function useDraft<T extends object>(key: string, blank: T): [T, (change: Partial<T>) => void, () => void] {
  const [value, setValue] = useState<T>(() => (drafts.get(key) as T | undefined) ?? blank);
  const update = useCallback((change: Partial<T>) => {
    if (!watching) {
      window.addEventListener('beforeunload', warnBeforeUnload);
      watching = true;
    }
    setValue((now) => {
      const next = { ...now, ...change };
      drafts.set(key, next);
      return next;
    });
  }, [key]);
  const reset = () => {
    drafts.delete(key);
    setValue(blank);
  };
  return [value, update, reset];
}
