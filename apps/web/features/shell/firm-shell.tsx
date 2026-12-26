'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Building2, ChevronsUpDown, Check, Inbox, LayoutDashboard, LogOut, Menu as MenuIcon, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, Users, X } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { LoadError, Skeleton } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Menu, MenuItem, MenuLine, MenuNote, Tooltip } from '../../components/ui/overlay';
import { getCurrentUser, logout, type SafeAuthContext } from '../../lib/auth-api';
import { cn } from '../../lib/cn';
import { FirmProvider, type FirmValue } from '../../lib/firm-context';
import { initials, sentence } from '../../lib/format';
import { firmPath, firmSections, isCurrentSection, type Section, type SectionKey } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { useTheme } from '../../lib/theme';
import { BrandMark, Wordmark } from './brand';
import { CommandPalette } from './command-palette';

const icons: Record<SectionKey, typeof Inbox> = { overview: LayoutDashboard, intake: Inbox, matters: Briefcase, clients: Building2, people: Users };
const SIDEBAR_KEY = 'lexora-sidebar';

function Avatar({ name }: { name: string }) {
  return <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-[600] text-on-primary">{initials(name)}</span>;
}

function SidebarContent({ sections, value, context, compact, markerId, signOut, onNavigate }: {
  sections: Section[];
  value: FirmValue;
  context: SafeAuthContext;
  compact: boolean;
  markerId: string;
  signOut: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [theme, toggleTheme] = useTheme();
  const { firm, identity } = value;
  return (
    <>
      <div className="px-3">
        <Menu align="start" trigger={(
          <button type="button" aria-label={`Firm: ${firm.organizationName}`} className={cn('flex min-h-13 w-full items-center gap-3 rounded-md px-2 text-left transition-colors duration-120 hover:bg-ink/6 data-[state=open]:bg-ink/6', compact && 'justify-center px-0')}>
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md border border-control text-xs font-[600]">{initials(firm.organizationName)}</span>
            {!compact && <><span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm leading-[18px] font-[600]">{firm.organizationName}</span><span className="block truncate text-xs text-muted">{sentence(firm.role)}</span></span><ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden="true" /></>}
          </button>
        )}>
          <MenuNote>{context.memberships.length > 1 ? 'Switch firm' : 'Your firm'}</MenuNote>
          {context.memberships.map((item) => (
            <MenuItem key={item.organizationId} onSelect={() => { if (item.organizationId !== firm.organizationId) router.push(firmPath(item.organizationId)); }}>
              <span className="min-w-0 flex-1 truncate">{item.organizationName}</span>
              {item.organizationId === firm.organizationId && <Check aria-label="Current firm" />}
            </MenuItem>
          ))}
        </Menu>
      </div>

      <nav aria-label="Main" className="mt-4 flex-1 overflow-y-auto px-3">
        <ul className="grid gap-1">
          {sections.map((section) => {
            const Icon = icons[section.key];
            const current = isCurrentSection(section, pathname);
            const link = (
              <Link href={section.href} onClick={onNavigate} aria-current={current ? 'page' : undefined} aria-label={compact ? section.label : undefined} className={cn(
                'relative flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-120 max-md:h-12 max-md:text-base',
                compact && 'justify-center px-0',
                current ? 'font-[600] text-primary' : 'text-ink hover:bg-ink/6',
              )}>
                {current && <motion.span layoutId={markerId} className="absolute inset-0 rounded-md bg-bg shadow-[0_1px_2px_rgb(12_40_29/10%)]" transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }} />}
                <Icon className="relative size-[18px] shrink-0" aria-hidden="true" />
                {!compact && <span className="relative">{section.label}</span>}
              </Link>
            );
            return <li key={section.key}>{compact ? <Tooltip label={section.label}>{link}</Tooltip> : link}</li>;
          })}
        </ul>
      </nav>

      <div className="px-3 pt-2 pb-3">
        <Menu align="start" trigger={(
          <button type="button" aria-label={`Account: ${identity.fullName}`} className={cn('flex min-h-13 w-full items-center gap-3 rounded-md px-2 text-left transition-colors duration-120 hover:bg-ink/6 data-[state=open]:bg-ink/6', compact && 'justify-center px-0')}>
            <Avatar name={identity.fullName} />
            {!compact && <span className="min-w-0 flex-1"><span className="block truncate text-sm leading-5 font-[540]">{identity.fullName}</span><span className="block truncate text-xs text-muted">{identity.email}</span></span>}
          </button>
        )}>
          <MenuNote>{identity.email}</MenuNote>
          <MenuItem onSelect={toggleTheme}>{theme === 'dark' ? <Sun /> : <Moon />}{theme === 'dark' ? 'Use light mode' : 'Use dark mode'}</MenuItem>
          <MenuLine />
          <MenuItem onSelect={signOut}><LogOut />Sign out</MenuItem>
        </Menu>
      </div>
    </>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" role="status">
      <span className="sr-only">Opening your firm</span>
      <div className="w-60 bg-side p-5 max-lg:hidden"><Skeleton className="h-6 w-28" /><Skeleton className="mt-8 h-10 w-full" />{[0, 1, 2, 3].map((n) => <Skeleton key={n} className="mt-3 h-8 w-full" />)}</div>
      <div className="flex-1 px-10 py-20 max-md:px-4"><Skeleton className="h-8 w-64" /><Skeleton className="mt-8 h-40 w-full" /></div>
    </div>
  );
}

