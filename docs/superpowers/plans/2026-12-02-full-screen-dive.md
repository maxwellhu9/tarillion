# Full-screen Dive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One answer per question, a wider pixel scene with UNC lore, a real home page plus a full-screen `/dive` game, and 42 new daily prompts.

**Architecture:** The server finishes a play after its first guess. `utils/dive.ts` gets the new depths and a 480-wide scene; `components/dive/art.ts` paints the wider scene. The game moves from `app/home-page.tsx` to a new full-screen `app/dive/` route that renders outside the header layout; `/` becomes a home page over the surface scene. Seed data moves to a pure module so tests can check it.

**Tech Stack:** Next.js 16 app router, React 19, tRPC 11, Drizzle (PGlite in tests), Tailwind v4, `node:test` via `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-01-full-screen-dive-design.md` (builds on `docs/superpowers/specs/2026-12-01-old-well-dive-design.md`). Mockup: `.superpowers/brainstorm/42558-1796169210/content/full-screen-dive-v2.html` (untracked; contains the lore sprite drawing code to port).

## Global Constraints

- One guess per question. Correct: rarity (5 to 100) plus 250 for the Golden Ram. Wrong: 0. The play finishes right after the guess. Timeout unchanged (20 s, 2 s grace).
- End titles exactly: "Nice find!", "Golden Ram!", "Not an answer", "Time's up!".
- Layer feet: The Old Well 0, Roots 20, Old bricks 50, Steam tunnels 90, Underground spring 140, Clay and fossils 200, The Golden Ram cave 300. `BOTTOM_FEET = 300`.
- Scene: 480 x 720 pixels, shaft centre x = 240; the existing 120-wide art occupies x 180 to 300. Scale = whole number, at least 3, with `480 * scale >= viewport width`.
- Three questions per day. No schema changes.
- No AI attribution in commits (no Co-Authored-By, no "Generated with").
- Every commit passes `npm test`, `npx tsc --noEmit` and `npm run lint`.

## Review Focus

- A second `submitGuess` on a finished play must be rejected with "This round is over.", never scored (Task 1 test).
- Rapid double submit (Enter twice) must not send two guesses: the input is read-only and Drop disabled while the guess is pending; the server rejects a second guess anyway (Task 1 test). Task 3's active-card test checks there is exactly one `<input`.
- Reloading `/dive` mid-dive resumes the right question with the server's time left (Task 3 keeps the existing start-index logic; test: seeded plays 1 finished, 2 in progress open on question 2).
- The home page for a guest and for a player who finished today must not show a Descend button that starts a new play (Task 3 tests).
- A seed prompt with a missing Golden Ram, fewer than 12 answers, or a duplicate date and position (Task 4 test).

---

### Task 1: One answer per question (server)

**Files:**
- Modify: `server/api/routers/game.ts` (`submitGuess`), `server/api/scoring.ts`, `server/api/loaders.ts`, `server/models/responses.ts`
- Modify: `docs/SCHEMA_AND_API.md` (Scoring), `docs/PROJECT_DESCRIPTION.md`
- Test: `tests/game.test.ts`

**Interfaces:**
- Produces: `submitGuess` finishes the play after the first non-duplicate guess, correct or wrong. `GuessResult.result` stays `"correct" | "duplicate" | "wrong" | "timeout"` (duplicate can no longer happen in practice; keep the type). `Play.strikes` and `Play.maxStrikes` stay in the response (`maxStrikes` becomes 1) so older code compiles; remove `MAX_STRIKES` usage in favour of `MAX_GUESSES = 1` in scoring.ts.

- [ ] **Step 1: Replace the strikes tests** in `tests/game.test.ts` ("three distinct wrong guesses finish a round..." and any that assume several guesses) with:

```ts
test("a correct first answer scores and finishes the question", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  const result = await player.submitGuess({ playId: play.id, text: "Old East" });
  assert.equal(result.result, "correct");
  assert.equal(result.play.status, "finished");
  assert.equal(result.play.score, 95 + 250);
});

test("a wrong first answer scores 0 and finishes the question", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  const result = await player.submitGuess({ playId: play.id, text: "Nope Hall" });
  assert.equal(result.result, "wrong");
  assert.equal(result.play.status, "finished");
  assert.equal(result.play.score, 0);
});

test("a second answer is rejected", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await player.submitGuess({ playId: play.id, text: "Carmichael" });
  await assert.rejects(player.submitGuess({ playId: play.id, text: "Old East" }), /This round is over/);
});
```

