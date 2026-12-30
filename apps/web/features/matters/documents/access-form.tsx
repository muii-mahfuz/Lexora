'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { CheckGroup, ChoiceGroup } from '../../../components/ui/field';
import { Panel } from '../../../components/ui/overlay';
import { createDocumentsApi, type MatterDocument } from '../../../lib/api/documents-api';
import type { MatterDetail } from '../../../lib/api/matters-api';
import { useFirm } from '../../../lib/firm-context';
import { activeTeam } from '../../../lib/matter-team';
import { notify } from '../../../lib/notify';
import { useSaveDocument } from './use-documents';

/** For the Responsible Lawyer: everyone on the Matter, or only the people chosen here. */
export function AccessForm({ matter, document, open, onOpenChange }: { matter: MatterDetail; document: MatterDocument; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const save = useSaveDocument(matter.id);
  const [who, setWho] = useState<'team' | 'chosen'>(document.restricted ? 'chosen' : 'team');
  const [chosen, setChosen] = useState(document.allowed.map((person) => person.id));
  // The lead and Managing Partners can always open it, so they are not a choice.
  const always = new Set([matter.responsibleLawyerId, ...matter.members.filter((member) => member.membership.role === 'managing_partner').map((member) => member.membershipId)]);
  const team = activeTeam(matter.members).filter((person) => !always.has(person.id));
  const people = [...team, ...document.allowed.filter((person) => !always.has(person.id) && !team.some((other) => other.id === person.id))];
  const change = useMutation({
    mutationFn: () => createDocumentsApi(orgId, matter.id).setAccess(document.id, who === 'chosen', who === 'chosen' ? chosen : []),
    onSuccess: async (saved) => {
      await save(saved);
      notify.done(saved.restricted ? 'Document restricted' : 'Open to everyone on the Matter', saved.name);
      onOpenChange(false);
    },
  });
  return (
    <Panel open={open} onOpenChange={(next) => { if (!change.isPending) onOpenChange(next); }} title="Who can open it" description={document.name}
      footer={<><Button variant="ghost" disabled={change.isPending} onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="access-form" loading={change.isPending}>Save</Button></>}>
      <form id="access-form" className="grid gap-6" onSubmit={(event: FormEvent) => { event.preventDefault(); change.mutate(); }}>
        <FormError error={change.error} />
        <ChoiceGroup label="Who can open it" name="who" value={who} onChange={setWho} options={[
          { value: 'team', title: 'Everyone on the Matter', detail: 'The whole Matter team and Managing Partners.' },
          { value: 'chosen', title: 'Restricted', detail: 'Only the people you choose. Others do not see its name anywhere.' },
        ]} />
        {who === 'chosen' && (
          <div className="grid gap-3">
            {people.length > 0 && <CheckGroup label="People on this Matter" value={chosen} onChange={setChosen} options={people.map((person) => ({ value: person.id, label: person.name }))} />}
            <p className="text-sm text-muted">{people.length === 0 && 'Nobody else is on this Matter’s team yet. '}You and all Managing Partners can always open it.</p>
          </div>
        )}
      </form>
    </Panel>
  );
}
