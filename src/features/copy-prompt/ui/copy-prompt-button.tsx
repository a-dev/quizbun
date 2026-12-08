import { useRef, useState } from "react";

import { Button } from "@/shared/ui/button";

import styles from "./copy-prompt-button.module.css";

type CopyState = "idle" | "copied" | "failed";

const CONFIRMATION_MS = 3000;

const DEFAULT_FAILURE_HINT = "select the prompt text below and copy it manually";

type Props = {
  promptText: string;
  failureHint?: string;
};

export function CopyPromptButton({ promptText, failureHint = DEFAULT_FAILURE_HINT }: Props) {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const copyPrompt = async () => {
    clearTimeout(resetTimerRef.current);

    try {
      await navigator.clipboard.writeText(promptText);
      setCopyState("copied");
      resetTimerRef.current = setTimeout(() => setCopyState("idle"), CONFIRMATION_MS);
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <div className={styles.root}>
      <Button size="l" onClick={copyPrompt}>
        Copy prompt
      </Button>{" "}
      <output className={styles.status}>
        {copyState === "copied" && "Copied to clipboard"}
        {copyState === "failed" && `Copying failed — ${failureHint}`}
      </output>
    </div>
  );
}
