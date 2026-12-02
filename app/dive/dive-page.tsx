"use client";

import Link from "next/link";
import { useState } from "react";
import { Chip, DiveFrame } from "@/components/dive/dive-frame";
import { DiveResults } from "@/components/dive/dive-results";
import { GameBoard } from "@/components/game/board";
import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
import type { Subject } from "@/server/models/auth";
import { api } from "@/utils/trpc/api";

type DivePageProps = { user: Subject | null };
export default function DivePage({ user }: DivePageProps) {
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
  const at = user === null ? null : current;

  if (at === "results")
    return (
      <DiveResults
        focusHeading={startNext}
        plays={plays.flatMap((play) => (play.data ? [play.data] : []))}
      />
    );
  if (typeof at === "number" && prompts[at])
    return (
      <GameBoard
        key={prompts[at].id}
        prompt={prompts[at]}
        mode="daily"
        signedIn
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
    );

  // The surface: signing in, loading, or something went wrong.
  let card;
  if (user === null) {
    card = (
      <>
        <h2 className="font-display text-[21px] leading-tight font-semibold">
          Today&apos;s dive
        </h2>
        <p className="mt-1 mb-3">
          Three questions, 20 seconds each to find a right answer. Wrong guesses
          are free; rarer answers drop you deeper.
        </p>
        <Button asChild size="lg" className="w-full">
          <Link href="/login">Sign in to dive</Link>
        </Button>
      </>
    );
  } else if (daily.isError) {
    card = (
      <QueryError
        message="Couldn't load today's questions."
        retry={() => void daily.refetch()}
      />
    );
  } else if (daily.isSuccess && prompts.length === 0) {
    card = (
      <p>
        Today&apos;s questions aren&apos;t ready yet. Try{" "}
        <Link href="/unlimited" className="underline">
          Unlimited
        </Link>{" "}
        instead.
      </p>
    );
  } else if (plays.some((play) => play.isError)) {
    card = (
      <QueryError
        message="Couldn't load your dive."
        retry={() => plays.forEach((play) => void play.refetch())}
      />
    );
  } else {
    card = <p role="status">Loading your dive…</p>;
  }
  return (
    <DiveFrame
      title="Today's dive"
      feet={0}
      light={0.5}
      lantern
      hud={<Chip>Today&apos;s dive</Chip>}
    >
      {card}
    </DiveFrame>
  );
}
