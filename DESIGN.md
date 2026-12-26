---
name: FLYTX
description: "Height Is Optional. Flight Is Trained. Minimal midnight-arena vertical jump platform and offline training PWA."
colors:
  midnight-canvas: "#070a11"
  arena-surface: "#0d111b"
  card-surface: "#141925"
  raised-surface: "#1c2231"
  net-white: "#f4f6fa"
  cool-ink: "#cdd4e0"
  telemetry-muted: "#8f9bb0"
  rim-vermilion: "#f55422"
  rim-vermilion-bright: "#ff6c3a"
  floodlight-gold: "#f5c451"
  altitude-cyan: "#38d0f2"
  fatigue-amber: "#f5a623"
  pain-crimson: "#ff5470"
  chalk-light: "#f3f5f8"
  chalk-ink: "#0a0e18"
typography:
  display:
    fontFamily: "\"Barlow Condensed\", \"Barlow Condensed Fallback\", sans-serif"
    fontSize: "4.25rem"
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "\"Barlow Condensed\", \"Barlow Condensed Fallback\", sans-serif"
    fontSize: "3.25rem"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.015em"
  title:
    fontFamily: "\"Barlow Condensed\", \"Barlow Condensed Fallback\", sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.01em"
  body:
    fontFamily: "\"Barlow\", \"Barlow Fallback\", sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.56
    letterSpacing: "0em"
  mono:
    fontFamily: "\"JetBrains Mono\", ui-monospace, monospace"
    fontSize: "0.76rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.06em"
rounded:
  xs: "0.35rem"
  sm: "0.45rem"
  md: "0.65rem"
  lg: "0.75rem"
  pill: "999px"
spacing:
  gutter: "clamp(1rem, 4vw, 2.25rem)"
  band-y: "clamp(3rem, 6vw, 5.25rem)"
  card-pad: "1.35rem"
  gap-tight: "0.65rem"
  gap-grid: "1.25rem"
components:
  button-primary:
    backgroundColor: "{colors.rim-vermilion}"
    textColor: "{colors.midnight-canvas}"
    rounded: "{rounded.sm}"
    padding: "0.72rem 1.45rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.rim-vermilion-bright}"
    textColor: "{colors.midnight-canvas}"
  button-ghost:
    backgroundColor: "{colors.card-surface}"
    textColor: "{colors.net-white}"
    rounded: "{rounded.sm}"
    padding: "0.72rem 1.45rem"
    height: "3rem"
  card-goal:
    backgroundColor: "{colors.card-surface}"
    textColor: "{colors.net-white}"
    rounded: "{rounded.md}"
    padding: "1rem"
  card-tier-featured:
    backgroundColor: "{colors.card-surface}"
    textColor: "{colors.net-white}"
    rounded: "{rounded.lg}"
    padding: "1.35rem"
  header-nav:
    backgroundColor: "{colors.midnight-canvas}"
    textColor: "{colors.net-white}"
    height: "4rem"
---

# Design System: FLYTX

## Overview
**Creative North Star: "Antwerp Rim"**

FLYTX draws its visual identity from a night-game basketball arena: cool midnight stadium air, a glowing orange-red rim iron, warm floodlight bokeh, and crisp white net highlights. The layout pairs REVAMP-style studio restraint with focused performance telemetry so athletes read their gap to the 305 cm rim within seconds.

Every green brand token and green-tinted neutral is retired across the site and offline training app. Dark indigo-charcoal bands alternate gently between `#070a11` and `#0d111b` with hairline borders instead of neon halos or heavy shadows.

**Key Characteristics:**
- All-dark midnight arena cadence (`#070a11` canvas, `#0d111b` surface, `#141925` cards) with zero green accents.
- Single-hue Rim Vermilion (`#f55422`) CTA and active-selection discipline paired with Altitude Ice Cyan (`#38d0f2`) cleared states and Floodlight Gold (`#f5c451`) highlights.
- Full-color portrait Flight Albiso high-rim dunk photography (`flight-albiso-dunk.jpg`, `682x1024`) paired with an overhanging vermilion athlete plaque (`.fx-poster-tag`) and angled transparent `FX FLYTX` wordmark lockup.
- Broadcast-inspired overhanging deliverable tags, diagonal section slices (`.fx-diag-top`), interactive Phone-in-Hand workout preview, and persistent dismissible `.fx-sticky-buy` offer bar.
- Unmodified white monochrome CC BY-SA 4.0 exercise SVG sequences rendered directly on dark canvas stages (`19.8:1` contrast).
- Tabular monospace telemetry reserved strictly for jump heights, flight times, RSI, velocities, rim ticks, and timers.

