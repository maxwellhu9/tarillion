"use client";

import { useState } from "react";
import { GameBoard } from "@/components/game/board";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
import type { Subject } from "@/server/models/auth";
import { formatGameDate } from "@/utils/game";
import { api } from "@/utils/trpc/api";

type HomePageProps = { user: Subject | null };
export default function HomePage({ user }: HomePageProps) {
  const [selectedId, setSelectedId] = useState<number>();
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
  const selected =
    prompts.find((prompt) => prompt.id === selectedId) ?? prompts[0];
  const score = plays.reduce(
    (total, play) => total + (play.data?.score ?? 0),
    0,
  );
  const finished = plays.filter(
    (play) => play.data?.status === "finished",
  ).length;
  const scoresLoaded = plays.every((play) => play.isSuccess);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <GameNavigation />
      <div>
        <h1 className="text-3xl font-bold">Today&apos;s prompts</h1>
        <p className="text-muted-foreground mt-2">
          Three rounds. Find the answers other Tar Heels miss.
        </p>
        {prompts[0]?.dailyDate && (
          <p className="text-muted-foreground mt-1 text-sm">
            {formatGameDate(prompts[0].dailyDate)} · Resets at midnight in
            Chapel Hill
          </p>
        )}
      </div>
      {daily.isPending && <p role="status">Loading today&apos;s prompts…</p>}
      {daily.isError && (
        <QueryError
          message="Couldn't load today's prompts."
          retry={() => void daily.refetch()}
        />
      )}
      {daily.isSuccess && prompts.length === 0 && (
        <p className="text-muted-foreground">
          Today&apos;s prompts aren&apos;t ready yet. Try Unlimited or browse
          the archive.
        </p>
      )}
      {user && prompts.length > 0 && (
        <div className="space-y-2">
          <p className="font-medium">
            Daily score: {scoresLoaded ? score : "…"} · {finished}/
            {prompts.length} rounds complete
          </p>
          {plays.some((play) => play.isError) && (
            <QueryError
              message="Couldn't load your daily score."
              retry={() => {
                plays.forEach((play) => void play.refetch());
              }}
            />
          )}
          {finished === 3 && (
            <p className="text-muted-foreground">
              You&apos;ve completed today&apos;s challenge! Come back tomorrow
              for three new rounds.
            </p>
          )}
        </div>
      )}
      <div
        className="grid gap-2 sm:grid-cols-3"
        role="group"
        aria-label="Choose a daily round"
      >
        {prompts.map((prompt, index) => (
          <Button
            key={prompt.id}
            variant={selected?.id === prompt.id ? "secondary" : "outline"}
            aria-pressed={selected?.id === prompt.id}
            className="h-auto flex-col items-start gap-1 p-4 text-left whitespace-normal"
            onClick={() => setSelectedId(prompt.id)}
          >
            <span>
              Round {prompt.dailyPosition} · {prompt.category.name}
            </span>
            <span className="text-muted-foreground text-xs">
              {user
                ? plays[index]?.data
                  ? `${plays[index].data?.score} pts · ${plays[index].data?.status === "finished" ? "Complete" : "In progress"}`
                  : plays[index]?.isSuccess
                    ? "Not started"
                    : "Loading…"
                : `${prompt.answerCount} answers`}
            </span>
          </Button>
        ))}
      </div>
      {selected && (
        <GameBoard
          key={selected.id}
          prompt={selected}
          mode="daily"
          signedIn={user !== null}
        />
      )}
    </main>
  );
}
