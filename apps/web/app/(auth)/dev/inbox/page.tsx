import { notFound } from 'next/navigation';

import { DevInbox } from '../../../../features/auth/dev-inbox';

export const metadata = { title: 'Demo inbox' };
export default function DevInboxPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <DevInbox />;
}
