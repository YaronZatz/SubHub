# SubHub redesign plan

Status: Phase 1 (audit) approved 2026-12-21. Phase 2 (live view direction) agreed. Phase 3 on branch redesign/live-view: map view, listing card and listing detail approved 2026-12-22; filters approved 2026-12-22; alerts (early list, signed in, `alert_requests` collection) and pass sheet (flag `NEXT_PUBLIC_FLAG_PASSES`, off) built 2026-12-22; alerts copy promises "as soon as it appears on SubHub" (ingestion is about daily), passes never auto-renew; load-failure state with retry on both maps. Approved 2026-12-22. Release prep: carousels show a load error with retry, rules test in repo (`npm run test:rules`), production build checked, measurement ID placeholder in apphosting.yaml. Release prep approved 2026-12-22. Pre-merge round: analytics consent banner (nothing before Accept; footer "Cookie settings"), languages limited to EN, HE, FR, RU (others hidden in lib/languages.ts, fall back to English), FR and RU copy (review list in docs/translations-fr-ru-review.md), privacy policy updated, account deletion also removes saved listings and alert requests, analytics IDs set in apphosting.yaml, favicon. Pushed for a PR to main; not merged or deployed; firestore.rules not deployed.

Visual reference: [SubHub live view direction board](https://claude.ai/artifact/1YE9NZTBZYYzDqSyk8DUg4) (private to the owner; all listings, counts and prices on it are samples or placeholders).

## Goal

Make SubHub feel like a trustworthy, polished product people would pay for, not a scraped side project. Users are mostly people hunting a sublet in Tel Aviv, many of them relocating tech workers on their phones.

## Business decisions (2026-12-21)

- No gating. Everything stays free for visitors.
- Optional paid **instant alerts** upsell that blocks nothing.
- Access pass and paywall components are built but **off behind a feature flag**.
- Track contact clicks, source-post clicks, return visits and alert signups.
- Reserve trust-safe space for affiliate placements (relocation services, movers).
- Payments: UI only, placeholder prices, stubbed checkout. No payment SDK yet.
- Rank work by trust and engagement, not paywall conversion.

## Rules

- Don't touch the scraper, the Gemini pipeline or the data schema.
- Show how fresh each listing is ("Posted 3h ago") wherever a listing appears.
- Accessibility: AA contrast, visible focus states, 44px touch targets.
- Never use the em dash character in UI copy.
- Never mix Hebrew and English in one view.
- Keep the current stack. No new dependencies without asking.
- Mobile first. Check every screen at 390px and 1280px, and run `/impeccable polish` after each screen.

## Phase 1: audit

Method: dual-agent critique (design review plus detector and rendered measurements) and a code-level technical audit, at 390x844 and 1280x800. Audit snapshot: `.impeccable/audit/2026-12-21T21-45-36Z__project.md`.

### Scores

| Check | Score | Rating |
|---|---|---|
| Technical audit (a11y 1, performance 2, theming 2, responsive 2, integrity 2) | 9/20 | Poor |
| Design critique (Nielsen heuristics) | 18/40 | Poor |
| Cognitive load | 4 of 8 checks failed | High |

Verdict: the October tokens and fonts are coherent, but the structure is a generic Airbnb pattern. SubHub's real edge (it reads the groups, knows when each post went up, links back to the source) has almost no visual form.

Strengths to keep: honest location badges, the date timeline bar, the sticky mobile contact bar, AA-passing core text colours, mostly RTL-safe newer code.

### Top 10 by trust and engagement

1. **Freshness is broken (every listing surface).** All live listings read "Added 30+d ago" (age capped at 30 days in four copies of the same code) under the home badge "Updated through the day". "Added" is ambiguous. The "posted today" filter uses `createdAt` while the badge uses `postedAt ?? createdAt`. Missing on the desktop pin popup and saved page.
   Fix: shared `lib/freshness.ts` for badge, filter and sort; "Posted 3h ago", then "Posted Nov 14" after 7 days, "Found 3h ago" when the post date is unknown; feed line "last new post 8 min ago".
2. **Expired and likely-taken listings shown as available (map, home).** Past end dates still listed; no "may be taken" state.
   Fix: hide past end dates by default, "may be taken" after 14 days, "Already taken? Tell us" action (UI only).
3. **Implausible parsed data shown as fact (home, cards, detail).** "₪4,550,000/mo", "0 bedrooms" on an entire place, "Nov 9 → Nov 9", "., Tel Aviv".
   Fix: display guards only: "Price unclear, see post", hide 0 bedrooms unless studio, "From Nov 9", clean titles in `listingTitle`.
4. **Source hidden (cards, detail).** No source on cards; "View post" inside a collapsed `<details>`; group name hidden in English.
   Fix: "via Facebook group" on every card; "Where this came from" box on detail with a visible "Open original post".
5. **Contact flow (detail).** Signup wall in front of a public Facebook link; post-login `window.open` likely popup-blocked; labelled "Owner".
   Fix: remove the gate, real link, "Contact poster on Facebook", track the click.
6. **Mobile map ergonomics (390).** Desktop tree paints first then swaps (hydration error); horizontal-only list; tab bar clips titles; drag-only sheet; header takes ~170px; 64px clustering hides price pins.
   Fix: no layout swap, vertical list with a "List" button, slimmer header, cluster only on overlap with a price range.
7. **Touch targets and focus (everywhere).** 105 of 189 controls on `/map` under 44px; no `:focus-visible` rule; 42 `outline-none`; pinch zoom blocked by `maximumScale: 1`.
   Fix: `min-h-11` on every control, one global focus ring, remove the zoom lock.
8. **Dialogs and sheets (signup, filter drawers, lightbox).** No dialog role, Escape, focus trap or return; closed drawers still focusable; tab bar `z-[9999]` above modals; signup fields unlabelled.
   Fix: one shared Sheet/Dialog primitive with `inert` when closed and a z-index scale.
9. **Filters that don't work (filters).** "Flexible" is a no-op; a single date is ignored; the price slider ignores currency; eight sections expanded; two forked drawers.
   Fix: one shared filter panel, essentials first, "More filters", every control works.
10. **Dead ends (empty results, saved, errors).** Empty results offer only "Clear filters"; fetch errors look like "No results"; nothing brings users back.
    Fix: "Alert me when one appears" in empty states, feed and after saving; real error state with retry.

Fixed in passing: em dashes (about 40 translation lines, the price range, page titles, empty-date fallback), mixed-language strings (`translations.ts:292,529`, `lib/howItWorksCopy.ts:87`), per-listing share metadata.

## Phase 2: live view direction

**Idea:** a live view of the Facebook groups, not a catalogue. Newest first, grouped by "Last hour", "Today", "This week". Every listing says when it was posted and where it came from.

### Type
- Bricolage Grotesque: page and section titles and the home headline only.
- IBM Plex Sans: all UI. Prices use tabular figures (no mono).
- Fixed steps: 12, 14, 16, 18, 24, 30, 40 (ratio about 1.2). Nothing below 12px.

### Colour (blue and apricot, one job each)

| Token | Value | Job |
|---|---|---|
| brand-600 | #1F6BB3 | Links, focus ring, "Live" dot |
| brand-900 | #0D2A45 | Primary buttons |
| brand-50 | #F3F8FD | Feed ground, upsell tint |
| accent-500 | #F6A54C | Fresh or yours only: new-pin dot, selected pin, Post a sublet |
| accent-100 + accent-700 | #FEF0E1 / #8A4B0B | "New" pill (6.1:1) |
| ink | #111A24 | Text, prices |
| muted | #56606B | Secondary text (6.4:1) |
| line-strong (new) | #7D8792 | Input and control borders (3.6:1) |

### Spacing, radius, depth
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64.
- Radius: cards 14px, controls 12px, chips full pill.
- Feed cards use a border, floating sheets use a shadow, never both.
- One z-index scale (base, sticky, dropdown, sheet, modal, toast).
- Every control at least 44px.

### Freshness states (one helper, same on cards, pins and detail)

| Age | Pill | Style |
|---|---|---|
| Under 24h | "New · Posted 12 min ago" | Apricot tint, apricot dot on the pin |
| 1 to 7 days | "Posted 3 days ago" | Brand tint |
| 7 to 14 days | "Posted Dec 9" | Neutral |
| Over 14 days | "Posted Nov 30 · may be taken" | Outlined, sorted last |
| Past end date | Hidden by default | |
| Post date unknown | "Found 3h ago" | Same tiers, ingestion time |

### Map and cards
- Pins: white price pills; apricot dot when new; selected pin filled apricot.
- Clusters only on real overlap, showing a range ("6 · ₪4-8k").
- Card order: freshness pill, price, title, date bar (signature element), "via Facebook group".
- Mobile: vertical list in the sheet with a "List" button, slimmer header, no tab bar on detail.
- Feed status line: "Live · 12 new today · last new post 8 min ago", built only from recorded times.

### Trust
- Detail "Where this came from" box: source group, post time, how soon SubHub found it, "Open original post", "Already taken? Tell us".
- "Contact poster on Facebook" as a plain link, no signup wall.
- Copy: "SubHub never charges fees" becomes "No fees on your rent. Contact goes straight to the poster."

### Engagement and revenue (nothing gated)
- Instant alerts offered in the feed after "Last hour", in empty states, in the Alerts tab and after saving. The sheet says "Browsing and contacting posters stay free."
- Pass sheet built behind a flag (off), stubbed checkout.
- Partner slot on the detail page only, below the source box, always labelled "Partner", never styled like a listing, never on the map or inside the feed's time groups.
- Events via `firebase/analytics` (already in the `firebase` package): contact click, source-post click, alert sheet open, alert signup, return visit.

## Phase 3: build order and files

No new dependencies. Not touched: scraper, Gemini pipeline, webhook, data schema.

**Foundation**
- `app/globals.css`: tokens (line-strong, radius, shadow, z scale), global `:focus-visible`, remove the mobile scroll lock and dead CSS.
- `app/layout.tsx`: remove `maximumScale`, add `viewportFit: 'cover'`, no em dashes in titles.
- `hooks/usePlatform.ts`, `components/shared/PlatformWrapper.tsx`: no desktop flash on phones.
- New: `lib/freshness.ts`, `lib/listingDisplay.ts`, `lib/analytics.ts`, `lib/flags.ts`, `components/shared/Sheet.tsx`.

**1. Map view and listing card**
- New `components/listing/ListingCard.tsx`, `FreshnessPill.tsx`, `SourceLine.tsx`, replacing card copies in `app/map/page.tsx`, `components/mobile/MapScreen.tsx`, `components/web/HomeListingCard.tsx`.
- `components/MapVisualizer.tsx`: pins as buttons, clustering, new dot.
- `components/ListingCarousel.tsx`, `components/shared/MobileTabBar.tsx`.
- `app/listing/[id]/ListingDetailClient.tsx` and `app/listing/[id]/page.tsx` (`generateMetadata`).

**2. Filters**
- New `components/filters/FiltersPanel.tsx` replacing both drawers; `components/SearchAutocomplete.tsx`.

**3. Alerts and paywall**
- New `components/alerts/AlertsSheet.tsx`, `components/paywall/PassSheet.tsx` (flag off), `components/shared/PartnerSlot.tsx`; `components/shared/AuthModal.tsx`.

**Copy**
- `translations.ts`, `lib/homeCopy.ts`, `lib/howItWorksCopy.ts`: "Posted", no em dashes, no mixed languages.

**One service touch (flagged)**
- `services/persistenceService.ts`: return an error state instead of `[]` so a failed load is not shown as "No results". UI handling only.

## Open decisions

1. Firebase Analytics measurement ID for env config, or ship events as no-ops until it exists.
2. Delete unused legacy components (`SubletDetailPage`, `MobileMapCard`, `MapPreviewCard`, `PriceRangeFilter`, `components/AuthModal.tsx` and others)?
3. Is live data also 30+ days old, or only the dev database?
4. Can a failed translation show the original post as a clearly framed quote? Default until decided: keep it behind the Facebook link.
5. Pass contents, durations and prices (placeholders until set).
