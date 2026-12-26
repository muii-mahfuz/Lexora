'use client';

import { Button } from '../components/ui/button';
import { AuthFrame } from '../features/auth/auth-frame';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <AuthFrame title="This page stopped working" detail="Nothing you saved was lost. Try opening it again.">
      <Button className="h-11 w-full" onClick={reset}>Try again</Button>
    </AuthFrame>
  );
}
