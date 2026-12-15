import * as React from "react";

const never = () => () => {};

/** False on the server and while hydrating, then true. */
export function useMounted() {
  return React.useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
