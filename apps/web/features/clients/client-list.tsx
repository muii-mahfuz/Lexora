'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { DataTable, matchesSearch, SearchBox, type Column } from '../../components/shared/data-table';
import { MatterTab } from '../../components/shared/matter-tab';
import { Empty, Facts, LoadError, LoadingRows, PageHeader } from '../../components/shared/page';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { Panel } from '../../components/ui/overlay';
import type { ClientSummary } from '../../lib/api/intake-api';
import { useFirm } from '../../lib/firm-context';
import { formatDate, sentence } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { useClients, useIntakes, useMatters } from '../../lib/queries';
import { useUrlState } from '../../lib/use-url-state';
import { AddClient } from './client-form';

const columns: Column<ClientSummary>[] = [
  { key: 'name', header: 'Name', sort: (row) => row.name, cell: (row) => <span className="font-[560]">{row.name}</span> },
  { key: 'type', header: 'Type', sort: (row) => row.type, cell: (row) => sentence(row.type) },
  { key: 'contact', header: 'Contact', className: 'max-w-72 truncate', cell: (row) => row.email ?? row.phone ?? '' },
  { key: 'status', header: 'Status', sort: (row) => row.status, cell: (row) => <Status value={row.status} /> },
];

function ClientPanel({ client, onClose }: { client: ClientSummary | undefined; onClose: () => void }) {
  const { orgId } = useFirm();
  const intakes = useIntakes(); const matters = useMatters();
  // Keeps the content in place while the panel slides away.
  const [last, setLast] = useState(client);
  if (client && client !== last) setLast(client);
  const shown = client ?? last;
  const requests = intakes.data?.filter((row) => row.clientId === shown?.id) ?? [];
  const files = matters.data?.filter((row) => row.clientId === shown?.id) ?? [];
  return (
    <Panel open={Boolean(client)} onOpenChange={(open) => { if (!open) onClose(); }} title={shown?.name ?? ''} description={shown && `${sentence(shown.type)}, added ${formatDate(shown.createdAt)}`}>
      {shown && (
        <div className="grid gap-8">
          <Facts items={[
            { label: 'Status', value: <Status value={shown.status} /> },
            { label: 'Email', value: shown.email ? <a className="text-primary hover:underline" href={`mailto:${shown.email}`}>{shown.email}</a> : 'Not given' },
            { label: 'Phone', value: shown.phone ? <a className="text-primary hover:underline" href={`tel:${shown.phone}`}>{shown.phone}</a> : 'Not given' },
          ]} />
          {matters.data && (
            <section>
              <h3 className="mb-2 font-[600]">Matters</h3>
              {files.length ? <ul className="border-t">{files.map((row) => <li key={row.id} className="border-b"><Link href={firmPath(orgId, `/matters/${row.id}`)} className="flex items-center justify-between gap-4 py-3 hover:text-primary"><span className="min-w-0 truncate">{row.title}</span><MatterTab number={row.number} /></Link></li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}
            </section>
          )}
          {intakes.data && (
            <section>
              <h3 className="mb-2 font-[600]">Intake requests</h3>
              {requests.length ? <ul className="border-t">{requests.map((row) => <li key={row.id} className="border-b"><Link href={firmPath(orgId, `/intake/${row.id}`)} className="flex items-center justify-between gap-4 py-3 hover:text-primary"><span>{formatDate(row.createdAt)}</span><Status value={row.state} /></Link></li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}
            </section>
          )}
        </div>
      )}
    </Panel>
  );
}

export function ClientList() {
  const clients = useClients();
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const rows = clients.data?.filter((row) => matchesSearch(query, row.name, row.email, row.phone)) ?? [];
  const add = <Button onClick={() => setParams({ new: '1' })}><Plus /> Add client</Button>;
  return (
    <>
      <PageHeader title="Clients" actions={clients.data?.length ? add : undefined} />
      {clients.isError ? <LoadError error={clients.error} what="clients" onRetry={() => void clients.refetch()} />
        : !clients.data ? <LoadingRows label="Loading clients" />
          : clients.data.length === 0 ? <Empty title="Add your first client" action={add}>Every intake request belongs to a client, and conflict checks search this list.</Empty>
            : <>
              <div className="mb-4"><SearchBox label="Search clients" value={query} onChange={setQuery} /></div>
              {rows.length ? <DataTable caption="Clients" columns={columns} rows={rows} initialSort={{ key: 'name', descending: false }} onOpen={(row) => setParams({ client: row.id }, { push: true })} />
                : <Empty title={`No client matches “${query}”`} action={<Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button>} />}
            </>}
      <ClientPanel client={clients.data?.find((row) => row.id === params.get('client'))} onClose={() => setParams({ client: null })} />
      <AddClient open={params.get('new') === '1'} onOpenChange={(open) => setParams({ new: open ? '1' : null })} />
    </>
  );
}