## Colors
Restrained dark-arena palette with high-contrast Rim Vermilion brand signals and distinct non-green athletic status tones.

### Primary
- **Rim Vermilion** (`#f55422`, `oklch(66.0% 0.2055 36.5)`): Primary CTAs, active tabs, selected cards, headline line-two emphasis, hero sparklines, progress bars, text caret, and form `accent-color`. Passes WCAG AA on every dark tier (`5.82:1` on canvas) and supports dark button ink (`5.82:1`).
- **Rim Vermilion Bright** (`#ff6c3a`, `oklch(70.6% 0.1905 38.5)`): Primary button hover state (`7.03:1` ink contrast).

### Secondary
- **Floodlight Gold** (`#f5c451`, `oklch(84.3% 0.1412 85.5)`): Peak RSI rail, rim height markers, priority badges, and secondary telemetry highlights (`12.16:1` on canvas).

### Semantic & Telemetry
- **Altitude Ice Cyan** (`#38d0f2`, `oklch(79.5% 0.1297 216.9)`): Cleared rim and Dunk Line benchmarks, ready/in-frame camera lock, completed assessment milestones, and offline-ready badges (`10.82:1` on canvas). Replaces all positive green indicators.
- **Fatigue Amber** (`#f5a623`, `oklch(78.4% 0.1587 73.0)`): Caution, velocity decay warnings, moderate tendon soreness, and game-day flags (`9.77:1` on canvas).
- **Pain Rose-Crimson** (`#ff5470`, `oklch(68.6% 0.2061 15.0)`): High-pain stop states, camera framing violations, and error notices, paired with text or icons (`6.37:1` on canvas).

### Neutral
- **Midnight Canvas** (`#070a11`): Root background, hero ground, dark CTA ink, and SVG illustration stage.
- **Arena Surface** (`#0d111b`): Alternating band background, frosted header tint, marquee strip, and base tier cards.
- **Card Surface** (`#141925`): Goal selector cards, scoreboard containers, quiz forms, and featured Intermediate tier card.
- **Raised Surface** (`#1c2231`): Hover elevations and secondary button hover fills.
- **Net White** (`#f4f6fa`): Primary headings and crisp body emphasis (`18.30:1` on canvas).
- **Cool Ink** (`#cdd4e0`): Primary body prose and list copy (`13.29:1` on canvas).
- **Telemetry Muted** (`#8f9bb0`): Mono labels, trust captions, and metadata (`7.06:1` on canvas).
- **Hairline Border** (`rgba(244, 246, 250, 0.11)`): Passive structural separation.
- **Control Border** (`rgba(244, 246, 250, 0.36)`): Inputs, outlines, and interactive pills meeting SC 1.4.11 non-text contrast (`3.09:1` to `3.19:1`).

### Named Rules
**The Zero-Green Rule.** Never introduce emerald or lime hexes anywhere in UI chrome, Canvas2D overlays, or SVG charts; use Altitude Ice Cyan (`#38d0f2`) with text or icons for cleared and ready states.
**The Single Vermilion Anchor Rule.** Reserve Rim Vermilion (`#f55422`) for primary actions, active navigation/tab indicators, and headline emphasis so focus travels directly to the next athlete action.

## Typography
**Display Font:** `Barlow Condensed` (600, 700, 800), uppercase athletic condensed grotesque backed by metric-adjusted `"Barlow Condensed Fallback"`.
**Body Font:** `Barlow` (400, 500, 600, 700), clean geometric humanist sans backed by `"Barlow Fallback"`.
**Mono Font:** `JetBrains Mono` (500, 600, 700) with `font-variant-numeric: tabular-nums`, reserved strictly for measurements, timers, velocities, and chart ticks.

### Hierarchy
- **Display** (`800`, `clamp(2.35rem, 1.5rem + 2.8vw, 4.25rem)`, line-height `0.94`, tracking `-0.02em`): Hero H1 (`HEIGHT IS OPTIONAL.` / `FLIGHT IS TRAINED.`).
- **Headline** (`800`, `clamp(1.9rem, 1.35rem + 2.2vw, 3.25rem)`, line-height `0.98`, tracking `-0.015em`): Section titles and quiz H1 headings.
- **Title** (`800`, `1.2rem` to `1.75rem`, line-height `1.04`): Tier card names, assessment cards, and interactive panel headers.
- **Body** (`400` to `600`, `0.88rem` to `1.12rem`, line-height `1.56`, measure `56ch` to `65ch`): Explanatory copy, FAQ answers, and coaching cues.
- **Mono Label** (`600` to `700`, `0.72rem` to `0.76rem`, tracking `0.06em` to `0.09em`): Scoreboard labels, marquee standards, rim ticks, and numeric readouts.

