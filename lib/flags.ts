// Feature flags. Everything here is OFF unless its env var is set to "1" at build time.
//
// passes: the paid alerts pass sheet (components/paywall/PassSheet.tsx). While off,
//   "Get instant alerts" joins the early list instead. Payments are not connected:
//   with the flag on, checkout is a stub that charges nothing.

export const FLAGS = {
  passes: process.env.NEXT_PUBLIC_FLAG_PASSES === '1',
} as const;
