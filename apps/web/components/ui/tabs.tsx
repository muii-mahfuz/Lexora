'use client';

import { motion } from 'motion/react';
import { useId, type ReactNode } from 'react';

import { cn } from '../../lib/cn';

/** Filters a list or switches a view. The underline glides to the chosen tab. */
export function Tabs<T extends string>({ label, value, onChange, items }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: Array<{ value: T; label: ReactNode; count?: number; urgent?: boolean }>;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto border-b px-1 [scrollbar-width:none]">
      {items.map((item) => {
        const current = item.value === value;
        return (
          <button key={item.value} type="button" aria-pressed={current} onClick={() => onChange(item.value)} className={cn(
            'relative flex h-11 shrink-0 items-center gap-2 rounded-t-md px-3 text-sm transition-colors duration-120 focus-visible:-outline-offset-2',
            current ? 'font-[560] text-ink' : 'text-muted hover:text-ink',
          )}>
            {item.label}
            {item.count !== undefined && item.count > 0 && (
              <span className={cn('min-w-5 rounded-full px-1.5 text-center text-xs leading-5 tabular-nums', item.urgent ? 'bg-amber-tint text-amber' : 'bg-ink/8')}>{item.count}</span>
            )}
            {current && <motion.span layoutId={`${id}-line`} className="absolute inset-x-1 -bottom-px h-0.5 bg-primary" transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }} />}
          </button>
        );
      })}
    </div>
  );
}
