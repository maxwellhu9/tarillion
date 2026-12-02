"use client";

import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { PlayHistory } from "@/components/stats/play-history";
import { StatsGrid } from "@/components/stats/stats-grid";
import { api } from "@/utils/trpc/api";

export function StatsPage() {
  const stats = api.stats.getMyStats.useQuery(undefined, { retry: false });

  return (
    <main className="mx-auto w-full max-w-3xl py-8">
      <GameNavigation />
      <h1 className="font-display mb-6 text-4xl font-semibold">Your stats</h1>

      {stats.isPending && <p role="status">Loading your stats…</p>}
      {stats.isError &&
        (stats.error.data?.code === "UNAUTHORIZED" ? (
          <SignInPrompt message="Sign in to see your stats and play history." />
        ) : (
          <QueryError
            message="Couldn't load your stats."
            retry={() => void stats.refetch()}
          />
        ))}
      {stats.data && (
        <div className="space-y-8">
          <StatsGrid stats={stats.data} />
          <section aria-label="Play history" className="space-y-3">
            <h2 className="text-xl font-semibold">History</h2>
            <PlayHistory />
          </section>
        </div>
      )}
    </main>
  );
}
