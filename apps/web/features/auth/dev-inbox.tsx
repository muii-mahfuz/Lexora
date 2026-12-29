'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Field, Input } from '../../components/ui/field';
import { getLocalInvitationInbox } from '../../lib/api/people-api';
import { formatRelative } from '../../lib/format';
import { AuthFrame } from './auth-frame';

export function DevInbox() {
  const [email, setEmail] = useState('');
  const find = useMutation({ mutationFn: () => getLocalInvitationInbox(email) });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (email.trim()) find.mutate(); }
  return (
    <AuthFrame title="Demo inbox" detail="Shows invitation emails while testing. It does not exist in production, and it empties when the API restarts.">
      <form onSubmit={submit} className="grid gap-4">
        <FormError error={find.error} />
        <Field label="Invited email">{(props) => <Input {...props} type="email" value={email} onChange={(event) => setEmail(event.target.value)} />}</Field>
        <Button type="submit" loading={find.isPending}>Show invitations</Button>
      </form>
      {find.data && (find.data.length === 0 ? <p className="mt-6 text-muted">No invitations for that email.</p> : (
        <ul className="mt-6 border-t">
          {find.data.map((message) => <li key={message.url} className="flex items-center justify-between gap-4 border-b py-3"><span className="text-sm text-muted">Sent {formatRelative(message.createdAt)}</span><Button asChild size="sm" variant="secondary"><a href={message.url}>Open invitation</a></Button></li>)}
        </ul>
      ))}
    </AuthFrame>
  );
}
