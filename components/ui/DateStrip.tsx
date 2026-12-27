import React from 'react';
import type { StripMonth } from '@/lib/placeLines';

// Date strip (design/DESIGN.md): one block per month, green where it's free,
// half filled when the stay starts or ends mid-month. The halves are flex
// children, so right-to-left pages mirror them. The range is always written in
// words above the strip, so the strip itself is hidden from screen readers.

function Block({ fill }: { fill: StripMonth['fill'] }) {
  if (fill === 'full' || fill === 'none') {
    return <div className={`h-[34px] rounded-lg ${fill === 'full' ? 'bg-dates' : 'bg-dates-off'}`} />;
  }
  return (
    <div className="flex h-[34px] overflow-hidden rounded-lg">
      <div className={`flex-1 ${fill === 'early' ? 'bg-dates' : 'bg-dates-off'}`} />
      <div className={`flex-1 ${fill === 'late' ? 'bg-dates' : 'bg-dates-off'}`} />
    </div>
  );
}

export default function DateStrip({ months, heading, headingLevel = 2 }: { months: StripMonth[] | null; heading: string; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="max-w-[620px]">
      <H className="m-0 mb-3 text-xl font-bold text-ink">{heading}</H>
      {months && months.length > 0 && (
        <div className="flex gap-1" aria-hidden="true">
          {months.map(m => (
            <div key={m.key} className="min-w-0 flex-1">
              <Block fill={m.fill} />
              <div className="truncate pt-1.5 text-[15px] text-mute">{m.label}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