## Layout
Single-column mobile layout scaling to generous centered containers (`max-width: 76rem`) with edge padding `clamp(1rem, 4vw, 2.25rem)` and alternating `#070a11` / `#0d111b` sections (`padding-block: clamp(3rem, 6vw, 5.25rem)`).
- **Sales Hero (`>= 56rem`):** Copy-first mobile fold (60% OFF starting-at `₱499` / ~~`₱1,248`~~ offer strip + primary CTA above fold on `390x844` and `1280x800`) beside the vertical Flight Albiso dunk poster (`flight-albiso-dunk.jpg`, overhanging `.fx-poster-tag`).
- **Problem Agitation (`#program`):** Diagonal top slice (`.fx-diag-top`) leading into 3 problem cards (`.fx-problems-grid`).
- **Inside App & 3-Tier Pricing (`#inside-app`, `#tiers`, `#offer`):** Interactive `PhonePreviewBand` (`.fx-phone-stage`, 5-column mobile `.fx-phone-days` grid, per-tier `60% OFF` price pill) opening the lazy SVG player, paired with 3 overhanging deliverable cards (`.fx-overhang-card`) and the 3-column `.fx-tier-pricing-grid` (`Beginner ₱499`, `Intermediate ₱699` featured, `Advanced ₱999`).
- **4-Week Roadmap (`#roadmap`):** Week 1 to Week 4 selector with `<` and `>` controls updating phase progression.
- **Goal Starter & Qualifier (`#assess`):** Side-by-side For You / Not For You grid (`.fx-qualifier-grid`) above 4 Step-1 goal cards (`2 cols` at `>= 36rem`, `4 cols` at `>= 64rem`).
- **FAQ (`#faq`):** Single column mobile, sticky left intro beside 7-item accordion (`0.78fr / 1.22fr`) at `>= 56rem`.
- **Clean Vercel Routing & Splitting:** `vercel.json` rewrites clean URLs (`/enroll`, `/deficit`, `/measure`, `/app`, `/login`, `/register`, `/contact`, `/admin`, `/payment`, `/success`) while excluding `/api/`, `/assets/`, `/sw.js`, and icons. `DeficitTest`, `Measure`, `AppWorkspace`, `ExerciseMotionPlayer`, `Admin`, `AuthPage`, `Contact`, `Enroll`, `Payment`, and `Success` load lazily behind `Suspense` with the cropped looping MP4 `FlytxLoader`.

## Elevation & Depth
Flat tonal layering replaces heavy drop shadows and neon halos. Surfaces step cleanly from `#070a11` to `#0d111b` to `#141925` to `#1c2231`, framed by `1px` crisp hairlines (`rgba(244, 246, 250, 0.11)` passive, `rgba(244, 246, 250, 0.36)` controls, `rgba(245, 84, 34, 0.50)` active selection). Sticky scrolled navigation adds frosted glass blur (`backdrop-filter: blur(12px)`) inside `@supports`.

### Named Rules
**The Stationary Hit-Box Rule.** Interactive cards keep their outer `.fx-card-outer` button hitbox still while lifting only the inner `.fx-card-surface` `-3px` on pointer-fine hover.

## Shapes
- **Micro controls & pills:** `0.35rem` to `0.45rem` corners for buttons, tabs, and inputs; `999px` for status chips and mobile CTA pill.
- **Cards & media frames:** `0.65rem` to `0.75rem` corners with full 4-sided borders (no one-sided accent bars).
- **Motion curves:** Exponential ease-out `cubic-bezier(0.16, 1, 0.3, 1)` for reveals (`520ms`), rail snaps (`420ms`), FAQ disclosure (`260ms`), tab shifts (`220ms`), hover (`160ms`), and taps (`120ms`).
- **Marquee:** Dual-track continuous scroll using `::before` and `::after` linear-gradient edge curtains (avoiding `mask-image` compositor flicker on mobile resize) and zero Pause button per user request.

