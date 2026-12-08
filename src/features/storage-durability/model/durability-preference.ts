export type DurabilityDismissal = "nothing-stored" | "data-stored";

const DURABILITY_NOTICE_DISMISSED_KEY = "quizbun.durability-notice-dismissed";

const DISMISSALS: readonly DurabilityDismissal[] = ["nothing-stored", "data-stored"];

function isDurabilityDismissal(value: string): value is DurabilityDismissal {
  return (DISMISSALS as readonly string[]).includes(value);
}

export function getDurabilityDismissal(): DurabilityDismissal | null {
  try {
    const raw = localStorage.getItem(DURABILITY_NOTICE_DISMISSED_KEY);

    return raw !== null && isDurabilityDismissal(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function setDurabilityDismissal(dismissal: DurabilityDismissal): void {
  try {
    localStorage.setItem(DURABILITY_NOTICE_DISMISSED_KEY, dismissal);
  } catch {}
}

export function isDurabilityNoticeDismissed(
  dismissal: DurabilityDismissal | null,
  hasData: boolean,
): boolean {
  if (dismissal === null) return false;

  return dismissal === "data-stored" || !hasData;
}
