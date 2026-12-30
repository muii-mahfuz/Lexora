import { redirect } from 'next/navigation';

// The firm list sends one-firm members straight to work and everyone else to sign in.
export default function Home() {
  redirect('/firms');
}
