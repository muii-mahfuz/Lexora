import { MatterNotes } from '../../../../../../features/matters/notes/matter-notes';

export const metadata = { title: 'Matter notes' };
export default async function MatterNotesPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterNotes matterId={matterId} />;
}
