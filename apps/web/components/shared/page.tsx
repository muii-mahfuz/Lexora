'use client';

import { ChevronRight, CircleAlert, Lock, RefreshCw, SearchX } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ApiClientError } from '../../lib/api-client';
import { cn } from '../../lib/cn';
import { Button } from '../ui/button';

export function PageHeader({ title, detail, back, actions }: {
  title: ReactNode;
  detail?: ReactNode;
  back?: { label: string; href: string };
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back && (
          <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1 text-sm text-muted">
            <Link href={back.href} className="rounded-sm transition-colors duration-120 hover:text-primary hover:underline">{back.label}</Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </nav>
        )}
        <h1 className="type-title text-2xl break-words max-md:text-xl">{title}</h1>
        {detail && <p className="mt-1 max-w-[70ch] text-muted">{detail}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid animate-fade-in justify-items-start gap-1 rounded-lg bg-sunken px-6 py-10">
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
    <div role="alert" className="grid animate-fade-in justify-items-start gap-1 rounded-lg bg-sunken px-6 py-10">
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
    <div role="status" className="border-t">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex h-[57px] items-center gap-6 border-b px-3">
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

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-3 flex items-center justify-between gap-4"><h2 className="type-title text-lg">{children}</h2>{action}</div>;
}
