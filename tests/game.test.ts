import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { db } from "@/server/db";
import { relations } from "@/server/db/relations";
import {
  answersTable,
  categoriesTable,
  playsTable,
  profilesTable,
  promptsTable,
} from "@/server/db/schema";
import { gameApiRouter } from "@/server/api/routers/game";
import { statsApiRouter } from "@/server/api/routers/stats";
import { todayInChapelHill } from "@/server/api/scoring";

const postgres = new PGlite();
const memory = drizzle({ client: postgres, relations });
const original = {
  query: db.query,
  select: db.select,
  insert: db.insert,
  update: db.update,
  transaction: db.transaction,
};
const player = gameApiRouter.createCaller({ subject: { id: "player" } });
const other = gameApiRouter.createCaller({ subject: { id: "other" } });
const guest = gameApiRouter.createCaller({ subject: null });

before(async () => {
  await postgres.exec(`
    CREATE TYPE play_mode AS ENUM ('daily', 'unlimited');
    CREATE TYPE play_status AS ENUM ('in_progress', 'finished');
    CREATE TABLE profiles (
      id text PRIMARY KEY, name text NOT NULL, handle text NOT NULL UNIQUE,
      avatar_url text, created_at timestamp NOT NULL DEFAULT now()
    );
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
    CREATE TABLE plays (
      id serial PRIMARY KEY, profile_id text NOT NULL REFERENCES profiles(id),
      prompt_id integer NOT NULL REFERENCES prompts(id), mode play_mode NOT NULL,
      status play_status NOT NULL DEFAULT 'in_progress', score integer NOT NULL DEFAULT 0,
      strikes integer NOT NULL DEFAULT 0, found_golden boolean NOT NULL DEFAULT false,
      started_at timestamp NOT NULL DEFAULT now(), finished_at timestamp
    );
    CREATE UNIQUE INDEX plays_one_daily_per_user ON plays (profile_id, prompt_id)
      WHERE mode = 'daily';
    CREATE TABLE guesses (
      id serial PRIMARY KEY, play_id integer NOT NULL REFERENCES plays(id),
      answer_id integer REFERENCES answers(id), raw_text text NOT NULL,
      points integer NOT NULL DEFAULT 0, guessed_at timestamp NOT NULL DEFAULT now()
    );
  `);
  await memory.insert(profilesTable).values([
    { id: "player", name: "Player", handle: "player" },
    { id: "other", name: "Other", handle: "other" },
  ]);
  await memory
    .insert(categoriesTable)
    .values({ id: 1, slug: "campus", name: "Campus" });
  const today = todayInChapelHill();
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  await memory.insert(promptsTable).values([
    {
      id: 1,
      categoryId: 1,
      question: "Today",
      dailyDate: today,
      dailyPosition: 1,
    },
    { id: 2, categoryId: 1, question: "Practice" },
    {
      id: 3,
      categoryId: 1,
      question: "Past",
      dailyDate: "2000-01-01",
      dailyPosition: 1,
    },
    {
      id: 4,
      categoryId: 1,
      question: "Future",
      dailyDate: tomorrow.toISOString().slice(0, 10),
      dailyPosition: 1,
    },
    {
      id: 5,
      categoryId: 1,
      question: "Today second",
      dailyDate: today,
      dailyPosition: 2,
    },
    {
      id: 6,
      categoryId: 1,
      question: "Today third",
      dailyDate: today,
      dailyPosition: 3,
    },
  ]);
  for (const promptId of [1, 2, 3, 4, 5, 6]) {
    await memory.insert(answersTable).values([
      {
        promptId,
        text: "Carmichael",
        aliases: ["Carmichael Hall"],
        baseRarity: 40,
      },
      {
        promptId,
        text: "Old East",
        aliases: ["Old East Hall"],
        baseRarity: 95,
        isGolden: true,
      },
    ]);
  }
  Object.assign(db, {
    query: memory.query,
    select: memory.select.bind(memory),
    insert: memory.insert.bind(memory),
    update: memory.update.bind(memory),
    transaction: memory.transaction.bind(memory),
  });
});

beforeEach(async () => {
  await postgres.exec(
    "TRUNCATE guesses, plays RESTART IDENTITY; UPDATE answers SET times_found = 0;",
  );
});

after(async () => {
  Object.assign(db, original);
  await postgres.close();
});

test("playing requires authentication", async () => {
  await assert.rejects(guest.startPlay({ promptId: 1, mode: "daily" }), {
    code: "UNAUTHORIZED",
  });
  await assert.rejects(guest.revealAnswers({ promptId: 1 }), {
    code: "UNAUTHORIZED",
  });
});

