import {
  buildOrgApiPath,
  ClientStatus,
  ClientType,
  ConflictResult,
  getUserErrorMessage,
  IntakeState,
  PartyKind,
} from '../clients-intake-helpers';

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

export interface ApiClientErrorShape {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
  requestId?: string;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;
  readonly requestId?: string;

  constructor(shape: ApiClientErrorShape) {
    super(getUserErrorMessage(shape.status, shape.message));
    this.name = 'ApiClientError';
    this.status = shape.status;
    this.code = shape.code;
    this.fields = shape.fields;
    this.requestId = shape.requestId;
  }
}

interface NestErrorEnvelope {
  code?: unknown;
  message?: unknown;
  fields?: unknown;
  requestId?: unknown;
}

function asStringRecord(value: unknown): Record<string, string> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(value)) {
    if (typeof val === 'string') {
      result[key] = val;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function parseApiError(status: number, payload: unknown): ApiClientError {
  const envelope: NestErrorEnvelope =
    typeof payload === 'object' && payload !== null
      ? (payload as NestErrorEnvelope)
      : {};

  // Handle NestJS wrapping ApiError inside `message` or directly at top level.
  const nested =
    typeof envelope.message === 'object' && envelope.message !== null
      ? (envelope.message as NestErrorEnvelope)
      : envelope;

  const code = typeof nested.code === 'string' ? nested.code : `HTTP_${status}`;
  const message =
    typeof nested.message === 'string' ? nested.message : undefined;
  const fields = asStringRecord(nested.fields);
  const requestId =
    typeof nested.requestId === 'string' ? nested.requestId : undefined;

  return new ApiClientError({
    status,
    code,
    message: getUserErrorMessage(status, message),
    fields,
    requestId,
  });
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw parseApiError(response.status, payload);
  }

  return (await response.json()) as T;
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
