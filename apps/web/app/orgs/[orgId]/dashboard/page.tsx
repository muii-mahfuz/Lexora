import { DashboardWorkspace } from '../../../../features/dashboard/DashboardWorkspace';

export const metadata = { title: 'Firm dashboard — Lexora' };

export default async function DashboardPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <DashboardWorkspace orgId={orgId} />;
}
