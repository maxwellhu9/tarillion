"use client";

import { QueryError } from "@/components/game/query-error";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type Stats = RouterOutputs["stats"]["getMyStats"];

/** The eight headline numbers. Presentational, so it works for any player. */
export function StatsGrid({ stats }: { stats: Stats }) {
  const items = [
    { label: "Games played", value: stats.gamesPlayed },
    { label: "Daily games", value: stats.dailyGamesPlayed },
    { label: "Daily streak", value: stats.currentDailyStreak },
    { label: "Longest streak", value: stats.longestDailyStreak },
    { label: "Best score", value: stats.bestScore },
    { label: "Average score", value: stats.averageScore.toFixed(1) },
    { label: "Answers found", value: stats.answersFound },
    { label: "Golden Rams", value: stats.goldenRamsFound },
  ];
  return (
    <dl className="scoreboard grid grid-cols-2 gap-2 p-2 sm:grid-cols-4">
      {items.map(({ label, value }) => (
        <div key={label} className="scoreboard-cell px-2 py-3 text-center">
          <dt className="label-caps">{label}</dt>
          <dd
            className={
              label === "Golden Rams"
                ? "font-led text-gold mt-1 text-2xl font-bold tabular-nums"
                : "led mt-1 text-2xl font-bold"
            }
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Loads and shows any player's stats (public). Drop this into the profile
 * page: `<ProfileStats profileId={profile.id} />`.
 */
export function ProfileStats({ profileId }: { profileId: string }) {
  const stats = api.stats.getProfileStats.useQuery(
    { profileId },
    { retry: false },
  );
  if (stats.isPending) return <p role="status">Loading stats…</p>;
  if (stats.isError)
    return (
      <QueryError
        message="Couldn't load stats."
        retry={() => void stats.refetch()}
      />
    );
  return <StatsGrid stats={stats.data} />;
}
