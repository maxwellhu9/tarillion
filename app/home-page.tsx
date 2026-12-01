"use client";

import { useState } from "react";
import { DiveResults } from "@/components/dive/dive-results";
import { GameBoard } from "@/components/game/board";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import type { Subject } from "@/server/models/auth";
import { formatGameDate } from "@/utils/game";
import { api } from "@/utils/trpc/api";

type HomePageProps = { user: Subject | null };
export default function HomePage({ user }: HomePageProps) {
  const daily = api.prompts.getDailyPrompts.useQuery();
  const prompts = daily.data ?? [];
  const plays = api.useQueries((query) =>
    prompts.map((prompt) =>
      query.game.getMyDailyPlay(
        { promptId: prompt.id },
        { enabled: user !== null, retry: false },
      ),
    ),
  );
  const loaded = prompts.length > 0 && plays.every((play) => play.isSuccess);

  // Where the dive is: fixed once from the first load, then moved only by
  // Descend, so a question finishing (or a refetch) never skips its end card.
  const [current, setCurrent] = useState<number | "results" | null>(null);
  const [startNext, setStartNext] = useState(false);
  if (current === null && loaded) {
    const next = plays.findIndex((play) => play.data?.status !== "finished");
    setCurrent(next === -1 ? "results" : next);
  }
  const at = user === null ? 0 : current;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <GameNavigation />
      <div className="text-center">
        <h1 className="font-display text-4xl font-semibold">
          Today&apos;s dive
        </h1>
        <p className="mt-2">
          Three questions, 20 seconds each. Rare answers drop you deeper.
        </p>
        {prompts[0]?.dailyDate && (
          <p className="label-caps mt-2">
            {formatGameDate(prompts[0].dailyDate)} · Resets at midnight in
            Chapel Hill
          </p>
        )}
      </div>
      {daily.isPending && <p role="status">Loading today&apos;s questions…</p>}
      {daily.isError && (
        <QueryError
          message="Couldn't load today's questions."
          retry={() => void daily.refetch()}
        />
      )}
      {daily.isSuccess && prompts.length === 0 && (
        <p className="text-center">
          Today&apos;s questions aren&apos;t ready yet. Try Unlimited or browse
          the archive.
        </p>
      )}
      {user && plays.some((play) => play.isError) && (
        <QueryError
          message="Couldn't load your dive."
          retry={() => plays.forEach((play) => void play.refetch())}
        />
      )}
      {user &&
        prompts.length > 0 &&
        at === null &&
        !plays.some((p) => p.isError) && (
          <p role="status" className="text-center">
            Loading your dive…
          </p>
        )}
      {at === "results" && (
        <DiveResults
          plays={plays.flatMap((play) => (play.data ? [play.data] : []))}
        />
      )}
      {typeof at === "number" && prompts[at] && (
        <GameBoard
          key={prompts[at].id}
          prompt={prompts[at]}
          mode="daily"
          signedIn={user !== null}
          depthBefore={plays
            .slice(0, at)
            .reduce((sum, play) => sum + (play.data?.score ?? 0), 0)}
          questionNumber={at + 1}
          questionCount={prompts.length}
          descendLabel={
            at + 1 < prompts.length
              ? `Descend to question ${at + 2}`
              : "Descend to the bottom"
          }
          onDescend={() => {
            setCurrent(at + 1 < prompts.length ? at + 1 : "results");
            setStartNext(true);
          }}
          startOnMount={startNext}
        />
      )}
    </main>
  );
}
