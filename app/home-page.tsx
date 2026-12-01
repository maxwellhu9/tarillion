"use client";

import { useState } from "react";
import { GameBoard } from "@/components/game/board";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { periodLabel } from "@/components/scoreboard";
import { cn } from "@/utils/cn";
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-caps text-carolina">Today&apos;s game</p>
          <h1 className="font-display mt-1 text-4xl font-semibold">
            Today&apos;s prompts
          </h1>
          <p className="text-muted-foreground mt-2">
            Three periods. Find the answers other Tar Heels miss.
          </p>
          {prompts[0]?.dailyDate && (
            <p className="label-caps mt-2">
              {formatGameDate(prompts[0].dailyDate)} · Resets at midnight in
              Chapel Hill
            </p>
          )}
        </div>
        {user && prompts.length > 0 && (
          <div className="scoreboard min-w-40 px-5 py-3 text-center">
            <p className="label-caps">Home</p>
            <p className="led text-4xl font-black">
              {scoresLoaded ? score : "–"}
            </p>
          </div>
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
          <p className="label-caps">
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
            <p className="font-display text-carolina">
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
        {prompts.map((prompt, index) => {
          const play = plays[index]?.data;
          const active = selected?.id === prompt.id;
          return (
            <button
              key={prompt.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedId(prompt.id)}
              className={cn(
                "scoreboard flex items-center gap-3 px-4 py-3 text-left transition-shadow",
                active
                  ? "border-carolina shadow-[0_0_0_1px_var(--carolina),0_0_24px_-6px_rgb(123_175_212/0.8)]"
                  : "opacity-80 hover:opacity-100",
              )}
            >
              <span
                className={cn(
                  "font-led w-12 shrink-0 text-2xl font-bold",
                  active ? "text-carolina" : "text-muted-foreground",
                )}
              >
                {periodLabel(prompt.dailyPosition)}
              </span>
              <span className="min-w-0">
                <span className="font-display block">
                  Round {prompt.dailyPosition} · {prompt.category.name}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {user
                    ? play
                      ? `${play.score} pts · ${play.status === "finished" ? "Complete" : "In progress"}`
                      : plays[index]?.isSuccess
                        ? "Not started"
                        : "Loading…"
                    : `${prompt.answerCount} answers`}
                </span>
              </span>
              {play?.status === "finished" && (
                <span
                  aria-hidden
                  className="bg-carolina ml-auto h-2 w-2 shrink-0 rounded-full shadow-[0_0_8px_var(--carolina)]"
                />
              )}
            </button>
          );
        })}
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
