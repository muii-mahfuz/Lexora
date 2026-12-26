import { AcceptInvitation } from '../../../../features/auth/accept-invitation';

export const metadata = { title: 'Join your firm', referrer: 'no-referrer' as const };
export default async function AcceptPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <AcceptInvitation token={typeof token === 'string' ? token : ''} />;
}
