import type { Metadata } from 'next';
import PostPage from '@/components/post/PostPage';

export const metadata: Metadata = { title: 'List your place · SubHub' };

// Open to everyone: reading a post with AI asks for an account first, and filling
// in by hand asks only when the place goes up (components/post/PostPage.tsx).
export default function Page() {
  return <PostPage />;
}
