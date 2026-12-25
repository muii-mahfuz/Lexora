import { MattersWorkspace } from '../../../../features/matters/MattersWorkspace';

export const metadata = { title: 'Matters — Lexora' };

export default async function MattersPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  return <MattersWorkspace orgId={orgId} />;
}
