'use client';

import Link from 'next/link';
import { useState } from 'react';

import { DataTable, matchesSearch, SearchBox, type Column } from '../../components/shared/data-table';
import { MatterTab } from '../../components/shared/matter-tab';
import { Empty, LoadError, LoadingRows, PageHeader } from '../../components/shared/page';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { Tabs } from '../../components/ui/tabs';
import type { MatterRow } from '../../lib/api/matters-api';
import { useFirm } from '../../lib/firm-context';
import { formatDate } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { useMatters } from '../../lib/queries';
import { useUrlState } from '../../lib/use-url-state';

const columns: Column<MatterRow>[] = [
  { key: 'title', header: 'Matter', sort: (row) => row.title, cell: (row) => <span className="font-[560]">{row.title}</span> },
  { key: 'number', header: 'Number', sort: (row) => row.number, cell: (row) => <MatterTab number={row.number} /> },
  { key: 'client', header: 'Client', sort: (row) => row.client.name, cell: (row) => row.client.name },
  { key: 'lawyer', wideOnly: true, header: 'Responsible lawyer', sort: (row) => row.responsibleLawyer.identity?.fullName ?? '', cell: (row) => row.responsibleLawyer.identity?.fullName ?? 'Unknown' },
  { key: 'opened', wideOnly: true, header: 'Opened', sort: (row) => row.createdAt, cell: (row) => formatDate(row.createdAt) },
  { key: 'state', header: 'State', sort: (row) => row.state, cell: (row) => <Status value={row.state} /> },
];
type View = 'all' | 'open' | 'on_hold' | 'closed';

export function MatterList() {
  const { orgId, can } = useFirm();
  const matters = useMatters();
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const view = (['open', 'on_hold', 'closed'].find((item) => item === params.get('view')) ?? 'all') as View;
  const count = (state: View) => matters.data?.filter((row) => row.state === state).length ?? 0;
  const rows = matters.data?.filter((row) => (view === 'all' || row.state === view) && matchesSearch(query, row.title, row.number, row.client.name, row.responsibleLawyer.identity?.fullName)) ?? [];
  return (
    <>
      <PageHeader title="Matters" detail={can('matter.view_all') ? undefined : 'The Matters you are assigned to.'} />
      {matters.isError ? <LoadError error={matters.error} what="Matters" onRetry={() => void matters.refetch()} />
        : !matters.data ? <LoadingRows label="Loading Matters" />
          : matters.data.length === 0 ? (
            can('intake.decide')
              ? <Empty title="No Matters yet" action={<Button asChild><Link href={firmPath(orgId, '/intake')}>Open intake</Link></Button>}>A Matter opens when a Managing Partner accepts an intake request.</Empty>
              : <Empty title="No Matters are assigned to you">A Managing Partner assigns you when a request is accepted.</Empty>
          ) : <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0 max-md:w-full"><Tabs<View> label="Filter by state" value={view} onChange={(next) => setParams({ view: next === 'all' ? null : next })} items={[{ value: 'all', label: 'All', count: matters.data.length }, { value: 'open', label: 'Open', count: count('open') }, { value: 'on_hold', label: 'On hold', count: count('on_hold') }, { value: 'closed', label: 'Closed', count: count('closed') }]} /></div>
              <SearchBox label="Search Matters" value={query} onChange={setQuery} />
            </div>
            {rows.length ? <DataTable caption="Matters" columns={columns} rows={rows} initialSort={{ key: 'opened', descending: true }} href={(row) => firmPath(orgId, `/matters/${row.id}`)} />
              : <Empty title="No Matters match" action={<Button variant="secondary" onClick={() => { setQuery(''); setParams({ view: null }); }}>Show all Matters</Button>} />}
          </>}
    </>
  );
}
