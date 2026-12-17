import * as React from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

/** Whether the person asked their device for less motion. */
export function useReducedMotion() {
  return React.useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => matchMedia(QUERY).matches,
    () => false,
  );
}
