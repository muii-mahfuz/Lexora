import { ClientsWorkspace } from '../../../../features/clients-intake/ClientsWorkspace';

export const metadata = { title: 'Clients — Lexora' };

export default async function ClientsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return <ClientsWorkspace orgId={orgId} />;
}
