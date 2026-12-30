import { cn } from '../../lib/cn';
import type { IntakeState } from '../../lib/intake-rules';
import { sentence } from '../../lib/format';

type Tone = 'plain' | 'attention' | 'stopped' | 'done';

/**
 * One map for every status. Normal states stay quiet so that a state needing
 * someone (amber) or a closed door (red) is what the eye finds in a long list.
 */
const statuses: Record<string, { label?: string; tone: Tone }> = {
  submitted: { label: 'New', tone: 'attention' },
  conflict_check: { label: 'Checking conflicts', tone: 'attention' },
  awaiting_approval: { label: 'Awaiting decision', tone: 'attention' },
  accepted: { tone: 'done' },
  rejected: { tone: 'stopped' },
  withdrawn: { tone: 'plain' },
  clear: { tone: 'done' },
  potential_conflict: { tone: 'attention' },
  open: { tone: 'done' },
  on_hold: { tone: 'attention' },
  closed: { tone: 'plain' },
  active: { tone: 'plain' },
  prospective: { tone: 'plain' },
  invited: { tone: 'plain' },
  pending: { tone: 'attention' },
  suspended: { tone: 'stopped' },
  deactivated: { tone: 'plain' },
  sent: { label: 'Invited', tone: 'plain' },
  expired: { tone: 'attention' },
  revoked: { tone: 'plain' },
  replaced: { tone: 'plain' },
  todo: { label: 'To do', tone: 'plain' },
  in_progress: { tone: 'plain' },
  done: { tone: 'done' },
  cancelled: { tone: 'plain' },
  scheduled: { tone: 'plain' },
  completed: { tone: 'done' },
  missed: { tone: 'stopped' },
};

const tones: Record<Tone, string> = {
  plain: 'border-line text-muted',
  attention: 'border-transparent bg-amber-tint text-amber',
  stopped: 'border-transparent bg-red-tint text-red',
  done: 'border-transparent bg-tint text-primary',
};

export function Status({ value, label }: { value: string; label?: string }) {
  const status = statuses[value] ?? { tone: 'plain' as const };
  return (
    <span className={cn('inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-[540] whitespace-nowrap transition-colors duration-200', tones[status.tone])}>
      {label ?? status.label ?? sentence(value)}
    </span>
  );
}

const stages: Record<IntakeState, { done: number; here: string }> = {
  submitted: { done: 1, here: 'bg-mark' },
  conflict_check: { done: 1, here: 'bg-mark' },
  awaiting_approval: { done: 2, here: 'bg-mark' },
  accepted: { done: 4, here: '' },
  rejected: { done: 2, here: 'bg-red' },
  withdrawn: { done: 1, here: 'bg-control' },
};

/** Sorts requests in the order the work happens, not by the alphabet. */
export const stageOrder: readonly IntakeState[] = ['submitted', 'conflict_check', 'awaiting_approval', 'accepted', 'rejected', 'withdrawn'];

/** The four steps to a Matter in miniature, with the current stage in words. */
export function Stage({ state }: { state: IntakeState }) {
  const { done, here } = stages[state];
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
      <span aria-hidden="true" className="flex gap-0.5">
        {[0, 1, 2, 3].map((step) => <span key={step} className={cn('h-1.5 w-3.5 rounded-full', step < done ? 'bg-primary' : step === done ? here : 'bg-line')} />)}
      </span>
      <span className={cn('text-sm', state === 'rejected' ? 'text-red' : state === 'accepted' || state === 'withdrawn' ? 'text-muted' : 'font-[560]')}>{statuses[state]?.label ?? sentence(state)}</span>
    </span>
  );
}
