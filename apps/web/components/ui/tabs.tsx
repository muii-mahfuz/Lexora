'use client';

import { motion } from 'motion/react';
import { useId, type ReactNode } from 'react';

import { cn } from '../../lib/cn';

/** Filters a list or switches a view. On phones the choices wrap, so none is hidden off screen. */
export function Tabs<T extends string>({ label, value, onChange, items }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: Array<{ value: T; label: ReactNode; count?: number; urgent?: boolean }>;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {items.map((item) => {
        const current = item.value === value;
        return (
          <button key={item.value} type="button" aria-pressed={current} onClick={() => onChange(item.value)} className={cn(
            'relative flex h-10 items-center gap-2 rounded-md px-3 text-sm transition-colors duration-120 max-md:h-11',
            current ? 'font-[600] text-primary' : 'text-muted hover:bg-sunken hover:text-ink',
          )}>
            {current && <motion.span layoutId={`${id}-pill`} className="absolute inset-0 rounded-md bg-tint" transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }} />}
            <span className="relative">{item.label}</span>
            {item.count !== undefined && item.count > 0 && (
              <span className={cn('relative tabular-nums', item.urgent && 'min-w-5 rounded-full bg-mark px-1.5 text-center text-xs leading-5 font-[600] text-on-mark')}>{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
