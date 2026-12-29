import type { ReactNode } from 'react';

import { TAGLINE, TAGLINE_BN } from '../../lib/brand';
import { BrandMark, Wordmark } from '../shell/brand';

/**
 * Sign-in, invitation and firm choice: one task, one column, on an open folder.
 * With `firm`, the firm's name is on the tab and Lexora steps back to the footer,
 * because an invited person knows the firm and not the software.
 */
export function AuthFrame({ title, detail, firm, children }: { title: string; detail?: ReactNode; firm?: string; children: ReactNode }) {
  return (
    <div className="on-side grid min-h-dvh grid-rows-[1fr_auto] bg-side">
      <main className="mx-auto flex w-full max-w-[440px] flex-col justify-center px-4 py-12">
        <div className="flex">
          <div className="flex min-h-12 min-w-0 items-center gap-2 rounded-t-lg bg-sheet px-5 py-2">
            {firm ? <span className="type-title min-w-0 text-lg break-words">{firm}</span> : <><BrandMark /><Wordmark /></>}
          </div>
        </div>
        <div className="rounded-lg rounded-tl-none bg-sheet p-8 [&_:focus-visible]:outline-primary max-md:p-5">
          <h1 className="type-title text-2xl max-md:text-xl">{title}</h1>
          {detail && <p className="mt-1.5 text-muted">{detail}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </main>
      <footer className="grid justify-items-center gap-0.5 px-4 pb-6 text-center text-sm text-side-muted">
        {firm ? <SentWith onDark /> : <><p>{TAGLINE}</p><p lang="bn">{TAGLINE_BN}</p></>}
      </footer>
    </div>
  );
}

/** Lexora's small signature under anything a firm sends. */
export function SentWith({ onDark = false }: { onDark?: boolean }) {
  return <p className="flex items-center gap-1.5 text-sm">Sent with <BrandMark onDark={onDark} className="size-4" /><Wordmark className={onDark ? 'text-sm text-side-ink' : 'text-sm text-ink'} /></p>;
}
