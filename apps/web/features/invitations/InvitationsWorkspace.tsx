'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiClientError } from '../../lib/api-client';
import { Button, Card, DataTable, Field, Input, Notice, Page, Select, StatusBadge } from '../../components/shared';
import {
  changeInvitationRole, createInvitation, decideInvitation, listInvitations, listMembers,
  resendInvitation, revokeInvitation, transferInvitationOwner, transitionMember,
  type FirmMember, type InvitationRow,
} from './invitations-api';
import styles from './InvitationsWorkspace.module.css';

const roles = ['organization_admin', 'managing_partner', 'lawyer', 'intake_officer', 'finance_officer'] as const;
function label(value: string) { return value.replaceAll('_', ' '); }
function statusTone(status: string): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
  if (status === 'accepted' || status === 'active') return 'success';
  if (status === 'sent') return 'info';
  if (status === 'awaiting_approval' || status === 'invited' || status === 'pending') return 'warning';
  if (status === 'rejected' || status === 'revoked' || status === 'suspended' || status === 'deactivated' || status === 'expired') return 'danger';
  return 'neutral';
}

export function InvitationsWorkspace({ orgId }: { orgId: string }) {
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [members, setMembers] = useState<FirmMember[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<(typeof roles)[number]>('lawyer');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [nextInvitations, nextMembers] = await Promise.all([listInvitations(orgId), listMembers(orgId)]);
      setInvitations(nextInvitations);
      setMembers(nextMembers);
      setError('');
    } catch (failure) {
      setError(failure instanceof ApiClientError ? failure.message : 'Could not load firm access.');
    } finally { setLoading(false); }
  }, [orgId]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function act(action: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice(success); await refresh(); }
    catch (failure) { setError(failure instanceof ApiClientError ? failure.message : 'The action could not be completed.'); }
    finally { setBusy(false); }
  }

  async function submitInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await act(() => createInvitation(orgId, email, role), 'Invitation created. Check its status below.');
    setEmail('');
  }

  const ownerChoices = members.filter((member) => member.state === 'active' && ['organization_admin', 'managing_partner'].includes(member.role));

  return (
    <Page title="People and access" description="Invite firm staff, review privileged role requests, and manage current memberships.">
      {error && <Notice kind="error" title="Could not complete request">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      <Card title="Invite a staff member" description="Privileged roles wait for approval from a different active firm manager before delivery.">
        <form className={styles.form} onSubmit={submitInvite}>
          <Field id="invite-email" label="Email" required><Input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
          <Field id="invite-role" label="Role" required><Select value={role} onChange={(event) => setRole(event.target.value as (typeof roles)[number])}>{roles.map((item) => <option key={item} value={item}>{label(item)}</option>)}</Select></Field>
          <Button type="submit" disabled={busy}>Send invitation</Button>
        </form>
      </Card>
      <Card title="Invitations" description="Resending replaces the old link and starts a new 72-hour window.">
        {loading ? <Notice kind="loading">Loading invitations…</Notice> : invitations.length === 0 ? <Notice kind="empty">There are no invitations for this firm yet.</Notice> : (
          <DataTable caption="Firm invitations"><thead><tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Owner</th><th scope="col">Actions</th></tr></thead><tbody>
            {invitations.map((item) => <tr key={item.id}>
              <td>{item.email}</td><td>{label(item.role)}</td><td><StatusBadge tone={statusTone(item.status)}>{label(item.status)}</StatusBadge>{item.approval?.reason && <small className={styles.subtle}>Reason: {item.approval.reason}</small>}</td>
              <td><Select aria-label={`Invitation owner for ${item.email}`} value={item.ownerId ?? ''} disabled={busy || ownerChoices.length === 0} onChange={(event) => { if (event.target.value) void act(() => transferInvitationOwner(orgId, item.id, event.target.value), 'Invitation owner updated.'); }}><option value="">No owner</option>{ownerChoices.map((member) => <option key={member.id} value={member.id}>{member.identity?.fullName ?? member.email}</option>)}</Select></td>
              <td><div className={styles.actions}>
                {item.status === 'awaiting_approval' && <><Button size="small" disabled={busy} onClick={() => void act(() => decideInvitation(orgId, item.id, 'approve'), 'Privileged role approved and invitation sent.')}>Approve</Button><Button size="small" variant="destructive" disabled={busy || reason.trim().length < 3} onClick={() => void act(() => decideInvitation(orgId, item.id, 'reject', reason), 'Role request rejected.')}>Reject</Button></>}
                {(item.status === 'sent' || item.status === 'expired') && <Button size="small" variant="secondary" disabled={busy} onClick={() => void act(() => resendInvitation(orgId, item.id), 'A fresh invitation link was issued.')}>Resend</Button>}
                {(item.status === 'sent' || item.status === 'awaiting_approval') && <Button size="small" variant="destructive" disabled={busy} onClick={() => void act(() => revokeInvitation(orgId, item.id), 'Invitation revoked.')}>Revoke</Button>}
                {(item.status === 'sent' || item.status === 'awaiting_approval') && <Select aria-label={`Change invited role for ${item.email}`} value={item.role} disabled={busy} onChange={(event) => void act(() => changeInvitationRole(orgId, item.id, event.target.value as InvitationRow['role']), 'Invitation role updated.')}><option value={item.role}>{label(item.role)}</option>{roles.filter((candidate) => candidate !== item.role).map((candidate) => <option key={candidate} value={candidate}>{label(candidate)}</option>)}</Select>}
              </div></td>
            </tr>)}
          </tbody></DataTable>
        )}
        {invitations.some((item) => item.status === 'awaiting_approval') && <Field id="approval-reason" label="Rejection reason" hint="Enter at least three characters before rejecting a request."><Input value={reason} onChange={(event) => setReason(event.target.value)} /></Field>}
      </Card>
      <Card title="Firm members" description="Suspending or reactivating a member takes effect on their next API request.">
        {loading ? <Notice kind="loading">Loading members…</Notice> : members.length === 0 ? <Notice kind="empty">No member records found.</Notice> : <DataTable caption="Firm memberships"><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">State</th><th scope="col">Action</th></tr></thead><tbody>{members.map((member) => <tr key={member.id}><td>{member.identity?.fullName ?? 'Invited member'}</td><td>{member.email}</td><td>{label(member.role)}</td><td><StatusBadge tone={statusTone(member.state)}>{label(member.state)}</StatusBadge></td><td>{member.state === 'active' ? <Button size="small" variant="destructive" disabled={busy || member.role === 'organization_admin' && members.filter((row) => row.role === 'organization_admin' && row.state === 'active').length <= 1} onClick={() => void act(() => transitionMember(orgId, member.id, 'suspend'), 'Member suspended.')}>Suspend</Button> : member.state === 'suspended' ? <Button size="small" variant="secondary" disabled={busy} onClick={() => void act(() => transitionMember(orgId, member.id, 'reactivate'), 'Member reactivated.')}>Reactivate</Button> : '—'}</td></tr>)}</tbody></DataTable>}
      </Card>
    </Page>
  );
}
