import { readLocalStorage, writeLocalStorage } from "@/shared/lib/storage";

export type DurabilityDismissal = "nothing-stored" | "data-stored";

const DURABILITY_NOTICE_DISMISSED_KEY = "quizbun.durability-notice-dismissed";

const DISMISSALS: readonly DurabilityDismissal[] = ["nothing-stored", "data-stored"];

function isDurabilityDismissal(value: string): value is DurabilityDismissal {
  return (DISMISSALS as readonly string[]).includes(value);
}

export function getDurabilityDismissal(): DurabilityDismissal | null {
  const raw = readLocalStorage(DURABILITY_NOTICE_DISMISSED_KEY);

  return raw !== null && isDurabilityDismissal(raw) ? raw : null;
}

export function setDurabilityDismissal(dismissal: DurabilityDismissal): void {
  writeLocalStorage(DURABILITY_NOTICE_DISMISSED_KEY, dismissal);
}

export function isDurabilityNoticeDismissed(
  dismissal: DurabilityDismissal | null,
  hasData: boolean,
): boolean {
  if (dismissal === null) return false;

  return dismissal === "data-stored" || !hasData;
}
