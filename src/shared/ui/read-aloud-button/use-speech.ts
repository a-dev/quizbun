import { useEffect, useRef, useState } from "react";

import { useClientValue } from "@/shared/lib/hydration";

interface SpeakOptions {
  /**
   * The voice to speak with. Setting it explicitly is what keeps the engine from
   * falling back to a basic default — a bare `lang` lets it pick any matching
   * voice. The voice's own `lang` is applied to the utterance to match.
   */
  voice?: SpeechSynthesisVoice;
}

interface UseSpeech {
  supported: boolean;
  speaking: boolean;
  speak: (text: string, options?: SpeakOptions) => void;
  stop: () => void;
}

// Chrome silently stops synthesis after ~15s of speech; a periodic pause/resume
// keeps its queue alive. Harmless elsewhere — once a shorter utterance finishes,
// `speaking` is false and the guard inside the interval tears it down. See
// https://issues.chromium.org/issues/40416335 (crbug.com/679437).
const KEEP_ALIVE_MS = 10_000;

export function useSpeech(): UseSpeech {
  const supported = useClientValue(() => "speechSynthesis" in window, false);
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const reset = () => {
    clearInterval(keepAliveRef.current);
    keepAliveRef.current = undefined;
    utteranceRef.current = null;
    setSpeaking(false);
  };

  const stop = () => {
    reset();
    // Global: also clears anything another card queued. `cancel()` does not fire
    // `end`/`error` reliably across browsers, so `reset()` updates state itself.
    window.speechSynthesis.cancel();
  };

  const speak = (text: string, options?: SpeakOptions) => {
    if (text.trim() === "") return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    if (options?.voice) {
      utterance.voice = options.voice;
      utterance.lang = options.voice.lang;
    }

    const finish = () => {
      if (utteranceRef.current === utterance) reset();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    utteranceRef.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);

    keepAliveRef.current = setInterval(() => {
      if (!window.speechSynthesis.speaking) {
        clearInterval(keepAliveRef.current);
        keepAliveRef.current = undefined;
        return;
      }
      window.speechSynthesis.pause();
      window.speechSynthesis.resume();
    }, KEEP_ALIVE_MS);
  };

  useEffect(() => {
    return () => {
      clearInterval(keepAliveRef.current);
      if (utteranceRef.current) window.speechSynthesis.cancel();
    };
  }, []);

  return { supported, speaking, speak, stop };
}
