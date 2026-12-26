import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

export type Route =
  | "home"
  | "login"
  | "register"
  | "enroll"
  | "payment"
  | "success"
  | "app"
  | "measure"
  | "deficit"
  | "contact"
  | "admin";

export const ROUTES: readonly Route[] = [
  "home",
  "login",
  "register",
  "enroll",
  "payment",
  "success",
  "app",
  "measure",
  "deficit",
  "contact",
  "admin",
];

const ROUTE_TITLES: Record<Route, string> = {
  home: "FLYTX | Height Is Optional. Flight Is Trained.",
  login: "Athlete Sign In | FLYTX",
  register: "Create Account | FLYTX",
  enroll: "Unlock FLYTX | One-Time Access",
  payment: "Verify Payment | FLYTX",
  success: "Enrollment Submitted | FLYTX",
  app: "Training App | FLYTX",
  measure: "Live Camera Lab | FLYTX",
  deficit: "Flight Assessment | FLYTX",
  contact: "Support & Channels | FLYTX",
  admin: "Admin Console | FLYTX",
};

export type HashParams = Record<string, string>;

const LEGACY_ALIASES: Record<string, Route> = {
  book: "enroll",
  dashboard: "app",
  portal: "app",
  programs: "home",
  directory: "home",
};

const SECTION_ANCHORS = new Set([
  "program",
  "inside-app",
  "roadmap",
  "offer",
  "assess",
  "workbench",
  "rim-gauge",
  "tiers",
  "faq",
]);

function readRouteAndParams(): { route: Route; params: HashParams; unknownRoute: string | null } {
  const rawHash = window.location.hash;
  const hasHashRoute = rawHash.length > 0 && rawHash !== "#";
  let raw = "";
  let isHashPathRoute = false;

  if (hasHashRoute) {
    raw = rawHash.replace(/^#\/?/, "");
    isHashPathRoute = rawHash.startsWith("#/");
  } else {
    const cleanPath = window.location.pathname.replace(/^\/+|\/+$/g, "");
    const cleanSearch = window.location.search ? window.location.search.slice(1) : "";
    const normalizedPath = cleanPath.toLowerCase() === "index.html" ? "" : cleanPath;
    raw = cleanSearch ? `${normalizedPath}?${cleanSearch}` : normalizedPath;
  }

  const qIndex = raw.indexOf("?");
  const slug = (qIndex >= 0 ? raw.slice(0, qIndex) : raw).split("/")[0]?.toLowerCase() ?? "";
  const query = qIndex >= 0 ? raw.slice(qIndex + 1) : "";

  const params: HashParams = {};
  if (query) {
    const sp = new URLSearchParams(query);
    sp.forEach((v, k) => {
      params[k] = v;
    });
  }

  if (!slug) {
    return { route: "home", params, unknownRoute: null };
  }

  const alias = LEGACY_ALIASES[slug];
  if (alias) {
    return { route: alias, params, unknownRoute: null };
  }

  if ((ROUTES as readonly string[]).includes(slug)) {
    return { route: slug as Route, params, unknownRoute: null };
  }

  if (hasHashRoute && !isHashPathRoute && SECTION_ANCHORS.has(slug)) {
    return { route: "home", params, unknownRoute: null };
  }

  return { route: "home", params, unknownRoute: slug };
}

export function parseHashParams(): HashParams {
  return readRouteAndParams().params;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function routeFocusToMain() {
  if (typeof document === "undefined") return;
  const main = document.getElementById("main-content");
  if (main && typeof main.focus === "function") {
    main.focus({ preventScroll: true });
  }
}

function transitionViewUpdate(apply: () => void, shiftFocus = false) {
  const doc =
    typeof document !== "undefined"
      ? (document as Document & {
          startViewTransition?: (cb: () => void) => { finished: Promise<void> };
        })
      : null;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    apply();
    if (shiftFocus) routeFocusToMain();
    return;
  }
  try {
    const vt = doc.startViewTransition(() => {
      flushSync(apply);
    });
    if (shiftFocus && vt?.finished) {
      vt.finished.finally(() => routeFocusToMain());
    }
  } catch {
    apply();
    if (shiftFocus) routeFocusToMain();
  }
}

export function useRoute() {
  const [state, setState] = useState<{ route: Route; params: HashParams; unknownRoute: string | null }>(() =>
    readRouteAndParams()
  );
  const mountedRef = useRef(false);

  useEffect(() => {
    const title = state.unknownRoute
      ? "Page Not Found | FLYTX"
      : ROUTE_TITLES[state.route] ?? "FLYTX | Height Is Optional. Flight Is Trained.";
    document.title = title;
  }, [state.route, state.unknownRoute]);

  useEffect(() => {
    mountedRef.current = true;
    const scrollToHashSection = (instant: boolean) => {
      const rawHash = window.location.hash;
      if (!rawHash || rawHash.startsWith("#/")) return;
      const anchor = rawHash.slice(1).split("?")[0]?.toLowerCase() ?? "";
      if (!SECTION_ANCHORS.has(anchor)) return;
      const jump = () => {
        const target = document.getElementById(anchor);
        if (target) {
          target.scrollIntoView({
            behavior: instant || prefersReducedMotion() ? "instant" : "smooth",
            block: "start",
          });
        }
      };
      if (instant) {
        jump();
      } else {
        window.requestAnimationFrame(jump);
      }
    };
    let userInteracted = false;
    const markUserInteracted = () => {
      userInteracted = true;
    };
    window.addEventListener("wheel", markUserInteracted, { passive: true, once: true });
    window.addEventListener("touchstart", markUserInteracted, { passive: true, once: true });
    window.addEventListener("keydown", markUserInteracted, { passive: true, once: true });

    scrollToHashSection(true);
    const initialTimer = window.setTimeout(() => {
      if (!userInteracted) scrollToHashSection(true);
    }, 120);
    const onHash = () => {
      transitionViewUpdate(() => setState(readRouteAndParams()), mountedRef.current);
      scrollToHashSection(false);
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener("wheel", markUserInteracted);
      window.removeEventListener("touchstart", markUserInteracted);
      window.removeEventListener("keydown", markUserInteracted);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const go = useCallback((next: Route, query?: string) => {
    const hash = next === "home" && !query ? "#/" : `#/${next}${query ? `?${query}` : ""}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      transitionViewUpdate(() => setState(readRouteAndParams()), true);
    }
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "instant" : "smooth" });
  }, []);

  return { route: state.route, params: state.params, unknownRoute: state.unknownRoute, go };
}
