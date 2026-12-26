import { cn } from '../../lib/cn';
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
