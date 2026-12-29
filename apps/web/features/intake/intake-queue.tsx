'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';

import { DataTable, matchesSearch, SearchBox, type Column } from '../../components/shared/data-table';
import { Empty, ListSheet, LoadError, LoadingRows, NoRows, PageHeader } from '../../components/shared/page';
import { Stage, stageOrder, Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { Tabs } from '../../components/ui/tabs';
import type { IntakeListItem } from '../../lib/api/intake-api';
import { useFirm } from '../../lib/firm-context';
import { formatRelative } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { useClients, useIntakes } from '../../lib/queries';
import { useUrlState } from '../../lib/use-url-state';
import { NewRequest } from './new-request';

type View = 'all' | 'submitted' | 'conflict_check' | 'awaiting_approval' | 'finished';
const views: View[] = ['all', 'submitted', 'conflict_check', 'awaiting_approval', 'finished'];
const finished = ['accepted', 'rejected', 'withdrawn'];
const inView = (row: IntakeListItem, view: View) => view === 'all' || (view === 'finished' ? finished.includes(row.state) : row.state === view);

export function IntakeQueue() {
  const { orgId, can } = useFirm();
  const intakes = useIntakes(); const clients = useClients();
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const view = views.find((item) => item === params.get('view')) ?? 'all';
  const clientName = (id: string | null) => clients.data?.find((client) => client.id === id)?.name;
  const rows = intakes.data?.filter((row) => inView(row, view) && matchesSearch(query, row.applicantName, clientName(row.clientId))) ?? [];
  const count = (item: View) => intakes.data?.filter((row) => inView(row, item)).length ?? 0;

  const columns: Column<IntakeListItem>[] = [
    { key: 'applicant', header: 'Applicant', sort: (row) => row.applicantName, cell: (row) => {
      // The applicant is usually the client. Say so only when they differ.
      const client = clientName(row.clientId);
      return <><span className="block font-[600]">{row.applicantName}</span>{client && client !== row.applicantName && <span className="block text-sm text-muted">For {client}</span>}</>;
    } },
    { key: 'state', header: 'Stage', sort: (row) => stageOrder.indexOf(row.state), cell: (row) => <Stage state={row.state} /> },
    { key: 'conflict', header: 'Conflict check', sort: (row) => row.conflictResult ?? '', phoneCell: (row) => row.conflictResult === 'potential_conflict' && <Status value="potential_conflict" />, cell: (row) => (row.conflictResult === 'potential_conflict' ? <Status value="potential_conflict" /> : <span className="text-sm text-muted">{row.conflictResult ? 'No conflict found' : 'Not checked yet'}</span>) },
    { key: 'received', header: 'Received', sort: (row) => row.createdAt, cell: (row) => <span className="text-sm text-muted">{formatRelative(row.createdAt)}</span> },
  ];
  const add = <Button onClick={() => setParams({ new: '1' })}><Plus /> New request</Button>;
  return (
    <>
      <PageHeader title="Intake" detail="Requests on their way to becoming Matters." actions={intakes.data?.length ? add : undefined} />
      {intakes.isError ? <LoadError error={intakes.error} what="intake requests" onRetry={() => void intakes.refetch()} />
        : !intakes.data ? <LoadingRows label="Loading intake requests" />
          : intakes.data.length === 0 ? <Empty title="No requests yet" action={add}>Record a request when someone asks the firm to act for them. The conflict check comes next.</Empty>
            : <ListSheet
              search={<SearchBox label="Search requests" value={query} onChange={setQuery} />}
              filters={<Tabs<View> label="Filter by stage" value={view} onChange={(next) => setParams({ view: next === 'all' ? null : next })} items={[
                  { value: 'all', label: 'All', count: count('all') },
                  { value: 'submitted', label: 'New', count: count('submitted'), urgent: !can('intake.decide') },
                  { value: 'conflict_check', label: 'Checking conflicts', count: count('conflict_check'), urgent: !can('intake.decide') },
                  { value: 'awaiting_approval', label: 'Awaiting decision', count: count('awaiting_approval'), urgent: can('intake.decide') },
                  { value: 'finished', label: 'Finished', count: count('finished') },
                ]} />}>
              {rows.length ? <DataTable caption="Intake requests" columns={columns} rows={rows} initialSort={{ key: 'received', descending: true }} href={(row) => firmPath(orgId, `/intake/${row.id}`)} />
                : <NoRows title={query ? `No request matches “${query}”` : 'Nothing at this stage'} action={<Button variant="secondary" onClick={() => { setQuery(''); setParams({ view: null }); }}>Show all requests</Button>} />}
            </ListSheet>}
      <NewRequest open={params.get('new') === '1'} onOpenChange={(open) => setParams({ new: open ? '1' : null })} />
    </>
  );
}
