import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { flushSync } from "react-dom";

import { messageFromError } from "@/shared/lib/errors";
import { computeContentHash } from "@/shared/lib/quiz";
import type { Question, Quiz } from "@/shared/lib/quiz";
import { questionAnchorId } from "@/shared/lib/routing";
import type { PlayerUrlState } from "@/shared/lib/routing";
import {
  DEFAULT_PAGE_SIZE,
  getPageSize,
  getRun,
  resetRun,
  saveAnswer,
  setPageSize as persistPageSize,
} from "@/shared/lib/storage";
import type { PageSize, RunSource, SubmittedAnswer } from "@/shared/lib/storage";

import { createOptionOrderByQuestionId } from "./option-order";
import type { OptionOrderByQuestionId } from "./option-order";
import {
  chunkIntoPages,
  countSubmitted,
  firstQuestionIdOnPage,
  firstUnsubmittedPageIndex,
  isRunComplete,
  pageIndexAfterResize,
  pageIndexForQuestionId,
} from "./run-engine";
import type { Answers, PlayerPage } from "./run-engine";

export type View = "questions" | "summary";

export interface UsePlayerParams {
  quiz: Quiz;
  source: RunSource;
  urlView: View;
  urlQuestionId: string | undefined;
  onUrlStateChange?: (state: PlayerUrlState, pageSize?: PageSize) => void;
}

export interface PlayerModel {
  status: "loading" | "load-error" | "ready";
  view: View;
  error: string | undefined;
  answers: Answers;
  pages: PlayerPage[];
  currentPage: PlayerPage | undefined;
  pageSize: PageSize;
  submitted: number;
  complete: boolean;
  optionOrderByQuestionId: OptionOrderByQuestionId;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onSubmit: (question: Question, answer: SubmittedAnswer, isCorrect: boolean) => void;
  changePageSize: (next: PageSize) => void;
  goToPage: (pageNumber: number) => void;
  showSummary: () => void;
  reviewQuestion: (questionId: string) => void;
  retake: () => void;
}

