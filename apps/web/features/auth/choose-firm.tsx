'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { LoadError, Skeleton } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { ApiClientError } from '../../lib/api-client';
import { getCurrentUser, logout } from '../../lib/auth-api';
import { clearDrafts } from '../../lib/drafts';
import { selectFirm } from '../../lib/firm-selection';
import { initials, sentence } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { AuthFrame } from './auth-frame';

export function ChooseFirm() {
  const router = useRouter();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });
  const signedOut = me.error instanceof ApiClientError && me.error.status === 401;
  const only = me.data ? selectFirm(me.data.memberships.map((firm) => firm.organizationId)) : null;

  useEffect(() => {
    if (signedOut) router.replace('/login');
    else if (only) router.replace(firmPath(only));
  }, [only, router, signedOut]);

  const signOut = useMutation({
    mutationFn: logout,
    onSuccess: () => { client.clear(); clearDrafts(); router.replace('/login'); },
    onError: (error) => notify.failed(error, 'Could not sign out'),
  });

  if (me.isError && !signedOut) return <AuthFrame title="Choose a firm"><LoadError error={me.error} what="your firms" onRetry={() => void me.refetch()} /></AuthFrame>;
  if (!me.data || only) return <AuthFrame title="Opening your workspace"><div role="status" className="grid gap-3"><span className="sr-only">Loading</span><Skeleton className="h-14" /><Skeleton className="h-14" /></div></AuthFrame>;

  const firms = me.data.memberships;
  return (
    <AuthFrame title={firms.length ? 'Choose a firm' : 'No firm access'} detail={firms.length ? `Signed in as ${me.data.identity.fullName}` : `${me.data.identity.email} has no active firm. Ask a firm administrator to invite you or restore your access.`}>
      {firms.length > 0 && (
        <ul className="-mx-3 grid gap-1">
          {firms.map((firm) => (
            <li key={firm.membershipId}>
              <Link href={firmPath(firm.organizationId)} className="group flex min-h-15 items-center gap-3 rounded-md px-3 transition-colors duration-120 hover:bg-tint">
                <span aria-hidden="true" className="grid size-9 place-items-center rounded-md border border-control text-sm font-[600]">{initials(firm.organizationName)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-[560]">{firm.organizationName}</span><span className="block text-sm text-muted">{sentence(firm.role)}</span></span>
                <ChevronRight aria-hidden="true" className="size-4 text-muted transition-transform duration-120 group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" className="mt-6 w-full" loading={signOut.isPending} onClick={() => signOut.mutate()}>Sign out</Button>
    </AuthFrame>
  );
}
