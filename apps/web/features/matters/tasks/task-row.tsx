'use client';

import { ArrowUp, Check, ListChecks } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';

import { Due } from '../../../components/shared/due';
import { Status } from '../../../components/shared/status';
import type { Task } from '../../../lib/api/tasks-api';
import { cn } from '../../../lib/cn';
import { formatDate, sentence } from '../../../lib/format';
import { isOpen } from './use-task-actions';

/** `open` shows the task: a place to go to, or what to do here. `matter` names its Matter in a list for the whole firm. */
export function TaskRow({ task, matter, canWork, busy, open, onToggle }: { task: Task; matter?: string; canWork: boolean; busy: boolean; open: string | (() => void); onToggle: () => void }) {
  const done = task.status === 'done';
  const title = cn('rounded-sm text-left font-[560] break-words outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary', !isOpen(task) && 'font-[440] text-muted');
  const steps = task.checklist.length;
  return (
    <motion.li layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }}
      className="relative flex items-start gap-1 overflow-clip border-t pr-5 pl-2 transition-colors duration-120 hover:bg-sunken max-md:pr-4">
      {canWork && task.status !== 'cancelled' ? (
        <button type="button" role="checkbox" aria-checked={done} aria-label={`Done: ${task.title}`} disabled={busy} onClick={onToggle}
          className="group relative z-10 grid size-11 shrink-0 place-items-center self-center rounded-full disabled:opacity-50">
          <span className={cn('grid size-5.5 place-items-center rounded-full border-2 transition-colors duration-120', done ? 'border-primary bg-primary text-on-primary' : 'border-control text-transparent group-hover:border-primary group-hover:text-primary')}><Check className="size-3.5" strokeWidth={3} aria-hidden="true" /></span>
        </button>
      ) : <span className="w-3 shrink-0" />}
      <div className="flex min-w-0 flex-1 items-center gap-x-6 gap-y-1.5 py-3.5 max-md:flex-col max-md:items-start">
        <div className="min-w-0 flex-1">
          {typeof open === 'string' ? <Link href={open} className={title}>{task.title}</Link> : <button type="button" onClick={open} className={title}>{task.title}</button>}
          {matter && <p className="text-sm break-words text-muted">{matter}</p>}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span>{task.assignee.name}</span>
            {(task.priority === 'high' || task.priority === 'urgent') && isOpen(task) && <span className="inline-flex items-center gap-1 text-ink"><ArrowUp className="size-3.5" aria-hidden="true" />{sentence(task.priority)} priority</span>}
            {steps > 0 && <span className="inline-flex items-center gap-1.5"><ListChecks className="size-4" aria-hidden="true" />{task.checklist.filter((item) => item.done).length} of {steps}<span className="sr-only"> steps done</span></span>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4 text-sm">
          {task.status === 'in_progress' && <Status value="in_progress" />}
          {isOpen(task) ? <Due day={task.dueOn} /> : <span className="text-muted">{task.completedAt ? `Done ${formatDate(task.completedAt)}` : 'Cancelled'}</span>}
        </div>
      </div>
    </motion.li>
  );
}
