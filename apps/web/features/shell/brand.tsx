import { cn } from '../../lib/cn';

/** An L cut like a file tab, holding one sheet. The same drawing is in app/icon.svg; see docs/frontend/BRAND.md. */
export function BrandMark({ className, onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6 shrink-0', onDark ? 'text-side-ink' : 'text-primary', className)} aria-hidden="true">
      <path d="M2.5 3.6A1.6 1.6 0 0 1 4.1 2h2.7a1.6 1.6 0 0 1 1.5 1.05L9 5v10.5h11.4A1.6 1.6 0 0 1 22 17.1v3.3a1.6 1.6 0 0 1-1.6 1.6H4.1a1.6 1.6 0 0 1-1.6-1.6z" fill="currentColor" />
      <path d="M11.5 3.2A1.2 1.2 0 0 1 12.7 2h5.1L22 6.2v5.6a1.2 1.2 0 0 1-1.2 1.2h-8.1a1.2 1.2 0 0 1-1.2-1.2z" className="fill-mark" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn('text-lg leading-none font-[680] tracking-[-0.015em] [font-stretch:116%]', className)}>Lexora</span>;
}
