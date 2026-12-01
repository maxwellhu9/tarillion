"use client";

import Link from "next/link";
import { useState } from "react";
import { GameNavigation } from "@/components/game/navigation";
import { QueryError } from "@/components/game/query-error";
import { ProfileAvatar } from "@/components/profile-avatar";
import { GoldenRamTag } from "@/components/scoreboard";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/utils/cn";
import { api } from "@/utils/trpc/api";

const TABS = [
  {
    id: "daily",
    label: "Daily",
    blurb: "Total across the three daily prompts. Finished rounds only.",
  },
  {
    id: "all-time",
    label: "All-time",
    blurb: "Total daily-mode score across every day.",
  },
  {
    id: "friends",
    label: "Friends",
    blurb: "You and your accepted friends, for the chosen day.",
  },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function LeaderboardPage() {
  const [tab, setTab] = useState<Tab>("daily");
  // Empty = today (the API defaults to today in Chapel Hill).
  const [date, setDate] = useState("");
  const params = { date: date || undefined };

  const me = api.profiles.getAuthedUserProfile.useQuery(undefined, {
    retry: false,
  });
  const daily = api.leaderboard.getDailyLeaderboard.useQuery(params, {
    enabled: tab === "daily",
    retry: false,
  });
  const allTime = api.leaderboard.getAllTimeLeaderboard.useQuery(
    {},
    { enabled: tab === "all-time", retry: false },
  );
  const friends = api.leaderboard.getFriendsLeaderboard.useQuery(params, {
    enabled: tab === "friends",
    retry: false,
  });
  const active =
    tab === "daily" ? daily : tab === "all-time" ? allTime : friends;
  const entries = active.data;
  const current = TABS.find((t) => t.id === tab)!;

  return (
    <main className="mx-auto w-full max-w-3xl py-8">
      <GameNavigation />
      <h1 className="font-display mb-6 text-4xl font-semibold">Leaderboard</h1>

      <Card>
        <CardHeader className="space-y-4">
          <div
            role="group"
            aria-label="Leaderboard type"
            className="flex gap-2"
          >
            {TABS.map(({ id, label }) => (
              <Button
                key={id}
                size="sm"
                variant={tab === id ? "default" : "outline"}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
              >
                {label}
              </Button>
            ))}
          </div>
          <CardTitle className="font-display text-2xl">
            {current.label} standings
          </CardTitle>
          <p className="text-muted-foreground text-sm">{current.blurb}</p>
          {tab !== "all-time" && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="leaderboard-date">Date (blank = today)</Label>
                <Input
                  id="leaderboard-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </div>
              {date && (
                <Button variant="outline" onClick={() => setDate("")}>
                  Today
                </Button>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent>
          {active.isPending && <p role="status">Loading leaderboard…</p>}
          {active.isError &&
            (active.error.data?.code === "UNAUTHORIZED" ? (
              <SignInPrompt message="Sign in to see how you rank against your friends." />
            ) : (
              <QueryError
                message="Couldn't load the leaderboard."
                retry={() => void active.refetch()}
              />
            ))}
          {entries && entries.length === 0 && (
            <p className="text-muted-foreground text-sm">
              No finished rounds yet.
              {tab === "friends" && (
                <>
                  {" "}
                  <Link href="/friends" className="underline">
                    Add friends
                  </Link>{" "}
                  to compete with them.
                </>
              )}
            </p>
          )}
          {entries && entries.length > 0 && (
            <ol className="divide-y-2 divide-ink overflow-hidden rounded-xl border-2">
              {entries.map((entry) => {
                const isMe = entry.profile.id === me.data?.id;
                return (
                  <li
                    key={entry.profile.id}
                    className={cn(
                      "flex items-center gap-4 px-3 py-2.5",
                      isMe
                        ? "bg-carolina/10 shadow-[inset_3px_0_0_var(--carolina)]"
                        : "bg-card",
                    )}
                  >
                    <span
                      className={cn(
                        "w-9 text-center text-xl font-bold",
                        entry.rank <= 3
                          ? "led"
                          : "font-led text-muted-foreground",
                      )}
                    >
                      {entry.rank}
                    </span>
                    <ProfileAvatar profile={entry.profile} />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/profile/${entry.profile.handle}`}
                        className="font-medium hover:underline"
                      >
                        {entry.profile.name}
                      </Link>
                      {isMe && (
                        <span className="text-muted-foreground ml-2 text-sm">
                          (you)
                        </span>
                      )}
                      <p className="text-muted-foreground truncate text-sm">
                        @{entry.profile.handle}
                      </p>
                    </div>
                    {entry.foundGolden && <GoldenRamTag />}
                    <span className="led-blue w-20 text-right text-xl font-bold">
                      {entry.score}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
