import { useSyncExternalStore } from 'react';
import { usePlatformHint } from '@/contexts/PlatformContext';

const MOBILE_QUERY = '(max-width: 767px)';

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function getSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

export function usePlatform() {
  // Server render and hydration use the user-agent hint, so phones never paint
  // the desktop tree first. After hydration the real viewport width takes over
  // without a hydration mismatch.
  const hint = usePlatformHint();
  const isMobile = useSyncExternalStore(subscribe, getSnapshot, () => hint);

  return {
    isMobile,
    isDesktop: !isMobile,
  };
}
