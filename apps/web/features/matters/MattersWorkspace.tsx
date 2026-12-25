'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiClientError } from '../../lib/api-client';
import { Button, Card, DataTable, Field, Notice, Page, Select, StatusBadge } from '../../components/shared';
import { listMembers, type FirmMember } from '../invitations/invitations-api';
import { assignLawyer, getMatter, listMatters, type MatterDetail, type MatterRow } from './matters-api';

function label(value: string) { return value.replaceAll('_', ' '); }

export function MattersWorkspace({ orgId }: { orgId: string }) {
  const [matters, setMatters] = useState<MatterRow[]>([]);
  const [lawyers, setLawyers] = useState<FirmMember[]>([]);
  const [selected, setSelected] = useState<MatterDetail | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [lawyerId, setLawyerId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listMatters(orgId);
      setMatters(rows);
      if (selectedId && rows.some((row) => row.id === selectedId)) {
        setSelected(await getMatter(orgId, selectedId));
      }
      try {
        const activeLawyers = await listMembers(orgId, 'active', 'lawyer');
        setLawyers(activeLawyers);
      } catch {
        setLawyers([]);
      }
    } catch (failure) {
      setError(failure instanceof ApiClientError ? failure.message : 'Could not load matters.');
    } finally {
      setLoading(false);
    }
  }, [orgId, selectedId]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function selectMatter(id: string) {
    setSelectedId(id);
    setSelected(null);
    setError('');
    try { setSelected(await getMatter(orgId, id)); }
    catch (failure) { setError(failure instanceof ApiClientError ? failure.message : 'Could not load this matter.'); }
  }

  async function handleAssign() {
    if (!selected || !lawyerId) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await assignLawyer(orgId, selected.id, lawyerId);
      setNotice(result.alreadyAssigned ? 'That lawyer is already assigned.' : 'Lawyer assigned to the matter.');
      setLawyerId('');
      setSelected(await getMatter(orgId, selected.id));
    } catch (failure) {
      setError(failure instanceof ApiClientError ? failure.message : 'Could not assign this lawyer.');
    } finally { setBusy(false); }
  }

  return (
    <Page title="Matters" description="Open matters visible to your active firm membership.">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      <Card title="Matter list" description="Managing Partners see firm matters. Lawyers see matters assigned to them.">
        {loading ? <Notice kind="loading">Loading matters…</Notice> : matters.length === 0 ? <Notice kind="empty">No matters are available yet.</Notice> : (
          <DataTable caption="Firm matters"><thead><tr><th scope="col">Matter</th><th scope="col">Client</th><th scope="col">Responsible lawyer</th><th scope="col">State</th><th scope="col">Action</th></tr></thead><tbody>
            {matters.map((matter) => <tr key={matter.id}><td>{matter.number}<small>{matter.title}</small></td><td>{matter.client.name}</td><td>{matter.responsibleLawyer.identity?.fullName ?? 'Lawyer'}</td><td><StatusBadge tone={matter.state === 'open' ? 'success' : 'neutral'}>{label(matter.state)}</StatusBadge></td><td><Button size="small" variant="secondary" onClick={() => void selectMatter(matter.id)}>View</Button></td></tr>)}
          </tbody></DataTable>
        )}
      </Card>
      {selected && <Card title={`${selected.number} — ${selected.title}`} description={`Client: ${selected.client.name} · Billing: ${label(selected.billingModel)}`}>
        <h3>Assigned lawyers</h3>
        {selected.members.length === 0 ? <Notice kind="empty">No active lawyer assignments.</Notice> : <ul>{selected.members.map((member) => <li key={member.membershipId}>{member.membership.identity?.fullName ?? 'Lawyer'}{member.membershipId === selected.responsibleLawyerId ? ' (responsible)' : ''}</li>)}</ul>}
        {lawyers.length > 0 && <div className="matter-assignment"><Field id="matter-lawyer" label="Assign a lawyer"><Select value={lawyerId} onChange={(event) => setLawyerId(event.target.value)}><option value="">Choose an active lawyer</option>{lawyers.map((lawyer) => <option key={lawyer.id} value={lawyer.id}>{lawyer.identity?.fullName ?? lawyer.email}</option>)}</Select></Field><Button disabled={!lawyerId || busy} onClick={() => void handleAssign()}>{busy ? 'Assigning…' : 'Assign lawyer'}</Button></div>}
      </Card>}
    </Page>
  );
}
