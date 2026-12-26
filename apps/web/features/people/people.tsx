'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ellipsis, RefreshCw, ShieldOff, Undo2, UserCog, UserPlus, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { DataTable, matchesSearch, SearchBox, type Column } from '../../components/shared/data-table';
import { Empty, LoadError, LoadingRows, PageHeader } from '../../components/shared/page';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { ConfirmDialog, Menu, MenuItem, MenuLine, MenuNote } from '../../components/ui/overlay';
import { Tabs } from '../../components/ui/tabs';
import { decideInvitation, resendInvitation, revokeInvitation, transitionMember, type FirmMember, type InvitationRow } from '../../lib/api/people-api';
import { useFirm } from '../../lib/firm-context';
import { formatDate, formatRelative, initials, sentence } from '../../lib/format';
import { notify } from '../../lib/notify';
import { useInvitations, useMembers } from '../../lib/queries';
import { useUrlState } from '../../lib/use-url-state';
import { ChangeOwner, ChangeRole, InviteDialog, RejectDialog } from './people-dialogs';

type View = 'members' | 'invitations' | 'approvals';
type Open =
  | { kind: 'suspend' | 'reactivate'; member: FirmMember }
  | { kind: 'revoke' | 'approve' | 'reject' | 'role' | 'owner'; invitation: InvitationRow };

const memberColumns: Column<FirmMember>[] = [
  { key: 'name', header: 'Name', sort: (row) => row.identity?.fullName ?? row.email, cell: (row) => (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-tint text-sm font-[600] text-primary">{initials(row.identity?.fullName ?? row.email)}</span>
      <span className="min-w-0"><span className="block font-[560]">{row.identity?.fullName ?? row.email}</span>{row.identity && <span className="block truncate text-sm text-muted">{row.email}</span>}</span>
    </span>
  ) },
  { key: 'role', header: 'Role', sort: (row) => row.role, cell: (row) => sentence(row.role) },
  { key: 'joined', wideOnly: true, header: 'Joined', sort: (row) => row.activatedAt ?? '', cell: (row) => (row.activatedAt ? formatDate(row.activatedAt) : '') },
  { key: 'state', header: 'Access', sort: (row) => row.state, cell: (row) => <Status value={row.state} /> },
];

function RowMenu({ name, children }: { name: string; children: ReactNode }) {
  return <Menu trigger={<Button variant="ghost" size="icon" aria-label={`Actions for ${name}`}><Ellipsis /></Button>}>{children}</Menu>;
}

