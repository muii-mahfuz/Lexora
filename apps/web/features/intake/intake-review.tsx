'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ChevronLeft, ChevronRight, Hourglass, SearchCheck } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';

import { Facts, FormError, History, LoadError, PageHeader, Sheet, Skeleton } from '../../components/shared/page';
import { Parties } from '../../components/shared/parties';
import { RouteLine } from '../../components/shared/route-line';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { ChoiceGroup, Field, Input, Select, Textarea } from '../../components/ui/field';
import { ApiClientError } from '../../lib/api-client';
import { createClientsIntakeApi, type IntakeDetail } from '../../lib/api/intake-api';
import { acceptIntake, rejectIntake, type BillingModel } from '../../lib/api/matters-api';
import { useDraft } from '../../lib/drafts';
import { useFirm } from '../../lib/firm-context';
import { focusFirstInvalid } from '../../lib/focus-invalid';
import { formatDateTime, formatRelative } from '../../lib/format';
import { INTAKE_STEPS, intakeStep, validateConflictResultForm, type ConflictResult, type ConflictResultFormValues } from '../../lib/intake-rules';
import { firmPath } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { keys, useClients, useConflictMatches, useIntake, useIntakes, useMatters, useMembers } from '../../lib/queries';
import { waitingFor } from '../../lib/waiting';
import { Matches, otherMatches } from './matches';

/** The requests this person still has to act on, longest waiting first. */
function useMyRequests() {
  const { firm, can } = useFirm();
  const intakes = useIntakes();
  return waitingFor({ intakes: intakes.data, can, membershipId: firm.membershipId });
}

/** Moves through the pile without going back to the list. */
function Pager({ requestId }: { requestId: string }) {
  const { orgId, can } = useFirm();
  const mine = useMyRequests();
  const at = mine.findIndex((item) => item.id === requestId);
  if (at < 0 || mine.length < 2) return null;
  const step = (index: number, label: string, icon: ReactNode) => {
    const item = mine[index];
    return item ? <Button asChild variant="secondary" size="icon"><Link href={firmPath(orgId, item.path)} aria-label={`${label}: ${item.title}`}>{icon}</Link></Button>
      : <Button variant="secondary" size="icon" disabled aria-label={label}>{icon}</Button>;
  };
  return (
    <nav aria-label="Requests waiting for you" className="flex items-center gap-2">
      <span className="mr-1 text-sm text-muted">{at + 1} of {mine.length} {can('intake.decide') ? 'to decide' : 'to check'}</span>
      {step(at - 1, 'Previous request', <ChevronLeft aria-hidden="true" />)}
      {step(at + 1, 'Next request', <ChevronRight aria-hidden="true" />)}
    </nav>
  );
}

function NextUp({ requestId }: { requestId: string }) {
  const { orgId } = useFirm();
  const next = useMyRequests().find((item) => item.id !== requestId);
  if (!next) return null;
  return (
    <Link href={firmPath(orgId, next.path)} className="group mt-6 flex items-center gap-3 border-t pt-4">
      <span className="min-w-0 flex-1"><span className="block text-xs text-muted">Next for you</span><span className="block truncate font-[600] group-hover:underline">{next.title}</span></span>
      <span className="flex items-center gap-1.5 text-sm font-[560] text-primary">{next.action}<ArrowRight className="size-4" aria-hidden="true" /></span>
    </Link>
  );
}

function SearchStep({ request }: { request: IntakeDetail }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const names = [...new Set([request.applicantName, ...request.parties.map((party) => party.name)])];
  const search = useMutation({
    mutationFn: () => createClientsIntakeApi(orgId).runConflictCheck(request.id),
    onSuccess: async (result) => {
      cache.setQueryData(keys.matches(orgId, request.id), result);
      await cache.invalidateQueries({ queryKey: keys.intakes(orgId) });
    },
  });
  return (
    <Sheet title="Search for conflicts">
      <p className="text-muted">Lexora looks for these names among this firm’s clients, requests and Matters.</p>
      <ul className="my-5 divide-y border-y">{names.map((name) => <li key={name} className="py-2.5 font-[560] break-words">{name}</li>)}</ul>
      <FormError error={search.error} />
      <Button className="mt-2 w-full" loading={search.isPending} onClick={() => search.mutate()}>{!search.isPending && <SearchCheck />} Search for conflicts</Button>
    </Sheet>
  );
}

