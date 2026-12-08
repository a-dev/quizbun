import { readLocalStorage, writeLocalStorage } from "./local-storage";

export const PAGE_SIZES = [1, 3, 5, 10] as const;

export type PageSize = (typeof PAGE_SIZES)[number];

export const DEFAULT_PAGE_SIZE: PageSize = 5;

const PAGE_SIZE_KEY = "quizbun.page-size";
const pageSizeListeners = new Set<() => void>();

function isPageSize(value: number): value is PageSize {
  return (PAGE_SIZES as readonly number[]).includes(value);
}

export function getPageSize(): PageSize {
  const raw = readLocalStorage(PAGE_SIZE_KEY);
  if (raw === null) return DEFAULT_PAGE_SIZE;

  const parsed = Number(raw);

  return isPageSize(parsed) ? parsed : DEFAULT_PAGE_SIZE;
}

export function setPageSize(pageSize: PageSize): void {
  writeLocalStorage(PAGE_SIZE_KEY, String(pageSize));

  for (const listener of pageSizeListeners) listener();
}

export function subscribePageSize(listener: () => void): () => void {
  pageSizeListeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key === PAGE_SIZE_KEY) listener();
  };
  globalThis.addEventListener?.("storage", onStorage);

  return () => {
    pageSizeListeners.delete(listener);
    globalThis.removeEventListener?.("storage", onStorage);
  };
}

const VOICE_URI_KEY = "quizbun.voice-uri";

export function getVoicePreference(): string | null {
  return readLocalStorage(VOICE_URI_KEY);
}

export function setVoicePreference(voiceUri: string | null): void {
  writeLocalStorage(VOICE_URI_KEY, voiceUri);
}
