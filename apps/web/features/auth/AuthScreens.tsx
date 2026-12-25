'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { ApiClientError } from '../../lib/api-client';
import { getCurrentUser, login, logout, type SafeAuthContext } from '../../lib/auth-api';
import { Button, Card, Field, Input, Notice, Page, AppShell } from '../../components/shared';
import { selectFirm } from './firm-selection';
import styles from './AuthScreens.module.css';

function firmUrl(organizationId: string): string {
  return `/orgs/${encodeURIComponent(organizationId)}/clients`;
}

export function LoginScreen({ sessionEnded = false }: { sessionEnded?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      router.replace('/firms');
    } catch (reason) {
      setError(reason instanceof ApiClientError ? reason.message : 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <Page title="Sign in" description="Use your Lexora account to open a firm workspace.">
        <Card title="Account access">
          {sessionEnded && <Notice kind="info">Your session ended. Sign in again to continue.</Notice>}
          {error && <Notice kind="error" title="Sign-in failed">{error}</Notice>}
          <form onSubmit={submit} noValidate>
            <Field id="email" label="Email address" required>
              <Input id="email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </Field>
            <Field id="password" label="Password" required>
              <Input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </Field>
            <div className={styles.authActions}>
              <Button type="button" variant="secondary" onClick={() => setShowPassword((value) => !value)} aria-pressed={showPassword}>
                {showPassword ? 'Hide password' : 'Show password'}
              </Button>
              <Button type="submit" disabled={busy || !email.trim() || !password} aria-busy={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </Button>
            </div>
          </form>
        </Card>
      </Page>
    </AppShell>
  );
}

export function FirmSelectionScreen() {
  const router = useRouter();
  const [context, setContext] = useState<SafeAuthContext | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let active = true;
    getCurrentUser().then((result) => {
      if (!active) return;
      const onlyFirmId = selectFirm(result.memberships.map((firm) => firm.organizationId));
      if (onlyFirmId) {
        router.replace(firmUrl(onlyFirmId));
        return;
      }
      setContext(result);
      setBusy(false);
    }).catch((reason: unknown) => {
      if (!active) return;
      if (reason instanceof ApiClientError && reason.status === 401) {
          router.replace('/session-ended');
        return;
      }
      setError(reason instanceof ApiClientError ? reason.message : 'Could not load your firm list. Try again.');
      setBusy(false);
    });
    return () => { active = false; };
  }, [router]);

  async function signOut() {
    setError('');
    try {
      await logout();
      router.replace('/login');
    } catch (reason) {
      setError(reason instanceof ApiClientError ? reason.message : 'Could not sign out. Try again.');
    }
  }

  return (
    <AppShell>
      <Page title="Choose a firm" description={context ? `Signed in as ${context.identity.fullName}` : undefined}>
        {busy && <Notice kind="loading">Loading your active firm memberships…</Notice>}
        {error && <Notice kind="error" title="Could not load firms">{error}</Notice>}
        {context && context.memberships.length === 0 && (
          <Card title="No active firm access">
            <p>Your account has no active firm membership. Ask a firm administrator to invite or reactivate your membership.</p>
            <Button variant="secondary" onClick={signOut}>Sign out</Button>
          </Card>
        )}
        {context && context.memberships.length > 1 && (
          <div className={styles.firmList}>
            {context.memberships.map((firm) => (
              <Card key={firm.membershipId} title={firm.organizationName}>
                <p>Role: {firm.role.replaceAll('_', ' ')}</p>
                <Button onClick={() => router.push(firmUrl(firm.organizationId))}>Open firm</Button>
              </Card>
            ))}
            <Button variant="secondary" onClick={signOut}>Sign out</Button>
          </div>
        )}
      </Page>
    </AppShell>
  );
}

export function SessionEndedScreen() {
  return <LoginScreen sessionEnded />;
}
