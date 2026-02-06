import { useSyncExternalStore } from "react";

type Breakpoint = "desktop" | "laptop" | "tablet";

function getBreakpoint(): Breakpoint {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w >= 1280) return "desktop";
  if (w >= 1024) return "laptop";
  return "tablet";
}

let currentBreakpoint = getBreakpoint();

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    const next = getBreakpoint();
    if (next !== currentBreakpoint) {
      currentBreakpoint = next;
      callback();
    }
  };
  window.addEventListener("resize", handler);
  return () => window.removeEventListener("resize", handler);
}

function getSnapshot() {
  return currentBreakpoint;
}

export function useBreakpoint(): Breakpoint {
  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => "desktop" as Breakpoint,
  );
}
