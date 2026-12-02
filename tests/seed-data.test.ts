import assert from "node:assert/strict";
import { test } from "node:test";
import { categories, prompts } from "@/server/db/seed-data";
import { matchAnswer } from "@/server/api/scoring";

const NEW_DATES = Array.from({ length: 17 }, (_, i) => `2026-12-${String(3 + i).padStart(2, "0")}`);
const newPrompts = prompts.filter((p) => p.daily && NEW_DATES.includes(p.daily[0]));

test("every prompt has exactly one Golden Ram with base rarity 90+", () => {
  for (const p of prompts) {
    const golden = p.answers.filter((a) => a.golden);
    assert.equal(golden.length, 1, p.question);
    assert.ok(golden[0].rarity >= 90, p.question);
  }
});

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

test("December 3 to 19 each have positions 1, 2 and 3", () => {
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

const answersOf = (question: string) => {
  const p = prompts.find((q) => q.question === question);
  assert.ok(p, question);
  return p.answers.map((a, id) => ({ ...a, id, aliases: a.aliases ?? [] }));
};

test("a bare surname never wins a Golden Ram (Dec 3–19)", () => {
  for (const p of newPrompts) {
    const answers = p.answers.map((a, id) => ({ ...a, id, aliases: a.aliases ?? [] }));
    for (const a of answers) {
      const words = a.text.replace(/ (II|III|Jr\.?)$/, "").split(" ");
      if (words.length < 2) continue;
      const hit = matchAnswer(words[words.length - 1], answers);
      assert.ok(!hit?.golden, `${p.question}: "${words[words.length - 1]}" matched Golden Ram "${hit?.text}"`);
    }
  }
});

test("common answers from the fact-check are accepted", () => {
  const probes: [question: string, guess: string, expected: string][] = [
    ["Name a current NBA player who played for UNC", "Henri Veesaar", "Henri Veesaar"],
    ["Name a place on or near UNC's campus to see a show, concert or exhibit", "Cat's Cradle", "Cat's Cradle"],
    ["Name a famous musician from North Carolina", "Clay Aiken", "Clay Aiken"],
    ["Name an official UNC website, app or system students use", "Canvas", "Canvas"],
    ["Name a restaurant or food spot in Chapel Hill or Carrboro, past or present (chains count)", "Chipotle", "Chipotle"],
    ["Name a former Tar Heel who won an NBA championship as a player", "Brendan Haywood", "Brendan Haywood"],
    ["Name a break or event on UNC's academic calendar", "Thanksgiving", "Thanksgiving Break"],
    ["Name a mountain or mountain range in North Carolina", "Blue Ridge", "Blue Ridge Mountains"],
  ];
  for (const [question, guess, expected] of probes) {
    assert.equal(matchAnswer(guess, answersOf(question))?.text, expected, `${question}: "${guess}"`);
  }
});
