export type ClientType = 'person' | 'company';
export type ClientStatus = 'prospective' | 'active';
export type PartyKind = 'client' | 'opposing' | 'related';
export type IntakeState =
  | 'submitted'
  | 'conflict_check'
  | 'awaiting_approval'
  | 'accepted'
  | 'rejected'
  | 'withdrawn';
export type ConflictResult = 'clear' | 'potential_conflict';

export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

export interface StatusBadge {
  label: string;
  tone: BadgeTone;
}

export interface ClientFormValues {
  type: ClientType;
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface PartyFormValue {
  name: string;
  kind: PartyKind;
}

export interface IntakeFormValues {
  clientId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  summary: string;
  parties: PartyFormValue[];
}

export interface ConflictResultFormValues {
  result: ConflictResult;
  notes: string;
}

export function buildOrgApiPath(orgId: string, path: string): string {
  const safeOrg = encodeURIComponent(orgId);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `/api/v1/orgs/${safeOrg}${normalizedPath}`;
}

export function getIntakeStateBadge(state: IntakeState): StatusBadge {
  switch (state) {
    case 'accepted':
      return { label: 'Accepted', tone: 'success' };
    case 'submitted':
      return { label: 'Submitted', tone: 'info' };
    case 'conflict_check':
      return { label: 'Conflict check', tone: 'warning' };
    case 'awaiting_approval':
      return { label: 'Awaiting approval', tone: 'warning' };
    case 'rejected':
      return { label: 'Rejected', tone: 'danger' };
    case 'withdrawn':
      return { label: 'Withdrawn', tone: 'neutral' };
  }
}

export function getConflictResultBadge(result: ConflictResult): StatusBadge {
  if (result === 'clear') {
    return { label: 'Clear', tone: 'success' };
  }
  return { label: 'Potential conflict', tone: 'warning' };
}

export function validateClientForm(
  values: ClientFormValues,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (values.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  }
  const email = values.email.trim();
  if (email.length > 0 && !email.includes('@')) {
    errors.email = 'Enter a valid email address.';
  }
  return errors;
}

export function validateIntakeForm(
  values: IntakeFormValues,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.clientId.trim()) {
    errors.clientId = 'Select a client record.';
  }
  if (values.applicantName.trim().length < 2) {
    errors.applicantName = 'Applicant name must be at least 2 characters.';
  }
  if (!values.applicantEmail.trim().includes('@')) {
    errors.applicantEmail = 'Enter a valid applicant email address.';
  }
  if (values.summary.trim().length < 5) {
    errors.summary = 'Summary must be at least 5 characters.';
  }

  const validParties = values.parties.filter(
    (party) => party.name.trim().length >= 2,
  );
  if (validParties.length === 0) {
    errors.parties = 'Add at least one party with a name (2+ characters).';
  }
  return errors;
}

export function validateConflictResultForm(
  values: ConflictResultFormValues,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (values.result !== 'clear' && values.result !== 'potential_conflict') {
    errors.result = 'Select Clear or Potential conflict.';
  }
  if (values.notes.trim().length < 3) {
    errors.notes = 'Conflict check notes are required (at least 3 characters).';
  }
  return errors;
}

export function getUserErrorMessage(
  status: number | undefined,
  fallbackMessage?: string,
): string {
  if (status === 401) {
    return 'Your session has expired or you are not signed in. Please sign in and try again.';
  }
  if (status === 403) {
    return 'You do not have permission to access this firm or perform this action.';
  }
  if (status === 404) {
    return fallbackMessage || 'The requested record could not be found.';
  }
  if (status === 409) {
    return (
      fallbackMessage ||
      'This record changed state before your action completed. Refresh and try again.'
    );
  }
  return fallbackMessage || 'Something went wrong. Please try again.';
}
