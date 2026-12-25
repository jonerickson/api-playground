import { useSyncExternalStore } from "react";

const query = () => window.matchMedia("(prefers-reduced-motion: reduce)");

function subscribe(callback: () => void) {
  const media = query();
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export const useReducedMotion = () =>
  useSyncExternalStore(
    subscribe,
    () => query().matches,
    () => false,
  );
