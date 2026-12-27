import React from 'react';

// A short message with one photo beside it (design/pictures 14 and 15: "Nothing
// saved yet.", "That didn't load."): the title, a line or two, the buttons, and
// on wide screens the photo on the other side. On a phone the photo goes below.

export interface ProblemPhoto {
  src: string;
  srcSet?: string;
  alt: string;
  /** "Photo: Guy Tsror" for the city photos. */
  credit?: string;
  position?: string;
  /** Photos from a listing come from Facebook's servers. */
  external?: boolean;
}

export default function ProblemView({ title, body, children, photo, as: Heading = 'h1' }: {
  title: string;
  body: React.ReactNode;
  children?: React.ReactNode;
  photo?: ProblemPhoto | null;
  as?: 'h1' | 'h2';
}) {
  return (
    <section className="mx-auto flex min-h-[min(70vh,640px)] max-w-[1280px] flex-col justify-center gap-10 px-[clamp(20px,4vw,56px)] py-[clamp(44px,6vw,80px)] md:flex-row md:items-center md:gap-16">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <Heading className="m-0 font-display text-[clamp(40px,5vw,64px)] leading-[1.04] text-ink">{title}</Heading>
        <div className="m-0 max-w-[34rem] text-lg leading-normal text-ink">{body}</div>
        {children && <div className="flex flex-wrap gap-3 pt-1">{children}</div>}
      </div>
      {photo && (
        <figure className="relative m-0 min-w-0 md:w-[45%] md:shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.src}
            srcSet={photo.srcSet}
            sizes="(min-width: 768px) 45vw, 100vw"
            alt={photo.alt}
            referrerPolicy={photo.external ? 'no-referrer' : undefined}
            className="h-[min(380px,70vw)] w-full rounded-photo object-cover"
            style={{ objectPosition: photo.position, filter: 'saturate(.84) contrast(.97)' }}
          />
          {photo.credit && (
            <figcaption className="absolute bottom-3 end-3 rounded-[8px] bg-white/85 px-2.5 py-1 text-[14px] text-ink">{photo.credit}</figcaption>
          )}
        </figure>
      )}
    </section>
  );
}

/** The lifeguard tower, for "That didn't load." and "We can't find this page.". */
export function lifeguardPhoto(alt: string, credit: string): ProblemPhoto {
  return {
    src: '/home/lifeguard.jpg',
    srcSet: '/home/lifeguard-1100.jpg 1100w, /home/lifeguard.jpg 2200w',
    alt,
    credit,
    position: '60% 40%',
  };
}
