"use client";

import Link from "next/link";
import { Chip } from "@/components/dive/dive-frame";
import { DiveScene } from "@/components/dive/dive-scene";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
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
  const stats = api.stats.getMyStats.useQuery(undefined, {
    enabled: user !== null,
    retry: false,
  });
  const loaded = prompts.length > 0 && plays.every((play) => play.isSuccess);
  const done =
    loaded && plays.every((play) => play.data?.status === "finished");
  const total = plays.reduce((sum, play) => sum + (play.data?.score ?? 0), 0);

  let action;
  if (user === null) {
    action = (
      <Button asChild size="lg" className="h-12 w-full text-lg">
        <Link href="/login">Sign in to dive</Link>
      </Button>
    );
  } else if (plays.some((play) => play.isError)) {
    action = (
      <QueryError
        message="Couldn't load your dive."
        retry={() => plays.forEach((play) => void play.refetch())}
      />
    );
  } else if (done) {
    action = (
      <>
        <p className="font-display mb-3 text-2xl font-bold">
          You reached {total.toLocaleString("en-US")} ft
        </p>
        <Button asChild size="lg" className="h-12 w-full text-lg">
          <Link href="/dive">See your results</Link>
        </Button>
      </>
    );
  } else if (loaded) {
    action = (
      <Button
        asChild
        size="lg"
        className="bg-gold hover:bg-gold/85 h-12 w-full text-xl"
      >
        <Link href="/dive">Descend</Link>
      </Button>
    );
  } else if (prompts.length > 0) {
    action = <p role="status">Loading your dive…</p>;
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-66px)] w-full max-w-5xl flex-col py-8">
      {/* The surface of the dive, behind the header and the page. */}
      <div className="fixed inset-0 -z-10">
        <DiveScene feet={0} light={0.5} lantern pop={null} />
      </div>
      <GameNavigation />
      <section className="scoreboard mt-auto w-full max-w-[420px] p-5 sm:mt-24">
        {prompts[0]?.dailyDate && (
          <p className="label-caps">{formatGameDate(prompts[0].dailyDate)}</p>
        )}
        <h1 className="font-display mt-1 text-4xl font-semibold">
          Today&apos;s dive
        </h1>
        <p className="mt-1 mb-3">
          Three questions, 20 seconds each to find a right answer. Wrong guesses
          are free; rarer answers drop you deeper.
        </p>
        {prompts.length > 0 && (
          <ul
            aria-label="Today's categories"
            className="mb-3 flex flex-wrap gap-2"
          >
            {prompts.map((prompt) => (
              <li key={prompt.id}>
                <Chip className="text-sm">{prompt.category.name}</Chip>
              </li>
            ))}
          </ul>
        )}
        {stats.data && (
          <p className="mb-3 text-sm">
            Streak: <b>{stats.data.currentDailyStreak}</b> day
            {stats.data.currentDailyStreak === 1 ? "" : "s"} · Best depth:{" "}
            <b>{stats.data.bestDepth.toLocaleString("en-US")} ft</b>
          </p>
        )}
        {daily.isPending && (
          <p role="status">Loading today&apos;s questions…</p>
        )}
        {daily.isError && (
          <QueryError
            message="Couldn't load today's questions."
            retry={() => void daily.refetch()}
          />
        )}
        {daily.isSuccess && prompts.length === 0 && (
          <p className="mb-3">
            Today&apos;s questions aren&apos;t ready yet. Try Unlimited or
            browse the archive.
          </p>
        )}
        {action}
      </section>
    </main>
  );
}
