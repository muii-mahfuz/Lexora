import { redirect } from 'next/navigation';

// Older links and bookmarks.
export default async function DashboardPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  redirect(`/orgs/${encodeURIComponent(orgId)}`);
}
