import { Square, Volume2 } from "lucide-react";

import { Button } from "@/shared/ui/button";

import { useSpeech } from "./use-speech";

interface ReadAloudButtonProps {
  /**
   * Plain text to be spoken. Strip Markdown/HTML before passing it in (e.g. via
   * `renderMarkdownFieldText`) — the engine would otherwise read the markup.
   */
  text: string;
  voice: SpeechSynthesisVoice | null | undefined;
  label?: string;
  className?: string;
}

export function ReadAloudButton({
  text,
  voice,
  label = "Read aloud",
  className,
}: ReadAloudButtonProps) {
  const { supported, speaking, speak, stop } = useSpeech();

  if (!supported || !voice) return null;

  const actionLabel = speaking ? "Stop reading" : label;

  return (
    <Button
      type="button"
      variant="icon"
      size="icon-xs"
      aria-label={actionLabel}
      title={actionLabel}
      onClick={() => (speaking ? stop() : speak(text, { voice }))}
      className={className}
    >
      {speaking ? <Square size="16" aria-hidden /> : <Volume2 size="16" aria-hidden />}
    </Button>
  );
}