test("daily plays resume and completed rounds cannot be restarted", async () => {
  assert.equal(await player.getMyDailyPlay({ promptId: 1 }), null);
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  assert.equal(
    (await player.startPlay({ promptId: 1, mode: "daily" })).id,
    play.id,
  );
  await player.endPlay({ playId: play.id });
  const resumed = await player.startPlay({ promptId: 1, mode: "daily" });
  assert.equal(resumed.id, play.id);
  assert.equal(resumed.status, "finished");
  assert.equal(
    (await player.getMyDailyPlay({ promptId: 1 }))?.status,
    "finished",
  );
});

test("daily start returns a finished play when another request wins the insert race", async (t) => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await player.endPlay({ playId: play.id });
  const findFirst = db.query.playsTable.findFirst.bind(db.query.playsTable);
  // Simulate the initial read happening before the other request's insert.
  const read = t.mock.method(db.query.playsTable, "findFirst", findFirst);
  read.mock.mockImplementationOnce((() =>
    findFirst({ where: { id: -1 } })) as typeof findFirst);
  const resumed = await player.startPlay({ promptId: 1, mode: "daily" });
  assert.equal(resumed.id, play.id);
  assert.equal(resumed.status, "finished");
});

test("daily and Unlimited enforce prompt date eligibility", async () => {
  for (const promptId of [2, 3, 4]) {
    await assert.rejects(player.startPlay({ promptId, mode: "daily" }), {
      code: "BAD_REQUEST",
    });
  }
  for (const promptId of [1, 4]) {
    await assert.rejects(player.startPlay({ promptId, mode: "unlimited" }), {
      code: "BAD_REQUEST",
    });
  }
  assert.equal(
    (await player.startPlay({ promptId: 3, mode: "unlimited" })).mode,
    "unlimited",
  );
});

test("Unlimited resumes an active round and creates a fresh round after completion", async () => {
  const first = await player.startPlay({ promptId: 2, mode: "unlimited" });
  assert.equal(
    (await player.startPlay({ promptId: 2, mode: "unlimited" })).id,
    first.id,
  );
  await player.endPlay({ playId: first.id });
  const replay = await player.startPlay({ promptId: 2, mode: "unlimited" });
  assert.notEqual(replay.id, first.id);
  assert.equal(replay.score, 0);
  assert.equal(replay.strikes, 0);
  assert.deepEqual(replay.guesses, []);
});

test("a correct first answer scores and finishes the question", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  const result = await player.submitGuess({
    playId: play.id,
    text: "Old East",
  });
  assert.equal(result.result, "correct");
  assert.equal(result.play.status, "finished");
  assert.equal(result.play.score, 95 + 250);
  assert.equal(result.play.foundGolden, true);
});

test("an alias counts, and revealing answers works after the question", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await assert.rejects(player.revealAnswers({ promptId: 1 }), {
    code: "FORBIDDEN",
  });
  const result = await player.submitGuess({
    playId: play.id,
    text: "Carmichael Hall",
  });
  assert.equal(result.guess?.matchedAnswer, "Carmichael");
  assert.equal(result.play.score, 40);
  const answers = await player.revealAnswers({ promptId: 1 });
  assert.deepEqual(
    answers.map((a) => a.foundByMe),
    [false, true],
  );
});

test("wrong answers keep the question open until a correct one", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  for (const text of ["Nope Hall", "Nope Hall", "Also Wrong"]) {
    const result = await player.submitGuess({ playId: play.id, text });
    assert.equal(result.result, "wrong");
    assert.equal(result.play.status, "in_progress");
    assert.equal(result.play.score, 0);
  }
  const result = await player.submitGuess({
    playId: play.id,
    text: "Carmichael",
  });
  assert.equal(result.result, "correct");
  assert.equal(result.play.status, "finished");
  assert.equal(result.play.score, 40);
});

test("an answer after a correct one is rejected", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await player.submitGuess({ playId: play.id, text: "Carmichael" });
  await assert.rejects(
    player.submitGuess({ playId: play.id, text: "Old East" }),
    /This round is over/,
  );
});

test("guess scoring uses the transaction connection", async (t) => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  // A separate connection can deadlock when the transaction owns the only one.
  t.mock.method(db, "select", () => {
    throw new Error("Scoring must query through the transaction");
  });
  const result = await player.submitGuess({
    playId: play.id,
    text: "Carmichael",
  });
  assert.equal(result.result, "correct");
  assert.equal(result.play.score, 40);
});

test(
  "daily rounds keep independent scores and strikes",
  { timeout: 15000 },
  async () => {
    const first = await player.startPlay({ promptId: 1, mode: "daily" });
    await player.submitGuess({ playId: first.id, text: "Carmichael" });
    const second = await player.startPlay({ promptId: 5, mode: "daily" });
    await player.submitGuess({ playId: second.id, text: "Old East" });
    const third = await player.startPlay({ promptId: 6, mode: "daily" });
    assert.equal(third.score, 0);
    assert.equal(third.strikes, 0);
    const plays = await Promise.all(
      [1, 5, 6].map((promptId) => player.getMyDailyPlay({ promptId })),
    );
    assert.equal(
      plays.reduce((sum, play) => sum + (play?.score ?? 0), 0),
      385,
    );
    assert.deepEqual(
      plays.map((play) => play?.strikes),
      [0, 0, 0],
    );
  },
);

