/**
 * Prompt procedures. These never return answers — see `game.revealAnswers`.
 * See docs/SCHEMA_AND_API.md § prompts.
 */

import { TRPCError } from "@trpc/server";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { categoriesTable, promptsTable } from "@/server/db/schema";
import {
  ArchiveParams,
  PromptIdentity,
  RandomPromptParams,
} from "@/server/models/inputs";
import { Paginated, Prompt } from "@/server/models/responses";
import { loadPrompt, promptFields, toPrompt } from "../loaders";
import { todayInChapelHill } from "../scoring";
import { createTRPCRouter, publicProcedure } from "../trpc";

/** Today's three daily prompts in `dailyPosition` order (America/New_York date). */
const getDailyPrompts = publicProcedure
  .output(Prompt.array())
  .query(async () => {
    const rows = await db.query.promptsTable.findMany({
      ...promptFields,
      where: { dailyDate: todayInChapelHill() },
      orderBy: { dailyPosition: "asc", id: "asc" },
    });
    return rows.map(toPrompt);
  });

/** One prompt. Future daily prompts stay hidden until their day. */
const getPrompt = publicProcedure
  .input(PromptIdentity)
  .output(Prompt)
  .query(async ({ input }) => {
    const prompt = await loadPrompt(input.promptId);
    if (prompt.dailyDate !== null && prompt.dailyDate > todayInChapelHill()) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Prompt not found." });
    }
    return prompt;
  });

/** Unlimited-only or past daily prompts; never today's or future rounds. */
const getRandomPrompt = publicProcedure
  .input(RandomPromptParams)
  .output(Prompt)
  .query(async ({ input }) => {
    const [row] = await db
      .select({ id: promptsTable.id })
      .from(promptsTable)
      .innerJoin(
        categoriesTable,
        eq(promptsTable.categoryId, categoriesTable.id),
      )
      .where(
        and(
          or(
            isNull(promptsTable.dailyDate),
            lt(promptsTable.dailyDate, todayInChapelHill()),
          ),
          input.categorySlug === undefined
            ? undefined
            : eq(categoriesTable.slug, input.categorySlug),
        ),
      )
      .orderBy(sql`random()`)
      .limit(1);
    if (!row) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "No prompts are available in this category yet.",
      });
    }
    return loadPrompt(row.id);
  });

/** Past daily prompts, newest first (today excluded). */
const getArchive = publicProcedure
  .input(ArchiveParams)
  .output(Paginated(Prompt))
  .query(async ({ input }) => {
    // The cursor is an offset, matching the shared PaginationParams contract.
    const rows = await db.query.promptsTable.findMany({
      ...promptFields,
      where: {
        dailyDate: { lt: todayInChapelHill() },
        ...(input.categorySlug !== undefined && {
          category: { slug: input.categorySlug },
        }),
      },
      orderBy: { dailyDate: "desc", dailyPosition: "asc", id: "desc" },
      offset: input.cursor,
      limit: input.limit + 1,
    });
    return {
      items: rows.slice(0, input.limit).map(toPrompt),
      nextCursor: rows.length > input.limit ? input.cursor + input.limit : null,
    };
  });

export const promptsApiRouter = createTRPCRouter({
  getDailyPrompts,
  getPrompt,
  getRandomPrompt,
  getArchive,
});
