'use client';

import { ArrowLeft, CircleAlert, Lock, RefreshCw, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useId, type ReactNode } from 'react';

import { ApiClientError } from '../../lib/api-client';
import { cn } from '../../lib/cn';
import { formatDateTime } from '../../lib/format';
import { Button } from '../ui/button';

export function PageHeader({ title, detail, back, actions }: {
  title: ReactNode;
  detail?: ReactNode;
  back?: { label: string; href: string };
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 max-md:mb-4">
      <div className="min-w-0 max-md:flex-1">
        {back && (
          <Link href={back.href} className="-ml-2 mb-1 inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-muted transition-colors duration-120 hover:bg-ink/6 hover:text-ink max-md:h-11">
            <ArrowLeft className="size-4" aria-hidden="true" />{back.label}
          </Link>
        )}
        <h1 className="type-title text-2xl break-words max-md:text-xl">{title}</h1>
        {detail && <p className="mt-1 max-w-[70ch] text-muted">{detail}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Empty({ title, children, action, bare = false }: { title: string; children?: ReactNode; action?: ReactNode; bare?: boolean }) {
  return (
    <div className={cn('grid animate-fade-in justify-items-start gap-1 px-6 py-10', bare ? 'border-t' : 'rounded-xl border bg-sheet')}>
      <p className="type-title text-lg">{title}</p>
      {children && <p className="max-w-[60ch] text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** What went wrong and what to do next, for anything that failed to load. */
export function LoadError({ error, what, onRetry }: { error: unknown; what: string; onRetry?: () => void }) {
  const known = error instanceof ApiClientError ? error : null;
  const denied = known?.status === 403;
  const missing = known?.status === 404;
  const Icon = denied ? Lock : missing ? SearchX : CircleAlert;
  return (
    <div role="alert" className="grid animate-fade-in justify-items-start gap-1 rounded-xl border bg-sheet px-6 py-10">
      <Icon className="mb-2 size-6 text-muted" aria-hidden="true" />
      <p className="type-title text-lg">{denied ? 'You do not have access' : missing ? `This ${what} could not be found` : `Could not load ${what}`}</p>
      <p className="max-w-[60ch] text-muted">
        {denied ? 'Ask a firm administrator if you need it for your work.'
          : missing ? 'The link may be wrong, or the record belongs to another firm.'
            : known?.status === 0 ? 'Check your connection, then try again.' : 'Something failed on the server. Try again in a moment.'}
      </p>
      {known?.requestId && !denied && !missing && <p className="text-xs text-muted">Reference for support: {known.requestId}</p>}
      {!denied && !missing && onRetry && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}><RefreshCw /> Try again</Button>}
    </div>
  );
}

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="flex animate-fade-in gap-2 rounded-md bg-red-tint px-3.5 py-2.5 text-sm text-red">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {error instanceof Error ? error.message : 'Something went wrong. Try again.'}
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('block animate-pulse rounded-md bg-ink/8', className)} />;
}

export function LoadingRows({ rows = 5, label }: { rows?: number; label: string }) {
  return (
    <div role="status" className="overflow-hidden rounded-xl border bg-sheet">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex h-[57px] items-center gap-6 border-b px-5 last:border-b-0">
          <Skeleton className="h-4 w-2/5" /><Skeleton className="h-4 w-1/5 max-md:hidden" /><Skeleton className="ml-auto h-6 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function Facts({ items, className }: { items: Array<{ label: string; value: ReactNode } | null | false | undefined>; className?: string }) {
  return (
    <dl className={cn('grid gap-4', className)}>
      {items.map((item) => item && (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs text-muted">{item.label}</dt>
          <dd className="mt-0.5 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One white sheet on the desk: a titled piece of work or a list. */
export function Sheet({ title, action, children, className, flush = false }: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** For lists whose rows run edge to edge. */
  flush?: boolean;
}) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={cn('min-w-0 rounded-xl border bg-sheet', className)}>
      {title && (
        <div className="flex min-h-14 items-center justify-between gap-4 px-6 pt-4 max-md:px-4">
          <h2 id={id} className="type-title text-lg">{title}</h2>{action}
        </div>
      )}
      <div className={cn(flush ? (title && 'pt-2') : cn('px-6 pb-6 max-md:px-4 max-md:pb-5', title ? 'pt-2' : 'pt-6 max-md:pt-5'))}>{children}</div>
    </section>
  );
}

/** Filters and search on top of the list they act on. */
export function ListSheet({ filters, search, children }: { filters?: ReactNode; search?: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-clip rounded-xl border bg-sheet">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 max-md:p-2">{filters}{search}</div>
      {children}
    </div>
  );
}

/** Nothing in the list for this filter. Sits inside the sheet, so the filters stay in reach. */
export function NoRows({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="grid animate-fade-in justify-items-start gap-4 border-t px-5 py-10"><p className="type-title text-lg">{title}</p>{action}</div>;
}

/** What happened to a record, oldest first. */
export function History({ events }: { events: Array<{ label: string; at: string | null; by?: string | undefined; note?: string | null } | null | false | undefined> }) {
  return (
    <ol className="grid">
      {events.map((event) => event && (
        <li key={event.label} className="relative grid grid-cols-[12px_1fr] gap-x-3 pb-5 last:pb-0 before:absolute before:top-3 before:-bottom-1.5 before:left-[5px] before:w-0.5 before:bg-line last:before:hidden">
          <span aria-hidden="true" className="relative mt-[6px] size-3 rounded-full border-2 border-primary bg-sheet" />
          <div className="min-w-0">
            <p className="font-[560]">{event.label}</p>
            <p className="text-sm text-muted">{[event.at && formatDateTime(event.at), event.by].filter(Boolean).join(', ')}</p>
            {event.note && <p className="mt-1.5 max-w-[70ch] text-sm whitespace-pre-wrap">{event.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
