---
version: 1
slug: "src-components-landingpage-tsx"
primary_target: "src/components/LandingPage.tsx"
related_targets: ["src/pages/DeficitTest.tsx","src/App.tsx"]
---

## Scope

Primary target: `src/components/LandingPage.tsx`. Related targets: `src/pages/DeficitTest.tsx`, `src/App.tsx`.

This brief captures the binding direction for the FLYTX Flight Albiso Jump Sales redesign fusing FIBA 3x3 broadcast interactivity with disciplined online jump-program sales anatomy, preserving visual continuity into the 8-step deficit diagnostic and authenticated app shell.

## Direction contract

- **THESIS:** High-converting vertical jump sales page built to sell Flight Albiso's 60-day, 3-tier system (₱499 one-time), fusing FIBA 3x3 broadcast poster framing and overhanging tags with an interactive phone-in-hand workout preview, 4-week roadmap, offer stack closer, and honest buyer qualifier in Antwerp Rim midnight indigo (`#070a11`) and rim vermilion (`#f55422`).
- **OWN-WORLD:** Antwerp Rim palette (`#070a11` canvas, `#0d111b` surface-1, `#141925` surface-2, `#1c2231` raised, `#f55422` rim vermilion primary, `#f5c451` floodlight gold secondary, `#38d0f2` altitude ice cyan cleared state, `#f5a623` fatigue amber, `#ff5470` pain rose-crimson, `#f4f6fa` net white), Barlow Condensed display, Barlow body, JetBrains Mono tabular telemetry. Transparent horizontal `flytx-wordmark.png` lockup. Zero green anywhere.
- **STORY:** Buyers immediately see Flight Albiso's 60-day system, ₱499 one-time offer, and above-the-fold CTA beside his full-color vertical dunk poster; feel the three court-specific jump problems; test real workouts inside an interactive phone-in-hand app preview and 4-week roadmap; verify camera Jump Lab and Rim Gap tools; self-qualify honestly before taking the 60-second assessment or paying via QR Ph/GCash/Maya; and resolve objections inside a 7-item FAQ.
- **FIRST VIEWPORT:** Single-row frosted header with `flytx-wordmark.png` (`FX FLYTX`) and 5 buyer links plus `Get Access · ₱499`. Split sales hero puts copy, `₱499` one-time offer bar, primary buy CTA, assessment CTA, and quiet proof row on the left (first in DOM on mobile so the primary CTA stays above `y = 844px` on `390x844` and `y = 800px` on `1280x800`), and the full-color vertical `flight-albiso-dunk.jpg` (`682x1024`) poster with overhanging FIBA-style plaque on the right.
- **FORM:** `seed: none (pinned)` quoting the user's explicit Flight Albiso Jump Sales + FIBA 3x3 Broadcast direction ("Flight Albiso" 60-day vertical jump sales page, FIBA 3x3 broadcast interactivity with overhanging tags and asymmetric `2fr + 1fr` layout), Antwerp Rim zero-green palette (`#070a11`, `#f55422`, `#f5c451`, `#38d0f2`), and supplied assets (`flight-albiso-dunk.jpg` `682x1024`, `flytx-wordmark.png` `851x245`, `flytx-og.jpg` `1024x576`).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Surface invariants

- Single-row frosted header with transparent `flytx-wordmark.png` lockup; zero stacked announcement bars and zero horizontal overflow at `1280px` and `390px`.
- Primary buy CTA (`Get Instant Access · ₱499`) sits strictly above the fold on both `1280x800` desktop and `390x844` mobile.
- Full-color vertical poster `public/assets/photos/flight-albiso-dunk.jpg` (`682x1024`) preserves Flight Albiso, rim, and cleared standing people cleanly with zero grayscale filter and zero heavy top/side dark wash; overhanging plaque straddles the bottom edge without clipping into the marquee.
- Minimal 5-item kinetic ticker directly beneath the hero with zero Pause button and CSS gradient edge curtains (no `mask-image`).
- Asymmetric `2fr + 1fr` phone-in-hand app preview uses real `getDayTemplate` workouts and lazy 3-frame monochrome SVG demos beside 3 overhanging deliverable cards and the `#offer` closer bar.
- 4-week roadmap exposes interactive Week `1..4` tabs with `<` / `>` buttons and Tier switching from `getDayTemplate`.
- Zero invented testimonials, star ratings, fake strikethrough prices, uppercase eyebrow kickers above headings, or decorative `01/02/03` numbering; zero legacy offline facility names, addresses, or coaching rosters.
- Zero green hexes, Tailwind emerald/green/lime/teal classes, or green status dots across marketing, diagnostic, or app surfaces (`#38d0f2` represents cleared/ready state).
