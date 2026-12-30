import { MatterTimeline } from '../../../../../../features/matters/timeline/matter-timeline';

export const metadata = { title: 'Matter timeline' };
export default async function MatterTimelinePage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterTimeline matterId={matterId} />;
}
