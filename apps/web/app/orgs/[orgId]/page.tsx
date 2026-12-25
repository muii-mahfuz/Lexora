import { FirmLandingScreen } from '../../../features/auth/AuthScreens';

export default async function FirmPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return <FirmLandingScreen organizationId={orgId} />;
}
