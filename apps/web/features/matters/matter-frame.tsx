'use client';

import { Lock } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { LoadError, PageHeader, Skeleton } from '../../components/shared/page';
import { Status } from '../../components/shared/status';
import { Select } from '../../components/ui/field';
import { cn } from '../../lib/cn';
import { useFirm } from '../../lib/firm-context';
import { currentMatterTab, firmPath, matterTabs, type MatterTab } from '../../lib/navigation';
import { useMatter } from '../../lib/queries';

/** Links, so that each tab has its own address. One drop-down on a phone, where the tabs would not fit. */
function MatterNav({ tabs }: { tabs: MatterTab[] }) {
  const router = useRouter();
  const current = currentMatterTab(tabs, usePathname());
  return (
    <nav aria-label="Matter" className="rounded-xl border bg-sheet px-2 max-md:p-2">
      <ul className="flex gap-1 max-md:hidden">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link href={tab.href} aria-current={tab === current ? 'page' : undefined} className={cn(
              'relative flex h-12 items-center rounded-md px-3 text-sm whitespace-nowrap transition-colors duration-120 focus-visible:-outline-offset-2',
              tab === current ? 'font-[600] text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-primary' : 'text-muted hover:text-ink',
            )}>{tab.label}</Link>
          </li>
        ))}
      </ul>
      <div className="md:hidden">
        <Select aria-label="Part of this Matter" value={current?.href} onChange={(event) => router.push(event.target.value)}>
          {tabs.map((tab) => <option key={tab.href} value={tab.href}>{tab.label}</option>)}
        </Select>
      </div>
    </nav>
  );
}

/** What every page of a Matter shares: its name, its number and state, which stay in view, and its tabs. */
export function MatterFrame({ matterId, children }: { matterId: string; children: ReactNode }) {
  const { orgId } = useFirm();
  const matter = useMatter(matterId);
  const heading = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // An error replaces the heading, so a retry brings a new one to watch.
  const shown = Boolean(matter.data) && !matter.isError;

  useEffect(() => {
    if (!heading.current) return;
    const watch = new IntersectionObserver(([entry]) => setScrolled(entry ? !entry.isIntersecting : false), { rootMargin: '-56px 0px 0px' });
    watch.observe(heading.current);
    return () => watch.disconnect();
  }, [shown]);

  const back = { label: 'Matters', href: firmPath(orgId, '/matters') };
  if (matter.isError) return <><PageHeader back={back} title="Matter" /><LoadError error={matter.error} what="Matter" onRetry={() => void matter.refetch()} /></>;
  if (!matter.data) return <div role="status"><span className="sr-only">Loading the Matter</span><Skeleton className="h-8 w-72" /><Skeleton className="mt-8 h-72 w-full" /></div>;

  const { number, title, client, state } = matter.data;
  const tabs = matterTabs(orgId, matterId);
  return (
    <>
      <div ref={heading}><PageHeader back={back} title={title} detail={`For ${client.name}`} /></div>
      <div data-matter-bar className={cn('sticky top-0 z-20 -mx-2 bg-bg px-2 pt-2 max-md:top-14', tabs.length > 1 && 'pb-3', scrolled && 'border-b')}>
        <div className="flex items-end gap-4 pr-1 pl-4 max-md:gap-3">
          <span className="type-ref -mb-px shrink-0 rounded-t-lg border border-b-0 bg-sheet px-4 text-lg leading-10 whitespace-nowrap text-primary max-md:text-base max-md:leading-10">{number}</span>
          {/* The heading above already says this to a screen reader. */}
          <span aria-hidden="true" className={cn('min-w-0 flex-1 truncate pb-2.5 font-[600] transition-opacity duration-120', !scrolled && 'opacity-0')}>{scrolled && title}</span>
          <span className="shrink-0 pb-2"><Status value={state} /></span>
        </div>
        {tabs.length > 1 && <MatterNav tabs={tabs} />}
      </div>
      <div className={cn(tabs.length > 1 && 'pt-3 max-md:pt-1')}>
        {state === 'closed' && <p className="mb-4 flex items-center gap-2.5 rounded-md bg-ink/6 px-4 py-3 text-sm"><Lock className="size-4 shrink-0 text-muted" aria-hidden="true" />This Matter is closed. You can read everything in it, but nothing can be changed.</p>}
        {children}
      </div>
    </>
  );
}
