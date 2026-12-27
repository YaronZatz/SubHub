import { useEffect, useState } from 'react';

/** Current time, refreshed every `intervalMs`, so "Posted 3 minutes ago" keeps counting while the page is open. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Like useNow, but null during server render and hydration, so server-rendered
 * pages never show a "3 hours ago" that disagrees with the browser's clock.
 */
export function useMountedNow(intervalMs = 60_000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
