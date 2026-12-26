import { cn } from '../../lib/cn';

/** A case file seen from the front: the tab, then the folder. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6 shrink-0 text-primary', className)} aria-hidden="true">
      <path d="M3 4.5h7.2a1.6 1.6 0 0 1 1.5 1.05l.75 2.05H3z" fill="currentColor" />
      <path d="M3 9.1h18v9a1.9 1.9 0 0 1-1.9 1.9H4.9A1.9 1.9 0 0 1 3 18.1z" fill="currentColor" opacity=".38" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn('text-lg leading-none font-[680] tracking-[-0.015em] [font-stretch:116%]', className)}>Lexora</span>;
}