- [ ] **Step 2: Run** `npx tsx --test tests/game.test.ts` — the new tests FAIL (play still in progress).
- [ ] **Step 3: Implement**: in `submitGuess`, set the play finished after any correct or wrong guess. Update docs: one answer per question, wrong = 0, no strikes.
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit && npm run lint` — all pass (fix other tests that relied on multiple guesses; `tests/game-pages.test.tsx` may still reference strikes and is rewritten in Task 3, so only adjust what breaks).
- [ ] **Step 5: Commit** `git commit -m "One answer per question"`

### Task 2: New depths and the wide scene

**Files:**
- Modify: `utils/dive.ts`, `components/dive/art.ts`, `components/dive/dive-scene.tsx`
- Test: `tests/dive.test.ts`

**Interfaces:**
- Produces in `utils/dive.ts`: `SCENE_WIDTH = 480`, `SHAFT_X = 240`, `BOTTOM_FEET = 300`, `LAYERS` with the Global Constraints feet (sceneY unchanged: 0, 110, 210, 310, 410, 510, 610), `layerAt`, `bucketY` (same shape, new feet: 0 ft → 72, 20 → 110, 50 → 210, 90 → 310, 140 → 410, 200 → 510, 300 and beyond → 694), and `sceneScale(viewportWidth: number): number` = `Math.max(3, Math.ceil(viewportWidth / 480))`.
- Produces in `components/dive/art.ts`: `paintScene(ctx)` paints 480 x 720. The existing art is drawn in the middle (x offset 180); the sides continue each layer's ground (no repeated trees/well) and carry the spec's lore: surface (Bell Tower, South Building, Davie Poplar, a few students, Rameses grazing), roots (time capsule), old bricks (1793 cornerstone), steam tunnels (lost umbrella, old Carolina sign), spring (turtle, fish), clay (shark teeth, ram skull), cave (crystals across the width; the Golden Ram statue at the bottom centre). Port shapes from the mockup and make them a little more detailed; keep the fixed RNG seed.
- `DiveScene` props unchanged. It scales by `sceneScale(container width)` and centres horizontally on `SHAFT_X`, so narrow screens show the middle strip.

- [ ] **Step 1: Update `tests/dive.test.ts`** to the new feet:

```ts
assert.equal(layerAt(19).name, "The Old Well");
assert.equal(layerAt(20).name, "Roots");
assert.equal(layerAt(100).name, "Steam tunnels");
assert.equal(layerAt(300).name, "The Golden Ram cave");
assert.equal(bucketY(0), 72);
assert.equal(bucketY(20), 110);
assert.equal(bucketY(35), 160);
assert.equal(bucketY(300), 694);
assert.equal(bucketY(1000), 694);
assert.equal(sceneScale(375), 3);
assert.equal(sceneScale(1440), 3);
assert.equal(sceneScale(1920), 4);
```

- [ ] **Step 2: Run** `npx tsx --test tests/dive.test.ts` — FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Verify**: `npm test && npx tsc --noEmit && npm run lint`. The dev server on port 3000 serves this tree: screenshot the home page at desktop and 375 px widths to check the scene centres on the shaft and the sides show lore with no seams.
- [ ] **Step 5: Commit** `git commit -m "Wider dive scene with UNC lore; rescale depths"`

### Task 3: Home page and full-screen game

**Files:**
- Create: `app/dive/page.tsx` (server component: `requireUser`-free, passes the user or null), `app/dive/dive-page.tsx` (client, the current game flow moved from `app/home-page.tsx`), `components/dive/depth-gauge.tsx`
- Modify: `app/home-page.tsx` (becomes the home page), `components/game/board.tsx`, `app/unlimited/[promptId]/round.tsx`, `app/layout.tsx`, `components/dive/dive-frame.tsx`, `components/dive/dive-results.tsx`
- Delete: `components/dive/hearts.tsx`
- Test: `tests/game-pages.test.tsx`

**Interfaces:**
- Consumes: Task 1 (play finishes after one guess), Task 2 (`LAYERS`, `layerAt`, `BOTTOM_FEET`, `DiveScene`).
- Produces: `endReason(play: Play): "correct" | "golden" | "wrong" | "time"` (golden when the guess matched the Golden Ram; wrong when the one guess did not match; time when there is no guess). Titles per Global Constraints.
- Layout: the header and nav must not render on `/dive` and `/unlimited/[promptId]`. Move the header + ScrollArea wrapper out of `app/layout.tsx` into a route group (`app/(site)/layout.tsx` holding every existing page except `dive` and `unlimited/[promptId]`), or render the full-screen routes in a fixed `inset-0` layer above the header; pick the route group.
- `/dive`: full-viewport `DiveScene`; top bar with `Steps`, depth "N ft" and layer name, an "Exit" link to `/`; `DepthGauge` on the left (hidden below 640px); bottom-centred card (max width 560px). Card states: unstarted ("Question N of 3", Start/Descend button), active (question, timer bar, one input, "Drop" button), finished (end title, "Your answer: X", "+N ft", Descend), results (`DiveResults`, with a "Home" link). Guests visiting `/dive` see the surface and "Sign in to dive". Keep the existing start-index, autostart, timer, endPlay-guard and live-region logic.
- `/`: full-page surface `DiveScene` (feet 0) behind the site header; a card (left on desktop, bottom on phones) with today's date, the three categories, "Three questions. One answer each, 20 seconds to give it. Rarer answers drop you deeper.", streak and best depth for signed-in players (from `stats.getMyStats` and today's plays), and a "Descend" link to `/dive`. Guests: "Sign in to dive" link. Finished today: "You reached N ft" and "See your results" linking to `/dive`.
- Unlimited round: the same full-screen card for one question; finished state shows the answer reveal and "Play another" linking to `/unlimited`.

- [ ] **Step 1: Rewrite `tests/game-pages.test.tsx`** dive tests (keep archive/Unlimited picker tests):
  - `endReason` returns "correct", "golden", "wrong", "time" for the four fixtures.
  - Home, guest: matches `/Sign in to dive/`, no `href="/dive"` Descend.
  - Home, signed in, nothing played: matches `/Descend/` and `href="/dive"`.
  - Home, all three finished (scores 120, 90, 60): matches `/You reached 270 ft/` and `/See your results/`.
  - Dive page, play 1 finished and play 2 in progress: matches `/Question 2 of 3/`, one `<input`, and the depth `/\d+ ft/` includes play 1's score.
  - Finished question with a wrong guess: matches `/Not an answer/`, `/Your answer: Nope/`, `/Descend to question 2/`.
- [ ] **Step 2: Run** `npm test` — the new tests FAIL.
- [ ] **Step 3: Implement** the route group, `/dive`, the home page, the gauge, the card states and the Unlimited round. Delete hearts and any strike UI.
- [ ] **Step 4: Verify** `npm test && npx tsc --noEmit && npm run lint && npm run build`, then screenshot `/`, `/dive` (guest) and `/unlimited/<id>` (guest) at 1280 and 375 px. Check `/leaderboard` still has the header.
- [ ] **Step 5: Commit** `git commit -m "Home page and full-screen dive"`

### Task 4: Question bank for December 6 to 19

**Files:**
- Create: `server/db/seed-data.ts` (move `categories`, `prompts`, the `SeedAnswer`/`SeedPrompt` types and helpers like `hall` out of `seed.ts`; export `categories` and `prompts`)
- Modify: `server/db/seed.ts` (import from seed-data), and add 42 prompts to `seed-data.ts`
- Test: `tests/seed-data.test.ts`

**Interfaces:**
- Produces: `export const prompts: SeedPrompt[]` and `export const categories` in `server/db/seed-data.ts`, importable without touching the database.

- [ ] **Step 1: Write `tests/seed-data.test.ts`**:

```ts
test("every prompt has exactly one Golden Ram with base rarity 90+", ...)   // filter golden, length 1, rarity >= 90
test("daily prompts have at least 12 answers", ...)                         // for prompts with daily set
test("no two daily prompts share a date and position", ...)
test("December 6 to 19 each have positions 1, 2 and 3", ...)
test("every category is used by the new prompts, including dining", ...)   // prompts dated 2026-12-06..19
test("no alias matches a different answer in the same prompt", ...)        // matchAnswer(alias, answers).id === own id
```

- [ ] **Step 2: Run** `npx tsx --test tests/seed-data.test.ts` — FAIL (module missing, then dates missing).
- [ ] **Step 3: Move the data, then write the 42 prompts.** Mix all six categories across the two weeks (no category twice in one day). Questions must have a closed, verifiable answer set with an authoritative source (good: UNC dining halls, buildings on Polk Place, UNC-system chancellors of a campus, NCAA titles in a sport, Chapel Hill streets crossing Franklin; bad: open-ended lists like "a restaurant on Franklin Street" whose answers change). Avoid repeating any existing question. Verify every answer against a source with web search and cite sources in the file's header comment like the existing ones. Set base rarities by how well-known each answer is; the Golden Ram is a real but niche answer.
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit && npm run lint` — pass. Do not run `npm run db:seed`.
- [ ] **Step 5: Commit** `git commit -m "Add daily prompts for December 6-19"`
