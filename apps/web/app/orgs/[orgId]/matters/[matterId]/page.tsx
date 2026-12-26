import { MatterFile } from '../../../../../features/matters/matter-file';

export const metadata = { title: 'Matter' };
export default async function MatterPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterFile key={matterId} matterId={matterId} />;
}
