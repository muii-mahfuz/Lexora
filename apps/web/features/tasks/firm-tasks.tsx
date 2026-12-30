'use client';

import { AnimatePresence } from 'motion/react';

import { Empty, ListSheet, LoadError, LoadingRows, NoRows, PageHeader } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Tabs } from '../../components/ui/tabs';
import { useFirm } from '../../lib/firm-context';
import { useFirmTasks } from '../../lib/queries';
import { useUrlState } from '../../lib/use-url-state';
import { FirmTaskRow } from './firm-task-row';

type View = 'mine' | 'everyone';

/** Open work across Matters. A task is added, changed and discussed inside its Matter. */
export function FirmTasks() {
  const { firm, can } = useFirm();
  const tasks = useFirmTasks();
  const [params, setParams] = useUrlState();
  const header = <PageHeader title="Tasks" detail="Open tasks from every Matter you can open, the earliest first." />;
  if (!can('matter.view')) return <>{header}<Empty title="No tasks for your role">Tasks belong to Matters, and your role does not open them.</Empty></>;
  if (tasks.isError) return <>{header}<LoadError error={tasks.error} what="tasks" onRetry={() => void tasks.refetch()} /></>;
  if (!tasks.data) return <>{header}<LoadingRows label="Loading tasks" /></>;

  const view: View = params.get('view') === 'everyone' ? 'everyone' : 'mine';
  const lists: Record<View, typeof tasks.data> = { mine: tasks.data.filter((task) => task.assignee.id === firm.membershipId), everyone: tasks.data };
  const show = (next: View) => setParams({ view: next === 'mine' ? null : next });
  return (
    <>
      {header}
      {tasks.data.length === 0 ? <Empty title="No open tasks">Open a Matter to add one. It shows here until it is done.</Empty> : (
        <ListSheet filters={<Tabs<View> label="Filter tasks" value={view} onChange={show} items={[{ value: 'mine', label: 'Mine', count: lists.mine.length }, { value: 'everyone', label: 'Everyone', count: lists.everyone.length }]} />}>
          {lists[view].length === 0 ? <NoRows title="You have nothing left to do" action={<Button variant="secondary" onClick={() => show('everyone')}>Show everyone&apos;s tasks</Button>} /> : (
            <ul aria-label="Tasks"><AnimatePresence initial={false}>{lists[view].map((task) => <FirmTaskRow key={task.id} task={task} />)}</AnimatePresence></ul>
          )}
        </ListSheet>
      )}
    </>
  );
}
