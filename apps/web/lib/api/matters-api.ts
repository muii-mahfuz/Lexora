import { requestJson } from '../api-client';

const firmPath = (orgId: string) => `/api/v1/orgs/${encodeURIComponent(orgId)}`;

export type BillingModel = 'hourly' | 'fixed_fee' | 'retainer_based' | 'expense_based';

export interface MatterRow {
  id: string;
  organizationId: string;
  number: string;
  title: string;
  clientId: string;
  intakeRequestId: string;
  responsibleLawyerId: string;
  state: 'open' | 'on_hold' | 'closed';
  billingModel: BillingModel;
  createdAt: string;
  updatedAt: string;
  client: { id: string; name: string; type: 'person' | 'company' };
  responsibleLawyer: { id: string; role: 'lawyer' | 'managing_partner'; identity: { fullName: string } | null };
}

export interface MatterDetail extends MatterRow {
  client: MatterRow['client'] & { status: 'prospective' | 'active' };
  members: Array<{ membershipId: string; membership: { role: string; state: string; identity: { fullName: string } | null } }>;
  parties: Array<{ id: string; name: string; kind: 'client' | 'opposing' | 'related' }>;
}

export function listMatters(orgId: string) {
  return requestJson<MatterRow[]>(`${firmPath(orgId)}/matters`);
}

export function getMatter(orgId: string, matterId: string) {
  return requestJson<MatterDetail>(`${firmPath(orgId)}/matters/${encodeURIComponent(matterId)}`);
}

export function assignLawyer(orgId: string, matterId: string, membershipId: string) {
  return requestJson<{ matterId: string; membershipId: string; alreadyAssigned: boolean }>(
    `${firmPath(orgId)}/matters/${encodeURIComponent(matterId)}/members`,
    { method: 'POST', body: JSON.stringify({ membershipId }) },
  );
}

export function acceptIntake(orgId: string, intakeId: string, input: {
  title: string;
  responsibleLawyerId: string;
  billingModel: BillingModel;
  reason?: string;
}) {
  return requestJson<MatterRow>(
    `${firmPath(orgId)}/intake-requests/${encodeURIComponent(intakeId)}/accept`,
    { method: 'POST', body: JSON.stringify(input) },
  );
}

export function rejectIntake(orgId: string, intakeId: string, reason: string) {
  return requestJson<{ id: string; organizationId: string; state: 'rejected'; decidedAt: string }>(
    `${firmPath(orgId)}/intake-requests/${encodeURIComponent(intakeId)}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}
