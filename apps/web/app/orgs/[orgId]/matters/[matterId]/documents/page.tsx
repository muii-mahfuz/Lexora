import { MatterDocuments } from '../../../../../../features/matters/documents/matter-documents';

export const metadata = { title: 'Matter documents' };
export default async function MatterDocumentsPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterDocuments matterId={matterId} />;
}
