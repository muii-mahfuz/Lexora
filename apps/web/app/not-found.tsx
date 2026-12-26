import Link from 'next/link';

import { Button } from '../components/ui/button';
import { AuthFrame } from '../features/auth/auth-frame';

export const metadata = { title: 'Page not found' };
export default function NotFound() {
  return (
    <AuthFrame title="This page is not on file" detail="The link may be old or mistyped.">
      <Button asChild className="h-11 w-full"><Link href="/firms">Go to your workspace</Link></Button>
    </AuthFrame>
  );
}
