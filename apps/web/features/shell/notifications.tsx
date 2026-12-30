'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AtSign, Bell, Briefcase, CalendarClock, ListTodo, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { MatterTab } from '../../components/shared/matter-tab';
import { FormError, Skeleton } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Panel, Tooltip } from '../../components/ui/overlay';
import { activeWithin, watchActivity } from '../../lib/activity';
import { createNotificationsApi, type FirmNotification, type Notifications, type NotificationType } from '../../lib/api/notifications-api';
import { cn } from '../../lib/cn';
import { useFirm } from '../../lib/firm-context';
import { formatRelative } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { describeNotification, unreadLabel } from '../../lib/notifications';
import { keys } from '../../lib/queries';

const EVERY = 30_000;
const icons: Record<NotificationType, LucideIcon> = { matter_assigned: Briefcase, task_assigned: ListTodo, event_assigned: CalendarClock, event_changed: CalendarClock, mentioned: AtSign };

export function useNotifications() {
  const { orgId, can } = useFirm();
  return useQuery({
    queryKey: keys.notifications(orgId),
    queryFn: () => createNotificationsApi(orgId).list(!activeWithin(EVERY * 2)),
    enabled: can('matter.view'),
    refetchInterval: EVERY,
  });
}

/** Marks as read on the server, and shows the answer everywhere at once. */
function useMark(run: (api: ReturnType<typeof createNotificationsApi>, value: string) => Promise<Notifications>) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (value: string) => run(createNotificationsApi(orgId), value),
    onMutate: () => cache.cancelQueries({ queryKey: keys.notifications(orgId) }),
    onSuccess: (now) => cache.setQueryData(keys.notifications(orgId), now),
  });
}

/** The bell in the sidebar and on the phone bar. Green, because marigold means that something waits for a decision. */
export function NotificationBell({ onOpen, variant }: { onOpen: () => void; variant: 'wide' | 'compact' | 'phone' }) {
  const unread = useNotifications().data?.unread ?? 0;
  const { can } = useFirm();
  if (!can('matter.view')) return null;
  const count = unread > 0 && <span aria-hidden="true" className={cn('min-w-5 rounded-full bg-news px-1.5 text-center text-xs leading-5 font-[640] text-on-news tabular-nums', variant === 'wide' ? 'ml-auto' : 'absolute top-1 right-1')}>{unread > 99 ? '99+' : unread}</span>;
  const button = (
    <button type="button" onClick={onOpen} aria-label={`Notifications, ${unreadLabel(unread).toLowerCase()}`} className={variant === 'phone' ? 'relative grid size-11 shrink-0 place-items-center rounded-md'
      : cn('relative flex h-10 w-full items-center gap-3 rounded-md text-sm text-side-muted transition-colors duration-120 hover:bg-side-ink/8 hover:text-side-ink', variant === 'compact' ? 'justify-center' : 'px-3')}>
      <Bell className={variant === 'phone' ? 'size-5' : 'size-[18px] shrink-0'} aria-hidden="true" />{variant === 'wide' && <span>Notifications</span>}{count}
    </button>
  );
  return variant === 'compact' ? <Tooltip label="Notifications">{button}</Tooltip> : button;
}

function Item({ item, onFollow }: { item: FirmNotification; onFollow: () => void }) {
  const { orgId } = useFirm();
  const { title, detail, path } = describeNotification(item);
  const Icon = icons[item.type];
  return (
    <li className="border-t first:border-t-0">
      <Link href={firmPath(orgId, path)} onClick={onFollow} className="flex gap-3.5 px-6 py-4 transition-colors duration-120 hover:bg-sunken focus-visible:-outline-offset-2 max-md:px-4">
        <Icon className={cn('mt-0.5 size-5 shrink-0', item.read ? 'text-muted' : 'text-primary')} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className={cn('block break-words', !item.read && 'font-[600]')}>{title}</span>
          {detail && <span className="block text-sm break-words text-muted">{detail}</span>}
          <span className="block text-sm break-words text-muted">{item.matter.title}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted"><MatterTab number={item.matter.number} /><time dateTime={item.createdAt}>{formatRelative(item.createdAt)}</time></span>
        </span>
        {!item.read && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Unread</span></span>}
      </Link>
    </li>
  );
}

export function NotificationPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const { data, error } = useNotifications();
  const read = useMark((api, id) => api.markRead(id));
  const readAll = useMark((api, seenAt) => api.markAllRead(seenAt));
  const newest = data?.items[0]?.createdAt;
  function follow(item: FirmNotification) {
    // The news can be about something that the page has not loaded yet.
    void cache.invalidateQueries({ queryKey: keys.matters(orgId) });
    if (!item.read) read.mutate(item.id);
    onOpenChange(false);
  }
  return (
    <Panel flush open={open} onOpenChange={onOpenChange} title="Notifications" description={data && unreadLabel(data.unread)}
      footer={data && data.unread > 0 && newest ? <><span /><Button variant="secondary" loading={readAll.isPending} onClick={() => readAll.mutate(newest)}>Mark all as read</Button></> : undefined}>
      {(error || readAll.error) && <div className="p-6 max-md:p-4"><FormError error={readAll.error ?? error} /></div>}
      {!data && !error && <div role="status" className="grid gap-3 p-6"><span className="sr-only">Loading notifications</span><Skeleton className="h-16" /><Skeleton className="h-16" /></div>}
      {data?.items.length === 0 && <div className="px-6 py-10 max-md:px-4"><p className="type-title text-lg">Nothing new</p><p className="mt-1 text-muted">You will hear here when a Matter, a task or a court date is given to you, when a court date changes, and when someone mentions you.</p></div>}
      {!!data?.items.length && <ul aria-label="Notifications">{data.items.map((item) => <Item key={item.id} item={item} onFollow={() => follow(item)} />)}</ul>}
      {data?.items.length === 50 && <p className="border-t px-6 py-4 text-sm text-muted max-md:px-4">These are the newest 50.</p>}
    </Panel>
  );
}

/** Tells a screen reader when something new arrives, once and in words. */
export function NotificationNews() {
  const unread = useNotifications().data?.unread;
  const last = useRef<number>(undefined);
  const [news, setNews] = useState('');
  useEffect(watchActivity, []);
  useEffect(() => {
    if (unread === undefined) return;
    if (last.current !== undefined && unread > last.current) setNews(unreadLabel(unread));
    else if (last.current !== undefined && unread < last.current) setNews('');
    last.current = unread;
  }, [unread]);
  return <p role="status" className="sr-only">{news}</p>;
}
