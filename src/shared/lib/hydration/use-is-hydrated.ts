import { useClientValue } from "./use-client-value";

export function useIsHydrated(): boolean {
  return useClientValue(() => true, false);
}
