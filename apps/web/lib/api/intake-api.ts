import { requestJson } from '../api-client';

import {
  buildOrgApiPath,
  ClientStatus,
  ClientType,
  ConflictResult,
  IntakeState,
  PartyKind,
} from '../intake-rules';

export interface ClientSummary {
  id: string;
  organizationId: string;
  type: ClientType;
  name: string;
  email: string | null;
  phone: string | null;
  address?: string | null;
  status: ClientStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PartySummary {
  id: string;
  name: string;
  kind: PartyKind;
}

export interface IntakeListItem {
  id: string;
  organizationId: string;
  clientId: string | null;
  applicantName: string;
  state: IntakeState;
  conflictResult: ConflictResult | null;
  checkedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IntakeDetail extends IntakeListItem {
  applicantEmail: string;
  applicantPhone: string | null;
  summary: string;
  source: 'public_form' | 'portal' | 'staff';
  submittedById: string | null;
  conflictNotes: string | null;
  checkedById: string | null;
  decidedById: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  parties: PartySummary[];
}

export interface ConflictMatch {
  source: 'client' | 'party';
  id: string;
  name: string;
  kind?: PartyKind;
  referenceType: 'client' | 'intake_request' | 'matter';
  referenceId: string;
  /** The Matter number, when the match is on a Matter. */
  referenceNumber?: string;
}

export interface ConflictCheckResponse {
  intakeRequestId: string;
  state: IntakeState;
  matches: ConflictMatch[];
}

export interface ConflictResultResponse {
  id: string;
  organizationId: string;
  clientId: string;
  state: 'awaiting_approval';
  conflictResult: ConflictResult;
  conflictNotes: string;
  checkedById: string;
  checkedAt: string;
}

export function createClientsIntakeApi(orgId: string, baseUrl = '') {
  const prefix = baseUrl.replace(/\/$/, '');
  const orgUrl = (path: string) => `${prefix}${buildOrgApiPath(orgId, path)}`;

  return {
    listClients: () => requestJson<ClientSummary[]>(orgUrl('/clients')),

    createClient: (payload: {
      type: ClientType;
      name: string;
      email?: string;
      phone?: string;
      address?: string;
    }) =>
      requestJson<ClientSummary>(orgUrl('/clients'), {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    listIntakeRequests: (state?: IntakeState) =>
      requestJson<IntakeListItem[]>(
        orgUrl(
          state
            ? `/intake-requests?state=${encodeURIComponent(state)}`
            : '/intake-requests',
        ),
      ),

    getIntakeRequest: (intakeId: string) =>
      requestJson<IntakeDetail>(
        orgUrl(`/intake-requests/${encodeURIComponent(intakeId)}`),
      ),

    createIntakeRequest: (payload: {
      clientId: string;
      applicantName: string;
      applicantEmail: string;
      applicantPhone?: string;
      summary: string;
      parties: Array<{ name: string; kind: PartyKind }>;
    }) =>
      requestJson<IntakeDetail>(orgUrl('/intake-requests'), {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    runConflictCheck: (intakeId: string) =>
      requestJson<ConflictCheckResponse>(
        orgUrl(`/intake-requests/${encodeURIComponent(intakeId)}/conflict-check`),
        { method: 'POST' },
      ),

    listConflictMatches: (intakeId: string) =>
      requestJson<ConflictCheckResponse>(
        orgUrl(`/intake-requests/${encodeURIComponent(intakeId)}/conflict-matches`),
      ),

    recordConflictResult: (
      intakeId: string,
      payload: { result: ConflictResult; notes: string },
    ) =>
      requestJson<ConflictResultResponse>(
        orgUrl(`/intake-requests/${encodeURIComponent(intakeId)}/conflict-result`),
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
  };
}

