import { getVoicePreference, setVoicePreference } from "@/shared/lib/storage";

const VOICE_PREFERENCE_EVENT = "quizbun:voice-preference";

function isSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

// `getVoices()` returns a fresh array on every call; handing that straight to
// `useSyncExternalStore` would loop forever (a new reference each read). So we
// cache the list and only swap the reference when its contents actually change.
// `NO_VOICES` is a stable empty reference for the unsupported/not-yet-loaded state.
const NO_VOICES: SpeechSynthesisVoice[] = [];
let cachedVoices: SpeechSynthesisVoice[] = NO_VOICES;

function voicesEqual(a: SpeechSynthesisVoice[], b: SpeechSynthesisVoice[]): boolean {
  return a.length === b.length && a.every((voice, index) => voice.voiceURI === b[index]?.voiceURI);
}

function refreshVoices(): void {
  if (!isSupported()) return;
  const next = window.speechSynthesis.getVoices();
  if (!voicesEqual(next, cachedVoices)) {
    cachedVoices = next.length === 0 ? NO_VOICES : next;
  }
}

export function getVoicesSnapshot(): SpeechSynthesisVoice[] {
  return cachedVoices;
}

export function getServerVoicesSnapshot(): SpeechSynthesisVoice[] {
  return NO_VOICES;
}

export function getSelectedVoiceUriSnapshot(): string | null {
  return getVoicePreference();
}

export function getServerSelectedVoiceUriSnapshot(): string | null {
  return null;
}

export function setSelectedVoiceUri(voiceUri: string | null): void {
  setVoicePreference(voiceUri);
  // Notify this document's subscribers (e.g. the player's read-aloud button);
  // the `storage` event covers other tabs, this covers the current one.
  window.dispatchEvent(new Event(VOICE_PREFERENCE_EVENT));
}

export function subscribe(onStoreChange: () => void): () => void {
  if (!isSupported()) return () => {};

  const onVoicesChanged = () => {
    refreshVoices();
    onStoreChange();
  };

  // Prime the cache once: some engines populate voices synchronously and never
  // fire `voiceschanged`, so the event alone can't be relied on.
  refreshVoices();

  window.speechSynthesis.addEventListener("voiceschanged", onVoicesChanged);
  window.addEventListener(VOICE_PREFERENCE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);

  return () => {
    window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged);
    window.removeEventListener(VOICE_PREFERENCE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}
