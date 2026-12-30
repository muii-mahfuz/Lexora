import type { ReactNode } from 'react';

import { MatterFrame } from '../../../../../features/matters/matter-frame';

export default async function MatterLayout({ children, params }: { children: ReactNode; params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterFrame key={matterId} matterId={matterId}>{children}</MatterFrame>;
}
