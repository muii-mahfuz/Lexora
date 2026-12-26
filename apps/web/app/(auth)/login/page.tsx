import { Suspense } from 'react';

import { SignIn } from '../../../features/auth/sign-in';

export const metadata = { title: 'Sign in' };
export default function LoginPage() {
  return <Suspense><SignIn /></Suspense>;
}
