import type { ReactNode } from 'react';

import { FirmShell } from '../../../features/shell/FirmShell';

export default async function FirmLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return <FirmShell key={orgId} orgId={orgId}>{children}</FirmShell>;
}
