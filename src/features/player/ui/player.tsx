import { lazy, Suspense } from "react";

import { TopLineLoader } from "@/shared/ui/loader";

import { PlayerFrame } from "./player-frame";
import type { PlayerProps } from "./player-runtime";

const PlayerRuntime = lazy(async () => ({
  default: (await import("./player-runtime")).PlayerRuntime,
}));

export function Player(props: PlayerProps) {
  return (
    <Suspense
      fallback={
        <PlayerFrame quiz={props.quiz} onExit={props.onExit}>
          <TopLineLoader />
        </PlayerFrame>
      }
    >
      <PlayerRuntime {...props} />
    </Suspense>
  );
}
