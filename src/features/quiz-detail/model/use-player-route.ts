import { useSyncExternalStore } from "react";

import type { Quiz } from "@/shared/lib/quiz";
import { parsePlayerUrlState, questionAnchorId, updatePlayerUrlSearch } from "@/shared/lib/routing";
import type { PlayerUrlState } from "@/shared/lib/routing";
import { DEFAULT_PAGE_SIZE, getPageSize, subscribePageSize } from "@/shared/lib/storage";
import type { PageSize } from "@/shared/lib/storage";

import { questionLinkNeedsAnchor } from "../lib/question-link";
import { surfaceFromState } from "./player-route";
import type { PlayerView, Surface } from "./player-route";

/**
 * The browser URL is an external store the React tree subscribes to. Back and
 * forward fire `popstate`; our own `pushState`/`replaceState` do not, so those
 * notify listeners explicitly (`emit`). Reading the URL through
 * `useSyncExternalStore` — rather than an effect that mirrors it into state —
 * gives a correct server snapshot: the island server-renders with no location,
 * so SSR resolves to the "detail" surface and client hydration matches.
 */
const listeners = new Set<() => void>();

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  window.addEventListener("popstate", onStoreChange);

  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("popstate", onStoreChange);
  };
}

/** The raw query string — a stable primitive, so React's snapshot check never loops. */
function getSearchSnapshot(): string {
  return window.location.search;
}

function getServerSearchSnapshot(): string {
  return "";
}

function writeHistory(
  method: "push" | "replace",
  state: PlayerUrlState,
  quiz: Quiz,
  pageSize: PageSize,
): void {
  const search = updatePlayerUrlSearch(window.location.search, state);
  const hash =
    state.mode === "run" &&
    state.questionId !== undefined &&
    questionLinkNeedsAnchor(quiz, state.questionId, pageSize)
      ? `#${questionAnchorId(state.questionId)}`
      : "";
  const url = `${window.location.pathname}${search}${hash}`;

  if (method === "push") {
    window.history.pushState(window.history.state, "", url);
  } else {
    window.history.replaceState(window.history.state, "", url);
  }

  for (const onStoreChange of listeners) onStoreChange();
}

export interface PlayerRoute {
  state: PlayerUrlState;
  surface: Surface;
  enter: (view: PlayerView, questionId?: string) => void;
  startHref: string;
  questionHref: (questionId: string) => string;
  exit: () => void;
  replace: (state: PlayerUrlState, pageSize?: PageSize) => void;
}

export function usePlayerRoute(quiz: Quiz): PlayerRoute {
  const search = useSyncExternalStore(subscribe, getSearchSnapshot, getServerSearchSnapshot);
  const pageSize = useSyncExternalStore(subscribePageSize, getPageSize, () => DEFAULT_PAGE_SIZE);

  const questionIds = quiz.questions.map((question) => question.id);
  const state = parsePlayerUrlState(search, questionIds);

  const enter = (view: PlayerView, questionId?: string) => {
    writeHistory(
      "push",
      {
        mode: view === "summary" ? "summary" : "run",
        ...(view === "questions" && questionId !== undefined && { questionId }),
      },
      quiz,
      pageSize,
    );
  };

  const startHref = updatePlayerUrlSearch(search, { mode: "run" });

  const questionHref = (questionId: string) => {
    const href = updatePlayerUrlSearch(search, { mode: "run", questionId });

    return questionLinkNeedsAnchor(quiz, questionId, pageSize)
      ? `${href}#${questionAnchorId(questionId)}`
      : href;
  };

  const exit = () => {
    writeHistory("replace", { mode: "detail" }, quiz, pageSize);
  };

  const replace = (next: PlayerUrlState, playerPageSize = pageSize) => {
    writeHistory("replace", next, quiz, playerPageSize);
  };

  return { state, surface: surfaceFromState(state), enter, startHref, questionHref, exit, replace };
}