## Components
- **Primary Button (`.fx-btn--primary`):** Solid Rim Vermilion (`#f55422`) fill, Midnight Canvas (`#070a11`) bold text, `3rem` min-height, `0.45rem` radius. Hover shifts to `#ff6c3a`; keyboard focus draws a crisp `2px` outline offset.
- **Ghost Button (`.fx-btn--ghost`):** Card Surface (`#141925`) fill, Net White (`#f4f6fa`) text, `1px` Control Border. Hover lifts surface to `#1c2231` and brightens border.
- **Goal Card (`.fx-hero-option`):** Stationary outer button wrapping `.fx-card-surface` (`#141925`), vermilion sparkline curve, check indicator, condensed title, description, and mono target tag. Selected state tints `rgba(245, 84, 34, 0.12)` with `#f55422` border.
- **Anchor-Positioned Tablist (`.fx-tablist`):** Roving-tabindex tab strip using CSS Anchor Positioning (`position-anchor: --fx-tab-active`) with `scaleX` fallback for the sliding `#f55422` underline.
- **Scoreboard Rails (`.fx-rail`):** Vertical ghost tracks (`rgba(244, 246, 250, 0.09)`) snapping upward on `Simulate Takeoff` with `accent` (`#f55422`), `cyan` (`#38d0f2`), `gold` (`#f5c451`), and `amber` (`#f5a623`) fills.
- **Tier Card (`.fx-tier-card`):** Equal-height flex column (`#0d111b` standard, `#141925` + vermilion accent border for featured Intermediate) keeping price rows and CTAs aligned on one baseline.
- **Exclusive FAQ (`<details name="flytx-faq">`):** Native mutually exclusive disclosure items with `::details-content` height transition inside `@supports` and rotating plus icon.
- **Sticky Shrinking Header (`.site-header`):** Single-row `4rem` bar with the frameless inline vector `<FlytxLogoMark />` + condensed `FLYTX` wordmark (`.brand-lockup--header`), 5 buyer nav links (`Inside App`, `Pricing`, `4-Week Plan`, `Jump Lab`, `FAQ`), `Sign In`, `Get Access · 60% OFF` pill, animated 3-bar to `X` `.fx-burger`, and `@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))` frosting with `.is-scrolled` fallback.
- **Discount Price Block (`PriceDiscountBlock`):** Bold tabular sale price, muted regular price crossed with a `2.5px` Rim Vermilion (`#f55422`) horizontal strike bar (`::after`), and a rectangular vermilion-tinted `SAVE 60% (₱... OFF)` badge with Floodlight Gold (`#f5c451`) savings callout (zero green).
- **Persistent Sales Bar (`.fx-sticky-buy`):** Appears after scrolling past the hero, unmounts at the footer, keeps compact `60% OFF · ₱499 / ₱699 / ₱999 One-Time` context on mobile, and dismisses via `×`.
- **Enroll 3-Tier Picker & Summary Thumbnail (`Enroll.tsx`):** Interactive 3-card `.fx-enroll-tiers` picker synced to `?tier=` plus `flight-albiso-dunk.jpg` (`object-position: 50% 20%`) and `PriceDiscountBlock` inside `<aside className="summary">`.
- **Transactional Emails (`api/_lib/email.ts`):** Uses Antwerp Rim tokens (`#070a11`, `#141925`, `#1c2231`, `#f55422`, `#38d0f2`, `#f4f6fa`, `#cdd4e0`, `#8f9bb0`) with system sans fallback and zero green hues.
- **Loader (`FlytxLoader`):** Muted looping cropped `public/assets/flytx-loading.mp4` (`scale(1.18)` inside `1:1` black container, `206` Range SW caching) with static `flytx-mark.png` fallback under `prefers-reduced-motion: reduce`.

## Do's and Don'ts
### Do:
- **Do** keep every contrast pair at or above WCAG `4.5:1` for text and `3:1` for control boundaries (`rgba(244, 246, 250, 0.36)`).
- **Do** pair semantic status colors (`#38d0f2`, `#f5a623`, `#ff5470`) with text labels or icons.
- **Do** keep the opening hero CTA above the fold on desktop and mobile and display `flight-albiso-dunk.jpg` in full color (`object-position: 50% 18%` / `20%`) with the single-line `.fx-poster-tag`.
- **Do** keep all 114 unmodified white monochrome exercise SVGs on dark `#070a11` stages with visible Everkinetic, Bryl Lim, and CC BY-SA 4.0 attribution.
- **Do** handle reduced motion per component instead of applying a global `animation-duration: 0.01ms` reset.

### Don't:
- **Don't** add green brand colors, green-tinted grays, or glowing neon halos in UI, Canvas2D, SVGs, or transactional emails.
- **Don't** place uppercase eyebrow kickers above headings, decorative `01/02/03` numbering, or one-sided `border-left` accent bars on rounded cards.
- **Don't** re-add a Pause button to `.fx-marquee`, nested hero cards, or `mask-image` on the marquee viewport.
- **Don't** stretch `flight-albiso-dunk.jpg` past its native `682px` width or apply `grayscale(100%)`.
- **Don't** invent reviews, star ratings, fake testimonials, or unverified discount percentages (the 60% launch discount reflects canonical `shared/catalog.ts` regular prices: ₱1,248 / ₱1,748 / ₱2,498).
