import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getNetworkActivity, subscribeNetworkActivity } from "../lib/api";

export interface FlytxLoaderProps {
  mode?: "overlay" | "dock" | "inline";
  label?: string;
  sublabel?: string;
  visible?: boolean;
}

const DOCK_HIDE_DWELL_MS = 280;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mq.matches);
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

export default function FlytxLoader({
  mode = "inline",
  label = "Syncing FLYTX",
  sublabel,
  visible = true,
}: FlytxLoaderProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !visible) return;
    if (prefersReducedMotion) {
      video.pause();
      return;
    }
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Autoplay may be deferred by browser policy; poster remains visible.
      });
    }
  }, [prefersReducedMotion, visible]);

  if (!visible) return null;

  const mediaSize = mode === "overlay" ? 96 : mode === "dock" ? 44 : 56;

  return (
    <div
      className={`flytx-loader flytx-loader--${mode}`}
      data-mode={mode}
      role="presentation"
      style={
        mode === "dock"
          ? { pointerEvents: "none" }
          : undefined
      }
    >
      <div className="flytx-loader__card">
        <div
          className="flytx-loader__media"
          style={{
            position: "relative",
            width: `${mediaSize}px`,
            height: `${mediaSize}px`,
            aspectRatio: "1 / 1",
            overflow: "hidden",
            background: "#000000",
            flexShrink: 0,
          }}
        >
          <video
            ref={videoRef}
            src="/assets/flytx-loading.mp4"
            autoPlay={!prefersReducedMotion}
            muted
            loop
            playsInline
            preload="auto"
            poster="/assets/flytx-mark.png"
            aria-hidden="true"
            className="flytx-loader__video"
            width={mediaSize}
            height={mediaSize}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center",
              transform: "scale(1.18)",
              display: prefersReducedMotion ? "none" : "block",
            }}
          />
          <img
            src="/assets/flytx-mark.png"
            alt=""
            aria-hidden="true"
            className="flytx-loader__static"
            width={96}
            height={96}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center",
              display: prefersReducedMotion ? "block" : undefined,
            }}
          />
        </div>

        <div className="flytx-loader__body">
          <span className="flytx-loader__label">{label}</span>
          {sublabel && <span className="flytx-loader__sublabel">{sublabel}</span>}
          <progress className="flytx-progress" aria-label={label} />
        </div>
      </div>
    </div>
  );
}

export function GlobalFlytxNetworkLoader() {
  const state = useSyncExternalStore(subscribeNetworkActivity, getNetworkActivity, getNetworkActivity);
  const [dockVisible, setDockVisible] = useState(state.activeRequests > 0);
  const [lastLabel, setLastLabel] = useState(state.activeLabel || "Syncing FLYTX");

  useEffect(() => {
    if (state.activeRequests > 0) {
      if (state.activeLabel) setLastLabel(state.activeLabel);
      setDockVisible(true);
      return;
    }

    if (!dockVisible) return;
    const timer = window.setTimeout(() => {
      setDockVisible(false);
    }, DOCK_HIDE_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [state.activeRequests, state.activeLabel, dockVisible]);

  return (
    <FlytxLoader
      mode="dock"
      label={state.activeRequests > 0 ? state.activeLabel || lastLabel : lastLabel}
      visible={dockVisible}
    />
  );
}
