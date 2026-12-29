'use client';

import type { Role } from '@lexora/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Field, Input, Select, Textarea } from '../../components/ui/field';
import { Dialog } from '../../components/ui/overlay';
import { changeInvitationRole, createInvitation, transferInvitationOwner, type FirmMember, type InvitationRow } from '../../lib/api/people-api';
import { useFirm } from '../../lib/firm-context';
import { focusFirstInvalid } from '../../lib/focus-invalid';
import { sentence } from '../../lib/format';
import { notify } from '../../lib/notify';

const roles: Array<{ value: Role; does: string }> = [
  { value: 'lawyer', does: 'Works on the Matters they are assigned to.' },
  { value: 'intake_officer', does: 'Records clients and requests, and checks for conflicts.' },
  { value: 'finance_officer', does: 'Will handle billing when it arrives.' },
  { value: 'managing_partner', does: 'Decides on requests, sees every Matter and manages people. A second person must approve.' },
  { value: 'organization_admin', does: 'Manages people and firm settings, with no access to Matters. A second person must approve.' },
];
const privileged = (role: Role) => role === 'managing_partner' || role === 'organization_admin';

function RoleField({ role, onChange, choices }: { role: Role; onChange: (role: Role) => void; choices: typeof roles }) {
  return (
    <Field label="Role" hint={roles.find((item) => item.value === role)?.does}>
      {(props) => <Select {...props} value={role} onChange={(event) => onChange(event.target.value as Role)}>{choices.map((item) => <option key={item.value} value={item.value}>{sentence(item.value)}</option>)}</Select>}
    </Field>
  );
}

function Actions({ onClose, label, busy, danger, disabled }: { onClose: () => void; label: string; busy: boolean; danger?: boolean; disabled?: boolean }) {
  return <div className="flex justify-end gap-2 pt-1"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy} disabled={disabled}>{label}</Button></div>;
}

export function InviteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId, can } = useFirm();
  const cache = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('lawyer');
  const [problem, setProblem] = useState('');
  const choices = roles.filter((item) => can('role.assign') || !privileged(item.value));
  const invite = useMutation({
    mutationFn: () => createInvitation(orgId, email, role),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: [orgId] });
      if (privileged(role)) notify.done('Sent for approval', 'The invitation goes out once a second person approves.');
      else notify.done('Invitation sent', `${email.trim()} has 72 hours to join.`);
      setEmail(''); setRole('lawyer');
      onOpenChange(false);
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim());
    setProblem(valid ? '' : 'Enter an email address like name@firm.com.');
    if (valid) invite.mutate(); else focusFirstInvalid(event.currentTarget);
  }
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) { invite.reset(); setProblem(''); } onOpenChange(next); }} title="Invite someone">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={invite.error} />
        <Field label="Email" error={problem || undefined}>{(props) => <Input {...props} type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />}</Field>
        <RoleField role={role} onChange={setRole} choices={choices} />
        <Actions onClose={() => onOpenChange(false)} busy={invite.isPending} label={privileged(role) ? 'Ask for approval' : 'Send invitation'} />
      </form>
    </Dialog>
  );
}

export function RejectDialog({ open, onClose, invitation, busy, onReject }: { open: boolean; onClose: () => void; invitation: InvitationRow; busy: boolean; onReject: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }} title="Reject this request?" description={`${invitation.email} will not be invited as ${sentence(invitation.role).toLowerCase()}.`}>
      <form noValidate className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (reason.trim().length >= 3) onReject(reason.trim()); else { setProblem('Give a short reason.'); focusFirstInvalid(event.currentTarget); } }}>
        <Field label="Reason" error={problem || undefined} hint="The person who asked will see it.">{(props) => <Textarea {...props} value={reason} onChange={(event) => setReason(event.target.value)} />}</Field>
        <Actions onClose={onClose} busy={busy} danger label="Reject request" />
      </form>
    </Dialog>
  );
}

export function ChangeRole({ open, onClose, invitation }: { open: boolean; onClose: () => void; invitation: InvitationRow }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const [role, setRole] = useState<Role>(invitation.role);
  const change = useMutation({
    mutationFn: () => changeInvitationRole(orgId, invitation.id, role),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: [orgId] });
      notify.done(privileged(role) ? 'Sent for approval' : 'Role changed', 'The previous link no longer works.');
      onClose();
    },
  });
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }} title="Change the invited role" description={`${invitation.email} gets a new link. The old one stops working.`}>
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); change.mutate(); }}>
        <FormError error={change.error} />
        <RoleField role={role} onChange={setRole} choices={roles} />
        <Actions onClose={onClose} busy={change.isPending} disabled={role === invitation.role} label="Change role" />
      </form>
    </Dialog>
  );
}

export function ChangeOwner({ open, onClose, invitation, managers }: { open: boolean; onClose: () => void; invitation: InvitationRow; managers: FirmMember[] }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const [ownerId, setOwnerId] = useState(invitation.ownerId ?? '');
  const change = useMutation({
    mutationFn: () => transferInvitationOwner(orgId, invitation.id, ownerId),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: [orgId] }); notify.done('Invitation handed over'); onClose(); },
  });
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }} title="Who manages this invitation?" description={invitation.email}>
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); change.mutate(); }}>
        <FormError error={change.error} />
        <Field label="Managed by">{(props) => <Select {...props} value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>{managers.map((row) => <option key={row.id} value={row.id}>{row.identity?.fullName ?? row.email}</option>)}</Select>}</Field>
        <Actions onClose={onClose} busy={change.isPending} disabled={ownerId === invitation.ownerId} label="Hand over" />
      </form>
    </Dialog>
  );
}
