import assert from "node:assert/strict";
import { test } from "node:test";
import { categories, prompts } from "@/server/db/seed-data";
import { matchAnswer } from "@/server/api/scoring";

const NEW_DATES = Array.from({ length: 14 }, (_, i) => `2026-12-${String(6 + i).padStart(2, "0")}`);
const newPrompts = prompts.filter((p) => p.daily && NEW_DATES.includes(p.daily[0]));

test("every prompt has exactly one Golden Ram with base rarity 90+", () => {
  for (const p of prompts) {
    const golden = p.answers.filter((a) => a.golden);
    assert.equal(golden.length, 1, p.question);
    assert.ok(golden[0].rarity >= 90, p.question);
  }
});

// Some older daily prompts (e.g. 2026-12-03's bordering counties) predate this rule.
test("daily prompts have at least 12 answers", () => {
  for (const p of newPrompts) assert.ok(p.answers.length >= 12, `${p.question}: ${p.answers.length}`);
});

test("no two daily prompts share a date and position", () => {
  const slots = prompts.filter((p) => p.daily).map((p) => p.daily!.join("#"));
  assert.equal(new Set(slots).size, slots.length);
});

test("no two prompts share a question", () => {
  const questions = prompts.map((p) => p.question);
  assert.equal(new Set(questions).size, questions.length);
});

test("December 6 to 19 each have positions 1, 2 and 3", () => {
  for (const date of NEW_DATES) {
    const positions = newPrompts.filter((p) => p.daily![0] === date).map((p) => p.daily![1]).sort();
    assert.deepEqual(positions, [1, 2, 3], date);
  }
});

test("every category is used by the new prompts, including dining", () => {
  const used = new Set(newPrompts.map((p) => p.category));
  for (const c of categories) assert.ok(used.has(c.slug), c.slug);
});

test("no category appears twice on one day", () => {
  for (const date of NEW_DATES) {
    const cats = newPrompts.filter((p) => p.daily![0] === date).map((p) => p.category);
    assert.equal(new Set(cats).size, cats.length, date);
  }
});

test("Toe River is its own answer, not a typo of Tar River", () => {
  const rivers = prompts.find((p) => p.question === "Name a river in North Carolina")!;
  const answers = rivers.answers.map((a, id) => ({ ...a, id, aliases: a.aliases ?? [] }));
  assert.equal(matchAnswer("Toe River", answers)?.text, "Toe River");
});

test("no alias matches a different answer in the same prompt", () => {
  for (const p of prompts) {
    const answers = p.answers.map((a, id) => ({ ...a, id, aliases: a.aliases ?? [] }));
    for (const a of answers) {
      for (const text of [a.text, ...a.aliases]) {
        assert.equal(matchAnswer(text, answers)?.id, a.id, `${p.question}: "${text}" should match "${a.text}"`);
      }
    }
  }
});
