'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Field, Select } from '../../../components/ui/field';
import { Panel } from '../../../components/ui/overlay';
import { ApiClientError } from '../../../lib/api-client';
import { createCourtDatesApi, type CaseStatus, type CourtCase } from '../../../lib/api/court-dates-api';
import type { MatterDetail } from '../../../lib/api/matters-api';
import { useDraft } from '../../../lib/drafts';
import { useFirm } from '../../../lib/firm-context';
import { focusFirstInvalid } from '../../../lib/focus-invalid';
import { notify } from '../../../lib/notify';
import { blankCase, CaseFields, checkCase, trimCase } from './case-fields';
import { useSaveCase } from './use-court-dates';

/** Adds a court case, or changes the one it is given. */
export function CaseForm({ matter, courtCase, open, onOpenChange }: { matter: MatterDetail; courtCase?: CourtCase; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const save = useSaveCase(matter.id);
  const start: typeof blankCase & { status: CaseStatus } = courtCase ? { ...trimCase(courtCase), status: courtCase.status } : { ...blankCase, status: 'active' };
  const [form, update, reset] = useDraft(`${matter.id}-case-${courtCase?.id ?? 'new'}`, start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submitCase = useMutation({
    mutationFn: () => {
      const api = createCourtDatesApi(orgId, matter.id);
      return courtCase ? api.updateCase(courtCase.id, { ...trimCase(form), status: form.status }) : api.addCase(trimCase(form));
    },
    onSuccess: async (saved) => {
      await save(saved);
      notify.done(courtCase ? 'Case saved' : 'Case added', `${saved.title}, ${saved.caseNumber}`);
      reset();
      onOpenChange(false);
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = checkCase(form);
    setErrors(found);
    if (Object.keys(found).length === 0) submitCase.mutate(); else focusFirstInvalid(event.currentTarget);
  }

  return (
    <Panel open={open} onOpenChange={onOpenChange} title={courtCase ? 'Edit case' : 'Add a case'} description={`${matter.number}, ${matter.title}`}
      footer={<><Button variant="ghost" onClick={() => { reset(); setErrors({}); onOpenChange(false); }}>Cancel</Button><Button type="submit" form="case-form" loading={submitCase.isPending}>{courtCase ? 'Save case' : 'Add case'}</Button></>}>
      <form id="case-form" onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={submitCase.error} />
        <CaseFields value={form} onChange={update} errors={errors} />
        {courtCase && <Field label="Status" hint="A closed case keeps its dates but takes no new ones.">{(props) => <Select {...props} value={form.status} onChange={(event) => update({ status: event.target.value as CaseStatus })}><option value="active">Active</option><option value="closed">Closed</option></Select>}</Field>}
      </form>
    </Panel>
  );
}
