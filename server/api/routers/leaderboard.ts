/** Leaderboard procedures. See docs/SCHEMA_AND_API.md § leaderboard. */

import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db";
import {
  friendshipsTable,
  playsTable,
  profilesTable,
  promptsTable,
} from "@/server/db/schema";
import {
  DailyLeaderboardParams,
  LeaderboardParams,
} from "@/server/models/inputs";
import { LeaderboardEntry } from "@/server/models/responses";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "../trpc";
import { todayInChapelHill } from "../scoring";

/**
 * Only finished daily plays count toward leaderboards, so a half-played
 * round doesn't show up as a partial score.
 */
const countedPlays = and(
  eq(playsTable.mode, "daily"),
  eq(playsTable.status, "finished"),
);

type Row = {
  profile: typeof profilesTable.$inferSelect;
  score: number;
  foundGolden: boolean;
};

/** Competition ranking: ties share a rank (1, 1, 3). Rows must be sorted by score desc. */
function withRanks(rows: Row[]) {
  return LeaderboardEntry.array().parse(
    rows.map((row) => ({
      rank: rows.findIndex((r) => r.score === row.score) + 1,
      ...row,
    })),
  );
}

/** One row per player: summed daily-play score, ranked high to low. */
async function rankedPlayers(options: {
  limit: number;
  extraWhere?: SQL;
}) {
  const totalScore = sql<number>`coalesce(sum(${playsTable.score}), 0)`;
  const rows = await db
    .select({
      profile: profilesTable,
      score: totalScore.mapWith(Number),
      foundGolden: sql<boolean>`coalesce(bool_or(${playsTable.foundGolden}), false)`,
    })
    .from(playsTable)
    .innerJoin(profilesTable, eq(playsTable.profileId, profilesTable.id))
    .innerJoin(promptsTable, eq(playsTable.promptId, promptsTable.id))
    .where(and(countedPlays, options.extraWhere))
    .groupBy(profilesTable.id)
    .orderBy(desc(totalScore), asc(profilesTable.handle))
    .limit(options.limit);
  return withRanks(rows);
}

const getDailyLeaderboard = publicProcedure
  .input(DailyLeaderboardParams)
  .output(LeaderboardEntry.array())
  .query(({ input }) =>
    rankedPlayers({
      limit: input.limit,
      extraWhere: eq(promptsTable.dailyDate, input.date ?? todayInChapelHill()),
    }),
  );

/** Ranked by total daily-mode score across all days. */
const getAllTimeLeaderboard = publicProcedure
  .input(LeaderboardParams)
  .output(LeaderboardEntry.array())
  .query(({ input }) => rankedPlayers({ limit: input.limit }));

/** Daily leaderboard restricted to me + accepted friends. */
const getFriendsLeaderboard = protectedProcedure
  .input(DailyLeaderboardParams)
  .output(LeaderboardEntry.array())
  .query(async ({ ctx, input }) => {
    const me = ctx.subject.id;
    const friendships = await db
      .select({
        requesterId: friendshipsTable.requesterId,
        addresseeId: friendshipsTable.addresseeId,
      })
      .from(friendshipsTable)
      .where(
        and(
          eq(friendshipsTable.status, "accepted"),
          or(
            eq(friendshipsTable.requesterId, me),
            eq(friendshipsTable.addresseeId, me),
          ),
        ),
      );

    const ids = new Set([me]);
    for (const f of friendships) {
      ids.add(f.requesterId);
      ids.add(f.addresseeId);
    }

    return rankedPlayers({
      limit: input.limit,
      extraWhere: and(
        eq(promptsTable.dailyDate, input.date ?? todayInChapelHill()),
        inArray(playsTable.profileId, [...ids]),
      ),
    });
  });

export const leaderboardApiRouter = createTRPCRouter({
  getDailyLeaderboard,
  getAllTimeLeaderboard,
  getFriendsLeaderboard,
});
