import type { ReactNode } from 'react';

import { BrandMark, Wordmark } from '../shell/brand';

/** Sign-in, invitation and firm choice: one task, one column, on an open folder. */
export function AuthFrame({ title, detail, children }: { title: string; detail?: ReactNode; children: ReactNode }) {
  return (
    <div className="on-side grid min-h-dvh grid-rows-[1fr_auto] bg-side">
      <main className="mx-auto flex w-full max-w-[440px] flex-col justify-center px-4 py-12">
        <div className="flex">
          <div className="flex h-12 items-center gap-2 rounded-t-lg bg-sheet px-5"><BrandMark /><Wordmark /></div>
        </div>
        <div className="rounded-lg rounded-tl-none bg-sheet p-8 [&_:focus-visible]:outline-primary max-md:p-5">
          <h1 className="type-title text-2xl max-md:text-xl">{title}</h1>
          {detail && <p className="mt-1.5 text-muted">{detail}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </main>
      <p className="pb-6 text-center text-sm text-side-muted">Legal operations for law firms</p>
    </div>
  );
}
