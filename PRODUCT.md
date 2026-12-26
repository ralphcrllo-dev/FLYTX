# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Basketball players (guards, wings, rim chasers, dunkers), volleyball players (spikers, middle blockers, opposites), and court athletes seeking measurable vertical jump gains and safer landing resilience without relying on an in-person gym.
- **Age eligibility:** All ages (`4-99`, no minimum age restriction). Athletes under 18 require a parent or legal guardian name, mobile number, and explicit guardian consent during account signup and checkout.
- **Situation and job:** Train anywhere with phone-only tools, diagnose whether vertical output is limited by strength or elasticity, execute a structured 60-day progression offline inside courts or gyms with unreliable data, and track jump height, reactive strength, lift velocity, sprint splits, recovery, and fueling in one place.

## Product Purpose

FLYTX is an online-only vertical jump performance platform and installable Progressive Web App (`React 19 + Vite + TypeScript + Tailwind CSS v4 + Vercel Serverless API + Supabase PostgreSQL + IndexedDB + Service Worker`). It converts a free online jump-deficit diagnostic into a one-time tiered unlock (**60% OFF launch pricing**: **Beginner ₱499** / regular ₱1,248, **Intermediate ₱699** / regular ₱1,748, **Advanced ₱999** / regular ₱2,498) inside an offline-capable training app. Success means athletes understand the progression and price tiers in seconds, complete the diagnostic and Flight Blueprint honestly, settle checkout online with zero surprise fees, and train reliably offline while syncing progress when connectivity returns.

## Positioning

Unlike subscription fitness apps or video-only jump PDFs, FLYTX pairs tiered **one-time unlocks (₱499 / ₱699 / ₱999 at 60% off regular pricing)** with an installable offline-first 5-tab PWA and an **on-device Canvas2D computer-vision lab** (Jump, Depth Jump RSI, Lift VBT, and Sprint Gates) so athletes measure performance locally on their own device with no cloud video uploads required, backed by 38 unmodified CC BY-SA 4.0 anatomical SVG exercise sets and offline IndexedDB logging.

## Operating Context

- **Public showcase and diagnostic (`#/`, `#/deficit`):** Introduces the 3-tier system and runs the 8-step strength-vs-elasticity diagnostic producing a personalized Flight Blueprint before checkout.
- **Account and checkout (`#/register`, `#/login`, `#/enroll`, `#/payment`):** Email/password accounts secured with salted `scrypt` hashes and signed `HttpOnly` session cookies. Unpaid accounts (`has_paid_access = false`) stay gated from `#/app` until online checkout is confirmed and an admin activates `has_paid_access = true` (`#/admin`).
- **Offline training ritual (`#/app`):** Five tabs (`Today`, `Workouts`, `Analyzer`, `Recovery`, `Progress`) precached via `/sw.js`, storing workout logs, jump tests, video clips, and sleep/fueling check-ins locally in `IndexedDB` and syncing to Supabase once back online.
- **Acquisition channels:** Social platforms (Facebook Page, Messenger, Instagram, TikTok) and web search.

## Capabilities and Constraints

- **Pricing and SKUs (60% OFF launch pricing, 0% athlete surcharge):**
  - `jump-foundation` (**Beginner**): **₱499** one-time (regular ₱1,248, save ₱749 / 60% off). Unlocks Beginner 4-Week track.
  - `jump-intermediate` (**Intermediate**): **₱699** one-time (regular ₱1,748, save ₱1,049 / 60% off). Unlocks Beginner + Intermediate tracks.
  - `jump-advanced` (**Advanced**): **₱999** one-time (regular ₱2,498, save ₱1,499 / 60% off). Unlocks all 3 tiers (60 guided days).
- **Payment rails:** Online-only static **QR Ph, GCash, Maya, or InstaPay/PESONet bank transfer** (`CASH_HOLD_ENABLED = false`; no in-person cash holds). A dormant PayMongo gateway adapter remains isolated behind `PAYMENT_MODE=paymongo`.
- **On-device CV Analyzer:** Browser-native Canvas2D lab supporting four modes: **Jump**, **Depth Jump RSI**, **Lift VBT**, and **Sprint Gates**.
- **Exercise media:** 38 unmodified **CC BY-SA 4.0** Everkinetic/Bryl Lim anatomical SVG exercise sets (114 SVG files under `public/assets/exercises/`), cached on demand by `/sw.js` to keep initial installs lean while remaining offline after first view.
- **Transactional emails:** Automated delivery for payment ticket receipts, admin unlock confirmations, 6-digit password reset / OTP codes, and admin inbox alerts.
- **Offline PWA constraints:** Service worker serves precached MP4 loader video with HTTP `206` byte-range responses for Safari/iOS and Chromium compatibility.
- **Minor safeguard:** Explicit parent/guardian name, phone number, and consent required for any athlete under 18.
- **Open / undecided items:** Automated PayMongo production cutover remains disabled behind `PAYMENT_MODE=paymongo` until explicitly enabled.

