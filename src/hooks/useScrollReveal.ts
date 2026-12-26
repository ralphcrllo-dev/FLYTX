import { useEffect } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function revealAll(nodes: Iterable<Element>) {
  for (const el of nodes) {
    el.classList.add("is-visible");
  }
}

function getVisibleThresholdY(): number {
  const vh = window.innerHeight || document.documentElement.clientHeight;
  return vh * 0.96;
}

function revealVisibleBatch(
  candidates: Iterable<Element>,
  observer?: IntersectionObserver,
  remaining?: Set<Element>
): Element[] {
  const thresholdY = getVisibleThresholdY();
  const rects: Array<{ el: Element; top: number; width: number; height: number }> = [];

  for (const el of candidates) {
    if (el.classList.contains("is-visible")) {
      observer?.unobserve(el);
      remaining?.delete(el);
      continue;
    }
    const rect = el.getBoundingClientRect();
    rects.push({ el, top: rect.top, width: rect.width, height: rect.height });
  }

  const hidden: Element[] = [];
  for (const item of rects) {
    const inOrAbove = (item.width > 0 || item.height > 0) && item.top <= thresholdY;
    if (inOrAbove) {
      item.el.classList.add("is-visible");
      observer?.unobserve(item.el);
      remaining?.delete(item.el);
    } else {
      hidden.push(item.el);
    }
  }
  return hidden;
}

function collectRevealTargets(root: ParentNode): Element[] {
  const list: Element[] = [];
  if (root instanceof Element && root.hasAttribute("data-reveal")) {
    list.push(root);
  }
  const nested = root.querySelectorAll("[data-reveal]");
  for (let i = 0; i < nested.length; i += 1) {
    const node = nested[i];
    if (node) list.push(node);
  }
  return list;
}

export function useScrollReveal(routeKey: string) {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const root = document.documentElement;
    const targets = Array.from(document.querySelectorAll("[data-reveal]"));
    const mediaQuery = window.matchMedia?.(REDUCED_MOTION_QUERY) ?? null;

    if (mediaQuery?.matches === true) {
      root.classList.remove("has-reveal-js");
      revealAll(targets);
      return;
    }

    root.classList.add("has-reveal-js");

    if (typeof IntersectionObserver === "undefined") {
      revealAll(targets);
      return;
    }

    const remaining = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
            remaining.delete(entry.target);
          }
        }
      },
      {
        threshold: 0.01,
        rootMargin: "0px 0px 80px 0px",
      }
    );

    const rawHash = window.location.hash;
    const anchor =
      rawHash && !rawHash.startsWith("#/")
        ? (rawHash.slice(1).split("?")[0]?.toLowerCase() ?? "")
        : "";
    if (anchor) {
      const anchorEl = document.getElementById(anchor);
      if (anchorEl) {
        anchorEl.scrollIntoView({ behavior: "instant", block: "start" });
        if (anchorEl.hasAttribute("data-reveal")) {
          anchorEl.classList.add("is-visible");
        }
        revealAll(anchorEl.querySelectorAll("[data-reveal]"));
      }
    }

    const hiddenInitial = revealVisibleBatch(targets, observer, remaining);
    for (const el of hiddenInitial) {
      remaining.add(el);
      observer.observe(el);
    }

    let scrollRafId = 0;
    const sweepRemaining = () => {
      scrollRafId = 0;
      if (remaining.size === 0) {
        window.removeEventListener("scroll", onScrollFallback);
        return;
      }
      revealVisibleBatch(Array.from(remaining), observer, remaining);
      if (remaining.size === 0) {
        window.removeEventListener("scroll", onScrollFallback);
      }
    };
    const onScrollFallback = () => {
      if (scrollRafId !== 0 || remaining.size === 0) return;
      scrollRafId = window.requestAnimationFrame(sweepRemaining);
    };
    if (remaining.size > 0) {
      window.addEventListener("scroll", onScrollFallback, { passive: true });
    }
    const settleRafId = window.requestAnimationFrame(() => {
      if (remaining.size > 0) sweepRemaining();
    });
    const settleTimer = window.setTimeout(() => {
      if (remaining.size > 0) sweepRemaining();
    }, 180);

    let mutationObserver: MutationObserver | null = null;
    const observeRoot = document.getElementById("main-content") ?? document.body;
    if (typeof MutationObserver !== "undefined" && observeRoot) {
      mutationObserver = new MutationObserver((mutations) => {
        if (mediaQuery?.matches === true) {
          for (const mutation of mutations) {
            for (const added of Array.from(mutation.addedNodes)) {
              if (added instanceof Element || added instanceof DocumentFragment) {
                revealAll(collectRevealTargets(added));
              }
            }
          }
          return;
        }

        const newlyAdded = new Set<Element>();
        for (const mutation of mutations) {
          for (const added of Array.from(mutation.addedNodes)) {
            if (added instanceof Element || added instanceof DocumentFragment) {
              for (const match of collectRevealTargets(added)) {
                if (!remaining.has(match) && !match.classList.contains("is-visible")) {
                  newlyAdded.add(match);
                }
              }
            }
          }
        }
        if (newlyAdded.size === 0) return;

        const hiddenNew = revealVisibleBatch(newlyAdded, observer, remaining);
        for (const el of hiddenNew) {
          remaining.add(el);
          observer.observe(el);
        }
      });
      mutationObserver.observe(observeRoot, { childList: true, subtree: true });
    }

    const onReducedMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        root.classList.remove("has-reveal-js");
        revealAll(remaining);
        remaining.clear();
        observer.disconnect();
      }
    };

    let hashRafId = 0;
    const onHashJump = () => {
      if (hashRafId !== 0) {
        window.cancelAnimationFrame(hashRafId);
      }
      hashRafId = window.requestAnimationFrame(() => {
        hashRafId = 0;
        if (remaining.size === 0) return;
        revealVisibleBatch(Array.from(remaining), observer, remaining);
      });
    };

    mediaQuery?.addEventListener?.("change", onReducedMotionChange);
    window.addEventListener("hashchange", onHashJump);

    return () => {
      window.cancelAnimationFrame(settleRafId);
      window.clearTimeout(settleTimer);
      if (scrollRafId !== 0) {
        window.cancelAnimationFrame(scrollRafId);
      }
      if (hashRafId !== 0) {
        window.cancelAnimationFrame(hashRafId);
      }
      window.removeEventListener("scroll", onScrollFallback);
      mutationObserver?.disconnect();
      observer.disconnect();
      mediaQuery?.removeEventListener?.("change", onReducedMotionChange);
      window.removeEventListener("hashchange", onHashJump);
    };
  }, [routeKey]);
}

