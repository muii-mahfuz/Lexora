'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Field, Input } from '../../components/ui/field';
import { login } from '../../lib/auth-api';
import { selectFirm } from '../../lib/firm-selection';
import { focusFirstInvalid } from '../../lib/focus-invalid';
import { firmPath } from '../../lib/navigation';
import { safeNext } from '../../lib/safe-next';
import { AuthFrame } from './auth-frame';

export function SignIn({ sessionEnded = false }: { sessionEnded?: boolean }) {
  const router = useRouter();
  const client = useQueryClient();
  const next = safeNext(useSearchParams().get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [missing, setMissing] = useState<{ email?: string; password?: string }>({});

  const signIn = useMutation({
    mutationFn: () => login(email, password),
    onSuccess: (context) => {
      client.clear();
      client.setQueryData(['me'], context);
      const only = selectFirm(context.memberships.map((firm) => firm.organizationId));
      router.replace(next ?? (only ? firmPath(only) : '/firms'));
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems = {
      ...(email.trim() ? {} : { email: 'Enter your email.' }),
      ...(password ? {} : { password: 'Enter your password.' }),
    };
    setMissing(problems);
    if (Object.keys(problems).length === 0) signIn.mutate(); else focusFirstInvalid(event.currentTarget);
  }

  return (
    <AuthFrame title={sessionEnded ? 'Sign in again' : 'Sign in'} detail={sessionEnded ? 'Your session ended. Sign in to pick up where you left off.' : undefined}>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={signIn.error} />
        <Field label="Email" error={missing.email}>
          {(props) => <Input {...props} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />}
        </Field>
        <Field label="Password" error={missing.password}>
          {(props) => (
            <span className="relative block">
              <Input {...props} type={visible ? 'text' : 'password'} autoComplete="current-password" className="pr-11" value={password} onChange={(event) => setPassword(event.target.value)} />
              <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible((now) => !now)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted transition-colors hover:text-ink">
                {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
          )}
        </Field>
        <Button type="submit" className="h-11" loading={signIn.isPending || signIn.isSuccess}>Sign in</Button>
      </form>
    </AuthFrame>
  );
}
