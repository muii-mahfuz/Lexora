'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';

import { matchesSearch, SearchBox } from '../../components/shared/data-table';
import { FormError, LoadError } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Field, Input, Select, Textarea } from '../../components/ui/field';
import { Panel } from '../../components/ui/overlay';
import { ApiClientError } from '../../lib/api-client';
import { createClientsIntakeApi, type ClientSummary } from '../../lib/api/intake-api';
import { cn } from '../../lib/cn';
import { useDraft } from '../../lib/drafts';
import { useFirm } from '../../lib/firm-context';
import { focusFirstInvalid } from '../../lib/focus-invalid';
import { sentence } from '../../lib/format';
import { validateClientForm, validateIntakeForm, type ClientType, type IntakeFormValues, type PartyKind } from '../../lib/intake-rules';
import { firmPath } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { keys, useClients } from '../../lib/queries';
import { useUrlState } from '../../lib/use-url-state';

const titles = ['Who is the client?', 'What do they need?', 'Who else is involved?'];
const blank: IntakeFormValues = { clientId: '', applicantName: '', applicantEmail: '', applicantPhone: '', summary: '', parties: [] };
const stepFields = [['clientId'], ['applicantName', 'applicantEmail', 'summary'], ['parties']];

interface Party { key: number; name: string; kind: PartyKind }
interface Draft { step: number; form: IntakeFormValues; parties: Party[] }
const blankDraft: Draft = { step: 0, form: blank, parties: [] };