export function People() {
  const { orgId, firm, can } = useFirm();
  const cache = useQueryClient();
  const members = useMembers(); const invitations = useInvitations();
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Open | null>(null);
  const [closing, setClosing] = useState<Open | null>(null);
  const view: View = params.get('view') === 'invitations' ? 'invitations' : params.get('view') === 'approvals' ? 'approvals' : 'members';

  const refresh = () => cache.invalidateQueries({ queryKey: [orgId] });
  const show = (next: Open) => { act.reset(); setClosing(next); setOpen(next); };
  const close = () => setOpen(null);
  const act = useMutation({
    mutationFn: async (input: { run: () => Promise<unknown>; done: string; detail?: string; failed: string }) => { await input.run(); await refresh(); },
    onSuccess: (_, input) => { notify.done(input.done, input.detail); close(); },
    onError: (error, input) => { notify.failed(error, input.failed); close(); void refresh(); },
  });

  const approvals = invitations.data?.filter((row) => row.status === 'awaiting_approval') ?? [];
  const mine = (row: InvitationRow) => row.approval?.requesterId === firm.membershipId;
  const canDecide = (row: InvitationRow) => can('role.approve_privileged') && !mine(row);
  const sent = invitations.data?.filter((row) => row.status !== 'awaiting_approval') ?? [];
  const joined = members.data?.filter((row) => row.state !== 'invited' && row.identity) ?? [];
  const admins = joined.filter((row) => row.role === 'organization_admin' && row.state === 'active').length;
  const ownerName = (id: string | null) => members.data?.find((row) => row.id === id)?.identity?.fullName;

  const memberRows = joined.filter((row) => matchesSearch(query, row.identity?.fullName, row.email, sentence(row.role)));
  const inviteRows = sent.filter((row) => matchesSearch(query, row.email, row.memberName, sentence(row.role)));

  const invitationColumns: Column<InvitationRow>[] = [
    { key: 'email', header: 'Email', sort: (row) => row.email, cell: (row) => <span className="font-[560] break-all">{row.email}</span> },
    { key: 'role', header: 'Role', sort: (row) => row.role, cell: (row) => sentence(row.role) },
    { key: 'owner', header: 'Managed by', sort: (row) => ownerName(row.ownerId) ?? '', cell: (row) => ownerName(row.ownerId) ?? <span className="text-muted max-md:hidden">Lexora operator</span> },
    { key: 'expires', header: 'Link expires', sort: (row) => row.expiresAt ?? '', cell: (row) => (row.status === 'sent' && row.expiresAt ? formatRelative(row.expiresAt) : '') },
    { key: 'status', header: 'Status', sort: (row) => row.status, cell: (row) => <Status value={row.status} /> },
  ];

  const active = open ?? closing;
  const member = active && 'member' in active ? active.member : null;
  const invitation = active && 'invitation' in active ? active.invitation : null;
  const memberName = member?.identity?.fullName ?? member?.email ?? '';
  const isOpen = (kind: Open['kind']) => open?.kind === kind;
  const failed = view === 'members' ? members : invitations;

  return (
    <>
      <PageHeader title="People" actions={can('invite.internal') && <Button onClick={() => setParams({ new: '1' })}><UserPlus /> Invite</Button>} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-md:w-full"><Tabs<View> label="People in this firm" value={view} onChange={(next) => { setQuery(''); setParams({ view: next === 'members' ? null : next }); }} items={[
          { value: 'members', label: 'Members', count: joined.length },
          { value: 'invitations', label: 'Invitations', count: sent.filter((row) => row.status === 'sent' || row.status === 'expired').length },
          { value: 'approvals', label: 'Approvals', count: approvals.length, urgent: approvals.some(canDecide) },
        ]} /></div>
        {view !== 'approvals' && <SearchBox label={view === 'members' ? 'Search members' : 'Search invitations'} value={query} onChange={setQuery} />}
      </div>

      {failed.isError ? <LoadError error={failed.error} what="people" onRetry={() => void failed.refetch()} />
        : !members.data || !invitations.data ? <LoadingRows label="Loading people" />
          : view === 'members' ? (
            memberRows.length ? <DataTable caption="Members" columns={memberColumns} rows={memberRows} initialSort={{ key: 'name', descending: false }} actions={(row) => {
              if (!can('member.offboard') || (row.state !== 'active' && row.state !== 'suspended')) return null;
              const lastAdmin = row.role === 'organization_admin' && row.state === 'active' && admins <= 1;
              return <RowMenu name={row.identity?.fullName ?? row.email}>
                {lastAdmin && <MenuNote>The firm needs at least one active admin</MenuNote>}
                {row.state === 'active' ? <MenuItem danger disabled={lastAdmin} onSelect={() => show({ kind: 'suspend', member: row })}><ShieldOff /> Suspend access</MenuItem>
                  : <MenuItem onSelect={() => show({ kind: 'reactivate', member: row })}><Undo2 /> Restore access</MenuItem>}
              </RowMenu>;
            }} /> : <Empty title={`No member matches “${query}”`} action={<Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button>} />
          ) : view === 'invitations' ? (
            inviteRows.length ? <DataTable caption="Invitations" columns={invitationColumns} rows={inviteRows} actions={(row) => {
              if (row.status !== 'sent' && row.status !== 'expired') return null;
              return <RowMenu name={row.email}>
                <MenuItem onSelect={() => act.mutate({ run: () => resendInvitation(orgId, row.id), done: 'Invitation sent again', detail: 'The previous link no longer works.', failed: 'Could not send it again' })}><RefreshCw /> Send again</MenuItem>
                {row.status === 'sent' && <>
                  {can('role.assign') && <MenuItem onSelect={() => show({ kind: 'role', invitation: row })}><UserCog /> Change role</MenuItem>}
                  {row.ownerId && <MenuItem onSelect={() => show({ kind: 'owner', invitation: row })}><UserPlus /> Change who manages it</MenuItem>}
                  <MenuLine />
                  <MenuItem danger onSelect={() => show({ kind: 'revoke', invitation: row })}><X /> Cancel invitation</MenuItem>
                </>}
              </RowMenu>;
            }} /> : query ? <Empty title={`No invitation matches “${query}”`} action={<Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button>} />
              : <Empty title="No invitations yet">Invite someone and their link shows up here until they join.</Empty>
          ) : approvals.length === 0 ? <Empty title="Nothing to approve">New Organization Admins and Managing Partners need a second person’s approval. Those requests appear here.</Empty> : (
            <ul className="border-t">
              {approvals.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b px-3 py-4">
                  <div className="min-w-0"><p className="font-[580] break-all">{row.email}</p><p className="text-sm text-muted">{sentence(row.role)}, asked for by {mine(row) ? 'you' : ownerName(row.approval?.requesterId ?? null) ?? 'a manager'}</p></div>
                  {canDecide(row) ? <div className="flex gap-2"><Button variant="secondary" size="sm" onClick={() => show({ kind: 'reject', invitation: row })}>Reject</Button><Button size="sm" onClick={() => show({ kind: 'approve', invitation: row })}>Approve</Button></div>
                    : <div className="flex items-center gap-3"><p className="text-sm text-muted">Someone else has to approve this</p>{mine(row) && <Button variant="secondary" size="sm" onClick={() => show({ kind: 'revoke', invitation: row })}>Cancel request</Button>}</div>}
                </li>
              ))}
            </ul>
          )}

      <InviteDialog open={params.get('new') === '1'} onOpenChange={(next) => setParams({ new: next ? '1' : null })} />
      <ConfirmDialog open={isOpen('suspend')} onOpenChange={(next) => { if (!next) close(); }} danger busy={act.isPending} confirmLabel="Suspend access"
        title={`Suspend ${memberName}?`} description={`They lose access to ${firm.organizationName} straight away. Other firms are not affected, and you can restore access later.`}
        onConfirm={() => member && act.mutate({ run: () => transitionMember(orgId, member.id, 'suspend'), done: 'Access suspended', detail: memberName, failed: 'Could not suspend access' })} />
      <ConfirmDialog open={isOpen('reactivate')} onOpenChange={(next) => { if (!next) close(); }} busy={act.isPending} confirmLabel="Restore access"
        title={`Restore access for ${memberName}?`} description={`They can open ${firm.organizationName} again as ${sentence(member?.role ?? '').toLowerCase()}.`}
        onConfirm={() => member && act.mutate({ run: () => transitionMember(orgId, member.id, 'reactivate'), done: 'Access restored', detail: memberName, failed: 'Could not restore access' })} />
      <ConfirmDialog open={isOpen('revoke')} onOpenChange={(next) => { if (!next) close(); }} danger busy={act.isPending} confirmLabel="Cancel invitation"
        title="Cancel this invitation?" description={`${invitation?.email ?? ''} will not be able to join with it. You can invite them again later.`}
        onConfirm={() => invitation && act.mutate({ run: () => revokeInvitation(orgId, invitation.id), done: 'Invitation cancelled', detail: invitation.email, failed: 'Could not cancel the invitation' })} />
      <ConfirmDialog open={isOpen('approve')} onOpenChange={(next) => { if (!next) close(); }} busy={act.isPending} confirmLabel="Approve and send"
        title={`Approve this ${sentence(invitation?.role ?? '').toLowerCase()}?`} description={`${invitation?.email ?? ''} will get an invitation with wide access to ${firm.organizationName}.`}
        onConfirm={() => invitation && act.mutate({ run: () => decideInvitation(orgId, invitation.id, 'approve'), done: 'Approved and sent', detail: invitation.email, failed: 'Could not approve' })} />
      {invitation && <>
        <RejectDialog key={`reject-${invitation.id}`} open={isOpen('reject')} onClose={close} invitation={invitation} busy={act.isPending} onReject={(reason) => act.mutate({ run: () => decideInvitation(orgId, invitation.id, 'reject', reason), done: 'Request rejected', detail: invitation.email, failed: 'Could not reject' })} />
        <ChangeRole key={`role-${invitation.id}`} open={isOpen('role')} onClose={close} invitation={invitation} />
        <ChangeOwner key={`owner-${invitation.id}`} open={isOpen('owner')} onClose={close} invitation={invitation} managers={joined.filter((row) => row.state === 'active' && (row.role === 'organization_admin' || row.role === 'managing_partner'))} />
      </>}
    </>
  );
}
