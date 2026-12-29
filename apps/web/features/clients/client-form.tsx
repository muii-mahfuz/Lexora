'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Field, Input, Select } from '../../components/ui/field';
import { Panel } from '../../components/ui/overlay';
import { ApiClientError } from '../../lib/api-client';
import { createClientsIntakeApi } from '../../lib/api/intake-api';
import { useFirm } from '../../lib/firm-context';
import { focusFirstInvalid } from '../../lib/focus-invalid';
import { validateClientForm, type ClientFormValues, type ClientType } from '../../lib/intake-rules';
import { notify } from '../../lib/notify';
import { keys } from '../../lib/queries';

const blank: ClientFormValues = { type: 'company', name: '', email: '', phone: '', address: '' };

export function AddClient({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => createClientsIntakeApi(orgId).createClient({
      type: form.type, name: form.name.trim(),
      ...(form.email.trim() ? { email: form.email.trim() } : {}),
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
    }),
    onSuccess: async (created) => {
      await cache.invalidateQueries({ queryKey: keys.clients(orgId) });
      notify.done('Client added', created.name);
      setForm(blank);
      onOpenChange(false);
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateClientForm(form);
    setErrors(found);
    if (Object.keys(found).length === 0) save.mutate(); else focusFirstInvalid(event.currentTarget);
  }
  const set = (key: keyof ClientFormValues) => (event: { target: { value: string } }) => setForm((now) => ({ ...now, [key]: event.target.value }));
  return (
    <Panel open={open} onOpenChange={onOpenChange} title="Add client" description="New clients start as prospective."
      footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="add-client" loading={save.isPending}>Add client</Button></>}>
      <form id="add-client" onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={save.error} />
        <Field label="Type">{(props) => <Select {...props} value={form.type} onChange={(event) => setForm((now) => ({ ...now, type: event.target.value as ClientType }))}><option value="company">Company</option><option value="person">Person</option></Select>}</Field>
        <Field label="Name" error={errors.name} hint="Use the full legal name. Conflict checks search for it.">{(props) => <Input {...props} value={form.name} onChange={set('name')} />}</Field>
        <Field label="Email" optional error={errors.email}>{(props) => <Input {...props} type="email" value={form.email} onChange={set('email')} />}</Field>
        <Field label="Phone" optional error={errors.phone}>{(props) => <Input {...props} type="tel" value={form.phone} onChange={set('phone')} />}</Field>
        <Field label="Address" optional error={errors.address}>{(props) => <Input {...props} value={form.address} onChange={set('address')} />}</Field>
      </form>
    </Panel>
  );
}
