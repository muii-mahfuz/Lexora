import {
  assertValidIntakeTransition,
  canTransitionIntakeState,
} from '../src/clients-intake/intake-state';

describe('intake state machine', () => {
  it('allows the standard intake lifecycle transitions', () => {
    expect(canTransitionIntakeState('submitted', 'conflict_check')).toBe(true);
    expect(canTransitionIntakeState('conflict_check', 'awaiting_approval')).toBe(true);
    expect(canTransitionIntakeState('awaiting_approval', 'accepted')).toBe(true);
    expect(canTransitionIntakeState('awaiting_approval', 'rejected')).toBe(true);
    expect(canTransitionIntakeState('submitted', 'withdrawn')).toBe(true);
  });

  it('rejects skipping the conflict check or changing decided requests', () => {
    expect(canTransitionIntakeState('submitted', 'awaiting_approval')).toBe(false);
    expect(canTransitionIntakeState('submitted', 'accepted')).toBe(false);
    expect(canTransitionIntakeState('accepted', 'rejected')).toBe(false);
    expect(canTransitionIntakeState('rejected', 'awaiting_approval')).toBe(false);
    expect(canTransitionIntakeState('withdrawn', 'conflict_check')).toBe(false);
    expect(() =>
      assertValidIntakeTransition('submitted', 'accepted'),
    ).toThrow('Invalid intake state transition: submitted -> accepted');
  });
});