function ResultStep({ request, ready }: { request: IntakeDetail; ready: boolean }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const [form, update, reset] = useDraft<ConflictResultFormValues>(`${request.id}-result`, { result: null, notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const record = useMutation({
    mutationFn: () => createClientsIntakeApi(orgId).recordConflictResult(request.id, { result: form.result as ConflictResult, notes: form.notes.trim() }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: keys.intakes(orgId) });
      reset();
      notify.done('Conflict result recorded', 'A Managing Partner decides next.');
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateConflictResultForm(form);
    setErrors(found);
    if (Object.keys(found).length === 0) record.mutate(); else focusFirstInvalid(event.currentTarget);
  }
  return (
    <Sheet title="Record the conflict result">
      <p className="mb-5 text-muted">Read the matches, then make the call yourself. Lexora only compares names.</p>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <ChoiceGroup label="Result" name="conflict-result" value={form.result} onChange={(result) => { update({ result }); setErrors((now) => ({ ...now, result: '' })); }} error={errors.result || undefined} options={[
          { value: 'clear', title: 'Clear', detail: 'Nothing stops the firm from acting.' },
          { value: 'potential_conflict', title: 'Potential conflict', detail: 'The partner must give a reason to accept.' },
        ]} />
        <Field label="Notes" error={errors.notes} hint="Say what you checked and why you reached this result.">{(props) => <Textarea {...props} rows={5} value={form.notes} onChange={(event) => update({ notes: event.target.value })} />}</Field>
        <FormError error={record.error} />
        <Button type="submit" loading={record.isPending} disabled={!ready}>Record result</Button>
      </form>
    </Sheet>
  );
}

interface DecisionDraft { choice: 'accept' | 'reject' | null; title: string; lawyerId: string; billing: BillingModel | ''; reason: string }
const undecided: DecisionDraft = { choice: null, title: '', lawyerId: '', billing: '', reason: '' };

function DecisionStep({ request }: { request: IntakeDetail }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const members = useMembers();
  const matters = useMatters();
  const [form, update, reset] = useDraft(`${request.id}-decision`, undecided);
  const { choice, title, lawyerId, billing, reason } = form;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const lawyers = members.data?.filter((row) => row.role === 'lawyer' && row.state === 'active') ?? [];
  const conflicted = request.conflictResult === 'potential_conflict';

  const decide = useMutation({
    mutationFn: async () => {
      if (choice === 'reject') { await rejectIntake(orgId, request.id, reason.trim()); return null; }
      return acceptIntake(orgId, request.id, { title: title.trim(), responsibleLawyerId: lawyerId, billingModel: billing as BillingModel, ...(reason.trim() ? { reason: reason.trim() } : {}) });
    },
    onSuccess: async (matter) => {
      await Promise.all([cache.invalidateQueries({ queryKey: keys.matters(orgId) }), cache.invalidateQueries({ queryKey: keys.intakes(orgId) })]);
      reset();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (!matter) notify.done('Request rejected', 'It stays on file for future conflict checks.');
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (choice === 'accept') {
      if (title.trim().length < 3) found.title = 'Give the Matter a title of 3 characters or more.';
      if (!lawyerId) found.responsibleLawyerId = 'Choose the lawyer who will lead it.';
      if (!billing) found.billingModel = 'Choose how it will be billed.';
      if (conflicted && reason.trim().length < 3) found.reason = 'Say why the firm can act despite the potential conflict.';
    } else if (reason.trim().length < 3) found.reason = 'Say why the firm is turning this down.';
    setErrors(found);
    if (Object.keys(found).length === 0) decide.mutate(); else focusFirstInvalid(event.currentTarget);
  }

  const load = (id: string) => matters.data?.filter((row) => row.responsibleLawyerId === id && row.state === 'open').length ?? 0;
  return (
    <Sheet title="Decide on this request">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <ChoiceGroup label="Decision" name="decision" value={choice} onChange={(value) => { update({ choice: value }); setErrors({}); decide.reset(); }} options={[
          { value: 'accept', title: 'Accept', detail: 'Opens a Matter and assigns its lawyer.' },
          { value: 'reject', title: 'Reject', detail: 'Closes the request. This cannot be undone.' },
        ]} />
        {choice && (
          <motion.div key={choice} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="grid gap-5">
            {choice === 'accept' && <>
              <Field label="Matter title" error={errors.title}>{(props) => <Input {...props} maxLength={160} value={title} onChange={(event) => update({ title: event.target.value })} />}</Field>
              <div className="grid gap-5">
                <Field label="Responsible lawyer" error={errors.responsibleLawyerId} hint={members.data && lawyers.length === 0 ? 'No active lawyers yet. Invite one from People.' : lawyerId ? (load(lawyerId) === 1 ? 'Leads 1 open Matter now.' : `Leads ${load(lawyerId) || 'no'} open Matters now.`) : undefined}>{(props) => <Select {...props} value={lawyerId} onChange={(event) => update({ lawyerId: event.target.value })}><option value="">Choose a lawyer</option>{lawyers.map((row) => <option key={row.id} value={row.id}>{row.identity?.fullName ?? row.email}</option>)}</Select>}</Field>
                <Field label="Billing" error={errors.billingModel}>{(props) => <Select {...props} value={billing} onChange={(event) => update({ billing: event.target.value as BillingModel })}><option value="">Choose a model</option><option value="hourly">Hourly</option><option value="fixed_fee">Fixed fee</option><option value="retainer_based">Retainer based</option><option value="expense_based">Expense based</option></Select>}</Field>
              </div>
            </>}
            {(choice === 'reject' || conflicted) && <Field label={choice === 'reject' ? 'Reason for rejecting' : 'Reason for accepting despite the conflict'} error={errors.reason} hint="Kept on the request.">{(props) => <Textarea {...props} maxLength={1000} value={reason} onChange={(event) => update({ reason: event.target.value })} />}</Field>}
            <FormError error={decide.error} />
            <Button type="submit" variant={choice === 'reject' ? 'danger' : 'primary'} loading={decide.isPending}>{choice === 'reject' ? 'Reject request' : 'Accept and open Matter'}</Button>
          </motion.div>
        )}
      </form>
    </Sheet>
  );
}

/** The one loud moment: the file gets its number, stamped once. */
function OpenedStep({ request, fresh }: { request: IntakeDetail; fresh: boolean }) {
  const { orgId, can } = useFirm();
  const matters = useMatters();
  const matter = matters.data?.find((row) => row.intakeRequestId === request.id);
  return (
    <Sheet>
      {matter && (
        <motion.div initial={fresh ? { scale: 1.9, opacity: 0, rotate: -9 } : false} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ duration: 0.32, delay: 0.35, ease: [0.3, 0, 0.1, 1] }} className="type-ref mt-2 mb-7 w-fit rounded-md border-[3px] border-primary px-4 py-1.5 text-2xl font-[680] text-primary">
          {matter.number}
        </motion.div>
      )}
      <h2 className="type-title text-lg">{matter ? `${matter.title} is open` : 'This request was accepted'}</h2>
      <p className="mt-1 text-muted">{matter ? `${matter.responsibleLawyer.identity?.fullName ?? 'The responsible lawyer'} leads it and can open it now.` : 'A Matter was opened for it.'}</p>
      {matter && can('matter.view') && <Button asChild className="mt-5 w-full"><Link href={firmPath(orgId, `/matters/${matter.id}`)}>Open Matter</Link></Button>}
      <NextUp requestId={request.id} />
    </Sheet>
  );
}

function Done({ title, children, requestId }: { title: string; children: ReactNode; requestId: string }) {
  return <Sheet><h2 className="type-title text-lg">{title}</h2><p className="mt-1 text-muted">{children}</p><NextUp requestId={requestId} /></Sheet>;
}

function Waiting({ title = 'Waiting for someone else', children, requestId }: { title?: string; children: ReactNode; requestId: string }) {
  return <Sheet><Hourglass className="mb-3 size-6 text-muted" aria-hidden="true" /><h2 className="type-title text-lg">{title}</h2><p className="mt-1 text-muted">{children}</p><NextUp requestId={requestId} /></Sheet>;
}

/** The evidence on the left in reading order, the one thing to do on the right. Phones read top to bottom. */
function Review({ intakeId }: { intakeId: string }) {
  const { orgId, can } = useFirm();
  const intake = useIntake(intakeId);
  const clients = useClients(); const members = useMembers();
  const state = intake.data?.state;
  const checking = state === 'conflict_check' || state === 'awaiting_approval';
  const matches = useConflictMatches(intakeId, checking);
  const back = { label: 'Intake', href: firmPath(orgId, '/intake') };
  // Remember how the page opened, so the stamp lands only when the decision happens here.
  const [openedAs, setOpenedAs] = useState<string | null>(null);
  if (intake.data && openedAs === null) setOpenedAs(intake.data.state);

  if (intake.isError) return <><PageHeader back={back} title="Intake request" /><LoadError error={intake.error} what="intake request" onRetry={() => void intake.refetch()} /></>;
  if (!intake.data) return <div role="status"><span className="sr-only">Loading the request</span><Skeleton className="h-8 w-72" /><Skeleton className="mt-8 h-24 w-full" /><Skeleton className="mt-6 h-72 w-full" /></div>;

  const request = intake.data;
  const client = clients.data?.find((row) => row.id === request.clientId);
  const by = (id: string | null) => { const name = members.data?.find((row) => row.id === id)?.identity?.fullName; return name && `by ${name}`; };
  const link = 'rounded-sm text-primary hover:underline';
  return (
    <>
      <PageHeader back={back} title={request.applicantName} detail={`Received ${formatRelative(request.createdAt)}`} actions={<Pager requestId={request.id} />} />
      <div className="mb-6 rounded-xl border bg-sheet py-5"><RouteLine steps={INTAKE_STEPS} current={intakeStep(request.state, Boolean(request.conflictResult))} stopped={state === 'rejected' || state === 'withdrawn'} /></div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid min-w-0 gap-6">
          <Sheet title="What they need">
            <p className="max-w-[70ch] whitespace-pre-wrap">{request.summary}</p>
            <div className="mt-6"><Parties parties={request.parties} /></div>
            <Facts className="mt-6 border-t pt-5 sm:grid-cols-3" items={[
              client && { label: 'Client record', value: <Link className={link} href={firmPath(orgId, `/clients?client=${client.id}`)}>{client.name}</Link> },
              { label: 'Email', value: <a className={link} href={`mailto:${request.applicantEmail}`}>{request.applicantEmail}</a> },
              !!request.applicantPhone && { label: 'Phone', value: <a className={link} href={`tel:${request.applicantPhone}`}>{request.applicantPhone}</a> },
            ]} />
          </Sheet>
          {(checking || request.conflictResult) && (
            <Sheet title="Conflict check" action={request.conflictResult && <Status value={request.conflictResult} label={request.conflictResult === 'clear' ? 'No conflict found' : undefined} />}>
              {request.conflictNotes && <p className="max-w-[70ch] whitespace-pre-wrap">{request.conflictNotes}</p>}
              {request.checkedAt && <p className="mt-1.5 text-sm text-muted">Recorded {[formatDateTime(request.checkedAt), by(request.checkedById)].filter(Boolean).join(' ')}</p>}
              {checking && can('intake.conflict_check') && <div className={request.conflictResult ? 'mt-6' : ''}>
                {matches.isError ? <LoadError error={matches.error} what="matches" onRetry={() => void matches.refetch()} />
                  : !matches.data ? <div role="status"><span className="sr-only">Loading matches</span><Skeleton className="h-24" /></div>
                    : <Matches matches={otherMatches(matches.data.matches, request.clientId)} parties={request.parties} />}
              </div>}
            </Sheet>
          )}
        </div>

        <section aria-label="Next step" className="grid min-w-0 gap-6 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-48px)] lg:overflow-y-auto">
          <motion.div key={state} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-w-0">
            {state === 'submitted' && (can('intake.conflict_check') ? <SearchStep request={request} /> : <Waiting requestId={request.id}>The conflict check has not started.</Waiting>)}
            {state === 'conflict_check' && (can('intake.conflict_check') ? <ResultStep request={request} ready={Boolean(matches.data)} /> : <Waiting requestId={request.id}>The conflict check is under way.</Waiting>)}
            {state === 'awaiting_approval' && (can('intake.decide') ? <DecisionStep request={request} /> : <Waiting requestId={request.id} title="With a Managing Partner">The conflict result is recorded. You will see the decision here.</Waiting>)}
            {state === 'accepted' && <OpenedStep request={request} fresh={openedAs !== 'accepted'} />}
            {state === 'rejected' && <Done requestId={request.id} title="The firm turned this down">It stays on file for future conflict checks.</Done>}
            {state === 'withdrawn' && <Done requestId={request.id} title="The applicant withdrew">Nothing more is needed. It stays on file for future conflict checks.</Done>}
          </motion.div>
          {request.decidedAt && (
            <Sheet title="History">
              <History events={[
                { label: 'Received', at: request.createdAt },
                !!request.checkedAt && { label: 'Conflict result recorded', at: request.checkedAt, by: by(request.checkedById) },
                { label: state === 'accepted' ? 'Accepted' : 'Rejected', at: request.decidedAt, by: by(request.decidedById), note: request.decisionReason },
              ]} />
            </Sheet>
          )}
        </section>
      </div>
    </>
  );
}

/** Each request gets its own form state, also when moving straight from one to the next. */
export function IntakeReview({ intakeId }: { intakeId: string }) {
  return <Review key={intakeId} intakeId={intakeId} />;
}
