import { requestJson } from '../../lib/api-client';

export interface DashboardOverview {
  matters: { open: number; onHold: number; closed: number; total: number };
  intakes: { submitted: number; conflictCheck: number; awaitingApproval: number } | null;
}

export function getDashboard(orgId: string) {
  return requestJson<DashboardOverview>(`/api/v1/orgs/${encodeURIComponent(orgId)}/dashboard`);
}
