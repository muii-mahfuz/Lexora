const admin = 'organization_admin';
const partner = 'managing_partner';
const lawyer = 'lawyer';
const intake = 'intake_officer';
const finance = 'finance_officer';

const defaults = {
  'org.settings': [admin],
  'role.manage': [admin],
  'role.assign': [admin],
  'tax.configure': [admin],
  'invite.internal': [admin, partner],
  'invitation.manage': [admin, partner],
  'member.offboard': [admin, partner],
  'invite.client': [admin, partner, intake, lawyer],
  'role.approve_privileged': [admin, partner],
  'audit.view': [admin, partner],
  'client.manage': [partner, intake],
  'intake.register': [partner, intake],
  'intake.conflict_check': [partner, intake],
  'intake.decide': [partner],
  'matter.view_all': [partner],
  'matter.view': [partner, lawyer],
  'dashboard.view': [partner, lawyer, intake],
  'matter.assign': [partner],
  'matter.approve_closure': [partner],
  'matter.work': [partner, lawyer],
  'matter.publish': [partner, lawyer],
  'document.share': [partner, lawyer],
  'time.submit': [partner, lawyer],
  'expense.submit': [admin, partner, lawyer, intake, finance],
  'expense.approve': [partner],
  'invoice.prepare': [partner, lawyer],
  'invoice.approve': [finance],
  'payment.record': [finance],
  'retainer.manage': [finance],
  'report.financial': [partner, finance],
  'report.operational': [partner],
  'portal.access': ['client'],
} as const;

export type Permission = keyof typeof defaults;
export type BuiltInRole = (typeof defaults)[Permission][number];

export interface MatterScope {
  assigned: boolean;
  responsible: boolean;
}

/** Permissions a role holds across the firm. Matter-scoped ones are checked per Matter. */
export function firmPermissions(role: BuiltInRole): Permission[] {
  return (Object.keys(defaults) as Permission[]).filter((permission) => hasDefaultPermission(role, permission));
}

// Role eligibility only. The guard must also check membership and resource access.
export function hasDefaultPermission(
  role: BuiltInRole,
  permission: Permission,
  scope?: MatterScope,
): boolean {
  if (!Object.hasOwn(defaults, permission)) {
    return false;
  }
  const roles: readonly BuiltInRole[] = defaults[permission];
  if (!roles.includes(role)) {
    return false;
  }
  if (permission === 'matter.publish' || permission === 'document.share') {
    return scope?.responsible === true;
  }
  if (role === lawyer && (permission === 'invite.client' || permission === 'invoice.prepare')) {
    return scope?.assigned === true;
  }
  return true;
}

