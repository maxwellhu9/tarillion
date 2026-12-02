"use client";

import Link from "next/link";
import { Chip } from "@/components/dive/dive-frame";
import { DiveScene } from "@/components/dive/dive-scene";
import { QueryError } from "@/components/game/query-error";
import { Button } from "@/components/ui/button";
import type { Subject } from "@/server/models/auth";
import { formatGameDate } from "@/utils/game";
import { api } from "@/utils/trpc/api";

/** The first daily dive; dive numbers count from here. */
const FIRST_DIVE = Date.UTC(2026, 10, 24);
const diveNumber = (date: string) =>
  Math.round((Date.parse(`${date}T00:00:00Z`) - FIRST_DIVE) / 86_400_000) + 1;

/** Where the grass line sits on the home page: the sky above holds the title. */
const GROUND_AT = 0.6;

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
  const profile = api.profiles.getAuthedUserProfile.useQuery(undefined, {
    enabled: user !== null,
    retry: false,
  });
  const loaded = prompts.length > 0 && plays.every((play) => play.isSuccess);
  const done =
    loaded && plays.every((play) => play.data?.status === "finished");
  const total = plays.reduce((sum, play) => sum + (play.data?.score ?? 0), 0);
  const date = prompts[0]?.dailyDate;

  let action;
  if (user === null) {
    action = (
      <Button asChild size="lg" className="h-14 w-full text-xl">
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
        <p className="font-display mb-3 text-center text-2xl font-bold">
          You reached {total.toLocaleString("en-US")} ft today
        </p>
        <Button asChild size="lg" className="h-14 w-full text-xl">
          <Link href="/dive">See your results</Link>
        </Button>
      </>
    );
  } else if (loaded) {
    action = (
      <Button
        asChild
        size="lg"
        className="bg-gold hover:bg-gold/85 h-14 w-full text-2xl tracking-wide"
      >
        <Link href="/dive">Descend</Link>
      </Button>
    );
  } else if (prompts.length > 0) {
    action = (
      <p role="status" className="text-center">
        Loading your dive…
      </p>
    );
  }

  return (
    <main className="relative min-h-dvh w-full overflow-x-hidden">
      <div className="fixed inset-0">
        <DiveScene
          feet={0}
          light={0.5}
          lantern
          pop={null}
          groundAt={GROUND_AT}
        />
      </div>

      <nav
        aria-label="Main"
        className="absolute inset-x-0 top-0 z-10 flex flex-wrap justify-end gap-2 p-4"
      >
        <Link href="/leaderboard">
          <Chip className="text-sm">Leaderboard</Chip>
        </Link>
        <Link href="/stats">
          <Chip className="text-sm">Stats</Chip>
        </Link>
        {user === null ? (
          <Link href="/login">
            <Chip className="bg-carolina text-sm">Sign in</Chip>
          </Link>
        ) : (
          profile.data && (
            <Link href={`/profile/${profile.data.handle}`}>
              <Chip className="bg-carolina text-sm">
                @{profile.data.handle}
              </Chip>
            </Link>
          )
        )}
      </nav>

      {/* The title floats in the sky over the Old Well. */}
      <header className="absolute inset-x-0 top-[9dvh] px-4 text-center">
        <h1 className="font-display text-ink text-6xl font-bold tracking-wide [text-shadow:4px_4px_0_var(--carolina),6px_6px_0_var(--ink)] sm:text-8xl">
          Tarillion
        </h1>
        <p className="font-display mt-3 text-lg sm:text-2xl">
          The daily Old Well dive
        </p>
        <p className="mx-auto mt-2 w-fit max-w-xl rounded-md bg-white/80 px-2 py-0.5 text-sm sm:text-base">
          Three UNC questions a day. The rarer your answer, the deeper you dive.
        </p>
      </header>

      {/* Below the grass: today's dive. */}
      <section
        aria-label="Today's dive"
        className="relative mx-auto w-full max-w-xl px-4 pb-10"
        style={{ paddingTop: `calc(${GROUND_AT * 100}dvh + 1.5rem)` }}
      >
        <div className="scoreboard p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-lg font-semibold">
              {date ? `Dive #${diveNumber(date)}` : "Today's dive"}
            </p>
            {date && <p className="label-caps">{formatGameDate(date)}</p>}
          </div>
          {prompts.length > 0 && (
            <ul
              aria-label="Today's categories"
              className="mb-3 flex flex-wrap gap-2"
            >
              {prompts.map((prompt, i) => (
                <li key={prompt.id}>
                  <Chip className="text-sm">
                    {i + 1}. {prompt.category.name}
                  </Chip>
                </li>
              ))}
            </ul>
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
          <details className="group mt-3 text-sm">
            <summary className="font-display cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span
                aria-hidden
                className="inline-block transition-transform group-open:rotate-90"
              >
                ▸
              </span>{" "}
              How to play
            </summary>
            <p className="mt-2">
              Three questions, 20 seconds each to find a right answer. Wrong
              guesses are free; rarer answers drop Rameses deeper down the Old
              Well. One answer per question is a hidden Golden Ram worth 250 ft
              more.
            </p>
          </details>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-display rounded-md bg-white/85 px-2 py-0.5 text-sm">
            {stats.data
              ? `Streak ${stats.data.currentDailyStreak} · Best depth ${stats.data.bestDepth.toLocaleString("en-US")} ft`
              : "Streak 0"}
          </p>
          <div className="flex gap-2">
            <Link href="/archive">
              <Chip className="text-sm">Archive</Chip>
            </Link>
            <Link href="/unlimited">
              <Chip className="text-sm">Unlimited</Chip>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
