import { useSyncExternalStore } from "react";

import {
  getSelectedVoiceUriSnapshot,
  getServerSelectedVoiceUriSnapshot,
  getServerVoicesSnapshot,
  getVoicesSnapshot,
  setSelectedVoiceUri,
  subscribe,
} from "./voice-store";

export function useSpeechVoices(): SpeechSynthesisVoice[] {
  return useSyncExternalStore(subscribe, getVoicesSnapshot, getServerVoicesSnapshot);
}

function useSelectedVoiceUri(): string | null {
  return useSyncExternalStore(
    subscribe,
    getSelectedVoiceUriSnapshot,
    getServerSelectedVoiceUriSnapshot,
  );
}

export function useSelectedVoice(): SpeechSynthesisVoice | null {
  const voices = useSpeechVoices();
  const selectedVoiceUri = useSelectedVoiceUri();
  if (selectedVoiceUri === null) return null;
  return voices.find((voice) => voice.voiceURI === selectedVoiceUri) ?? null;
}

interface VoicePreference {
  voices: SpeechSynthesisVoice[];
  selectedVoiceUri: string | null;
  selectVoice: (voiceUri: string | null) => void;
}

export function useVoicePreference(): VoicePreference {
  const voices = useSpeechVoices();
  const selectedVoiceUri = useSelectedVoiceUri();
  const selectVoice = (voiceUri: string | null) => setSelectedVoiceUri(voiceUri);
  return { voices, selectedVoiceUri, selectVoice };
}
