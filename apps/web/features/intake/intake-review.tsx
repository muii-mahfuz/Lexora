'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Hourglass, SearchCheck } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';

import { Facts, FormError, LoadError, PageHeader, Skeleton } from '../../components/shared/page';
import { RouteLine } from '../../components/shared/route-line';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { ChoiceGroup, Field, Input, Select, Textarea } from '../../components/ui/field';
import { ApiClientError } from '../../lib/api-client';
import { createClientsIntakeApi, type IntakeDetail } from '../../lib/api/intake-api';
import { acceptIntake, rejectIntake, type BillingModel } from '../../lib/api/matters-api';
import { useFirm } from '../../lib/firm-context';
import { formatDateTime, formatRelative } from '../../lib/format';
import { INTAKE_STEPS, intakeStep, validateConflictResultForm, type ConflictResult } from '../../lib/intake-rules';
import { firmPath } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { keys, useClients, useConflictMatches, useIntake, useMatters, useMembers } from '../../lib/queries';
import { Matches, otherMatches } from './matches';

const partyKinds = { client: 'Client', opposing: 'Opposing', related: 'Related' } as const;

function Step({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2 className="type-title mb-1 text-lg">{title}</h2>{children}</section>;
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
    <Step title="Search for conflicts">
      <p className="text-muted">Lexora looks for these names among this firm’s clients, requests and Matters.</p>
      <ul className="my-5 flex flex-wrap gap-2">{names.map((name) => <li key={name} className="rounded-md bg-sunken px-3 py-1.5 text-sm font-[540]">{name}</li>)}</ul>
      <FormError error={search.error} />
      <Button className="mt-2" loading={search.isPending} onClick={() => search.mutate()}>{!search.isPending && <SearchCheck />} Search for conflicts</Button>
    </Step>
  );
}

function ResultStep({ request }: { request: IntakeDetail }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const matches = useConflictMatches(request.id, true);
  const [result, setResult] = useState<ConflictResult | null>(null);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const record = useMutation({
    mutationFn: () => createClientsIntakeApi(orgId).recordConflictResult(request.id, { result: result as ConflictResult, notes: notes.trim() }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: keys.intakes(orgId) });
      notify.done('Conflict result recorded', 'A Managing Partner decides next.');
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateConflictResultForm({ result, notes });
    setErrors(found);
    if (Object.keys(found).length === 0) record.mutate();
  }
  return (
    <Step title="Record the conflict result">
      <p className="mb-5 text-muted">Read the matches, then make the call yourself. Lexora only compares names.</p>
      {matches.isError ? <LoadError error={matches.error} what="matches" onRetry={() => void matches.refetch()} />
        : !matches.data ? <div role="status"><span className="sr-only">Loading matches</span><Skeleton className="h-24" /></div>
          : <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Matches matches={otherMatches(matches.data.matches, request.clientId)} /></motion.div>}
      <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
        <ChoiceGroup label="Result" name="conflict-result" value={result} onChange={(value) => { setResult(value); setErrors((now) => ({ ...now, result: '' })); }} error={errors.result || undefined} options={[
          { value: 'clear', title: 'Clear', detail: 'Nothing stops the firm from acting.' },
          { value: 'potential_conflict', title: 'Potential conflict', detail: 'The partner must give a reason to accept.' },
        ]} />
        <Field label="Notes" error={errors.notes} hint="Say what you checked and why you reached this result.">{(props) => <Textarea {...props} value={notes} onChange={(event) => setNotes(event.target.value)} />}</Field>
        <FormError error={record.error} />
        <Button type="submit" className="justify-self-start" loading={record.isPending} disabled={!matches.data}>Record result</Button>
      </form>
    </Step>
  );
}

