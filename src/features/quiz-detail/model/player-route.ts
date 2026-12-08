import type { PlayerUrlState } from "@/shared/lib/routing";

export type Surface = "detail" | "player";

export type PlayerView = "questions" | "summary";

export function surfaceFromState(state: PlayerUrlState): Surface {
  return state.mode === "detail" ? "detail" : "player";
}

export function playerViewFromState(state: PlayerUrlState): PlayerView {
  return state.mode === "summary" ? "summary" : "questions";
}
