'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { seaCopy } from '@/lib/seaCopy';
import AuthModal from '@/components/shared/AuthModal';
import MobileTabBar from '@/components/shared/MobileTabBar';
import Logo from '@/components/shared/Logo';
import { LocaleSelects } from '@/components/shared/SiteFooter';

// Header (design/DESIGN.md): wordmark on one side; Map, Saved and List your
// place on the other. The current page has a 2px ink underline. Signed-in
// people also get Account. Language and currency belong in the footer; pages
// that don't have it yet keep them here (showLocale).

function NavLink({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`inline-flex min-h-11 items-center border-b-2 py-[9px] text-ink no-underline transition-colors duration-150 motion-reduce:transition-none ${
        current ? 'border-ink' : 'border-transparent hover:border-line'
      }`}
    >
      {children}
    </Link>
  );
}

export default function WebNavbar({ showMobileTabBar = true, showLocale = true, overPhoto = false }: {
  showMobileTabBar?: boolean;
  /** Language and currency pickers. Pages with the new footer pass false: they are there. */
  showLocale?: boolean;
  /** Home: the header sits on the city photo, with no background of its own. */
  overPhoto?: boolean;
} = {}) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const c = seaCopy(language);
  const pathname = usePathname() ?? '';
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const isOnHome = pathname === '/';
  const at = (p: string) => pathname === p || pathname.startsWith(`${p}/`);

  return (
    <>
      <header className={`relative z-40 w-full text-ink ${overPhoto ? 'bg-transparent' : 'bg-bg'}`}>
        <div className={`mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-7 px-[clamp(20px,4vw,56px)] ${overPhoto ? 'py-5' : 'py-3.5'}`}>
          <Link href="/" className="me-auto inline-flex min-h-11 items-center no-underline" aria-label="SubHub">
            <Logo />
          </Link>
          <nav aria-label={c.mainNav} className="flex w-full flex-wrap gap-x-6 text-[17px] font-medium sm:w-auto">
            <NavLink href="/map" current={at('/map')}>{c.navMap}</NavLink>
            <NavLink href="/saved" current={at('/saved')}>{c.navSaved}</NavLink>
            <NavLink href="/post" current={at('/post')}>{c.navListYourPlace}</NavLink>
            {user && <NavLink href="/profile" current={at('/profile')}>{c.navAccount}</NavLink>}
          </nav>
          {showLocale && <LocaleSelects className="py-1" />}
        </div>
      </header>

      {/* Mobile bottom tab bar (pages not yet rebuilt still use it) */}
      {!isOnHome && showMobileTabBar && (
        <MobileTabBar
          variant="fixed"
          onAuthRequired={() => setIsAuthModalOpen(true)}
        />
      )}

      {isAuthModalOpen && (
        <AuthModal
          reason="general"
          initialMode="signup"
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={() => setIsAuthModalOpen(false)}
        />
      )}
    </>
  );
}