function DecisionStep({ request }: { request: IntakeDetail }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const members = useMembers();
  const matches = useConflictMatches(request.id, true);
  const [choice, setChoice] = useState<'accept' | 'reject' | null>(null);
  const [title, setTitle] = useState('');
  const [lawyerId, setLawyerId] = useState('');
  const [billing, setBilling] = useState<BillingModel | ''>('');
  const [reason, setReason] = useState('');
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
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (!matter) notify.done('Request rejected', 'It stays on file for future conflict checks.');
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (choice === 'accept') {
      if (title.trim().length < 3) found.title = 'Give the Matter a title of 3 characters or more.';
      if (!lawyerId) found.responsibleLawyerId = 'Choose the lawyer who will lead it.';
      if (!billing) found.billingModel = 'Choose how it will be billed.';
      if (conflicted && reason.trim().length < 3) found.reason = 'Say why the firm can act despite the potential conflict.';
    } else if (reason.trim().length < 3) found.reason = 'Say why the firm is turning this down.';
    setErrors(found);
    if (Object.keys(found).length === 0) decide.mutate();
  }

  const others = matches.data && otherMatches(matches.data.matches, request.clientId);
  return (
    <Step title="Decide on this request">
      <div className="mt-4 grid gap-4 border-l-2 border-line pl-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{request.conflictResult && <Status value={request.conflictResult} />}<span className="text-sm text-muted">{request.checkedAt && `Checked ${formatDateTime(request.checkedAt)}`}</span></div>
        <p className="max-w-[70ch] whitespace-pre-wrap">{request.conflictNotes}</p>
      </div>
      {others && others.length > 0 && <div className="mt-6"><Matches matches={others} /></div>}
      <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
        <ChoiceGroup label="Decision" name="decision" value={choice} onChange={(value) => { setChoice(value); setErrors({}); decide.reset(); }} options={[
          { value: 'accept', title: 'Accept', detail: 'Opens a Matter and assigns its lawyer.' },
          { value: 'reject', title: 'Reject', detail: 'Closes the request. This cannot be undone.' },
        ]} />
        {choice && (
          <motion.div key={choice} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="grid gap-5">
            {choice === 'accept' && <>
              <Field label="Matter title" error={errors.title}>{(props) => <Input {...props} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />}</Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Responsible lawyer" error={errors.responsibleLawyerId} hint={members.data && lawyers.length === 0 ? 'No active lawyers yet. Invite one from People.' : undefined}>{(props) => <Select {...props} value={lawyerId} onChange={(event) => setLawyerId(event.target.value)}><option value="">Choose a lawyer</option>{lawyers.map((row) => <option key={row.id} value={row.id}>{row.identity?.fullName ?? row.email}</option>)}</Select>}</Field>
                <Field label="Billing" error={errors.billingModel}>{(props) => <Select {...props} value={billing} onChange={(event) => setBilling(event.target.value as BillingModel)}><option value="">Choose a model</option><option value="hourly">Hourly</option><option value="fixed_fee">Fixed fee</option><option value="retainer_based">Retainer based</option><option value="expense_based">Expense based</option></Select>}</Field>
              </div>
            </>}
            {(choice === 'reject' || conflicted) && <Field label={choice === 'reject' ? 'Reason for rejecting' : 'Reason for accepting despite the conflict'} error={errors.reason} hint="Kept on the request.">{(props) => <Textarea {...props} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />}</Field>}
            <FormError error={decide.error} />
            <Button type="submit" variant={choice === 'reject' ? 'danger' : 'primary'} className="justify-self-start" loading={decide.isPending}>{choice === 'reject' ? 'Reject request' : 'Accept and open Matter'}</Button>
          </motion.div>
        )}
      </form>
    </Step>
  );
}

/** The one loud moment: the file gets its number, stamped once. */
function OpenedStep({ request, fresh }: { request: IntakeDetail; fresh: boolean }) {
  const { orgId, can } = useFirm();
  const matters = useMatters();
  const matter = matters.data?.find((row) => row.intakeRequestId === request.id);
  return (
    <div className="py-4">
      {matter && (
        <motion.div initial={fresh ? { scale: 1.9, opacity: 0, rotate: -9 } : false} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ duration: 0.32, delay: 0.35, ease: [0.3, 0, 0.1, 1] }} className="type-ref mb-8 w-fit rounded-md border-[3px] border-primary px-5 py-2 text-3xl font-[680] text-primary max-md:text-2xl">
          {matter.number}
        </motion.div>
      )}
      <Step title={matter ? `${matter.title} is open` : 'This request was accepted'}>
        <p className="text-muted">
          {matter ? `${matter.responsibleLawyer.identity?.fullName ?? 'The responsible lawyer'} leads it and can open it now.` : 'A Matter was opened for it.'}
          {request.decidedAt && ` Accepted ${formatDateTime(request.decidedAt)}.`}
        </p>
        {request.decisionReason && <p className="mt-4 max-w-[70ch] border-l-2 pl-5 whitespace-pre-wrap">{request.decisionReason}</p>}
      </Step>
      {matter && can('matter.view') && <Button asChild className="mt-6"><Link href={firmPath(orgId, `/matters/${matter.id}`)}>Open Matter</Link></Button>}
    </div>
  );
}

