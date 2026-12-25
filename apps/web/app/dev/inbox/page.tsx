import { LocalInvitationInbox } from '../../../features/invitations/LocalInvitationInbox';
import { notFound } from 'next/navigation';

export const metadata = { title: 'Local invitation inbox — Lexora' };
export default function DevInboxPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <LocalInvitationInbox />;
}
