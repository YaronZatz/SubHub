'use client';

import React, { useEffect, useState } from 'react';
import type { Sublet } from '@/types';
import { ListingStatus } from '@/types';
import { persistenceService } from '@/services/persistenceService';
import { priceDisplay } from '@/lib/listingDisplay';
import { isDirectImageUrl } from '@/utils/imageUtils';
import { propertyTypeOf } from '@/lib/propertyType';
import { track } from '@/lib/analytics';
import { seaCopy } from '@/lib/seaCopy';
import PlaceCard from '@/components/ui/PlaceCard';

// "If this one's taken": three other live places, closest first by city,
// neighbourhood, kind and price. Reads only public listings. Shows
// nothing when there are none or the read fails.

function score(base: Sublet, s: Sublet): number {
  let v = 0;
  if (s.city === base.city) v -= 2;
  if (base.neighborhood && s.neighborhood === base.neighborhood) v -= 3;
  if (propertyTypeOf(s) === propertyTypeOf(base)) v -= 1;
  if (priceDisplay(base) === 'ok' && priceDisplay(s) === 'ok') v += Math.abs(Math.log(s.price / base.price));
  else if (priceDisplay(s) !== 'ok') v += 1;
  return v;
}

export default function SimilarPlaces({ sublet, language, currency, now, bare = false }: {
  sublet: Sublet;
  /** Taken page: the cards only, under that page's own heading. */
  bare?: boolean;
  language: string;
  currency: string;
  now: number | null;
}) {
  const [items, setItems] = useState<Sublet[] | null>(null);

  useEffect(() => {
    let live = true;
    // Small cities often have no other live place: fill up from Tel Aviv, where most listings are.
    const cities = [...new Set([sublet.city, 'Tel Aviv'].filter((c): c is string => !!c))];
    Promise.all(cities.map(city => persistenceService.fetchListingsByCity(city, 30)))
      .then(lists => lists.flat())
      .then(list => {
        if (!live) return;
        const picked = list
          .filter(s => s.id !== sublet.id && s.status !== ListingStatus.TAKEN && (s.images ?? []).some(isDirectImageUrl))
          .sort((a, b) => score(sublet, a) - score(sublet, b))
          .slice(0, 3);
        setItems(picked);
      })
      .catch(() => { if (live) setItems([]); });
    return () => { live = false; };
  }, [sublet]);

  if (!items || items.length === 0) return null;

  return (
    <section aria-labelledby={bare ? undefined : 'similar-heading'} aria-label={bare ? seaCopy(language).ifTaken : undefined} className="px-[clamp(20px,4vw,56px)] pb-16">
      {!bare && (
        <h2 id="similar-heading" className="m-0 mb-[22px] font-display text-[clamp(32px,3.4vw,40px)] leading-[1.1] text-ink">
          {seaCopy(language).ifTaken}
        </h2>
      )}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-7 p-0">
        {items.map(s => (
          <li key={s.id}>
            <PlaceCard
              sublet={s}
              language={language}
              currency={currency}
              now={now}
              variant="homeSmall"
              photoClass="h-[230px]"
              onOpen={() => track('listing_open', { surface: 'detail_similar' })}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
