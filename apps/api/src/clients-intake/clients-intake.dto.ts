export type ClientType = 'person' | 'company';
export type ClientStatus = 'prospective' | 'active';
export type PartyKind = 'client' | 'opposing' | 'related';
export type ConflictResult = 'clear' | 'potential_conflict';

export interface CreateClientInput {
  type: ClientType;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
}

export interface CreatePartyInput {
  name: string;
  kind: PartyKind;
}

export interface CreateIntakeRequestInput {
  clientId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  summary: string;
  parties: CreatePartyInput[];
}

export interface RecordConflictResultInput {
  result: ConflictResult;
  notes: string;
}

export interface ValidationFailure {
  ok: false;
  fields: Record<string, string>;
}

const VALID_CLIENT_TYPES = new Set<string>(['person', 'company']);
const VALID_PARTY_KINDS = new Set<string>(['client', 'opposing', 'related']);
const VALID_CONFLICT_RESULTS = new Set<string>(['clear', 'potential_conflict']);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

export function validateCreateClientInput(
  body: unknown,
): { ok: true; value: CreateClientInput } | ValidationFailure {
  if (!isRecord(body)) {
    return { ok: false, fields: { body: 'Expected an object' } };
  }

  const fields: Record<string, string> = {};
  const type = asTrimmedString(body.type);
  const name = asTrimmedString(body.name);
  const email = body.email === undefined ? undefined : asTrimmedString(body.email);
  const phone = body.phone === undefined ? undefined : asTrimmedString(body.phone);
  const address =
    body.address === undefined ? undefined : asTrimmedString(body.address);

  if (!type || !VALID_CLIENT_TYPES.has(type)) {
    fields.type = 'Must be person or company';
  }
  if (!name || name.length < 2) {
    fields.name = 'Name must be at least 2 characters';
  }
  if (body.email !== undefined && (!email || !email.includes('@'))) {
    fields.email = 'Must be a valid email address';
  }
  if (body.phone !== undefined && phone === null) {
    fields.phone = 'Must be a string';
  }
  if (body.address !== undefined && address === null) {
    fields.address = 'Must be a string';
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    value: {
      type: type as ClientType,
      name: name as string,
      ...(email ? { email: email.toLowerCase() } : {}),
      ...(phone ? { phone } : {}),
      ...(address ? { address } : {}),
    },
  };
}

export function validateCreateIntakeRequestInput(
  body: unknown,
): { ok: true; value: CreateIntakeRequestInput } | ValidationFailure {
  if (!isRecord(body)) {
    return { ok: false, fields: { body: 'Expected an object' } };
  }

  const fields: Record<string, string> = {};
  const clientId = asTrimmedString(body.clientId);
  const applicantName = asTrimmedString(body.applicantName);
  const applicantEmail = asTrimmedString(body.applicantEmail);
  const applicantPhone =
    body.applicantPhone === undefined
      ? undefined
      : asTrimmedString(body.applicantPhone);
  const summary = asTrimmedString(body.summary);

  if (!clientId || !UUID_PATTERN.test(clientId)) {
    fields.clientId = 'Must be a valid client UUID';
  }
  if (!applicantName || applicantName.length < 2) {
    fields.applicantName = 'Applicant name must be at least 2 characters';
  }
  if (!applicantEmail || !applicantEmail.includes('@')) {
    fields.applicantEmail = 'Must be a valid email address';
  }
  if (body.applicantPhone !== undefined && applicantPhone === null) {
    fields.applicantPhone = 'Must be a string';
  }
  if (!summary || summary.length < 5) {
    fields.summary = 'Summary must be at least 5 characters';
  }

  const parties: CreatePartyInput[] = [];
  if (!Array.isArray(body.parties) || body.parties.length === 0) {
    fields.parties = 'At least one party is required';
  } else {
    body.parties.forEach((item, index) => {
      if (!isRecord(item)) {
        fields[`parties.${index}`] = 'Party must be an object';
        return;
      }
      const partyName = asTrimmedString(item.name);
      const kind = asTrimmedString(item.kind);
      if (!partyName || partyName.length < 2) {
        fields[`parties.${index}.name`] = 'Party name must be at least 2 characters';
      }
      if (!kind || !VALID_PARTY_KINDS.has(kind)) {
        fields[`parties.${index}.kind`] = 'Kind must be client, opposing, or related';
      }
      if (partyName && partyName.length >= 2 && kind && VALID_PARTY_KINDS.has(kind)) {
        parties.push({ name: partyName, kind: kind as PartyKind });
      }
    });
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    value: {
      clientId: clientId as string,
      applicantName: applicantName as string,
      applicantEmail: (applicantEmail as string).toLowerCase(),
      ...(applicantPhone ? { applicantPhone } : {}),
      summary: summary as string,
      parties,
    },
  };
}

export function validateRecordConflictResultInput(
  body: unknown,
): { ok: true; value: RecordConflictResultInput } | ValidationFailure {
  if (!isRecord(body)) {
    return { ok: false, fields: { body: 'Expected an object' } };
  }

  const fields: Record<string, string> = {};
  const result = asTrimmedString(body.result);
  const notes = asTrimmedString(body.notes);

  if (!result || !VALID_CONFLICT_RESULTS.has(result)) {
    fields.result = 'Must be clear or potential_conflict';
  }
  if (!notes || notes.length < 3) {
    fields.notes = 'Conflict notes are required (at least 3 characters)';
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    value: {
      result: result as ConflictResult,
      notes: notes as string,
    },
  };
}
