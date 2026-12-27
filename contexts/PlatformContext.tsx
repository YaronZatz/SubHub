'use client';

import React, { createContext, useContext } from 'react';

// The server guesses phone vs desktop from the user agent so the first paint
// already shows the right layout. The client then follows the real viewport
// width (see hooks/usePlatform).
const PlatformHintContext = createContext(false);

export function PlatformHintProvider({ isMobile, children }: { isMobile: boolean; children: React.ReactNode }) {
  return <PlatformHintContext.Provider value={isMobile}>{children}</PlatformHintContext.Provider>;
}

export function usePlatformHint(): boolean {
  return useContext(PlatformHintContext);
}
