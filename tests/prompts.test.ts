import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { db } from "@/server/db";
import { relations } from "@/server/db/relations";
import {
  answersTable,
  categoriesTable,
  promptsTable,
} from "@/server/db/schema";
import { categoriesApiRouter } from "@/server/api/routers/categories";
import { promptsApiRouter } from "@/server/api/routers/prompts";
import { todayInChapelHill } from "@/server/api/scoring";

// Execute real Drizzle queries in isolated PostgreSQL. No network or .env needed.
const postgres = new PGlite();
const memory = drizzle({ client: postgres, relations });
const original = { query: db.query, select: db.select };
const prompts = promptsApiRouter.createCaller({ subject: null });
const categories = categoriesApiRouter.createCaller({ subject: null });
const today = todayInChapelHill();
function dayOffset(days: number) {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

before(async () => {
  await postgres.exec(`
    CREATE TABLE categories (
      id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL,
      description text, icon_url text
    );
    CREATE TABLE prompts (
      id serial PRIMARY KEY, category_id integer NOT NULL REFERENCES categories(id),
      question text NOT NULL, daily_date date, daily_position integer,
      created_at timestamp NOT NULL DEFAULT now()
    );
    CREATE TABLE answers (
      id serial PRIMARY KEY, prompt_id integer NOT NULL REFERENCES prompts(id),
      text text NOT NULL, aliases text[] NOT NULL DEFAULT '{}',
      base_rarity integer NOT NULL DEFAULT 50, is_golden boolean NOT NULL DEFAULT false,
      times_found integer NOT NULL DEFAULT 0
    );
  `);
  await memory.insert(categoriesTable).values([
    { id: 1, slug: "sports", name: "Sports" },
    { id: 2, slug: "campus", name: "Campus" },
    { id: 3, slug: "empty", name: "Empty" },
  ]);
  await memory.insert(promptsTable).values([
    {
      id: 1,
      categoryId: 1,
      question: "Today third",
      dailyDate: today,
      dailyPosition: 3,
    },
    {
      id: 2,
      categoryId: 2,
      question: "Today first",
      dailyDate: today,
      dailyPosition: 1,
    },
    {
      id: 3,
      categoryId: 2,
      question: "Today second",
      dailyDate: today,
      dailyPosition: 2,
    },
    {
      id: 4,
      categoryId: 1,
      question: "Yesterday second",
      dailyDate: dayOffset(-1),
      dailyPosition: 2,
    },
    {
      id: 5,
      categoryId: 2,
      question: "Yesterday first",
      dailyDate: dayOffset(-1),
      dailyPosition: 1,
    },
    {
      id: 6,
      categoryId: 1,
      question: "Older",
      dailyDate: dayOffset(-2),
      dailyPosition: 1,
    },
    {
      id: 7,
      categoryId: 1,
      question: "Future",
      dailyDate: dayOffset(1),
      dailyPosition: 1,
    },
    { id: 8, categoryId: 2, question: "Unlimited only" },
  ]);
  await memory.insert(answersTable).values([
    {
      promptId: 2,
      text: "Secret answer",
      aliases: ["Secret alias"],
      isGolden: true,
      baseRarity: 95,
    },
    { promptId: 2, text: "Another secret answer" },
  ]);
  Object.assign(db, {
    query: memory.query,
    select: memory.select.bind(memory),
  });
});

after(async () => {
  Object.assign(db, original);
  await postgres.close();
});

test("categories are public, alphabetized, and include empty categories", async () => {
  const result = await categories.getCategories();
  assert.deepEqual(
    result.map((category) => category.slug),
    ["campus", "empty", "sports"],
  );
});

test("daily prompts use Chapel Hill's date and slot order", async () => {
  const result = await prompts.getDailyPrompts();
  assert.deepEqual(
    result.map((prompt) => prompt.id),
    [2, 3, 1],
  );
  assert.ok(result.every((prompt) => prompt.dailyDate === today));
});

test("prompt output contains category and answer count, with no answer leakage", async () => {
  const result = await prompts.getPrompt({ promptId: 2 });
  assert.equal(result.answerCount, 2);
  assert.equal(result.category.slug, "campus");
  assert.deepEqual(Object.keys(result).sort(), [
    "answerCount",
    "category",
    "dailyDate",
    "dailyPosition",
    "id",
    "question",
  ]);
  assert.doesNotMatch(
    JSON.stringify(result),
    /Secret|aliases|isGolden|baseRarity/,
  );
  const empty = await prompts.getPrompt({ promptId: 3 });
  assert.equal(empty.answerCount, 0);
});

test("missing prompt returns NOT_FOUND", async () => {
  await assert.rejects(prompts.getPrompt({ promptId: 999 }), {
    code: "NOT_FOUND",
  });
});

test("future daily prompts stay hidden until their day", async () => {
  await assert.rejects(prompts.getPrompt({ promptId: 7 }), {
    code: "NOT_FOUND",
  });
  assert.equal((await prompts.getPrompt({ promptId: 2 })).question, "Today first");
  assert.equal((await prompts.getPrompt({ promptId: 6 })).question, "Older");
  assert.equal((await prompts.getPrompt({ promptId: 8 })).question, "Unlimited only");
});

test("archive excludes today, future, and Unlimited-only prompts", async () => {
  const result = await prompts.getArchive({});
  assert.deepEqual(
    result.items.map((prompt) => prompt.id),
    [5, 4, 6],
  );
  assert.equal(result.nextCursor, null);
});

test("archive pagination has no overlaps and stops on a full last page", async () => {
  const first = await prompts.getArchive({ limit: 1 });
  const second = await prompts.getArchive({
    limit: 1,
    cursor: first.nextCursor!,
  });
  const third = await prompts.getArchive({
    limit: 1,
    cursor: second.nextCursor!,
  });
  assert.deepEqual(
    [first.items[0].id, second.items[0].id, third.items[0].id],
    [5, 4, 6],
  );
  assert.equal(third.nextCursor, null);
});

test("archive applies category filtering before pagination", async () => {
  const first = await prompts.getArchive({ categorySlug: "sports", limit: 1 });
  const second = await prompts.getArchive({
    categorySlug: "sports",
    limit: 1,
    cursor: first.nextCursor!,
  });
  assert.deepEqual(
    first.items.map((prompt) => prompt.id),
    [4],
  );
  assert.deepEqual(
    second.items.map((prompt) => prompt.id),
    [6],
  );
  assert.equal(second.nextCursor, null);
});

test("archive returns an empty page for unknown categories or exhausted cursors", async () => {
  assert.deepEqual(await prompts.getArchive({ categorySlug: "missing" }), {
    items: [],
    nextCursor: null,
  });
  assert.deepEqual(await prompts.getArchive({ cursor: 99 }), {
    items: [],
    nextCursor: null,
  });
});

test("random selection only returns prompts playable in Unlimited", async () => {
  for (let i = 0; i < 12; i++) {
    const result = await prompts.getRandomPrompt({});
    assert.ok([4, 5, 6, 8].includes(result.id));
  }
});

test("random selection honors the category", async () => {
  for (let i = 0; i < 8; i++) {
    const result = await prompts.getRandomPrompt({ categorySlug: "campus" });
    assert.equal(result.category.slug, "campus");
    assert.ok([5, 8].includes(result.id));
  }
});

test("random selection reports empty and unknown categories", async () => {
  await assert.rejects(prompts.getRandomPrompt({ categorySlug: "empty" }), {
    code: "NOT_FOUND",
  });
  await assert.rejects(prompts.getRandomPrompt({ categorySlug: "missing" }), {
    code: "NOT_FOUND",
  });
});

test("archive rejects invalid page sizes and cursors", async () => {
  await assert.rejects(prompts.getArchive({ limit: 0 }), {
    code: "BAD_REQUEST",
  });
  await assert.rejects(prompts.getArchive({ limit: 51 }), {
    code: "BAD_REQUEST",
  });
  await assert.rejects(prompts.getArchive({ cursor: -1 }), {
    code: "BAD_REQUEST",
  });
});
