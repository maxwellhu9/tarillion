import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { db } from "@/server/db";
import { relations } from "@/server/db/relations";
import { resetDemoPlayer } from "@/server/db/reset-demo";

const postgres = new PGlite();
const memory = drizzle({ client: postgres, relations });
const original = { transaction: db.transaction };

before(async () => {
  await postgres.exec(`
    CREATE TABLE profiles (id text PRIMARY KEY, name text NOT NULL, handle text NOT NULL UNIQUE,
      avatar_url text, created_at timestamp NOT NULL DEFAULT now());
    CREATE TABLE answers (id serial PRIMARY KEY, prompt_id integer NOT NULL, text text NOT NULL,
      aliases text[] NOT NULL DEFAULT '{}', base_rarity integer NOT NULL DEFAULT 50,
      is_golden boolean NOT NULL DEFAULT false, times_found integer NOT NULL DEFAULT 0);
    CREATE TABLE plays (id serial PRIMARY KEY, profile_id text NOT NULL REFERENCES profiles(id),
      prompt_id integer NOT NULL, mode text NOT NULL, status text NOT NULL DEFAULT 'finished',
      score integer NOT NULL DEFAULT 0, strikes integer NOT NULL DEFAULT 0,
      found_golden boolean NOT NULL DEFAULT false, started_at timestamp NOT NULL DEFAULT now(),
      finished_at timestamp);
    CREATE TABLE guesses (id serial PRIMARY KEY, play_id integer NOT NULL REFERENCES plays(id),
      answer_id integer REFERENCES answers(id), raw_text text NOT NULL,
      points integer NOT NULL DEFAULT 0, guessed_at timestamp NOT NULL DEFAULT now());

    INSERT INTO profiles (id, name, handle) VALUES ('d', 'Demo', 'demo'), ('r', 'Real', 'real');
    -- Answer 1 found by the demo once and the real player once; answer 2 by the demo only.
    INSERT INTO answers (prompt_id, text, times_found) VALUES (1, 'Carmichael', 2), (1, 'Old East', 1);
    INSERT INTO plays (profile_id, prompt_id, mode) VALUES ('d', 1, 'daily'), ('d', 2, 'unlimited'), ('r', 1, 'daily');
    INSERT INTO guesses (play_id, answer_id, raw_text) VALUES
      (1, NULL, 'nope'), (1, 1, 'carmichael'), (2, 2, 'old east'), (3, 1, 'carmichael');
  `);
  Object.assign(db, { transaction: memory.transaction.bind(memory) });
});

after(async () => {
  Object.assign(db, original);
  await postgres.close();
});

test("only handles starting with demo can be reset", async () => {
  await assert.rejects(resetDemoPlayer("real"), /only demo accounts/i);
});

test("an unknown demo handle is reported", async () => {
  await assert.rejects(resetDemoPlayer("demo-nobody"), /no player/i);
});

test("resetting a demo player removes its plays and undoes its found counts", async () => {
  const result = await resetDemoPlayer("demo");
  assert.deepEqual(result, { plays: 2, guesses: 3 });

  const plays = await postgres.query<{ profile_id: string }>(
    "SELECT profile_id FROM plays",
  );
  assert.deepEqual(
    plays.rows.map((r) => r.profile_id),
    ["r"],
  );
  const guesses = await postgres.query("SELECT id FROM guesses");
  assert.equal(guesses.rows.length, 1);
  const answers = await postgres.query<{ text: string; times_found: number }>(
    "SELECT text, times_found FROM answers ORDER BY id",
  );
  assert.deepEqual(answers.rows, [
    { text: "Carmichael", times_found: 1 },
    { text: "Old East", times_found: 0 },
  ]);

  // Running it again is harmless.
  assert.deepEqual(await resetDemoPlayer("demo"), { plays: 0, guesses: 0 });
});
