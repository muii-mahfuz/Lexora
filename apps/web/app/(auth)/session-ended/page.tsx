import { Suspense } from 'react';

import { SignIn } from '../../../features/auth/sign-in';

export const metadata = { title: 'Sign in again' };
export default function SessionEndedPage() {
  return <Suspense><SignIn sessionEnded /></Suspense>;
}
