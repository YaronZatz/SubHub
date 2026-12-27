'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import SignInPage from '@/components/account/SignInPage';
import { useAuth } from '@/contexts/AuthContext';

/** /signin?next=/saved: signed in, go on to `next` (a path on this site only). */
export default function SignInRoute() {
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!user) return;
    const next = new URLSearchParams(window.location.search).get('next') ?? '/map';
    router.replace(next.startsWith('/') && !next.startsWith('//') ? next : '/map');
  }, [user, router]);
  return <SignInPage />;
}
