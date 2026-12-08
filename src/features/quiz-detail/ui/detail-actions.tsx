import type { RunStatus } from "@/shared/lib/storage";
import { Button, LinkAsButton } from "@/shared/ui/button";

import { shouldEnterInPlace } from "../lib/in-place-navigation";
import type { PlayerView } from "../model/player-route";

import styles from "./detail-actions.module.css";

interface DetailActionsFallbackProps {
  startHref: string;
  onStart: () => void;
}

export function DetailActionsFallback({ startHref, onStart }: DetailActionsFallbackProps) {
  return (
    <div className={styles.root}>
      <LinkAsButton
        size="l"
        variant="primary"
        href={startHref}
        rel="nofollow"
        onClick={(event) => {
          if (!shouldEnterInPlace(event)) return;

          event.preventDefault();
          onStart();
        }}
      >
        Start
      </LinkAsButton>
    </div>
  );
}

interface DetailActionsProps {
  runStatus: RunStatus;
  onPlay: (view: PlayerView) => void;
  onRetake: () => void;
  onResetRequest: () => void;
}

export function DetailActions({ runStatus, onPlay, onRetake, onResetRequest }: DetailActionsProps) {
  if (runStatus.kind === "none") {
    return (
      <div className={styles.root}>
        <Button size="l" variant="primary" onClick={() => onPlay("questions")}>
          Start
        </Button>
      </div>
    );
  }

  const finished = runStatus.kind === "finished";

  return (
    <div className={styles.root}>
      <Button size="m" variant="primary" onClick={() => onPlay(finished ? "summary" : "questions")}>
        {finished ? "See summary" : "Continue"}
      </Button>
      {finished && (
        <Button size="m" variant="secondary" onClick={onRetake}>
          Retake
        </Button>
      )}
      <Button size="m" variant="destructive" onClick={onResetRequest}>
        Reset progress
      </Button>
    </div>
  );
}
