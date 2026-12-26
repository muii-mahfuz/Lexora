'use client';

import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

/** Counts from zero once, when a number first appears. */
export function CountUp({ value }: { value: number }) {
  const node = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!node.current) return;
    if (reduced) { node.current.textContent = String(value); shown.current = value; return; }
    const run = animate(shown.current, value, { duration: 0.5, ease: 'easeOut', onUpdate: (now) => { shown.current = now; if (node.current) node.current.textContent = String(Math.round(now)); } });
    return () => run.stop();
  }, [reduced, value]);
  return <><span className="sr-only">{value}</span><span ref={node} aria-hidden="true">0</span></>;
}
