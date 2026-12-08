import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => {};

/**
 * `readClientValue` must return an `Object.is`-equal value on every call or
 * React re-renders forever. A boolean or a string is safe; a fresh object or
 * array is not.
 */
export function useClientValue<T>(readClientValue: () => T, serverValue: T): T {
  return useSyncExternalStore(subscribeToNothing, readClientValue, () => serverValue);
}
