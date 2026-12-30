import { MatterTasks } from '../../../../../../features/matters/tasks/matter-tasks';

export const metadata = { title: 'Matter tasks' };
export default async function MatterTasksPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterTasks matterId={matterId} />;
}
