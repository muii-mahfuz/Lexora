import { ROLES, Role } from '../../../packages/shared/src';
import { BuiltInRole, hasDefaultPermission, Permission } from '../src/access/permissions';

const expected: Record<Role, readonly Permission[]> = {
  organization_admin: [
    'org.settings', 'role.manage', 'role.assign', 'tax.configure',
    'invite.internal', 'invitation.manage', 'member.offboard', 'invite.client',
    'role.approve_privileged', 'audit.view', 'expense.submit',
  ],
  managing_partner: [
    'invite.internal', 'invitation.manage', 'member.offboard', 'invite.client',
    'role.approve_privileged', 'audit.view', 'client.manage', 'intake.register',
    'intake.conflict_check', 'intake.decide', 'matter.view_all', 'matter.assign',
    'matter.approve_closure', 'matter.work', 'time.submit', 'expense.submit',
    'expense.approve', 'invoice.prepare', 'report.financial', 'report.operational',
  ],
  lawyer: ['matter.work', 'time.submit', 'expense.submit'],
  intake_officer: [
    'invite.client', 'client.manage', 'intake.register',
    'intake.conflict_check', 'expense.submit',
  ],
  finance_officer: [
    'expense.submit', 'invoice.approve', 'payment.record', 'retainer.manage',
    'report.financial',
  ],
  client: ['portal.access'],
};

describe('Built-in role defaults', () => {
  const keys = new Set<Permission>([
    ...Object.values(expected).flat(), 'matter.publish', 'document.share',
  ]);

  it.each(ROLES)('checks every permission for %s', (role) => {
    for (const key of keys) {
      expect(hasDefaultPermission(role, key)).toBe(expected[role].includes(key));
    }
  });

  it.each(ROLES)('restricts publication and sharing for %s', (role: BuiltInRole) => {
    const responsible = { assigned: true, responsible: true };
    for (const key of ['matter.publish', 'document.share'] as const) {
      expect(hasDefaultPermission(role, key, responsible))
        .toBe(role === 'lawyer' || role === 'managing_partner');
      expect(hasDefaultPermission(role, key, { assigned: true, responsible: false }))
        .toBe(false);
    }
  });

  it('limits Lawyer invitations and invoice preparation to assigned Matters', () => {
    for (const key of ['invite.client', 'invoice.prepare'] as const) {
      expect(hasDefaultPermission('lawyer', key, { assigned: true, responsible: false }))
        .toBe(true);
      expect(hasDefaultPermission('lawyer', key, { assigned: false, responsible: false }))
        .toBe(false);
    }
  });
});