test("players cannot read, guess, finish, or reveal another player's current round", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await assert.rejects(other.getPlay({ playId: play.id }), {
    code: "FORBIDDEN",
  });
  await assert.rejects(
    other.submitGuess({ playId: play.id, text: "Carmichael" }),
    { code: "FORBIDDEN" },
  );
  await assert.rejects(other.endPlay({ playId: play.id }), {
    code: "FORBIDDEN",
  });
  await player.endPlay({ playId: play.id });
  await assert.rejects(other.revealAnswers({ promptId: 1 }), {
    code: "FORBIDDEN",
  });
  assert.equal(await other.getMyDailyPlay({ promptId: 1 }), null);
});

test(
  "past daily answers may be revealed and ending a round preserves its score",
  { timeout: 15000 },
  async () => {
    assert.equal((await player.revealAnswers({ promptId: 3 })).length, 2);
    const play = await player.startPlay({ promptId: 2, mode: "unlimited" });
    await assert.rejects(player.revealAnswers({ promptId: 2 }), {
      code: "FORBIDDEN",
    });
    await player.submitGuess({ playId: play.id, text: "Carmichael" });
    const ended = await player.endPlay({ playId: play.id });
    assert.equal(ended.status, "finished");
    assert.equal(ended.score, 40);
    assert.equal(ended.guesses.length, 1);
    const answers = await player.revealAnswers({ promptId: 2 });
    assert.equal(
      answers.find((answer) => answer.text === "Carmichael")?.foundByMe,
      true,
    );
    assert.equal(
      answers.find((answer) => answer.text === "Old East")?.foundByMe,
      false,
    );
    const again = await player.endPlay({ playId: play.id });
    assert.deepEqual(again.finishedAt, ended.finishedAt);
    const saved = await memory.select().from(playsTable);
    assert.equal(saved.length, 1);
  },
);

async function ageRound(playId: number, seconds: number) {
  await postgres.exec(
    `UPDATE plays SET started_at = now() - interval '${seconds} seconds' WHERE id = ${playId}`,
  );
}

test("a new round has the full time limit", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  assert.ok(play.secondsLeft > 19 && play.secondsLeft <= 20);
});

test("a resumed round reports the time actually left", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await ageRound(play.id, 15);
  const resumed = await player.getPlay({ playId: play.id });
  assert.ok(resumed.secondsLeft > 4 && resumed.secondsLeft <= 5);
});

test("a guess within the grace period still counts", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await ageRound(play.id, 21);
  const result = await player.submitGuess({
    playId: play.id,
    text: "Carmichael",
  });
  assert.equal(result.result, "correct");
  assert.equal(result.play.secondsLeft, 0);
});

test("a late guess ends the round without scoring or a strike", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await ageRound(play.id, 23);
  const result = await player.submitGuess({
    playId: play.id,
    text: "Carmichael",
  });
  assert.equal(result.result, "timeout");
  assert.equal(result.guess, null);
  assert.equal(result.play.status, "finished");
  assert.equal(result.play.score, 0);
  assert.equal(result.play.strikes, 0);
  assert.equal(result.play.guesses.length, 0);
});

test("a finished round has no time left", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  const ended = await player.endPlay({ playId: play.id });
  assert.equal(ended.secondsLeft, 0);
});

test("an abandoned Unlimited round that ran out of time is replaced on start", async () => {
  const stale = await player.startPlay({ promptId: 2, mode: "unlimited" });
  await ageRound(stale.id, 30);
  const fresh = await player.startPlay({ promptId: 2, mode: "unlimited" });
  assert.notEqual(fresh.id, stale.id);
  assert.ok(fresh.secondsLeft > 19);
  assert.equal((await player.getPlay({ playId: stale.id })).status, "finished");
});

test("best depth is the deepest day of daily plays", async () => {
  const play = (
    promptId: number,
    score: number,
    mode: "daily" | "unlimited" = "daily",
  ) => ({
    profileId: "player",
    promptId,
    mode,
    score,
    status: "finished" as const,
    finishedAt: new Date(),
  });
  await memory
    .insert(playsTable)
    .values([
      play(1, 150),
      play(5, 100),
      play(3, 200),
      play(2, 300, "unlimited"),
      { ...play(6, 99), status: "in_progress", finishedAt: null },
    ]);
  const stats = await statsApiRouter
    .createCaller({ subject: { id: "player" } })
    .getMyStats();
  assert.equal(stats.bestDepth, 250);
  const none = await statsApiRouter
    .createCaller({ subject: { id: "other" } })
    .getMyStats();
  assert.equal(none.bestDepth, 0);
});
