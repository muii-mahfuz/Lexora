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
  result: ConflictResult | null;
  notes: string;
}

export function buildOrgApiPath(orgId: string, path: string): string {
  const safeOrg = encodeURIComponent(orgId);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `/api/v1/orgs/${safeOrg}${normalizedPath}`;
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
    errors.clientId = 'Choose a client.';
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
    errors.parties = 'Add at least one party. Names need 2 characters or more.';
  }
  return errors;
}

export function validateConflictResultForm(
  values: ConflictResultFormValues,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (values.result !== 'clear' && values.result !== 'potential_conflict') {
    errors.result = 'Choose Clear or Potential conflict.';
  }
  if (values.notes.trim().length < 3) {
    errors.notes = 'Say what you checked, in at least 3 characters.';
  }
  return errors;
}

/** Where a request is on its way to becoming a Matter. */
export const INTAKE_STEPS = ['Registered', 'Conflict check', 'Decision', 'Matter opened'] as const;

export function intakeStep(state: IntakeState, hadConflictResult = false): number {
  switch (state) {
    case 'submitted':
    case 'conflict_check':
      return 1;
    case 'awaiting_approval':
    case 'rejected':
      return 2;
    case 'accepted':
      return INTAKE_STEPS.length;
    case 'withdrawn':
      return hadConflictResult ? 2 : 1;
  }
}
