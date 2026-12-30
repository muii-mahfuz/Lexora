'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { FormError, Skeleton } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Field, Input } from '../../components/ui/field';
import { ApiClientError } from '../../lib/api-client';
import { acceptInvitation, previewInvitation } from '../../lib/api/people-api';
import { formatDateTime, sentence } from '../../lib/format';
import { focusFirstInvalid } from '../../lib/focus-invalid';
import { firmPath } from '../../lib/navigation';
import { AuthFrame } from './auth-frame';

export function AcceptInvitation({ token }: { token: string }) {
  const preview = useQuery({ queryKey: ['invitation', token], queryFn: () => previewInvitation(token), enabled: token.length > 0, staleTime: Infinity });
  const [form, setForm] = useState({ fullName: '', phone: '', password: '' });
  const [errors, setErrors] = useState<Partial<typeof form>>({});
  const accept = useMutation({
    mutationFn: () => acceptInvitation({ token, fullName: form.fullName, phone: form.phone, ...(preview.data?.passwordRequired ? { password: form.password } : {}) }),
  });

  if (!token || preview.isError) {
    const offline = preview.error instanceof ApiClientError && preview.error.status !== 404 && preview.error.status !== 400;
    return (
      <AuthFrame title={offline ? 'Could not check this invitation' : 'This invitation link no longer works'} detail={offline ? 'Check your connection, then try again.' : 'It may have expired after 72 hours, been replaced by a newer one, or already been used. Ask the person who invited you to send it again.'}>
        {offline ? <Button className="w-full" onClick={() => void preview.refetch()}>Try again</Button> : <Button asChild variant="secondary" className="w-full"><Link href="/login">Go to sign in</Link></Button>}
      </AuthFrame>
    );
  }
  if (!preview.data) return <AuthFrame title="Checking your invitation"><div role="status" className="grid gap-4"><span className="sr-only">Loading</span><Skeleton className="h-10" /><Skeleton className="h-10" /></div></AuthFrame>;

  const { organizationName, email, role, expiresAt, signInRequired, passwordRequired } = preview.data;
  if (accept.data) {
    return (
      <AuthFrame firm={organizationName} title="You have joined the firm" detail={`Your role is ${sentence(role).toLowerCase()}.`}>
        <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-6 w-fit text-primary"><CircleCheck className="size-10" aria-hidden="true" /></motion.div>
        <Button asChild className="h-11 w-full">
          {accept.data.alreadySignedIn ? <Link href={firmPath(accept.data.organizationId)}>Open {organizationName}</Link> : <Link href="/login">Continue to sign in</Link>}
        </Button>
      </AuthFrame>
    );
  }
  if (signInRequired) {
    return (
      <AuthFrame firm={organizationName} title="Join the firm" detail={<>You already have a Lexora account for <strong className="font-[560] text-ink">{email}</strong>. Sign in with it to accept.</>}>
        <Button asChild className="h-11 w-full"><Link href={`/login?next=${encodeURIComponent(`/invitations/accept?token=${token}`)}`}>Sign in to accept</Link></Button>
      </AuthFrame>
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Partial<typeof form> = {};
    if (!form.fullName.trim()) next.fullName = 'Enter your full name.';
    if (form.phone.trim().length < 3) next.phone = 'Enter your phone number.';
    if (passwordRequired && [...form.password].length < 12) next.password = 'Use at least 12 characters.';
    setErrors(next);
    if (Object.keys(next).length === 0) accept.mutate(); else focusFirstInvalid(event.currentTarget);
  }

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((now) => ({ ...now, [key]: event.target.value }));
  const length = [...form.password].length;
  return (
    <AuthFrame firm={organizationName} title="Join the firm" detail={<>You were invited as <strong className="font-[560] text-ink">{sentence(role).toLowerCase()}</strong> with {email}.</>}>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={accept.error} />
        <Field label="Full name" error={errors.fullName}>{(props) => <Input {...props} autoComplete="name" value={form.fullName} onChange={set('fullName')} />}</Field>
        <Field label="Phone" error={errors.phone}>{(props) => <Input {...props} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />}</Field>
        {passwordRequired && (
          <Field label="Create a password" error={errors.password} hint={length === 0 ? 'At least 12 characters. A short sentence works well.' : length < 12 ? `${12 - length} more to go` : 'Long enough'}>
            {(props) => <Input {...props} type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />}
          </Field>
        )}
        <Button type="submit" className="h-11" loading={accept.isPending}>Join {organizationName}</Button>
        <p className="text-xs text-muted">This invitation works until {formatDateTime(expiresAt)}.</p>
      </form>
    </AuthFrame>
  );
}
