import { InvitationsWorkspace } from '../../../../features/invitations/InvitationsWorkspace';

export const metadata = { title: 'People and access — Lexora' };
export default async function MembersPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <InvitationsWorkspace orgId={orgId} />;
}
