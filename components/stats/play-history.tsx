"use client";

import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
import { api } from "@/utils/trpc/api";

/** The signed-in player's finished rounds, newest first, 10 at a time. */
export function PlayHistory() {
  const history = api.stats.getMyHistory.useInfiniteQuery(
    { limit: 10 },
    {
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      retry: false,
    },
  );

  if (history.isPending) return <p role="status">Loading history…</p>;
  if (history.isError)
    return (
      <QueryError
        message="Couldn't load your history."
        retry={() => void history.refetch()}
      />
    );

  const plays = history.data.pages.flatMap((page) => page.items);
  if (plays.length === 0)
    return (
      <p className="text-muted-foreground text-sm">
        No finished rounds yet. Play a prompt to start your history.
      </p>
    );

  return (
    <div className="space-y-3">
      <ul className="divide-y rounded-md border">
        {plays.map((play) => (
          <li
            key={play.id}
            className="flex items-center justify-between gap-3 p-3"
          >
            <div className="min-w-0">
              <p className="font-medium">{play.question}</p>
              <p className="text-muted-foreground text-sm">
                {play.mode === "daily" ? "Daily" : "Unlimited"}
                {play.finishedAt &&
                  ` · ${play.finishedAt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}`}
                {play.foundGolden && (
                  <span className="ml-2 text-amber-600 dark:text-amber-400">
                    Golden Ram
                  </span>
                )}
              </p>
            </div>
            <span className="font-semibold tabular-nums">{play.score} pts</span>
          </li>
        ))}
      </ul>
      {history.hasNextPage && (
        <Button
          variant="outline"
          disabled={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          {history.isFetchingNextPage ? "Loading…" : "Load more"}
        </Button>
      )}
    </div>
  );
}
