'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Field, Input } from '../../../components/ui/field';
import { Panel } from '../../../components/ui/overlay';
import { ApiClientError } from '../../../lib/api-client';
import { createDocumentsApi, type DocumentCategory, type MatterDocument } from '../../../lib/api/documents-api';
import { useDraft } from '../../../lib/drafts';
import { readTags } from '../../../lib/files';
import { useFirm } from '../../../lib/firm-context';
import { focusFirstInvalid } from '../../../lib/focus-invalid';
import { notify } from '../../../lib/notify';
import { checkLabels, DocumentFields, type DocumentLabels } from './document-fields';
import { useSaveDocument } from './use-documents';

/** Changes what a document is called and filed under. Its files never change. */
export function DocumentForm({ document, open, onOpenChange }: { document: MatterDocument; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const save = useSaveDocument(document.matterId);
  const start: DocumentLabels & { name: string } = { name: document.name, category: document.category, tags: document.tags.join(', ') };
  const [form, update, reset] = useDraft(`${document.matterId}-document-${document.id}`, start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const change = useMutation({
    mutationFn: () => createDocumentsApi(orgId, document.matterId).update(document.id, { name: form.name.trim(), category: form.category as DocumentCategory, tags: readTags(form.tags) }),
    onSuccess: async (saved) => {
      await save(saved);
      notify.done('Details saved', saved.name);
      reset();
      onOpenChange(false);
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = { ...(!form.name.trim() && { name: 'Name the document.' }), ...checkLabels(form) };
    setErrors(found);
    if (Object.keys(found).length === 0) change.mutate(); else focusFirstInvalid(event.currentTarget);
  }

  return (
    <Panel open={open} onOpenChange={onOpenChange} title="Edit details" description={document.name}
      footer={<><Button variant="ghost" onClick={() => { reset(); setErrors({}); onOpenChange(false); }}>Cancel</Button><Button type="submit" form="document-form" loading={change.isPending}>Save details</Button></>}>
      <form id="document-form" onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={change.error} />
        <Field label="Name" error={errors.name}>{(props) => <Input {...props} maxLength={200} value={form.name} onChange={(event) => update({ name: event.target.value })} />}</Field>
        <DocumentFields value={form} onChange={update} errors={errors} />
      </form>
    </Panel>
  );
}