## Brand Commitments

- **Brand name:** `FLYTX`
- **Core tagline:** `Height Is Optional. Flight Is Trained.`
- **Voice:** Direct, grounded, athletic, measurable, and free of hype or fabricated urgency.
- **Model boundary:** Strictly online-only training platform and installable PWA; do not reintroduce offline facility branding, physical addresses, or legacy coaching rosters.
- **Core brand assets:** `public/assets/flytx-logo.svg`, `public/assets/flytx-logo-white.png`, `public/assets/flytx-logo-black.png`, `public/assets/flytx-mark.png`, `public/favicon.svg`, `public/favicon.ico`, `public/apple-touch-icon.png`, `public/assets/flytx-og.jpg`, `public/assets/flytx-loading.mp4`, and hero photography `public/assets/photos/flight-albiso-dunk.jpg`.

## Evidence on Hand

- **Verified brand and hero assets:**
  - `public/assets/flytx-logo.svg` (481 bytes, vector `760x620`) - official monochrome FLYTX vector mark rendered via `FlytxLogoMark`
  - `public/assets/flytx-logo-white.png` (74,556 bytes, `1024x835` RGBA) and `public/assets/flytx-logo-black.png` (87,876 bytes, `1024x835` RGBA) - official transparent raster exports
  - `public/favicon.svg` (534 bytes), `public/favicon.ico` (6,503 bytes), `public/apple-touch-icon.png` (7,064 bytes, `180x180`), and regenerated `favicon-32x32.png` / `icon-192.png` / `icon-512.png` / `flytx-mark.png`
  - `public/assets/flytx-og.jpg` (33,898 bytes, `1024x576`) - social share Open Graph and Twitter card image
  - `public/assets/flytx-loading.mp4` (2,192,140 bytes) - loader video precached with byte-range `206` support
  - `public/assets/photos/flight-albiso-dunk.jpg` (110,901 bytes, 682x1024) - Flight Albiso vertical jump dunker hero poster
- **Verified exercise library:** `public/assets/exercises/` - 38 unmodified CC BY-SA 4.0 Everkinetic/Bryl Lim SVG exercise sets (114 `.svg` files) with required attribution preserved.
- **Working product capabilities:** 8-step `#/deficit` diagnostic, `#/enroll` and `#/payment` online-only checkout (`₱499 / ₱699 / ₱999` 60%-off static QR Ph/GCash/Maya/bank transfer), `#/admin` manual confirmation and tier-upgrade-safe unlock flow, 5-tab offline PWA (`Today`, `Workouts`, `Analyzer`, `Recovery`, `Progress`), Canvas2D CV lab, and transactional email pipeline.
- **Absences not to fabricate:** Zero athlete testimonials, zero user star ratings, zero third-party reviews, zero verified dunk-count or average-inch-gain case studies, and zero press logos. Never invent quotes, reviews, or unverified outcome claims.

## Product Principles

1. **Clarity over clutter:** Explain what FLYTX is, who it serves, and the 3 one-time tier prices (Beginner ₱499, Intermediate ₱699, Advanced ₱999, 60% off launch offer) immediately without burying the offer under jargon.
2. **Diagnostic before checkout:** Lead athletes through their flight goal and 8-step strength-vs-elasticity diagnostic into a clear Flight Blueprint before asking for payment.
3. **Offline reliability is non-negotiable:** Gym and court sessions must load exercises, log sets, and run Canvas2D jump analysis without an active signal.
4. **Honest evidence only:** Show real product mechanics, real licensed media, and real verifiable facts; never fabricate reviews, star counts, or guaranteed vertical gains.
5. **Accessible to every age and body:** Maintain guardian safeguards for minors under 18 and provide scaled progression tracks from Beginner through Advanced.

## Accessibility & Inclusion

- Supports athletes ages `4-99` with clear beginner-to-advanced scaling and mandatory parent/guardian consent flows for minors under 18.
- Web and mobile PWA built for responsive portrait phone use inside gyms and courts, keyboard navigation, readable high-contrast typography, semantic landmarks, and reduced-motion respect across transitions and loops.
