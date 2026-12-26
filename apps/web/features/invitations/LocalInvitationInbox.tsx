'use client';

import { useState, type FormEvent } from 'react';
import { ApiClientError } from '../../lib/api-client';
import { Button, Card, Field, Input, Notice, Page, AppShell } from '../../components/shared';
import { getLocalInvitationInbox, type LocalInvitationMessage } from './invitations-api';
import styles from './InvitationsWorkspace.module.css';

export function LocalInvitationInbox() {
  const [email, setEmail] = useState('');
  const [messages, setMessages] = useState<LocalInvitationMessage[]>([]);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try { setMessages(await getLocalInvitationInbox(email)); setLoaded(true); }
    catch (failure) { setError(failure instanceof ApiClientError ? failure.message : 'The local inbox could not be loaded.'); }
  }
  return <AppShell><Page title="Local invitation inbox" description="Development-only mail sink for the first demo. These links are not available in production.">
    {error && <Notice kind="error">{error}</Notice>}
    <Card title="Find demo mail"><form className={styles.inboxForm} onSubmit={submit}><Field id="inbox-email" label="Invited email" required><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field><Button type="submit">Show invitations</Button></form></Card>
    {loaded && (messages.length ? <Card title="Invitation messages">{messages.map((message) => <div className={styles.message} key={`${message.to}-${message.createdAt}`}><strong>{message.to}</strong><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time><a href={message.url}>Open invitation</a></div>)}</Card> : <Notice kind="empty">No local invitation was found for that email.</Notice>)}
  </Page></AppShell>;
}
