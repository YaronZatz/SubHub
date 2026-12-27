# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: renters hunting a sublet.** People who need a place for weeks to months and are tired of scrolling many Facebook groups, each full of unstructured posts, reposts and already-taken offers. Their job: find sublets that fit their dates, budget and area, compare them quickly, and reach the poster before someone else does. They mostly browse on a phone, often in short bursts.

**Secondary: listers.** People subletting their own place, who can post a listing directly (the post flow). They matter, but the renter's search experience leads.

## Product Purpose

SubHub collects sublet posts from Facebook groups and turns each messy post into a clean, comparable listing on one map. Gemini pulls out price, dates, rooms, location and amenities, and geocoding places the listing on the map. Success means a renter finds relevant, current sublets in minutes instead of hours of scrolling, and trusts that what they see matches the original post.

## Positioning

"Every sublet in the Facebook groups. One clean map." SubHub's mechanism is aggregation plus AI structuring of posts that live scattered across informal groups. It isn't a listings marketplace that depends on landlords signing up. The original post always stays one click away, so SubHub adds clarity without replacing the source.

## Operating Context

- Listings arrive through an ingestion pipeline: Apify scrapes Facebook groups, Gemini parses each post, Nominatim geocodes it, and the result is stored in the Firestore `listings` collection and streamed to the UI in real time.
- Renters filter by free-text search (for example "Florentin with a balcony"), dates and budget, then browse a map with price pins plus list and city views.
- Renters save listings, message posters and view listing details with the original post text.
- Listers post sublets through an AI-assisted form.

## Capabilities and Constraints

- **Global from day one.** Any city with Facebook sublet groups is in scope. Israel (Tel Aviv first) is the first data source, not the product's boundary. Avoid designs or copy that assume one country, currency or city.
- **Link back to the original post** on every listing. SubHub never presents scraped content as its own.
- **Full RTL and Hebrew parity.** Every screen must work as well in Hebrew/RTL as in English. Ten locales ship today: en, he, de, es, fr, it, pt, ru, uk, zh.
- **Never mix languages** in one UI view: no Hebrew and English together in copy, examples or chips.
- **Mobile-first.** The mobile map tab (bottom sheet and price pins) is a core surface.
- **Missing data is shown honestly.** If geocoding fails, the listing has no pin; it is never faked to a default city. If there's no price, show "price on request".
- Multi-currency display (currency switcher).
- Stack: Next.js App Router on Firebase App Hosting, Firestore, Firebase Auth, Tailwind CSS v4, Google Maps.

## Brand Commitments

- Name: **SubHub**. Tagline in use: "One Map | Zero Noise".
- Voice: plain, calm and helpful, and it speaks for the renter ("We read the posts so you don't have to scroll").

## Evidence on Hand

- Real listings ingested from Facebook groups (Firestore `listings`).
- A source list of Facebook groups: `FacebookGroups.xlsx`.
- No testimonials, user counts, press or pricing exist. Don't make them up.

## Product Principles

1. **Clarity over volume.** Turn noise into a few comparable facts: price, dates, place, rooms.
2. **Faithful to the source.** Extracted data must match the post, and the original stays one click away.
3. **Honest about gaps.** Show unknown or approximate data as such, never as false precision.
4. **Speed to contact.** Good sublets go fast, so shorten the path from spotting a listing to reaching the poster.
5. **Every renter, any city, any language.** No locale or direction is second-class.

## Accessibility & Inclusion

WCAG 2.2 AA is required, in both LTR and RTL layouts.
