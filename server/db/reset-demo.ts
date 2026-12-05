/**
 * Wipes a demo account's games so the next visitor can play today's dive
 * fresh: its plays and guesses go, and the answers it found have their
 * found counts lowered again so demo play doesn't skew rarity for everyone.
 * Run with `npm run demo:reset -- <handle>`.
 */

import { and, count, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "./index";
import {
  answersTable,
  guessesTable,
  playsTable,
  profilesTable,
} from "./schema";

export async function resetDemoPlayer(handle: string) {
  // Guard against wiping a real player by mistake.
  if (!/^demo/i.test(handle)) {
    throw new Error(
      `Only demo accounts can be reset (handle must start with "demo"), not "${handle}".`,
    );
  }
  return db.transaction(async (tx) => {
    const [profile] = await tx
      .select({ id: profilesTable.id })
      .from(profilesTable)
      .where(eq(profilesTable.handle, handle));
    if (!profile) throw new Error(`No player with handle "${handle}".`);

    const plays = await tx
      .select({ id: playsTable.id })
      .from(playsTable)
      .where(eq(playsTable.profileId, profile.id));
    const playIds = plays.map((play) => play.id);
    if (playIds.length === 0) return { plays: 0, guesses: 0 };

    const found = await tx
      .select({ answerId: guessesTable.answerId, n: count() })
      .from(guessesTable)
      .where(
        and(
          inArray(guessesTable.playId, playIds),
          isNotNull(guessesTable.answerId),
        ),
      )
      .groupBy(guessesTable.answerId);
    for (const { answerId, n } of found) {
      await tx
        .update(answersTable)
        .set({
          timesFound: sql`greatest(${answersTable.timesFound} - ${n}, 0)`,
        })
        .where(eq(answersTable.id, answerId!));
    }

    const guesses = await tx
      .delete(guessesTable)
      .where(inArray(guessesTable.playId, playIds))
      .returning({ id: guessesTable.id });
    await tx.delete(playsTable).where(inArray(playsTable.id, playIds));
    return { plays: playIds.length, guesses: guesses.length };
  });
}
