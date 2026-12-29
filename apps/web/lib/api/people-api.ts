import type { Role } from '@lexora/shared';
import { requestJson } from '../api-client';

const firmPath = (orgId: string) => `/api/v1/orgs/${encodeURIComponent(orgId)}`;

export interface InvitationRow {
  id: string;
  email: string;
  role: Role;
  status: string;
  expiresAt: string | null;
  inviterId: string | null;
  ownerId: string | null;
  memberState: string;
  memberName: string | null;
  approval: { decision: string; reason: string | null; requesterId: string | null; approverId: string | null } | null;
}

export interface FirmMember {
  id: string;
  email: string;
  role: Role;
  state: string;
  createdAt: string;
  activatedAt: string | null;
  identity: { id: string; fullName: string } | null;
}

export function listInvitations(orgId: string) {
  return requestJson<InvitationRow[]>(`${firmPath(orgId)}/invitations`);
}
export function createInvitation(orgId: string, email: string, role: Role) {
  return requestJson<InvitationRow>(`${firmPath(orgId)}/invitations`, { method: 'POST', body: JSON.stringify({ email, role }) });
}
export function revokeInvitation(orgId: string, id: string) {
  return requestJson<void>(`${firmPath(orgId)}/invitations/${encodeURIComponent(id)}/revoke`, { method: 'POST' });
}
export function resendInvitation(orgId: string, id: string) {
  return requestJson(`${firmPath(orgId)}/invitations/${encodeURIComponent(id)}/resend`, { method: 'POST' });
}
export function decideInvitation(orgId: string, id: string, decision: 'approve' | 'reject', reason = '') {
  return requestJson(`${firmPath(orgId)}/invitations/${encodeURIComponent(id)}/decision`, { method: 'POST', body: JSON.stringify({ decision, reason }) });
}
export function transferInvitationOwner(orgId: string, id: string, ownerMembershipId: string) {
  return requestJson<void>(`${firmPath(orgId)}/invitations/${encodeURIComponent(id)}/owner`, { method: 'POST', body: JSON.stringify({ ownerMembershipId }) });
}
export function changeInvitationRole(orgId: string, id: string, role: Role) {
  return requestJson(`${firmPath(orgId)}/invitations/${encodeURIComponent(id)}/role`, { method: 'POST', body: JSON.stringify({ role }) });
}
export function listMembers(orgId: string, state = '', role?: Role) {
  const params = new URLSearchParams();
  if (state) params.set('state', state);
  if (role) params.set('role', role);
  const query = params.size ? `?${params.toString()}` : '';
  return requestJson<FirmMember[]>(`${firmPath(orgId)}/members${query}`);
}
export function transitionMember(orgId: string, id: string, action: 'suspend' | 'reactivate') {
  return requestJson<void>(`${firmPath(orgId)}/members/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
}

export interface InvitationPreview {
  organizationName: string;
  email: string;
  role: Role;
  expiresAt: string;
  signInRequired: boolean;
  passwordRequired: boolean;
}

export function previewInvitation(token: string) {
  return requestJson<InvitationPreview>(`/api/v1/auth/invitations/preview?token=${encodeURIComponent(token)}`);
}
export function acceptInvitation(input: { token: string; fullName: string; phone: string; password?: string }) {
  return requestJson<{ organizationId: string; role: Role; alreadySignedIn: boolean }>('/api/v1/auth/invitations/accept', { method: 'POST', body: JSON.stringify(input) });
}
export interface LocalInvitationMessage { to: string; organizationName: string; url: string; createdAt: string }
export function getLocalInvitationInbox(email: string) {
  return requestJson<LocalInvitationMessage[]>(`/api/v1/dev/inbox/invitations?email=${encodeURIComponent(email)}`);
}
