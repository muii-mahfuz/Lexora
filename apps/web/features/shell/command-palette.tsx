'use client';

import { Command } from 'cmdk';
import { Briefcase, Building2, CornerDownLeft, Inbox, LogOut, Moon, Plus, Search, Sun, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { useEffect, type ReactNode } from 'react';

import { MatterTab } from '../../components/shared/matter-tab';
import { useFirm } from '../../lib/firm-context';
import { firmPath, type Section } from '../../lib/navigation';
import { useClients, useIntakes, useMatters } from '../../lib/queries';
import { useTheme } from '../../lib/theme';

const item = 'flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-3 py-1.5 text-sm outline-none data-[selected=true]:bg-tint max-md:min-h-11 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted';

function Group({ heading, children }: { heading: string; children: ReactNode }) {
  return <Command.Group heading={heading} className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted">{children}</Command.Group>;
}

function Results({ sections, close, signOut }: { sections: Section[]; close: () => void; signOut: () => void }) {
  const router = useRouter();
  const { orgId, can } = useFirm();
  const matters = useMatters(); const intakes = useIntakes(); const clients = useClients();
  const [theme, toggleTheme] = useTheme();
  const go = (href: string) => { close(); router.push(href); };
  return (
    <Command.List className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
      <Command.Empty className="px-3 py-8 text-center text-sm text-muted">Nothing matches. Try a name or a Matter number.</Command.Empty>
      <Group heading="Go to">
        {sections.map((section) => <Command.Item key={section.key} value={`go ${section.label}`} onSelect={() => go(section.href)} className={item}><CornerDownLeft />{section.label}</Command.Item>)}
      </Group>
      {(can('intake.register') || can('client.manage') || can('invite.internal')) && (
        <Group heading="Do">
          {can('intake.register') && <Command.Item value="new intake request" onSelect={() => go(firmPath(orgId, '/intake?new=1'))} className={item}><Plus />New intake request</Command.Item>}
          {can('client.manage') && <Command.Item value="add client" onSelect={() => go(firmPath(orgId, '/clients?new=1'))} className={item}><Plus />Add client</Command.Item>}
          {can('invite.internal') && <Command.Item value="invite staff member" onSelect={() => go(firmPath(orgId, '/members?new=1'))} className={item}><UserPlus />Invite someone</Command.Item>}
        </Group>
      )}
      {!!matters.data?.length && <Group heading="Matters">{matters.data.map((row) => (
        <Command.Item key={row.id} value={`${row.number} ${row.title} ${row.client.name} ${row.id}`} onSelect={() => go(firmPath(orgId, `/matters/${row.id}`))} className={item}><Briefcase /><span className="min-w-0 flex-1 truncate">{row.title}</span><MatterTab number={row.number} /></Command.Item>
      ))}</Group>}
      {!!intakes.data?.length && <Group heading="Intake requests">{intakes.data.map((row) => (
        <Command.Item key={row.id} value={`intake ${row.applicantName} ${row.id}`} onSelect={() => go(firmPath(orgId, `/intake/${row.id}`))} className={item}><Inbox /><span className="truncate">{row.applicantName}</span></Command.Item>
      ))}</Group>}
      {!!clients.data?.length && <Group heading="Clients">{clients.data.map((row) => (
        <Command.Item key={row.id} value={`client ${row.name} ${row.id}`} onSelect={() => go(firmPath(orgId, `/clients?client=${row.id}`))} className={item}><Building2 /><span className="truncate">{row.name}</span></Command.Item>
      ))}</Group>}
      <Group heading="Account">
        <Command.Item value="switch theme dark light" onSelect={() => { toggleTheme(); close(); }} className={item}>{theme === 'dark' ? <Sun /> : <Moon />}{theme === 'dark' ? 'Use light mode' : 'Use dark mode'}</Command.Item>
        <Command.Item value="sign out" onSelect={() => { close(); signOut(); }} className={item}><LogOut />Sign out</Command.Item>
      </Group>
    </Command.List>
  );
}

export function CommandPalette({ open, onOpenChange, sections, signOut }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: Section[];
  signOut: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      onOpenChange(!open);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-4 top-[12vh] z-50 mx-auto max-w-[600px] overflow-hidden rounded-lg bg-raised shadow-lift outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in">
          <Dialog.Title className="sr-only">Search this firm</Dialog.Title>
          <Command loop label="Search this firm">
            <div className="flex items-center gap-3 border-b px-5">
              <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
              <Command.Input placeholder="Search Matters, clients and requests" className="h-13 w-full bg-transparent text-base outline-none max-md:text-[16px]" />
            </div>
            <Results sections={sections} close={() => onOpenChange(false)} signOut={signOut} />
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
