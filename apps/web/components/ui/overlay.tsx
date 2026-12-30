'use client';

import { X } from 'lucide-react';
import Link from 'next/link';
import { AlertDialog, Dialog as RadixDialog, DropdownMenu, Tooltip as RadixTooltip } from 'radix-ui';
import type { ReactNode } from 'react';

import { cn } from '../../lib/cn';
import { Button } from './button';

/** Forms start at their first field. Panels without one keep the usual focus on Close. */
function focusFirstField(event: Event) {
  const field = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('input:not([type=radio]), select, textarea');
  if (!field) return;
  event.preventDefault();
  field.focus();
}

/** Undo in a note works while a panel is open, and pressing it does not close the panel. */
function keepOpenForNotes(event: { target: EventTarget | null; detail: { originalEvent: Event }; preventDefault: () => void }) {
  if ((event.detail.originalEvent.target as Element | null)?.closest('[data-sonner-toaster]')) event.preventDefault();
}

/** Escape closes an open list of suggestions first, and the panel only after that. */
function keepOpenForLists(event: KeyboardEvent) {
  if ((event.target as Element | null)?.closest('[data-keeps-escape]')) event.preventDefault();
}

const scrim = 'fixed inset-0 z-40 bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in';

/** A panel from the right for reading a record or a short form. Full width on phones. */
export function Panel({ open, onOpenChange, title, description, children, footer, reading = false, flush = false }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** For a record with fields that save at once. Focus starts on Close, so an arrow key cannot change one by accident. */
  reading?: boolean;
  /** For lists whose rows run edge to edge. */
  flush?: boolean;
}) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={scrim} />
        <RadixDialog.Content
          aria-describedby={undefined}
          onInteractOutside={keepOpenForNotes}
          onEscapeKeyDown={keepOpenForLists}
          onOpenAutoFocus={reading ? undefined : focusFirstField}
          className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[520px] flex-col bg-raised shadow-lift outline-none data-[state=closed]:animate-panel-out data-[state=open]:animate-panel-in"
        >
          <header className="flex items-start justify-between gap-4 border-b px-6 py-5 max-md:px-4">
            <div className="min-w-0">
              <RadixDialog.Title className="type-title text-lg break-words">{title}</RadixDialog.Title>
              {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
            </div>
            <RadixDialog.Close asChild><Button variant="ghost" size="icon" className="-mt-1 -mr-2" aria-label="Close"><X /></Button></RadixDialog.Close>
          </header>
          <div className={cn('flex-1 overflow-y-auto', !flush && 'px-6 py-6 max-md:px-4')}>{children}</div>
          {footer && <footer className="flex items-center justify-between gap-3 border-t px-6 py-4 max-md:px-4">{footer}</footer>}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export function Dialog({ open, onOpenChange, title, description, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={cn(scrim, 'grid place-items-center overflow-y-auto p-4')}>
          <RadixDialog.Content aria-describedby={undefined} onInteractOutside={keepOpenForNotes} onOpenAutoFocus={focusFirstField} className="relative w-full max-w-[480px] rounded-lg bg-raised p-6 shadow-lift outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in">
            <RadixDialog.Title className="type-title pr-10 text-lg">{title}</RadixDialog.Title>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            <RadixDialog.Close asChild><Button variant="ghost" size="icon" className="absolute top-4 right-4" aria-label="Close"><X /></Button></RadixDialog.Close>
            <div className="mt-5">{children}</div>
          </RadixDialog.Content>
        </RadixDialog.Overlay>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** Asked before anything that removes access or cannot be undone. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, danger = false, busy = false, onConfirm, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={cn(scrim, 'grid place-items-center overflow-y-auto p-4')}>
          <AlertDialog.Content className="w-full max-w-[440px] rounded-lg bg-raised p-6 shadow-lift outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in">
            <AlertDialog.Title className="type-title text-lg">{title}</AlertDialog.Title>
            <AlertDialog.Description className="mt-1.5 text-muted">{description}</AlertDialog.Description>
            {children && <div className="mt-4">{children}</div>}
            <div className="mt-6 flex justify-end gap-2">
              <AlertDialog.Cancel asChild><Button variant="secondary" disabled={busy}>Cancel</Button></AlertDialog.Cancel>
              <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Overlay>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export function Menu({ trigger, children, align = 'end' }: { trigger: ReactNode; children: ReactNode; align?: 'start' | 'end' }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={6} collisionPadding={12} className="z-50 min-w-52 rounded-lg border bg-raised p-1 shadow-lift data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in">
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const menuItem = 'flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-sm outline-none transition-colors duration-75 max-md:min-h-11 data-disabled:opacity-45 [&_svg]:size-4 [&_svg]:text-muted';

export function MenuItem({ onSelect, danger, disabled, children }: { onSelect: () => void; danger?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <DropdownMenu.Item disabled={disabled} onSelect={onSelect} className={cn(
      menuItem,
      danger ? 'text-red data-highlighted:bg-red-tint [&_svg]:text-red' : 'data-highlighted:bg-tint',
    )}>
      {children}
    </DropdownMenu.Item>
  );
}

/** A menu item that goes to a page, so it can also be opened in a new tab. */
export function MenuLink({ href, current, children }: { href: string; current?: boolean; children: ReactNode }) {
  return <DropdownMenu.Item asChild><Link href={href} aria-current={current ? 'page' : undefined} className={cn(menuItem, 'data-highlighted:bg-tint', current && 'font-[640] text-primary [&_svg]:text-primary')}>{children}</Link></DropdownMenu.Item>;
}

export function MenuNote({ children }: { children: ReactNode }) {
  return <DropdownMenu.Label className="px-2.5 py-1.5 text-xs text-muted">{children}</DropdownMenu.Label>;
}

export function MenuLine() {
  return <DropdownMenu.Separator className="my-1 h-px bg-line" />;
}

export function Tooltip({ label, side = 'right', children }: { label: string; side?: 'right' | 'bottom'; children: ReactNode }) {
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content side={side} sideOffset={8} className="z-50 rounded-md bg-ink px-2 py-1 text-xs text-bg data-[state=closed]:animate-fade-out data-[state=delayed-open]:animate-fade-in">{label}</RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}
