import type { BillingModel } from '@prisma/client';

export interface AcceptIntakeInput {
  title: string;
  responsibleLawyerId: string;
  billingModel: BillingModel;
  reason?: string;
}

export interface RejectIntakeInput {
  reason: string;
}

export interface AssignLawyerInput {
  membershipId: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; fields: Record<string, string> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BILLING_MODELS = new Set(['hourly', 'fixed_fee', 'retainer_based', 'expense_based']);

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function trimmed(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

export function validateAcceptIntakeInput(body: unknown): ValidationResult<AcceptIntakeInput> {
  if (!record(body)) return { ok: false, fields: { body: 'Expected an object' } };
  const fields: Record<string, string> = {};
  const title = trimmed(body.title);
  const responsibleLawyerId = trimmed(body.responsibleLawyerId);
  const billingModel = trimmed(body.billingModel);
  const reason = body.reason === undefined ? undefined : trimmed(body.reason);
  if (!title || title.length < 3 || title.length > 160) fields.title = 'Enter a title from 3 to 160 characters';
  if (!responsibleLawyerId || !UUID.test(responsibleLawyerId)) fields.responsibleLawyerId = 'Choose a valid responsible lawyer';
  if (!billingModel || !BILLING_MODELS.has(billingModel)) fields.billingModel = 'Choose a valid billing model';
  if (body.reason !== undefined && reason === null) fields.reason = 'Reason must be a string';
  if (Object.keys(fields).length) return { ok: false, fields };
  return {
    ok: true,
    value: {
      title: title as string,
      responsibleLawyerId: responsibleLawyerId as string,
      billingModel: billingModel as BillingModel,
      ...(reason !== undefined ? { reason: reason as string } : {}),
    },
  };
}

export function validateRejectIntakeInput(body: unknown): ValidationResult<RejectIntakeInput> {
  if (!record(body)) return { ok: false, fields: { body: 'Expected an object' } };
  const reason = trimmed(body.reason);
  if (!reason || reason.length < 3 || reason.length > 1000) {
    return { ok: false, fields: { reason: 'Enter a reason from 3 to 1000 characters' } };
  }
  return { ok: true, value: { reason } };
}

export function validateAssignLawyerInput(body: unknown): ValidationResult<AssignLawyerInput> {
  if (!record(body)) return { ok: false, fields: { body: 'Expected an object' } };
  const membershipId = trimmed(body.membershipId);
  if (!membershipId || !UUID.test(membershipId)) {
    return { ok: false, fields: { membershipId: 'Choose a valid same-firm lawyer membership' } };
  }
  return { ok: true, value: { membershipId } };
}