export function usePlayer({
  quiz,
  source,
  urlView,
  urlQuestionId,
  onUrlStateChange,
}: UsePlayerParams): PlayerModel {
  const [answers, setAnswers] = useState<Answers | undefined>(undefined);
  const [pageSize, setPageSize] = useState<PageSize>(DEFAULT_PAGE_SIZE);
  const [pageIndex, setPageIndex] = useState(0);
  const [activeQuestionId, setActiveQuestionId] = useState<string | undefined>(undefined);
  const [view, setView] = useState<View>("questions");
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [actionError, setActionError] = useState<string | undefined>(undefined);
  const [optionOrderByQuestionId, setOptionOrderByQuestionId] = useState<OptionOrderByQuestionId>(
    {},
  );
  const [entryUrl] = useState(() => ({ view: urlView, questionId: urlQuestionId }));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const optionOrderSessionRef = useRef<{ quiz: Quiz; source: RunSource } | undefined>(undefined);

  // Keep the latest emitter without making every handler depend on its
  // identity. The ref updates in a layout effect, not during render (React
  // Compiler rejects render-time ref writes); layout effects run before the
  // effects and handlers that read it.
  const emitRef = useRef(onUrlStateChange);
  useLayoutEffect(() => {
    emitRef.current = onUrlStateChange;
  });
  // `useCallback` stays on the two emitters: they are effect dependencies, and
  // the exhaustive-deps lint cannot see React Compiler's memoization.
  const emitRunAnchor = useCallback((questionId: string | undefined, activePageSize: PageSize) => {
    if (questionId !== undefined) {
      emitRef.current?.({ mode: "run", questionId }, activePageSize);
    }
  }, []);
  const emitSummary = useCallback(() => emitRef.current?.({ mode: "summary" }), []);

  /**
   * Commits one navigation and then puts the Learner where it landed (T7.1).
   *
   * Focus moves to the page heading: the player mounts from a primary action
   * whose button unmounts with the detail surface, so focus would otherwise
   * drop to `<body>`. When the URL anchors a Question, the viewport moves to
   * it — a fragment can name a Question that only exists once its page has
   * rendered, so the browser's one-shot fragment scroll during document load
   * cannot be relied on.
   *
   * `flushSync` lets both run from the caller instead of an effect: the
   * heading has to carry its new text before focus reaches it, and the new page
   * has to be in the DOM before `getElementById` can find the Question.
   */
  function commitNavigation(update: () => void, anchorQuestionId?: string) {
    flushSync(update);
    headingRef.current?.focus();

    if (anchorQuestionId === undefined) return;

    const anchorId = questionAnchorId(anchorQuestionId);

    if (window.location.hash !== `#${anchorId}`) return;

    document.getElementById(anchorId)?.scrollIntoView();
  }

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const initialPageSize = getPageSize();
        const run = await getRun(source, quiz.id);
        const loaded = run?.answers ?? {};

        if (cancelled) return;

        const pages = chunkIntoPages(quiz, loaded, initialPageSize);

        setPageSize(initialPageSize);
        setAnswers(loaded);
        if (
          optionOrderSessionRef.current?.quiz !== quiz ||
          optionOrderSessionRef.current.source !== source
        ) {
          optionOrderSessionRef.current = { quiz, source };
          setOptionOrderByQuestionId(createOptionOrderByQuestionId(quiz));
        }

        const entersOnQuestion = entryUrl.view === "questions" && entryUrl.questionId !== undefined;

        if (isRunComplete(quiz, loaded) && !entersOnQuestion) {
          commitNavigation(() => {
            setView("summary");
            emitSummary();
          });

          return;
        }

        const urlPageIndex =
          entryUrl.questionId === undefined
            ? undefined
            : pageIndexForQuestionId(pages, entryUrl.questionId);
        const nextPageIndex = urlPageIndex ?? firstUnsubmittedPageIndex(pages);
        const anchor = entryUrl.questionId ?? firstQuestionIdOnPage(pages[nextPageIndex]!);

        commitNavigation(() => {
          setView("questions");
          setPageIndex(nextPageIndex);
          setActiveQuestionId(anchor);
          emitRunAnchor(anchor, initialPageSize);
        }, anchor);
      } catch (error) {
        if (!cancelled) setLoadError(messageFromError(error));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [quiz, source, entryUrl, emitRunAnchor, emitSummary]);

  const isLoaded = answers !== undefined;

  const pages = answers === undefined ? [] : chunkIntoPages(quiz, answers, pageSize);
  const currentPage = pages[Math.min(pageIndex, pages.length - 1)];

  const onSubmit = (question: Question, answer: SubmittedAnswer, isCorrect: boolean) => {
    void (async () => {
      setActionError(undefined);
      try {
        const contentHash = await computeContentHash(question);
        const progress = { contentHash, submittedAnswer: answer, isCorrect };
        await saveAnswer(source, quiz, question.id, progress);

        // Replace only the submitted entry. The saved Run comes back from
        // IndexedDB as fresh copies; taking it whole would give every answered
        // QuestionCard a new `progress` and drop its compiled cache.
        setAnswers((current) => ({ ...current, [question.id]: progress }));
      } catch (error) {
        setActionError(messageFromError(error));
      }
    })();
  };

  function changePageSize(next: PageSize) {
    if (answers === undefined || currentPage === undefined) return;

    const anchorQuestionId = activeQuestionId ?? firstQuestionIdOnPage(currentPage);
    const nextPages = chunkIntoPages(quiz, answers, next);
    const nextPageIndex =
      anchorQuestionId === ""
        ? pageIndexAfterResize(currentPage.index, pageSize, next)
        : pageIndexForQuestionId(nextPages, anchorQuestionId);
    const nextAnchor = anchorQuestionId === "" ? undefined : anchorQuestionId;

    persistPageSize(next);

    const applyResize = () => {
      setPageIndex(nextPageIndex);
      setActiveQuestionId(nextAnchor);
      setPageSize(next);
      emitRunAnchor(nextAnchor, next);
    };

    if (nextPageIndex === pageIndex) {
      applyResize();

      return;
    }

    commitNavigation(applyResize, nextAnchor);
  }

  function goToPage(pageNumber: number) {
    const nextPage = pages[pageNumber - 1];
    const anchor = nextPage === undefined ? undefined : firstQuestionIdOnPage(nextPage);

    commitNavigation(() => {
      setPageIndex(pageNumber - 1);

      if (anchor !== undefined) {
        setActiveQuestionId(anchor);
        emitRunAnchor(anchor, pageSize);
      }
    }, anchor);
  }

  function showSummary() {
    commitNavigation(() => {
      setView("summary");
      emitSummary();
    });
  }

  function reviewQuestion(questionId: string) {
    const page = pages.find(({ questions }) =>
      questions.some(({ question }) => question.id === questionId),
    );

    commitNavigation(() => {
      setPageIndex(page?.index ?? 0);
      setActiveQuestionId(questionId);
      setView("questions");
      emitRunAnchor(questionId, pageSize);
    }, questionId);
  }

  function retake() {
    void (async () => {
      setActionError(undefined);
      try {
        await resetRun(source, quiz.id);
        const anchor = quiz.questions[0]?.id;

        commitNavigation(() => {
          setAnswers({});
          setPageIndex(0);
          setActiveQuestionId(anchor);
          setView("questions");
          emitRunAnchor(anchor, pageSize);
        }, anchor);
      } catch (error) {
        setActionError(messageFromError(error));
      }
    })();
  }

  const status = resolveStatus(isLoaded, loadError);

  return {
    status,
    view,
    error: loadError ?? actionError,
    answers: answers ?? {},
    pages,
    currentPage,
    pageSize,
    submitted: answers === undefined ? 0 : countSubmitted(quiz, answers),
    complete: answers === undefined ? false : isRunComplete(quiz, answers),
    optionOrderByQuestionId,
    headingRef,
    onSubmit,
    changePageSize,
    goToPage,
    showSummary,
    reviewQuestion,
    retake,
  };
}

function resolveStatus(isLoaded: boolean, loadError: string | undefined): PlayerModel["status"] {
  if (isLoaded) return "ready";
  if (loadError !== undefined) return "load-error";

  return "loading";
}
