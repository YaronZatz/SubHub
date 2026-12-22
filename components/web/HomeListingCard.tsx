'use client';

import React from 'react';
import type { Sublet, CurrencyCode, Language } from '@/types';
import ListingCard from '@/components/listing/ListingCard';
import { useNow } from '@/hooks/useNow';

interface HomeListingCardProps {
  sublet: Sublet;
  isSaved: boolean;
  onToggleSave: (e: React.MouseEvent) => void;
  currency: CurrencyCode;
  language: Language;
  /** lg: desktop carousels, md: mobile carousels */
  size?: 'md' | 'lg';
}

/** Home and city carousels use the shared listing card, so freshness and source read the same everywhere. */
const HomeListingCard: React.FC<HomeListingCardProps> = ({
  sublet, isSaved, onToggleSave, currency, language, size = 'lg',
}) => {
  const now = useNow();
  return (
    <ListingCard
      sublet={sublet}
      variant="carousel"
      size={size}
      surface="home_carousel"
      language={language}
      currency={currency}
      now={now}
      isSaved={isSaved}
      onToggleSave={e => onToggleSave(e)}
    />
  );
};

export default HomeListingCard;
