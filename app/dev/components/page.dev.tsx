'use client';

// Component sheet for the "Sea mist" redesign. Development only: the .dev.tsx
// extension is a page only under `next dev` (next.config.mjs), so production
// builds leave it out. Not linked from anywhere. The sample listings below are
// made up for this sheet and never shown on the site.

import React, { useState } from 'react';
import WebNavbar from '@/components/web/WebNavbar';
import SiteFooter from '@/components/shared/SiteFooter';
import { Button, ButtonLink, buttonClass } from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import { Field, TextArea } from '@/components/ui/Field';
import DateStrip from '@/components/ui/DateStrip';
import PlaceCard from '@/components/ui/PlaceCard';
import Spinner, { LoadingBlock } from '@/components/ui/Spinner';
import { dateStrip } from '@/lib/placeLines';
import { ListingStatus, SubletType, type Sublet } from '@/types';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 20);

function sample(over: Partial<Sublet>): Sublet {
  return {
    id: 'sample', sourceUrl: '', originalText: '', price: 6750, currency: 'ILS',
    startDate: '2027-01-15', endDate: '2027-05-31', location: '', lat: 0, lng: 0,
    type: SubletType.ENTIRE, status: ListingStatus.AVAILABLE, createdAt: T0,
    city: 'Tel Aviv', neighborhood: 'Florentin', property_type: 'entire',
    parsedRooms: { bedrooms: 2 }, images: [],
    ...over,
  };
}

