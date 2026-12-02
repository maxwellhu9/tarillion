/** Stats and history procedures. See docs/SCHEMA_AND_API.md § stats. */

import { TRPCError } from "@trpc/server";
import { and, count, desc, eq, isNotNull, lt, sql } from "drizzle-orm";
import { db } from "@/server/db";
import {
  guessesTable,
  playsTable,
  promptsTable,
} from "@/server/db/schema";
import { PaginationParams, ProfileIdentity } from "@/server/models/inputs";
import { Paginated, PlaySummary, Stats } from "@/server/models/responses";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "../trpc";
import { todayInChapelHill } from "../scoring";

/** A day counts toward the streak once all of its daily prompts are finished. */
const DAILY_PROMPTS_PER_DAY = 3;
const DAY_MS = 86_400_000;

/** YYYY-MM-DD -> whole days since epoch (UTC math, so no DST surprises). */
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);

/**
 * `completedDays` are the YYYY-MM-DD days on which the player finished all
 * three daily prompts. The current streak is still alive if the most recent
 * completed day is today or yesterday (they haven't missed a day yet).
 */
export function computeStreaks(completedDays: string[], today: string) {
  const days = [...new Set(completedDays)].map(dayNumber).sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of days) {
    run = prev !== null && d === prev + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  const alive = prev !== null && prev >= dayNumber(today) - 1;
  return { current: alive ? run : 0, longest };
}

async function computeStats(profileId: string) {
  const [[totals], [found], completed, days] = await Promise.all([
    db
      .select({
        gamesPlayed: count(),
        dailyGamesPlayed: sql<number>`count(*) filter (where ${playsTable.mode} = 'daily')`.mapWith(Number),
        bestScore: sql<number>`coalesce(max(${playsTable.score}), 0)`.mapWith(Number),
        averageScore: sql<number>`coalesce(avg(${playsTable.score}), 0)`.mapWith(Number),
        goldenRamsFound: sql<number>`count(*) filter (where ${playsTable.foundGolden})`.mapWith(Number),
      })
      .from(playsTable)
      .where(and(eq(playsTable.profileId, profileId), eq(playsTable.status, "finished"))),
    // Correct guesses only (wrong guesses have no answer; repeats score 0).
    db
      .select({
        answersFound: sql<number>`count(*) filter (where ${guessesTable.answerId} is not null and ${guessesTable.points} > 0)`.mapWith(Number),
      })
      .from(guessesTable)
      .innerJoin(playsTable, eq(guessesTable.playId, playsTable.id))
      .where(eq(playsTable.profileId, profileId)),
    db
      .select({ day: promptsTable.dailyDate })
      .from(playsTable)
      .innerJoin(promptsTable, eq(playsTable.promptId, promptsTable.id))
      .where(
        and(
          eq(playsTable.profileId, profileId),
          eq(playsTable.mode, "daily"),
          eq(playsTable.status, "finished"),
          isNotNull(promptsTable.dailyDate),
        ),
      )
      .groupBy(promptsTable.dailyDate)
      .having(sql`count(*) >= ${DAILY_PROMPTS_PER_DAY}`),
    // Depth per day: the sum of that day's finished daily plays.
    db
      .select({ depth: sql<number>`sum(${playsTable.score})`.mapWith(Number) })
      .from(playsTable)
      .innerJoin(promptsTable, eq(playsTable.promptId, promptsTable.id))
      .where(
        and(
          eq(playsTable.profileId, profileId),
          eq(playsTable.mode, "daily"),
          eq(playsTable.status, "finished"),
          isNotNull(promptsTable.dailyDate),
        ),
      )
      .groupBy(promptsTable.dailyDate),
  ]);

  const streaks = computeStreaks(
    completed.flatMap((r) => (r.day ? [r.day] : [])),
    todayInChapelHill(),
  );

  return Stats.parse({
    gamesPlayed: totals.gamesPlayed,
    dailyGamesPlayed: totals.dailyGamesPlayed,
    currentDailyStreak: streaks.current,
    longestDailyStreak: streaks.longest,
    bestScore: totals.bestScore,
    bestDepth: Math.max(0, ...days.map((d) => d.depth)),
    averageScore: Math.round(totals.averageScore * 10) / 10,
    answersFound: found.answersFound,
    goldenRamsFound: totals.goldenRamsFound,
  });
}

const getMyStats = protectedProcedure
  .output(Stats)
  .query(({ ctx }) => computeStats(ctx.subject.id));

const getProfileStats = publicProcedure
  .input(ProfileIdentity)
  .output(Stats)
  .query(async ({ input }) => {
    const profile = await db.query.profilesTable.findFirst({
      where: { id: input.profileId },
      columns: { id: true },
    });
    if (!profile) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Player not found." });
    }
    return computeStats(input.profileId);
  });

/**
 * My finished plays, newest first. The cursor is the id of the last play on
 * the previous page (0 = start); `nextCursor` is null on the last page.
 */
const getMyHistory = protectedProcedure
  .input(PaginationParams)
  .output(Paginated(PlaySummary))
  .query(async ({ ctx, input }) => {
    const rows = await db
      .select({
        id: playsTable.id,
        promptId: playsTable.promptId,
        question: promptsTable.question,
        mode: playsTable.mode,
        score: playsTable.score,
        foundGolden: playsTable.foundGolden,
        finishedAt: playsTable.finishedAt,
      })
      .from(playsTable)
      .innerJoin(promptsTable, eq(playsTable.promptId, promptsTable.id))
      .where(
        and(
          eq(playsTable.profileId, ctx.subject.id),
          eq(playsTable.status, "finished"),
          input.cursor > 0 ? lt(playsTable.id, input.cursor) : undefined,
        ),
      )
      .orderBy(desc(playsTable.id))
      .limit(input.limit + 1);

    const items = rows.slice(0, input.limit);
    const hasMore = rows.length > input.limit;
    return {
      items,
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  });

export const statsApiRouter = createTRPCRouter({
  getMyStats,
  getProfileStats,
  getMyHistory,
});