export function IntakeReview({ intakeId }: { intakeId: string }) {
  const { orgId, can } = useFirm();
  const intake = useIntake(intakeId);
  const clients = useClients();
  const back = { label: 'Intake', href: firmPath(orgId, '/intake') };
  // Remember how the page opened, so the stamp lands only when the decision happens here.
  const [openedAs, setOpenedAs] = useState<string | null>(null);
  if (intake.data && openedAs === null) setOpenedAs(intake.data.state);

  if (intake.isError) return <><PageHeader back={back} title="Intake request" /><LoadError error={intake.error} what="intake request" onRetry={() => void intake.refetch()} /></>;
  if (!intake.data) return <div role="status"><span className="sr-only">Loading the request</span><Skeleton className="h-8 w-72" /><Skeleton className="mt-10 h-10 w-full" /><Skeleton className="mt-10 h-72 w-full" /></div>;

  const request = intake.data;
  const client = clients.data?.find((row) => row.id === request.clientId);
  const { state } = request;
  return (
    <>
      <PageHeader back={back} title={request.applicantName} detail={`Received ${formatRelative(request.createdAt)}`} />
      <div className="mb-10 border-y py-6"><RouteLine steps={INTAKE_STEPS} current={intakeStep(state, Boolean(request.conflictResult))} stopped={state === 'rejected' || state === 'withdrawn'} /></div>
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[1fr_300px]">
        <motion.div key={state} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-w-0">
          {state === 'submitted' && (can('intake.conflict_check') ? <SearchStep request={request} /> : <Waiting>The conflict check has not started.</Waiting>)}
          {state === 'conflict_check' && (can('intake.conflict_check') ? <ResultStep request={request} /> : <Waiting>The conflict check is under way.</Waiting>)}
          {state === 'awaiting_approval' && (can('intake.decide') ? <DecisionStep request={request} /> : (
            <Waiting title="With a Managing Partner">
              The conflict result is recorded{request.checkedAt && ` (${formatRelative(request.checkedAt)})`}. You will see the decision here.
              {request.conflictResult && <span className="mt-5 flex flex-wrap items-start gap-3 text-ink"><Status value={request.conflictResult} /><span className="max-w-[60ch] whitespace-pre-wrap">{request.conflictNotes}</span></span>}
            </Waiting>
          ))}
          {state === 'accepted' && <OpenedStep request={request} fresh={openedAs !== 'accepted'} />}
          {state === 'rejected' && <Step title="The firm turned this down"><p className="text-muted">{request.decidedAt && `Rejected ${formatDateTime(request.decidedAt)}. `}It stays on file for future conflict checks.</p>{request.decisionReason && <p className="mt-4 max-w-[70ch] border-l-2 pl-5 whitespace-pre-wrap">{request.decisionReason}</p>}</Step>}
          {state === 'withdrawn' && <Step title="The applicant withdrew"><p className="text-muted">Nothing more is needed. It stays on file for future conflict checks.</p></Step>}
        </motion.div>

        <aside aria-label="Request details" className="grid content-start gap-7 border-l pl-8 max-lg:border-t max-lg:border-l-0 max-lg:pt-8 max-lg:pl-0">
          <Facts items={[{ label: 'What they need', value: <span className="whitespace-pre-wrap">{request.summary}</span> }]} />
          <div>
            <h2 className="mb-1 text-xs text-muted">Parties</h2>
            {request.parties.length === 0 ? <p>None recorded</p> : <ul>{request.parties.map((party) => <li key={party.id} className="flex items-baseline justify-between gap-3 border-b py-2 last:border-b-0"><span className="min-w-0 break-words">{party.name}</span><span className="shrink-0 text-sm text-muted">{partyKinds[party.kind]}</span></li>)}</ul>}
          </div>
          <Facts items={[
            client && { label: 'Client', value: <Link className="text-primary hover:underline" href={firmPath(orgId, `/clients?client=${client.id}`)}>{client.name}</Link> },
            { label: 'Email', value: <a className="text-primary hover:underline" href={`mailto:${request.applicantEmail}`}>{request.applicantEmail}</a> },
            !!request.applicantPhone && { label: 'Phone', value: <a className="text-primary hover:underline" href={`tel:${request.applicantPhone}`}>{request.applicantPhone}</a> },
          ]} />
        </aside>
      </div>
    </>
  );
}

function Waiting({ title = 'Waiting for someone else', children }: { title?: string; children: ReactNode }) {
  return <div className="rounded-lg bg-sunken p-6"><Hourglass className="mb-3 size-6 text-muted" aria-hidden="true" /><h2 className="type-title text-lg">{title}</h2><div className="mt-1 text-muted">{children}</div></div>;
}