export function NewRequest({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const router = useRouter();
  const cache = useQueryClient();
  const clients = useClients();
  const api = createClientsIntakeApi(orgId);
  const [params, setParams] = useUrlState();
  const [{ step, form, parties }, update, reset] = useDraft<Draft>(`${orgId}-new-request`, blankDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [newClient, setNewClient] = useState<{ type: ClientType; name: string; email: string }>({ type: 'company', name: '', email: '' });

  function choose(client: ClientSummary) {
    update({
      step: 1,
      form: { ...form, clientId: client.id, applicantName: client.name, applicantEmail: client.email ?? '', applicantPhone: client.phone ?? '' },
      parties: [{ key: 1, name: client.name, kind: 'client' }, { key: 2, name: '', kind: 'opposing' }],
    });
    setErrors({});
    setAdding(false);
  }

  // "New request for this client" arrives with the client already chosen.
  const chosen = open ? clients.data?.find((client) => client.id === params.get('client')) : undefined;
  useEffect(() => {
    if (!chosen) return;
    choose(chosen);
    setParams({ client: null });
  }, [chosen?.id]);

  const createClient = useMutation({
    mutationFn: () => api.createClient({ type: newClient.type, name: newClient.name.trim(), ...(newClient.email.trim() ? { email: newClient.email.trim() } : {}) }),
    onSuccess: async (client) => { await cache.invalidateQueries({ queryKey: keys.clients(orgId) }); choose(client); },
  });

  const save = useMutation({
    mutationFn: () => api.createIntakeRequest({
      clientId: form.clientId, applicantName: form.applicantName.trim(), applicantEmail: form.applicantEmail.trim(), summary: form.summary.trim(),
      ...(form.applicantPhone.trim() ? { applicantPhone: form.applicantPhone.trim() } : {}),
      parties: parties.filter((party) => party.name.trim()).map(({ name, kind }) => ({ name: name.trim(), kind })),
    }),
    onSuccess: async (created) => {
      await cache.invalidateQueries({ queryKey: keys.intakes(orgId) });
      notify.done('Request recorded', 'Next, search for conflicts.');
      reset(); setQuery('');
      router.push(firmPath(orgId, `/intake/${created.id}`));
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });

  function forward(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const node = event.currentTarget;
    if (step === 0) {
      const found = validateClientForm({ ...newClient, phone: '', address: '' });
      setErrors(found);
      if (Object.keys(found).length === 0) createClient.mutate(); else focusFirstInvalid(node);
      return;
    }
    const all = validateIntakeForm({ ...form, parties });
    const short = step === 2 && parties.some((party) => party.name.trim().length === 1);
    const found = Object.fromEntries(Object.entries(all).filter(([key]) => stepFields[step]?.includes(key)));
    if (short) found.parties = 'Names need 2 characters or more.';
    setErrors(found);
    if (Object.keys(found).length > 0) { focusFirstInvalid(node); return; }
    if (step === 2) save.mutate(); else update({ step: 2 });
  }

  const set = (key: 'applicantName' | 'applicantEmail' | 'applicantPhone' | 'summary') => (event: { target: { value: string } }) => update({ form: { ...form, [key]: event.target.value } });
  const changeParty = (key: number, change: Partial<Party>) => update({ parties: parties.map((party) => (party.key === key ? { ...party, ...change } : party)) });
  const shown = clients.data?.filter((client) => matchesSearch(query, client.name, client.email)) ?? [];

  return (
    <Panel open={open} onOpenChange={onOpenChange} title={titles[step]} description={`Step ${step + 1} of 3`}
      footer={(step > 0 || adding) && <>
        <Button variant="ghost" onClick={() => { setErrors({}); if (adding) setAdding(false); else update({ step: step - 1 }); }}>Back</Button>
        <Button type="submit" form="new-request" loading={save.isPending || createClient.isPending}>{step === 0 ? 'Add client and continue' : step === 1 ? 'Continue' : 'Record request'}</Button>
      </>}>
      <form id="new-request" onSubmit={forward} noValidate>
        <motion.div key={`${step}-${adding}`} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }} className="grid gap-5">
          {step === 0 && !adding && (
            clients.isError ? <LoadError error={clients.error} what="clients" onRetry={() => void clients.refetch()} /> : <>
              {!!clients.data?.length && <SearchBox wide label="Search clients" value={query} onChange={setQuery} />}
              <ul className="border-t">
                {shown.map((client) => (
                  <li key={client.id} className="border-b">
                    <button type="button" onClick={() => choose(client)} className={cn('flex min-h-14 w-full items-center justify-between gap-4 rounded-sm px-2 py-2 text-left transition-colors duration-120 hover:bg-tint', form.clientId === client.id && 'bg-tint')}>
                      <span className="min-w-0"><span className="block truncate font-[560]">{client.name}</span><span className="block truncate text-sm text-muted">{client.email ?? client.phone ?? 'No contact details'}</span></span>
                      <span className="shrink-0 text-sm text-muted">{sentence(client.type)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Button variant="secondary" onClick={() => { setNewClient((now) => ({ ...now, name: query })); setAdding(true); }}><Plus /> Add a new client</Button>
            </>
          )}
          {step === 0 && adding && <>
            <FormError error={createClient.error} />
            <Field label="Type">{(props) => <Select {...props} value={newClient.type} onChange={(event) => setNewClient((now) => ({ ...now, type: event.target.value as ClientType }))}><option value="company">Company</option><option value="person">Person</option></Select>}</Field>
            <Field label="Name" error={errors.name}>{(props) => <Input {...props} value={newClient.name} onChange={(event) => setNewClient((now) => ({ ...now, name: event.target.value }))} />}</Field>
            <Field label="Email" optional error={errors.email}>{(props) => <Input {...props} type="email" value={newClient.email} onChange={(event) => setNewClient((now) => ({ ...now, email: event.target.value }))} />}</Field>
          </>}
          {step === 1 && <>
            <Field label="Applicant" error={errors.applicantName} hint="The person or company asking the firm to act.">{(props) => <Input {...props} value={form.applicantName} onChange={set('applicantName')} />}</Field>
            <Field label="Email" error={errors.applicantEmail}>{(props) => <Input {...props} type="email" value={form.applicantEmail} onChange={set('applicantEmail')} />}</Field>
            <Field label="Phone" optional>{(props) => <Input {...props} type="tel" value={form.applicantPhone} onChange={set('applicantPhone')} />}</Field>
            <Field label="Summary" error={errors.summary} hint="A few sentences. The Managing Partner reads this before deciding.">{(props) => <Textarea {...props} rows={5} value={form.summary} onChange={set('summary')} />}</Field>
          </>}
          {step === 2 && <>
            <p className="text-muted">Name everyone with an interest, above all the other side. The conflict check searches for each name.</p>
            <FormError error={save.error} />
            <ul className="grid gap-3">
              <AnimatePresence initial={false}>
                {parties.map((party, index) => (
                  <motion.li key={party.key} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                    <div className="flex items-center gap-2 p-1">
                      <Input aria-label={`Party ${index + 1} name`} placeholder="Name" value={party.name} onChange={(event) => changeParty(party.key, { name: event.target.value })} />
                      <span className="w-36 shrink-0"><Select aria-label={`Party ${index + 1} role`} value={party.kind} onChange={(event) => changeParty(party.key, { kind: event.target.value as PartyKind })}><option value="client">Client</option><option value="opposing">Opposing</option><option value="related">Related</option></Select></span>
                      <Button variant="ghost" size="icon" aria-label={`Remove party ${index + 1}`} disabled={parties.length === 1} onClick={() => update({ parties: parties.filter((item) => item.key !== party.key) })}><Trash2 /></Button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {errors.parties && <p role="alert" className="text-xs text-red">{errors.parties}</p>}
            <Button variant="secondary" className="justify-self-start" onClick={() => update({ parties: [...parties, { key: Math.max(0, ...parties.map((item) => item.key)) + 1, name: '', kind: 'opposing' }] })}><Plus /> Add party</Button>
          </>}
        </motion.div>
      </form>
    </Panel>
  );
}
