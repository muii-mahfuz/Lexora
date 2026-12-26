'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ApiClientError } from '../../lib/api-client';
import { Button, Card, Field, Input, Notice, Page, AppShell } from '../../components/shared';
import { acceptInvitation, previewInvitation, type InvitationPreview } from './invitations-api';
import styles from './InvitationsWorkspace.module.css';

export function InvitationAcceptance({ token }: { token: string }) {
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!token) { setError('Invitation token is missing.'); return; }
    previewInvitation(token).then(setPreview).catch((failure: unknown) => setError(failure instanceof ApiClientError ? failure.message : 'Invitation could not be loaded.'));
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try { await acceptInvitation({ token, fullName, phone, ...(preview?.passwordRequired ? { password } : {}) }); setSuccess(true); }
    catch (failure) { setError(failure instanceof ApiClientError ? failure.message : 'Invitation could not be accepted.'); }
    finally { setBusy(false); }
  }

  return <AppShell><Page title="Accept your invitation" description="The link confirms access to the invited email. The server checks the current invitation and role before activation.">
    {error && <Notice kind="error" title="Invitation not ready">{error}</Notice>}
    {!preview && !error && <Notice kind="loading">Checking invitation…</Notice>}
    {preview?.signInRequired && <Card title={`Invitation to ${preview.organizationName}`}><p>This email already has a Lexora account. <Link href="/login">Sign in with {preview.email}</Link>, then open this invitation link again.</p></Card>}
    {preview && !preview.signInRequired && !success && <Card title={`Join ${preview.organizationName}`} description={`Invited email: ${preview.email} · Role: ${preview.role.replaceAll('_', ' ')}`}>
      <form className={styles.acceptForm} onSubmit={submit}>
        <Field id="accept-name" label="Full name" required><Input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} /></Field>
        <Field id="accept-phone" label="Phone" required><Input autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
        {preview.passwordRequired && <Field id="accept-password" label="Password" required hint="Use at least 12 characters."><Input type="password" autoComplete="new-password" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} /></Field>}
        <Button type="submit" disabled={busy}>{busy ? 'Accepting…' : 'Accept and activate membership'}</Button>
      </form>
    </Card>}
    {success && <Card title="Membership activated"><p>Your {preview?.role.replaceAll('_', ' ')} membership in {preview?.organizationName} is active.</p><Link href="/login">Continue to sign in</Link></Card>}
  </Page></AppShell>;
}
