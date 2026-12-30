import { MatterCourtDates } from '../../../../../../features/matters/court-dates/matter-court-dates';

export const metadata = { title: 'Matter court dates' };
export default async function MatterCourtDatesPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterCourtDates matterId={matterId} />;
}
