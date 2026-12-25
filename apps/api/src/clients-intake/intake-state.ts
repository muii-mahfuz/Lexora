export type IntakeState =
  | 'submitted'
  | 'conflict_check'
  | 'awaiting_approval'
  | 'accepted'
  | 'rejected'
  | 'withdrawn';

const INTAKE_STATES: ReadonlySet<string> = new Set([
  'submitted',
  'conflict_check',
  'awaiting_approval',
  'accepted',
  'rejected',
  'withdrawn',
]);

export function isIntakeState(value: string): value is IntakeState {
  return INTAKE_STATES.has(value);
}

const ALLOWED_TRANSITIONS: Record<IntakeState, readonly IntakeState[]> = {
  submitted: ['conflict_check', 'withdrawn'],
  conflict_check: ['awaiting_approval', 'withdrawn'],
  awaiting_approval: ['accepted', 'rejected', 'withdrawn'],
  accepted: [],
  rejected: [],
  withdrawn: [],
};

export function canTransitionIntakeState(
  from: IntakeState,
  to: IntakeState,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidIntakeTransition(
  from: IntakeState,
  to: IntakeState,
): void {
  if (!canTransitionIntakeState(from, to)) {
    throw new Error(`Invalid intake state transition: ${from} -> ${to}`);
  }
}

