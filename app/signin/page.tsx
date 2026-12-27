import type { Metadata } from 'next';
import SignInRoute from './SignInRoute';

export const metadata: Metadata = { title: 'Sign in · SubHub' };

export default function Page() {
  return <SignInRoute />;
}