const TEXT = {
  en: {
    title: 'Components', buttons: 'Buttons', chips: 'Chips', fields: 'Fields', cards: 'Listing cards',
    dates: 'Date strip', loading: 'Loading', focusHint: 'Press Tab to see the focus ring on every control.',
    find: 'Find a place', message: 'Message them on Facebook', save: 'Save', map: 'On the map', more: 'See them all on the map',
    normal: 'Default', hover: 'Hover', pressed: 'Pressed', disabled: 'Disabled', busy: 'Loading',
    entire: 'Entire place', room: 'Room', studio: 'Studio', photos: 'Photos', price: 'A price',
    name: 'Name', nameHelp: 'Short and specific works best.', from: 'Free from', fromMissing: "Your post didn't say. Add a date, or leave it flexible.",
    priceLabel: 'Price a month', priceError: 'Write the price as a number.', post: 'Your post, in any language',
    yours: 'Yours from Jan 15 to May 31', yours2: 'Yours from Feb 1 to Mar 10', mayBeTaken: 'May be taken. Ask before you plan.',
    flexible: 'Flexible',
  },
  he: {
    title: 'רכיבים', buttons: 'כפתורים', chips: 'צ׳יפים', fields: 'שדות', cards: 'כרטיסי דירה',
    dates: 'פס תאריכים', loading: 'טעינה', focusHint: 'לחצו Tab כדי לראות את מסגרת המיקוד על כל רכיב.',
    find: 'למצוא דירה', message: 'לשלוח הודעה בפייסבוק', save: 'שמירה', map: 'על המפה', more: 'לכל הדירות על המפה',
    normal: 'רגיל', hover: 'ריחוף', pressed: 'לחוץ', disabled: 'מושבת', busy: 'בטעינה',
    entire: 'דירה שלמה', room: 'חדר', studio: 'סטודיו', photos: 'תמונות', price: 'מחיר',
    name: 'שם', nameHelp: 'קצר ומדויק עובד הכי טוב.', from: 'פנוי מ־', fromMissing: 'בפוסט לא היה כתוב. הוסיפו תאריך, או השאירו גמיש.',
    priceLabel: 'מחיר לחודש', priceError: 'כתבו את המחיר במספרים.', post: 'הפוסט שלכם, בכל שפה',
    yours: 'שלכם מ־15 בינו׳ עד 31 במאי', yours2: 'שלכם מ־1 בפבר׳ עד 10 במרץ', mayBeTaken: 'ייתכן שכבר נתפס. כדאי לשאול לפני שמתכננים.',
    flexible: 'גמיש',
  },
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-[15px] text-mute">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function Sheet({ lang }: { lang: 'en' | 'he' }) {
  const t = TEXT[lang];
  const [kind, setKind] = useState<'entire' | 'room' | 'studio'>('entire');
  const [only, setOnly] = useState({ photos: true, price: false });
  const h2 = 'm-0 font-display text-[clamp(36px,4vw,54px)] leading-[1.08]';
  const cards: Sublet[] = [
    sample({ id: 'a', images: ['/og-image.png'] }),
    sample({ id: 'b', neighborhood: undefined, price: 0, startDate: '', endDate: '', property_type: 'studio', parsedRooms: {} }),
    sample({ id: 'c', neighborhood: 'Old North', createdAt: Date.now() - 40 * DAY, endDate: '', property_type: 'private_room', price: 3200 }),
  ];

  return (
    <section dir={lang === 'he' ? 'rtl' : 'ltr'} lang={lang} className="flex flex-col gap-12 px-[clamp(20px,4vw,56px)] py-14">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 font-display text-[clamp(40px,5vw,64px)] leading-[1.04]">{t.title} ({lang.toUpperCase()})</h1>
        <p className="m-0 text-mute">{t.focusHint}</p>
      </div>

      <div className="flex flex-col gap-6">
        <h2 className={h2}>{t.buttons}</h2>
        <Row label={t.normal}>
          <Button size="lg">{t.message}</Button>
          <Button>{t.find}</Button>
          <Button variant="outlined" size="lg">{t.save}</Button>
          <ButtonLink href="#" variant="outlined">{t.map}</ButtonLink>
          <ButtonLink href="#" variant="text">{t.more}</ButtonLink>
        </Row>
        <Row label={t.hover}>
          <span className={buttonClass('filled', 'md', '!bg-action-hover')}>{t.find}</span>
          <span className={buttonClass('outlined', 'md', '!bg-soft')}>{t.save}</span>
          <span className={buttonClass('text', 'md', '!decoration-2')}>{t.more}</span>
        </Row>
        <Row label={t.pressed}>
          <span className={buttonClass('filled', 'md', '!bg-action-press')}>{t.find}</span>
          <span className={buttonClass('outlined', 'md', '!bg-line')}>{t.save}</span>
        </Row>
        <Row label={t.disabled}>
          <Button disabled>{t.find}</Button>
          <Button variant="outlined" disabled>{t.save}</Button>
          <Button variant="text" disabled>{t.more}</Button>
        </Row>
        <Row label={t.busy}>
          <Button loading>{t.find}</Button>
          <Button variant="outlined" loading>{t.save}</Button>
        </Row>
      </div>

      <div className="flex flex-col gap-6">
        <h2 className={h2}>{t.chips}</h2>
        <Row label={t.normal}>
          <Chip pressed={kind === 'entire'} onClick={() => setKind('entire')}>{t.entire}</Chip>
          <Chip pressed={kind === 'room'} onClick={() => setKind('room')}>{t.room}</Chip>
          <Chip pressed={kind === 'studio'} onClick={() => setKind('studio')}>{t.studio}</Chip>
          <Chip pressed={only.photos} onClick={() => setOnly(o => ({ ...o, photos: !o.photos }))}>{t.photos}</Chip>
          <Chip pressed={only.price} onClick={() => setOnly(o => ({ ...o, price: !o.price }))}>{t.price}</Chip>
        </Row>
        <Row label={t.disabled}>
          <Chip pressed={false} disabled>{t.room}</Chip>
        </Row>
      </div>

      <div className="flex max-w-[720px] flex-col gap-6">
        <h2 className={h2}>{t.fields}</h2>
        <Field label={t.name} help={t.nameHelp} defaultValue="" />
        <Field label={t.from} missing={t.fromMissing} defaultValue={t.flexible} />
        <Field label={t.priceLabel} error={t.priceError} defaultValue="seven" inputMode="numeric" />
        <Field label={t.name} disabled defaultValue="" />
        <TextArea label={t.post} />
      </div>

      <div className="flex flex-col gap-6">
        <h2 className={h2}>{t.cards}</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-7">
          <PlaceCard sublet={cards[0]} language={lang} currency="ILS" now={Date.now()} selected />
          <PlaceCard sublet={cards[1]} language={lang} currency="ILS" now={Date.now()} />
          <PlaceCard sublet={cards[2]} language={lang} currency="ILS" now={Date.now()} note={t.mayBeTaken} />
        </div>
      </div>

      <div className="flex flex-col gap-8">
        <h2 className={h2}>{t.dates}</h2>
        <DateStrip months={dateStrip('2027-01-15', '2027-05-31', lang)} heading={t.yours} headingLevel={3} />
        <DateStrip months={dateStrip('2027-02-01', '2027-03-10', lang)} heading={t.yours2} headingLevel={3} />
      </div>

      <div className="flex flex-col gap-6">
        <h2 className={h2}>{t.loading}</h2>
        <div className="flex items-center gap-4 text-ink"><Spinner className="h-6 w-6" /><Spinner className="h-5 w-5" /></div>
        <div className="grid max-w-[720px] grid-cols-2 gap-4">
          <LoadingBlock className="h-40" />
          <div className="flex flex-col gap-3"><LoadingBlock className="h-6 w-3/4 !rounded-md" /><LoadingBlock className="h-5 w-1/2 !rounded-md" /></div>
        </div>
      </div>
    </section>
  );
}

export default function ComponentsSheet() {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <WebNavbar showMobileTabBar={false} showLocale={false} />
      <main>
        <Sheet lang="en" />
        <div className="border-t border-line" />
        <Sheet lang="he" />
      </main>
      <SiteFooter />
    </div>
  );
}
