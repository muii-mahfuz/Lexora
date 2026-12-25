import { IntakeWorkspace } from '../../../../features/clients-intake/IntakeWorkspace';

export const metadata = { title: 'Intake Requests — Lexora' };

export default async function IntakePage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return <IntakeWorkspace orgId={orgId} />;
}
