export const ROLES = [
  'organization_admin',
  'managing_partner',
  'lawyer',
  'intake_officer',
  'finance_officer',
  'client',
] as const;

export type Role = (typeof ROLES)[number];

export interface ApiError {
  code: string;
  message: string;
  fields?: Record<string, string>;
  requestId: string;
}
