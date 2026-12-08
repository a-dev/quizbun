import { useDeferredValue, useEffect, useState } from "react";

import type { PublicQuizSummary, TagCount } from "@/shared/lib/content";
import { useIsHydrated } from "@/shared/lib/hydration";
import {
  appendListSort,
  clampPage,
  DEFAULT_LIST_SORT,
  hasActiveListFilters,
  isDefaultListSort,
  parseListSort,
  parseListUrlState,
  QUIZZES_PER_PAGE,
  stringifyListUrlState,
  tagFilterHref,
  withBase,
} from "@/shared/lib/routing";
import type { ListSort, ListUrlState } from "@/shared/lib/routing";
import { Pagination } from "@/shared/ui/pagination";

import { QuizCard } from "@/entities/quiz";

import {
  filterQuizItems,
  NoFilterMatches,
  prepareFilterItems,
  TagFilter,
} from "@/features/filter-by-tags";
import { sortQuizItems, SortToggle } from "@/features/sort-quizzes";

import { layout } from "#styles";

interface QuizzesCatalogProps {
  summaries: PublicQuizSummary[];
  tags: TagCount[];
  initialPage?: number;
  syncTagsToUrl?: boolean;
}

interface CatalogUrlState extends ListUrlState {
  sort: ListSort;
}

function readCatalogUrlState(availableTags: readonly string[]): CatalogUrlState {
  return {
    ...parseListUrlState(window.location.search, availableTags, readCatalogPathPage()),
    sort: parseListSort(window.location.search),
  };
}

export function QuizzesCatalog({
  summaries,
  tags,
  initialPage = 1,
  syncTagsToUrl = true,
}: QuizzesCatalogProps) {
  const availableTags = tags.map(({ tag }) => tag);
  const tagCounts = Object.fromEntries(tags.map(({ tag, count }) => [tag, count]));
  const [navigatedState, setNavigatedState] = useState<CatalogUrlState | undefined>(undefined);
  const syncsUrl = useIsHydrated() && syncTagsToUrl;
  const readUrlState: CatalogUrlState = syncsUrl
    ? readCatalogUrlState(availableTags)
    : {
        selectedTags: [],
        tagMatchMode: "and",
        titleQuery: "",
        page: initialPage,
        sort: DEFAULT_LIST_SORT,
      };
  const urlState = navigatedState ?? readUrlState;
  const deferredTitleQuery = useDeferredValue(urlState.titleQuery);
  const preparedSummaries = prepareFilterItems(summaries);

  useEffect(() => {
    if (!syncsUrl) return;

    const onPopState = () => {
      setNavigatedState(readCatalogUrlState(availableTags));
    };

    window.addEventListener("popstate", onPopState);

    return () => window.removeEventListener("popstate", onPopState);
  }, [availableTags, syncsUrl]);

  const visibleQuizzes = sortQuizItems(
    filterQuizItems(preparedSummaries, {
      selectedTags: urlState.selectedTags,
      tagMatchMode: urlState.tagMatchMode,
      titleQuery: deferredTitleQuery,
    }),
    urlState.sort,
    (summary) => Date.parse(summary.addedAt),
  );
  const pageCount = Math.ceil(visibleQuizzes.length / QUIZZES_PER_PAGE);
  const currentPage = clampPage(urlState.page, Math.max(pageCount, 1));
  const pagedQuizzes = visibleQuizzes.slice(
    (currentPage - 1) * QUIZZES_PER_PAGE,
    currentPage * QUIZZES_PER_PAGE,
  );

  function catalogUrlForState(nextState: CatalogUrlState): string {
    if (hasActiveListFilters(nextState) || !isDefaultListSort(nextState.sort)) {
      const query = stringifyListUrlState(nextState, availableTags);

      return `${withBase("quizzes/")}${appendListSort(query, nextState.sort)}`;
    }

    return catalogPageHref(nextState.page);
  }

  function applyState(nextState: CatalogUrlState, history: "push" | "replace") {
    setNavigatedState(nextState);

    if (!syncsUrl) return;

    const url = catalogUrlForState(nextState);

    if (history === "push") {
      window.history.pushState(window.history.state, "", url);
    } else {
      window.history.replaceState(window.history.state, "", url);
    }
  }

  function updateFilters(nextFilters: Partial<Omit<CatalogUrlState, "page">>) {
    applyState({ ...urlState, ...nextFilters, page: 1 }, "replace");
  }

  function changePage(nextPage: number) {
    applyState({ ...urlState, page: nextPage }, "push");
  }

  function clearFilters() {
    updateFilters({
      selectedTags: [],
      tagMatchMode: "and",
      titleQuery: "",
    });
  }

  if (summaries.length === 0) {
    return <p>No public quizzes yet — the first seed quizzes are on their way.</p>;
  }

  return (
    <>
      <TagFilter
        availableTags={availableTags}
        selectedTags={urlState.selectedTags}
        onSelectedTagsChange={(selectedTags) => updateFilters({ selectedTags })}
        tagMatchMode={urlState.tagMatchMode}
        onTagMatchModeChange={(tagMatchMode) => updateFilters({ tagMatchMode })}
        titleQuery={urlState.titleQuery}
        onTitleQueryChange={(titleQuery) => updateFilters({ titleQuery })}
        tagCounts={tagCounts}
      />

      <SortToggle sort={urlState.sort} onSortChange={(sort) => updateFilters({ sort })} />

      {visibleQuizzes.length === 0 ? (
        <NoFilterMatches onClearFilters={clearFilters} />
      ) : (
        <>
          <div className={layout.quizCardGrid}>
            {pagedQuizzes.map((summary) => (
              <QuizCard
                key={summary.id}
                summary={summary}
                href={withBase(`quizzes/${encodeURIComponent(summary.id)}/`)}
                tagHref={(tag) => tagFilterHref("quizzes/", tag)}
                showDescription
              />
            ))}
          </div>
          <Pagination
            aria-label="Catalog pages"
            currentPage={currentPage}
            pageCount={pageCount}
            hrefForPage={(page) => catalogUrlForState({ ...urlState, page })}
            onPageChange={changePage}
          />
        </>
      )}
    </>
  );
}

function catalogPageHref(page: number): string {
  return page <= 1 ? withBase("quizzes/") : withBase(`quizzes/page/${page}/`);
}

function readCatalogPathPage(): number {
  const match = window.location.pathname.match(/\/quizzes\/page\/(\d+)\/?$/);
  const page = match?.[1] === undefined ? 1 : Number(match[1]);

  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}
