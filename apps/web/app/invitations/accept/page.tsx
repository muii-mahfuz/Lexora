import { InvitationAcceptance } from '../../../features/invitations/InvitationAcceptance';

export const metadata = { title: 'Accept invitation — Lexora' };
export default async function InvitationPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams;
  return <InvitationAcceptance token={token} />;
}
