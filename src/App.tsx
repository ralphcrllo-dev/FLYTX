import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import FlytxLoader, { GlobalFlytxNetworkLoader } from "./components/FlytxLoader";
import FlytxLogoMark from "./components/FlytxLogoMark";
import { Icon } from "./components/Icons";
import LandingPage from "./components/LandingPage";
import { BUSINESS, COACHES, type CoachId, FACEBOOK_URL, MESSENGER_URL } from "./config";
import {
  type AthleteInfo,
  BOOKING_PROGRAMS,
  type BookingState,
  EMPTY_ATHLETE,
  EMPTY_BOOKING,
  FLAGSHIP_PROGRAM,
  PAY_METHODS,
  type PayMethodId,
  type ProgramId,
  type RimStatus,
  SOURCE_CHANNELS,
  type SourceChannelId,
  type TakeoffStyle,
} from "./data";
import { EXERCISE_ILLUSTRATION_ATTRIBUTION } from "./data/exerciseIllustrations";
import { clearCachedAccountSession } from "./db/fazoneDb";
import { useHeaderScrollSync, useScrollReveal } from "./hooks/useScrollReveal";
import { authGetSession, type PublicAthleteAccount } from "./lib/api";
import { registerPwaLifecycle } from "./lib/pwa";
import type { CalcPrefill } from "./pages/DeficitTest";
import { type Route, useRoute } from "./router";

