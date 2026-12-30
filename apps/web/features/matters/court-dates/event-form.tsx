'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { CheckGroup, ChoiceGroup, Field, Input, Select } from '../../../components/ui/field';
import { Panel } from '../../../components/ui/overlay';
import { ApiClientError } from '../../../lib/api-client';
import { createCourtDatesApi, type CourtCase, type CourtDate, type EventKind } from '../../../lib/api/court-dates-api';
import type { MatterDetail } from '../../../lib/api/matters-api';
import { useDraft } from '../../../lib/drafts';
import { dhakaParts, formatMoment } from '../../../lib/due';
import { useFirm } from '../../../lib/firm-context';
import { focusFirstInvalid } from '../../../lib/focus-invalid';
import { sentence } from '../../../lib/format';
import { activeTeam } from '../../../lib/matter-team';
import { notify } from '../../../lib/notify';
import { blankCase, CaseFields, checkCase, trimCase } from './case-fields';
import { useSaveCase, useSaveEvent } from './use-court-dates';

const NEW_CASE = 'new';
const kinds: Array<{ value: EventKind; title: string; detail: string }> = [
  { value: 'hearing', title: 'Hearing', detail: 'In court. It belongs to a case.' },
  { value: 'meeting', title: 'Meeting', detail: 'With the client, the other side or the team.' },
  { value: 'deadline', title: 'Deadline', detail: 'A last moment to file or answer.' },
];

/** Adds a hearing, meeting or deadline, or changes the one it is given. */
export function EventForm({ matter, cases, event, open, onOpenChange }: { matter: MatterDetail; cases: CourtCase[]; event?: CourtDate; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId, firm } = useFirm();
  const saveEvent = useSaveEvent(matter.id);
  const saveCase = useSaveCase(matter.id);
  const team = activeTeam(matter.members);
  // People and cases that can no longer be chosen stay visible on the date that already has them.
  const people = [...team, ...(event?.responsible ?? []).filter((person) => !team.some((member) => member.id === person.id))];
  const choices = cases.filter((item) => item.status === 'active' || item.id === event?.case?.id);

  const [form, update, reset] = useDraft(`${matter.id}-event-${event?.id ?? 'new'}`, {
    kind: (event?.kind ?? null) as EventKind | null,
    caseId: event?.case?.id ?? '',
    title: event?.title ?? '',
    ...(event ? dhakaParts(event.startsAt) : { date: '', time: '' }),
    people: event ? event.responsible.map((person) => person.id) : team.filter((person) => person.id === firm.membershipId).map((person) => person.id),
    newCase: blankCase,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [caseErrors, setCaseErrors] = useState<Record<string, string>>({});
  const addingCase = form.caseId === NEW_CASE;

  const submitEvent = useMutation({
    mutationFn: async () => {
      const api = createCourtDatesApi(orgId, matter.id);
      let caseId = form.caseId || null;
      if (addingCase) {
        try {
          const added = await api.addCase(trimCase(form.newCase));
          await saveCase(added);
          caseId = added.id;
          // If the date fails now, trying again must not add the case twice.
          update({ caseId, newCase: blankCase });
        } catch (error) {
          if (error instanceof ApiClientError && error.fields) setCaseErrors(error.fields);
          throw error;
        }
      }
      const input = { title: form.title.trim(), caseId, date: form.date, time: form.time, responsibleIds: form.people };
      try { return await (event ? api.updateEvent(event.id, input) : api.addEvent({ ...input, kind: form.kind! })); }
      catch (error) {
        if (error instanceof ApiClientError && error.fields) setErrors(error.fields);
        throw error;
      }
    },
    onSuccess: async (saved) => {
      await saveEvent(saved);
      notify.done(`${sentence(saved.kind)} ${event ? 'saved' : 'added'}`, `${saved.title}. ${formatMoment(saved.startsAt)}.`);
      reset();
      onOpenChange(false);
    },
  });

  function submit(submitted: FormEvent<HTMLFormElement>) {
    submitted.preventDefault();
    const found: Record<string, string> = {};
    if (!form.kind) found.kind = 'Choose what kind of date it is.';
    if (form.kind === 'hearing' && !form.caseId) found.caseId = 'A hearing needs a case. Choose one, or add it here.';
    if (form.title.trim().length < 3) found.title = 'Say what it is about, in 3 characters or more.';
    if (!form.date) found.date = 'Choose the day.';
    if (!form.time) found.time = 'Choose the time.';
    if (form.people.length === 0) found.responsibleIds = 'Choose at least one person who will handle it.';
    const inCase = addingCase ? checkCase(form.newCase) : {};
    setErrors(found);
    setCaseErrors(inCase);
    if (Object.keys(found).length + Object.keys(inCase).length === 0) submitEvent.mutate(); else focusFirstInvalid(submitted.currentTarget);
  }

  /** With one open case there is nothing to choose. With none, a hearing starts by adding one. */
  function chooseKind(kind: EventKind) {
    const only = choices.length === 1 ? choices[0]!.id : choices.length === 0 ? NEW_CASE : '';
    update({ kind, caseId: kind === 'hearing' ? form.caseId || only : form.caseId === NEW_CASE ? '' : form.caseId });
  }

  return (
    <Panel open={open} onOpenChange={onOpenChange} title={event ? `Edit ${event.kind}` : 'Add a date'} description={`${matter.number}, ${matter.title}`}
      footer={<><Button variant="ghost" onClick={() => { reset(); setErrors({}); setCaseErrors({}); onOpenChange(false); }}>Cancel</Button><Button type="submit" form="event-form" loading={submitEvent.isPending}>{event ? `Save ${event.kind}` : `Add ${form.kind ?? 'date'}`}</Button></>}>
      <form id="event-form" onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={submitEvent.error} />
        {!event && <ChoiceGroup label="What kind of date" name="kind" value={form.kind} onChange={chooseKind} options={kinds} error={errors.kind} />}
        {form.kind && (
          <>
            <Field label="Case" optional={form.kind !== 'hearing'} error={errors.caseId}>{(props) => (
              <Select {...props} value={form.caseId} onChange={(change) => update({ caseId: change.target.value })}>
                <option value="">{form.kind === 'hearing' ? 'Choose a case' : 'Not about a case'}</option>
                {choices.map((item) => <option key={item.id} value={item.id}>{item.title}, {item.caseNumber}</option>)}
                <option value={NEW_CASE}>Add a new case</option>
              </Select>
            )}</Field>
            {addingCase && (
              <fieldset className="grid gap-5 rounded-lg bg-sunken p-4">
                <legend className="sr-only">The new case</legend>
                <CaseFields value={form.newCase} onChange={(change) => update({ newCase: { ...form.newCase, ...change } })} errors={caseErrors} />
              </fieldset>
            )}
            <Field label="What it is about" error={errors.title}>{(props) => <Input {...props} maxLength={160} value={form.title} onChange={(change) => update({ title: change.target.value })} />}</Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Day" error={errors.date}>{(props) => <Input {...props} type="date" min="2000-01-01" max="2099-12-31" value={form.date} onChange={(change) => update({ date: change.target.value })} />}</Field>
              <Field label="Time" error={errors.time} hint="Time in Dhaka.">{(props) => <Input {...props} type="time" value={form.time} onChange={(change) => update({ time: change.target.value.slice(0, 5) })} />}</Field>
            </div>
            <CheckGroup label="Who will handle it" value={form.people} onChange={(chosen) => update({ people: chosen })} options={people.map((person) => ({ value: person.id, label: person.name }))} error={errors.responsibleIds} hint="Only people on this Matter’s team." />
          </>
        )}
      </form>
    </Panel>
  );
}
