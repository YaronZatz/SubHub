'use client';

import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import SignInPage from '@/components/account/SignInPage';
import { LoadingBlock } from '@/components/ui/Spinner';
import type { SignInReason } from '@/lib/stage5Copy';

/**
 * A page that needs an account. While sign-in is checked, a quiet placeholder;
 * signed out, the sign-in page itself (design/pictures 11 and 12) in its place,
 * and the page appears as soon as the visitor signs in.
 */
export default function AuthGuard({ children, reason = 'general' }: { children: React.ReactNode; reason?: SignInReason }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg px-[clamp(20px,4vw,56px)] py-24" aria-hidden="true">
        <LoadingBlock className="mx-auto h-[320px] max-w-[1280px]" />
      </div>
    );
  }
  if (!user) return <SignInPage reason={reason} />;
  return <>{children}</>;
}