export function useHeaderScrollSync() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const root = document.documentElement;
    const supportsScrollTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll()");
    const mediaQuery = window.matchMedia?.(REDUCED_MOTION_QUERY) ?? null;

    let cachedHeader: Element | null = document.querySelector(".site-header");
    let cachedMaxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
    let needsMeasure = true;
    let rafId = 0;

    const sync = () => {
      rafId = 0;
      if (needsMeasure) {
        needsMeasure = false;
        cachedMaxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      }
      if (!cachedHeader || !cachedHeader.isConnected) {
        cachedHeader = document.querySelector(".site-header");
      }
      if (cachedHeader) {
        cachedHeader.classList.toggle("is-scrolled", window.scrollY > 24);
      }

      if (!supportsScrollTimeline) {
        if (mediaQuery?.matches === true) {
          root.style.setProperty("--scroll-progress", "0");
        } else {
          const progress =
            cachedMaxScroll > 0
              ? Math.min(1, Math.max(0, window.scrollY / cachedMaxScroll))
              : 0;
          root.style.setProperty("--scroll-progress", progress.toFixed(4));
        }
      }
    };

    const scheduleSync = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(sync);
    };

    const handleResize = () => {
      needsMeasure = true;
      scheduleSync();
    };

    sync();

    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    if (!supportsScrollTimeline) {
      window.addEventListener("load", handleResize, { passive: true });
      document.addEventListener("toggle", handleResize, true);
    }
    mediaQuery?.addEventListener?.("change", scheduleSync);

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", handleResize);
      if (!supportsScrollTimeline) {
        window.removeEventListener("load", handleResize);
        document.removeEventListener("toggle", handleResize, true);
      }
      mediaQuery?.removeEventListener?.("change", scheduleSync);
    };
  }, []);
}
