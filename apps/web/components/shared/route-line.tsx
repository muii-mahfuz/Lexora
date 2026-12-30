'use client';

import { Check, X } from 'lucide-react';
import { motion } from 'motion/react';

import { cn } from '../../lib/cn';

/** The path every request takes. The line fills as the file moves forward. */
export function RouteLine({ steps, current, stopped = false }: { steps: readonly string[]; current: number; stopped?: boolean }) {
  const reach = Math.min(current, steps.length - 1) / (steps.length - 1);
  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute top-3 h-0.5 bg-line" style={{ left: `${50 / steps.length}%`, right: `${50 / steps.length}%` }}>
        <motion.div initial={false} animate={{ scaleX: reach }} transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }} className="h-full origin-left bg-primary" />
      </div>
      <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step, index) => {
          const done = index < current;
          const here = index === current;
          const halted = here && stopped;
          return (
            <li key={step} aria-current={here ? 'step' : undefined} className="grid justify-items-center gap-2 text-center">
              <span className={cn(
                'grid size-[26px] place-items-center rounded-full border-2 bg-sheet transition-[background-color,border-color,color] delay-200 duration-200 [&_svg]:size-3.5',
                done && 'border-primary bg-primary text-on-primary',
                here && !halted && 'border-primary',
                halted && 'border-red bg-red text-on-red',
                !done && !here && 'border-control/60',
              )}>
                {done ? <Check strokeWidth={3} aria-hidden="true" /> : halted ? <X strokeWidth={3} aria-hidden="true" /> : here ? <span className="size-2 rounded-full bg-primary" /> : null}
              </span>
              <span className={cn('text-sm leading-tight max-md:text-xs', here || done ? 'text-ink' : 'text-muted', here && 'font-[600]')}>
                {step}<span className="sr-only">{done ? ', done' : halted ? ', stopped here' : here ? ', current step' : ', not reached'}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
