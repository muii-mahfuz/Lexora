import { MatterOverview } from '../../../../../features/matters/matter-overview';

export const metadata = { title: 'Matter' };
export default async function MatterPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterOverview matterId={matterId} />;
}
