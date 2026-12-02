/**
 * Seeds categories, prompts and answers with UNC trivia.
 *
 * Run with:  npm run db:seed
 * Safe to re-run: it adds prompts that aren't in the database yet and updates
 * daily dates, but never touches existing answers or anyone's games.
 *
 * To wipe all categories, prompts and answers (and every game played on them)
 * and start over:  npm run db:seed -- --reset
 *
 * To check the seed without touching the database:  npm run db:seed -- --check
 *
 * The categories and prompts live in seed-data.ts.
 */

import "dotenv/config";
import { client, db } from "./index";
import { eq } from "drizzle-orm";
import { matchAnswer } from "../api/scoring";
import { categories, prompts } from "./seed-data";
import { answersTable, categoriesTable, promptsTable } from "./schema";

async function main() {
  const reset = process.argv.includes("--reset");

  // Check the seed itself before touching the database.
  const slots = new Set<string>();
  for (const p of prompts) {
    const golden = p.answers.filter((a) => a.golden);
    if (golden.length !== 1 || golden[0].rarity < 90) {
      throw new Error(`"${p.question}" needs exactly one Golden Ram with rarity 90+`);
    }
    // Every answer and alias must match its own answer, not another one.
    const withIds = p.answers.map((a, id) => ({ ...a, id, aliases: a.aliases ?? [] }));
    for (const a of withIds) {
      for (const text of [a.text, ...a.aliases]) {
        const hit = matchAnswer(text, withIds);
        if (hit?.id !== a.id) {
          throw new Error(`"${p.question}": "${text}" matches ${hit ? `"${hit.text}"` : "nothing"}, not "${a.text}"`);
        }
      }
    }
    if (p.daily) {
      const key = p.daily.join("#");
      if (slots.has(key)) throw new Error(`Two prompts use daily slot ${key}`);
      slots.add(key);
    }
  }

  if (process.argv.includes("--check")) {
    console.log(`Seed OK: ${prompts.length} prompts, ${slots.size} daily slots.`);
    return client.end();
  }

  if (reset) {
    await db.delete(answersTable);
    await db.delete(promptsTable);
    await db.delete(categoriesTable);
  }

  await db.insert(categoriesTable).values(categories).onConflictDoNothing();
  const categoryId = Object.fromEntries(
    (await db.query.categoriesTable.findMany()).map((c) => [c.slug, c.id]),
  );
  const existing = new Map(
    (await db.query.promptsTable.findMany()).map((p) => [p.question, p]),
  );

  // Free the slots of prompts that move, so the moves can't collide.
  for (const p of prompts) {
    const row = existing.get(p.question);
    const [date, position] = p.daily ?? [null, null];
    if (row && (row.dailyDate !== date || row.dailyPosition !== position)) {
      await db
        .update(promptsTable)
        .set({ dailyDate: null, dailyPosition: null })
        .where(eq(promptsTable.id, row.id));
    }
  }

  let added = 0;
  for (const p of prompts) {
    const [dailyDate, dailyPosition] = p.daily ?? [null, null];
    const slot = dailyDate ? `daily ${dailyDate} #${dailyPosition}` : "Unlimited";
    const row = existing.get(p.question);
    if (row) {
      await db
        .update(promptsTable)
        .set({ dailyDate, dailyPosition })
        .where(eq(promptsTable.id, row.id));
      console.log(`Kept   "${p.question}" (${slot})`);
      continue;
    }
    const [prompt] = await db
      .insert(promptsTable)
      .values({ categoryId: categoryId[p.category], question: p.question, dailyDate, dailyPosition })
      .returning();
    await db.insert(answersTable).values(
      p.answers.map((a) => ({
        promptId: prompt.id,
        text: a.text,
        aliases: a.aliases ?? [],
        baseRarity: a.rarity,
        isGolden: a.golden ?? false,
      })),
    );
    added++;
    console.log(`Added  "${p.question}" (${p.answers.length} answers, ${slot})`);
  }
  console.log(`${added} prompts added, ${prompts.length - added} already there.`);
  await client.end();
}

main().catch(async (err) => {
  console.error(err);
  await client.end();
  process.exit(1);
});