export function FirmShell({ orgId, children }: { orgId: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: getCurrentUser, staleTime: 60_000 });
  const [compact, setCompact] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => { try { setCompact(localStorage.getItem(SIDEBAR_KEY) === 'compact'); } catch { /* Default width. */ } }, []);

  const firm = me.data?.memberships.find((item) => item.organizationId === orgId);
  const notMember = Boolean(me.data && !firm);
  useEffect(() => { if (notMember) router.replace('/firms'); }, [notMember, router]);

  const value = useMemo<FirmValue | null>(() => {
    if (!me.data || !firm) return null;
    const allowed = new Set(firm.permissions);
    return { orgId, firm, identity: me.data.identity, can: (permission) => allowed.has(permission) };
  }, [firm, me.data, orgId]);

  async function signOut() {
    try {
      await logout();
      client.clear();
      window.location.replace('/login');
    } catch (error) {
      notify.failed(error, 'Could not sign out');
    }
  }

  function toggleCompact() {
    setCompact((now) => {
      try { localStorage.setItem(SIDEBAR_KEY, now ? 'wide' : 'compact'); } catch { /* Lasts for this visit only. */ }
      return !now;
    });
  }

  if (me.isError && !value) return <main className="mx-auto max-w-xl px-4 py-20"><LoadError error={me.error} what="your firm" onRetry={() => void me.refetch()} /></main>;
  if (!value || !me.data) return <ShellSkeleton />;

  const sections = firmSections(orgId, value.firm.permissions);
  const shared = { sections, value, context: me.data, signOut: () => void signOut() };
  return (
    <FirmProvider value={value}>
      <a href="#main" className="fixed top-2 left-2 z-50 -translate-y-16 rounded-md bg-primary px-4 py-2 text-sm text-on-primary transition-transform focus:translate-y-0">Skip to content</a>
      <div className="flex min-h-dvh">
        <motion.aside initial={false} animate={{ width: compact ? 72 : 244 }} transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }} className="sticky top-0 flex h-dvh shrink-0 flex-col overflow-hidden bg-side max-lg:hidden">
          <div className={cn('flex h-16 items-center px-5', compact ? 'justify-center px-0' : 'justify-between')}>
            {!compact && <Link href={firmPath(orgId)} aria-label="Lexora, overview" className="flex items-center gap-2 rounded-sm"><BrandMark /><Wordmark /></Link>}
            <Button variant="ghost" size="icon" className={compact ? '' : '-mr-2'} aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleCompact}>{compact ? <PanelLeftOpen /> : <PanelLeftClose />}</Button>
          </div>
          <SidebarContent {...shared} compact={compact} markerId="nav-wide" />
        </motion.aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-2 bg-bg/92 px-10 backdrop-blur-sm max-xl:px-6 max-lg:border-b max-md:h-14 max-md:px-2">
            <Dialog.Root open={drawer} onOpenChange={setDrawer}>
              <Dialog.Trigger asChild><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu"><MenuIcon /></Button></Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
                <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-40 flex w-[min(84vw,300px)] flex-col bg-side shadow-lift outline-none data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in">
                  <Dialog.Title className="sr-only">Menu</Dialog.Title>
                  <div className="flex h-16 items-center justify-between pr-3 pl-5"><span className="flex items-center gap-2"><BrandMark /><Wordmark /></span><Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close menu"><X /></Button></Dialog.Close></div>
                  <SidebarContent {...shared} compact={false} markerId="nav-drawer" onNavigate={() => setDrawer(false)} />
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <Link href={firmPath(orgId)} aria-label="Lexora, overview" className="lg:hidden"><Wordmark /></Link>
            <button type="button" onClick={() => setSearching(true)} className="ml-auto flex h-9 w-72 items-center gap-2.5 rounded-md bg-sunken px-3 text-sm text-muted transition-colors duration-120 hover:bg-tint hover:text-ink max-md:size-11 max-md:justify-center max-md:bg-transparent max-md:p-0">
              <Search className="size-4 max-md:size-5" aria-hidden="true" /><span className="max-md:sr-only">Search this firm</span>
              <kbd className="ml-auto rounded-sm border border-control/50 px-1.5 font-sans text-xs max-md:hidden" aria-hidden="true">Ctrl K</kbd>
            </button>
          </header>
          <motion.main key={pathname} id="main" tabIndex={-1} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.14 }} className="mx-auto w-full max-w-[1240px] flex-1 px-10 pt-4 pb-20 outline-none max-xl:px-6 max-md:px-4">
            {children}
          </motion.main>
        </div>
      </div>
      <CommandPalette open={searching} onOpenChange={setSearching} sections={sections} signOut={() => void signOut()} />
    </FirmProvider>
  );
}