const Admin = lazy(() => import("./pages/Admin"));
const AppWorkspace = lazy(() => import("./pages/AppWorkspace"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const Contact = lazy(() => import("./pages/Contact"));
const DeficitTest = lazy(() => import("./pages/DeficitTest"));
const Enroll = lazy(() => import("./pages/Enroll"));
const Measure = lazy(() => import("./pages/Measure"));
const Payment = lazy(() => import("./pages/Payment"));
const Success = lazy(() => import("./pages/Success"));

const BOOKING_DRAFT_KEY = "fazone_booking_draft_v1";

const VALID_PROGRAM_IDS = new Set<string>(BOOKING_PROGRAMS.map((p) => p.id));
const VALID_PAY_METHODS = new Set<string>(PAY_METHODS.map((m) => m.id));
const VALID_SOURCE_CHANNELS = new Set<string>(SOURCE_CHANNELS.map((c) => c.id));
const VALID_COACH_IDS = new Set<string>(COACHES.map((c) => c.id));
const VALID_RIM_STATUSES = new Set<string>([
  "Below backboard / net",
  "Touching backboard / 2.24 m women's net",
  "Grazing 3.05 m (10 ft) rim / 2.43 m men's net",
  "Dunking / above-antenna spiker",
]);
const VALID_TAKEOFF_STYLES = new Set<string>([
  "One-Foot Jumper",
  "Two-Foot Jumper",
  "Hybrid / Both",
]);

type BookingPatch = Omit<Partial<BookingState>, "athlete"> & {
  athlete?: Partial<AthleteInfo>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, key: string): string | undefined {
  const val = obj[key];
  return typeof val === "string" ? val : undefined;
}

function readBoolean(obj: Record<string, unknown>, key: string): boolean | undefined {
  const val = obj[key];
  return typeof val === "boolean" ? val : undefined;
}

function readNullableString(
  obj: Record<string, unknown>,
  key: string
): string | null | undefined {
  const val = obj[key];
  if (val === null || typeof val === "string") return val;
  return undefined;
}

function parseProgramId(value: unknown): ProgramId | null | undefined {
  if (value === null) return null;
  if (typeof value === "string" && VALID_PROGRAM_IDS.has(value)) {
    return BOOKING_PROGRAMS.find((p) => p.id === value)?.id;
  }
  return undefined;
}

function parsePayMethodId(value: unknown): PayMethodId | null | undefined {
  if (value === null) return null;
  if (typeof value === "string" && VALID_PAY_METHODS.has(value)) {
    return PAY_METHODS.find((m) => m.id === value)?.id;
  }
  return undefined;
}

function parseSourceChannel(value: unknown): SourceChannelId | undefined {
  if (typeof value === "string" && VALID_SOURCE_CHANNELS.has(value)) {
    return SOURCE_CHANNELS.find((c) => c.id === value)?.id;
  }
  return undefined;
}

function parseCoachId(value: unknown): CoachId | undefined {
  if (typeof value === "string" && VALID_COACH_IDS.has(value)) {
    return COACHES.find((c) => c.id === value)?.id;
  }
  return undefined;
}

function parseRimStatus(value: unknown): RimStatus | undefined {
  if (typeof value !== "string" || !VALID_RIM_STATUSES.has(value)) return undefined;
  switch (value) {
    case "Below backboard / net":
    case "Touching backboard / 2.24 m women's net":
    case "Grazing 3.05 m (10 ft) rim / 2.43 m men's net":
    case "Dunking / above-antenna spiker":
      return value;
    default:
      return undefined;
  }
}

function parseTakeoffStyle(value: unknown): TakeoffStyle | undefined {
  if (typeof value !== "string" || !VALID_TAKEOFF_STYLES.has(value)) return undefined;
  switch (value) {
    case "One-Foot Jumper":
    case "Two-Foot Jumper":
    case "Hybrid / Both":
      return value;
    default:
      return undefined;
  }
}

function parseAthleteDraft(raw: unknown): AthleteInfo {
  if (!isRecord(raw)) return EMPTY_ATHLETE;
  return {
    fullName: readString(raw, "fullName") ?? EMPTY_ATHLETE.fullName,
    age: readString(raw, "age") ?? EMPTY_ATHLETE.age,
    guardianConsent: readBoolean(raw, "guardianConsent") ?? EMPTY_ATHLETE.guardianConsent,
    guardianName: readString(raw, "guardianName") ?? EMPTY_ATHLETE.guardianName,
    guardianPhone: readString(raw, "guardianPhone") ?? EMPTY_ATHLETE.guardianPhone,
    privacyConsent: readBoolean(raw, "privacyConsent") ?? EMPTY_ATHLETE.privacyConsent,
    sport: readString(raw, "sport") ?? EMPTY_ATHLETE.sport,
    phone: readString(raw, "phone") ?? EMPTY_ATHLETE.phone,
    email: readString(raw, "email") ?? EMPTY_ATHLETE.email,
    height: readString(raw, "height") ?? EMPTY_ATHLETE.height,
    weight: readString(raw, "weight") ?? EMPTY_ATHLETE.weight,
    standingReach: readString(raw, "standingReach") ?? EMPTY_ATHLETE.standingReach,
    currentVertical: readString(raw, "currentVertical") ?? EMPTY_ATHLETE.currentVertical,
    rimStatus: parseRimStatus(raw.rimStatus) ?? EMPTY_ATHLETE.rimStatus,
    takeoffStyle: parseTakeoffStyle(raw.takeoffStyle) ?? EMPTY_ATHLETE.takeoffStyle,
    sourceChannel: parseSourceChannel(raw.sourceChannel) ?? EMPTY_ATHLETE.sourceChannel,
    socialHandle: readString(raw, "socialHandle") ?? EMPTY_ATHLETE.socialHandle,
    coachId: parseCoachId(raw.coachId) ?? EMPTY_ATHLETE.coachId,
    injuryNotes: readString(raw, "injuryNotes") ?? EMPTY_ATHLETE.injuryNotes,
  };
}

function parseBookingDraft(raw: string): Partial<BookingState> | null {
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(decoded)) return null;

  const programId = parseProgramId(decoded.programId);
  const method = parsePayMethodId(decoded.method);
  const date = readNullableString(decoded, "date");
  const time = readNullableString(decoded, "time");
  const paymentReference = readString(decoded, "paymentReference");
  const bookingNumber = readNullableString(decoded, "bookingNumber");

  return {
    programId: programId !== undefined ? programId : EMPTY_BOOKING.programId,
    date: date !== undefined ? date : EMPTY_BOOKING.date,
    time: time !== undefined ? time : EMPTY_BOOKING.time,
    athlete: parseAthleteDraft(decoded.athlete),
    method: method !== undefined ? method : EMPTY_BOOKING.method,
    paymentReference: paymentReference ?? EMPTY_BOOKING.paymentReference,
    bookingNumber: bookingNumber !== undefined ? bookingNumber : EMPTY_BOOKING.bookingNumber,
  };
}

function loadBookingDraft(): BookingState {
  try {
    const raw = window.sessionStorage.getItem(BOOKING_DRAFT_KEY);
    if (!raw) return EMPTY_BOOKING;
    const parsed = parseBookingDraft(raw);
    if (!parsed) return EMPTY_BOOKING;
    return {
      ...EMPTY_BOOKING,
      ...parsed,
      athlete: parsed.athlete ?? EMPTY_ATHLETE,
    };
  } catch {
    return EMPTY_BOOKING;
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

export default function App() {
  const { route, unknownRoute, go: routerGo } = useRoute();
  useScrollReveal(route);
  useHeaderScrollSync();
  const [account, setAccount] = useState<PublicAthleteAccount | null>(null);
  const [booking, setBooking] = useState<BookingState>(() => loadBookingDraft());
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const privacyDialogRef = useRef<HTMLDialogElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const mobileNavId = useId();
  const privacyTitleId = useId();

  const go = useCallback(
    (next: Route, query?: string) => {
      setMenuOpen(false);
      routerGo(next, query);
    },
    [routerGo]
  );

  const openPrivacyModal = useCallback(() => {
    setPrivacyModalOpen(true);
  }, []);

  const closePrivacyModal = useCallback(() => {
    setPrivacyModalOpen(false);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    const closeMenu = () => setMenuOpen(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", closeMenu);
    window.addEventListener("hashchange", closeMenu);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", closeMenu);
      window.removeEventListener("hashchange", closeMenu);
    };
  }, [menuOpen]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    privacyDialogRef.current?.setAttribute("closedby", "any");
  }, []);

  useEffect(() => {
    const dlg = privacyDialogRef.current;
    if (!dlg) return;
    if (privacyModalOpen && !dlg.open) {
      dlg.showModal();
    } else if (!privacyModalOpen && dlg.open) {
      dlg.close();
    }
  }, [privacyModalOpen]);

  const updateBooking = useCallback((patch: BookingPatch) => {
    setBooking((prev) => {
      const next: BookingState = {
        ...prev,
        ...patch,
        athlete: patch.athlete
          ? {
              ...prev.athlete,
              ...patch.athlete,
            }
          : prev.athlete,
      };
      try {
        window.sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(next));
      } catch {
        // Ignore sessionStorage restrictions in locked sandboxes
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    registerPwaLifecycle();
    authGetSession()
      .then((res) => {
        if (!active) return;
        if (res.authenticated && res.account) {
          setAccount(res.account);
        } else if (typeof navigator === "undefined" || navigator.onLine !== false) {
          void clearCachedAccountSession().catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleBookFromDeficit = useCallback(
    (programId?: ProgramId, coachId?: CoachId, calcPrefill?: CalcPrefill) => {
      const athletePatch: Partial<AthleteInfo> = {};
      if (coachId) athletePatch.coachId = coachId;
      if (calcPrefill?.height) athletePatch.height = calcPrefill.height;
      if (calcPrefill?.weight) athletePatch.weight = calcPrefill.weight;
      if (calcPrefill?.age) athletePatch.age = calcPrefill.age;
      if (calcPrefill?.standingReach) athletePatch.standingReach = calcPrefill.standingReach;
      if (calcPrefill?.currentVertical) athletePatch.currentVertical = calcPrefill.currentVertical;

      updateBooking({
        programId: programId ?? FLAGSHIP_PROGRAM.id,
        athlete: athletePatch,
      });
      go("enroll");
    },
    [go, updateBooking]
  );

  const navJumpToSection = useCallback(
    (sectionId: string) => {
      setMenuOpen(false);
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
      const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
      if (route !== "home") {
        go("home");
        scrollTimerRef.current = window.setTimeout(() => {
          scrollTimerRef.current = null;
          document.getElementById(sectionId)?.scrollIntoView({ behavior, block: "start" });
        }, 120);
        return;
      }
      document.getElementById(sectionId)?.scrollIntoView({ behavior, block: "start" });
    },
    [go, route]
  );

  const navToAssessment = useCallback(() => {
    setMenuOpen(false);
    if (route === "home") {
      const target = document.getElementById("assess");
      if (target) {
        target.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "start",
        });
        return;
      }
    }
    go("deficit");
  }, [go, route]);

  const routeFallback = <FlytxLoader mode="inline" label="Loading page" />;
  const hasPaidAccess = Boolean(account?.hasPaidAccess);
  const accessLabel = "Get Access · 60% OFF";
  const handleAccessClick = useCallback(() => {
    if (hasPaidAccess) {
      go("app");
      return;
    }
    if (route === "home") {
      navJumpToSection("tiers");
      return;
    }
    go("enroll");
  }, [go, hasPaidAccess, navJumpToSection, route]);

  return (
    <div className="app-root">
      <div className="scroll-progress-bar" aria-hidden="true" />
      <GlobalFlytxNetworkLoader />

      <header className="site-header">
        <a href="#main-content" className="skip-link visually-hidden">
          Skip to main content
        </a>

        <div className="site-header__inner">
          <a
            href="#/"
            className="brand-lockup-link"
            aria-label="FLYTX Home"
            onClick={(e) => {
              e.preventDefault();
              go("home");
            }}
          >
            <span className="brand-lockup brand-lockup--header">
              <FlytxLogoMark decorative className="brand-lockup__mark" />
              <span className="brand-lockup__name">FLYTX</span>
            </span>
          </a>

          <nav className="desktop-nav" aria-label="Primary">
            <button type="button" className="nav-link-btn" onClick={() => navJumpToSection("inside-app")}>
              Inside App
            </button>
            <button type="button" className="nav-link-btn" onClick={() => navJumpToSection("tiers")}>
              Pricing
            </button>
            <button type="button" className="nav-link-btn" onClick={() => navJumpToSection("roadmap")}>
              4-Week Plan
            </button>
            <button type="button" className="nav-link-btn" onClick={() => navJumpToSection("workbench")}>
              Jump Lab
            </button>
            <button type="button" className="nav-link-btn" onClick={() => navJumpToSection("faq")}>
              FAQ
            </button>
          </nav>

          <div className="header-actions">
            {account ? (
              <button
                type="button"
                className="fa-btn fa-btn--primary fa-btn--small"
                onClick={handleAccessClick}
              >
                <Icon name={hasPaidAccess ? "unlock" : "lock"} size={15} />
                {hasPaidAccess ? "Open App" : accessLabel}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="fa-btn fa-btn--ghost fa-btn--small"
                  onClick={() => go("login")}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="fa-btn fa-btn--primary fa-btn--small"
                  onClick={handleAccessClick}
                >
                  {accessLabel}
                </button>
              </>
            )}

            <button
              type="button"
              className={`mobile-menu-btn${menuOpen ? " is-open" : ""}`}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls={mobileNavId}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <span className={`fx-burger${menuOpen ? " is-open" : ""}`} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id={mobileNavId} className="mobile-drawer" aria-label="Mobile">
            <button type="button" onClick={() => navJumpToSection("inside-app")}>Inside App</button>
            <button type="button" onClick={() => navJumpToSection("tiers")}>Pricing (60% OFF)</button>
            <button type="button" onClick={() => navJumpToSection("roadmap")}>4-Week Plan</button>
            <button type="button" onClick={() => navJumpToSection("workbench")}>Jump Lab</button>
            <button type="button" onClick={navToAssessment}>Assess</button>
            <button type="button" onClick={() => navJumpToSection("faq")}>FAQ</button>
            <button type="button" onClick={() => go("contact")}>Contact Support</button>
            <button type="button" onClick={() => go(account ? "app" : "login")}>
              {account ? "Open App" : "Sign In"}
            </button>
          </nav>
        )}
      </header>

      <main id="main-content" className="main-content" tabIndex={-1}>
        {unknownRoute ? (
          <div className="flow">
            <div className="flow-inner" style={{ maxWidth: "34rem" }}>
              <div className="gate-card">
                <div className="gate-card__icon is-warn">
                  <Icon name="shield" size={28} />
                </div>
                <h1 className="gate-card__title">Page not found</h1>
                <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
                  The address <code>#/{unknownRoute}</code> does not match a FLYTX page. Return home or open your Training App workspace.
                </p>
                <div style={{ display: "grid", gap: "0.65rem", width: "100%", marginTop: "0.5rem" }}>
                  <button type="button" className="fa-btn fa-btn--primary fa-btn--block" onClick={() => go("home")}>
                    Return to Home
                  </button>
                  <button type="button" className="fa-btn fa-btn--ghost fa-btn--block" onClick={() => go("app")}>
                    Open Training App
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : route === "home" ? (
          <LandingPage account={account} go={go} />
        ) : (
          <Suspense fallback={routeFallback}>
            {(route === "login" || route === "register") && (
              <AuthPage
                key={route}
                initialMode={route}
                go={go}
                onAuthenticated={setAccount}
                onOpenPrivacyModal={openPrivacyModal}
              />
            )}

            {route === "enroll" && (
              <Enroll
                booking={booking}
                update={updateBooking}
                account={account}
                go={go}
                onOpenPrivacyModal={openPrivacyModal}
              />
            )}

            {route === "payment" && (
              <Payment booking={booking} update={updateBooking} go={go} />
            )}

            {route === "success" && (
              <Success booking={booking} go={go} />
            )}

            {route === "app" && (
              <AppWorkspace
                account={account}
                onAccountChange={setAccount}
                go={go}
              />
            )}

            {route === "measure" && <Measure go={go} />}

            {route === "deficit" && <DeficitTest go={go} book={handleBookFromDeficit} />}

            {route === "contact" && <Contact go={go} />}

            {route === "admin" && <Admin go={go} />}
          </Suspense>
        )}
      </main>

      {route !== "app" && (
        <footer className="site-footer">
          <div className="site-footer__inner">
            <div className="footer-brand">
              <a
                href="#/"
                className="brand-lockup-link"
                aria-label="FLYTX Home"
                onClick={(e) => {
                  e.preventDefault();
                  go("home");
                }}
              >
                <span className="brand-lockup brand-lockup--footer">
                  <span className="brand-lockup--header">
                    <FlytxLogoMark decorative className="brand-lockup__mark brand-lockup__mark--footer" />
                    <span className="brand-lockup__name brand-lockup__name--footer">FLYTX</span>
                  </span>
                  <span className="brand-lockup__tagline">HEIGHT IS OPTIONAL. FLIGHT IS TRAINED.</span>
                </span>
              </a>
              <p className="footer-attribution">
                Exercise artwork by{" "}
                <a href={EXERCISE_ILLUSTRATION_ATTRIBUTION.everkineticUrl} target="_blank" rel="noopener noreferrer">
                  Everkinetic
                </a>
                , expanded by{" "}
                <a href={EXERCISE_ILLUSTRATION_ATTRIBUTION.brylUrl} target="_blank" rel="noopener noreferrer">
                  Bryl Lim
                </a>
                ,{" "}
                <a href={EXERCISE_ILLUSTRATION_ATTRIBUTION.licenseUrl} target="_blank" rel="noopener noreferrer">
                  CC BY-SA 4.0
                </a>
                .
              </p>
            </div>

            <div className="footer-links">
              <button type="button" className="link-btn" onClick={() => go("app")}>Training App</button>
              <button type="button" className="link-btn" onClick={() => go("measure")}>Live Lab</button>
              <button type="button" className="link-btn" onClick={() => go("deficit")}>Flight Assessment</button>
              <button type="button" className="link-btn" onClick={() => go("contact")}>Contact</button>
              <button type="button" className="link-btn" onClick={() => go("admin")}>Admin</button>
              <button type="button" className="link-btn" onClick={openPrivacyModal}>Privacy &amp; Credits</button>
            </div>

            <div className="footer-social">
              <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                <Icon name="facebook" size={16} />
              </a>
              <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" aria-label="Messenger">
                <Icon name="messenger" size={16} />
              </a>
              {BUSINESS.instagram && (
                <a href={BUSINESS.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <Icon name="instagram" size={16} />
                </a>
              )}
              {BUSINESS.tiktok && (
                <a href={BUSINESS.tiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok">
                  <Icon name="tiktok" size={16} />
                </a>
              )}
            </div>
          </div>
        </footer>
      )}

      <dialog
        ref={privacyDialogRef}
        className="fa-dialog"
        aria-labelledby={privacyTitleId}
        onClose={closePrivacyModal}
        onCancel={closePrivacyModal}
      >
        <div className="fa-dialog__body">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
            <h1 id={privacyTitleId} style={{ margin: 0, fontSize: "1.15rem" }}>
              RA 10173 Data Privacy, Waiver &amp; Credits
            </h1>
            <button type="button" className="mini-pill" onClick={closePrivacyModal}>
              Close
            </button>
          </div>
          <div className="muted" style={{ fontSize: "0.88rem", lineHeight: 1.6, display: "grid", gap: "0.65rem" }}>
            <p style={{ margin: 0 }}>
              <strong>Data Privacy Act of 2012 (RA 10173):</strong> FLYTX collects athlete account information (name, age, contact number, email, height, weight, payment reference) only to verify access, calibrate jump power and fueling calculations, and sync workout logs across your devices. Password credentials use salted <code style={{ color: "var(--fx-accent)" }}>scrypt</code> hashes during server verification.
            </p>
            <p style={{ margin: 0 }}>
              <strong>Minors (Under 18):</strong> Athletes under 18 require verified Parent or Legal Guardian consent before account signup and program enrollment.
            </p>
            <p style={{ margin: 0 }}>
              <strong>Athletic Risk Notice:</strong> Vertical jump and loaded strength work carry physical effort risk. Follow pain-gating cues (auto-swap plyometrics at soreness &gt;= 3/10) and stop for medical review if acute pain arises. Recorded Analyzer clips stay stored locally inside browser IndexedDB unless you share them.
            </p>
            <p style={{ margin: 0 }}>
              <strong>Exercise Artwork License (CC BY-SA 4.0):</strong> {EXERCISE_ILLUSTRATION_ATTRIBUTION.creditText}{" "}
              Source libraries:{" "}
              <a href={EXERCISE_ILLUSTRATION_ATTRIBUTION.everkineticUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--fx-accent)" }}>
                Everkinetic
              </a>
              ,{" "}
              <a href={EXERCISE_ILLUSTRATION_ATTRIBUTION.brylUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--fx-accent)" }}>
                Bryl Lim
              </a>
              , and{" "}
              <a href={EXERCISE_ILLUSTRATION_ATTRIBUTION.sourceRepoUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--fx-accent)" }}>
                workout-guide
              </a>
              {" "}under{" "}
              <a href={EXERCISE_ILLUSTRATION_ATTRIBUTION.licenseUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--fx-accent)" }}>
                CC BY-SA 4.0
              </a>
              . SVG assets are stored unmodified.
            </p>
          </div>
          <form method="dialog" style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="fa-btn fa-btn--primary" autoFocus>
              Understood
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}
