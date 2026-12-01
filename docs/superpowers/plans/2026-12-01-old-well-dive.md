# Old Well Dive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the daily game into one Old Well dive: three questions in order, a 20 second server-enforced timer per question, a pixel-art shaft that scrolls with your score, and a cute light theme across the site.

**Architecture:** The server adds a time limit to plays (`secondsLeft` on every `Play`, a `"timeout"` guess result). Pure dive math (layers, feet to scene offset) lives in `utils/dive.ts`. Pixel art is drawn in code onto a canvas by `components/dive/`. `GameBoard` becomes the dive card and the home page drives the question order. The theme changes by redefining shared CSS classes and tokens.

**Tech Stack:** Next.js 16 app router, React 19, tRPC 11, Drizzle (Postgres, PGlite in tests), Tailwind v4, `node:test` via `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-01-old-well-dive-design.md`

## Global Constraints

- `ROUND_SECONDS = 20`, `GRACE_SECONDS = 2`, both exported from `server/api/scoring.ts` next to `MAX_STRIKES`.
- No new tables or columns. Elapsed time is computed in SQL from `plays.started_at` with the database clock: `extract(epoch from now() - started_at)`.
- Layer feet: Old Well 0, Roots 50, Old bricks 125, Steam tunnels 225, Underground spring 350, Clay and fossils 500, The Golden Ram cave 700. Bottom = 700.
- Colors: background `#e8f2fa`, ink `#1f2340`, card `#ffffff`, Carolina `#7bafd4`, gold `#f5c542`, heart `#ef5b6a`. Light theme only.
- Fonts: Pixelify Sans (headings, numbers, buttons), Atkinson Hyperlegible (body), via `next/font/google`. Remove Inter, Oswald, Orbitron.
- Copy: "Question 1 of 3", "Start the dive", "Descend to question 2", "Descend to question 3", "Descend to the bottom", "Time's up!", "Out of guesses", "You found them all!", "Reached the bottom!", "Play another". No basketball words (period, foul, tip off, layup, buzzer).
- Motion: scene scroll and "+N ft" label only, both off under `prefers-reduced-motion`. No red, flashing, or sound on the timer; the bar turns orange (`#f2a541`) in the last 5 seconds.
- Every commit passes `npm test` and `npx tsc --noEmit`.

## Review Focus

- A guess that arrives after time is up must not score or add a strike, and the round must end as "Time's up!", not as an error message.
- Reloading mid-question resumes with the server's time left, and reloading after time ran out shows "Time's up!" (the browser ends the round once, not in a loop).
- A finished question stays on its end card until Descend is pressed. Refetches must not jump the player ahead.
- Depth past 700 ft clamps at the cave floor; depth 0 shows the surface; the scene never shows blank area.
- Pressing Descend twice quickly starts one play only (button disabled while `startPlay` is pending).

---

### Task 1: Server time limit

**Files:**
- Modify: `server/api/scoring.ts`, `server/models/responses.ts` (`Play`, `GuessResult`), `server/api/loaders.ts` (`loadPlay`), `server/api/routers/game.ts` (`submitGuess`)
- Modify: `docs/SCHEMA_AND_API.md` (Scoring section, `Play` type, `submitGuess` result)
- Test: `tests/game.test.ts`

**Interfaces:**
- Produces: `ROUND_SECONDS: 20`, `GRACE_SECONDS: 2` in `server/api/scoring.ts`.
- Produces: `Play.secondsLeft: number` (seconds, may be fractional, `0` when finished or expired).
- Produces: `GuessResult.result: "correct" | "duplicate" | "wrong" | "timeout"`. On `"timeout"`, `guess` is `null` and `play.status` is `"finished"`.

- [ ] **Step 1: Write failing tests** in `tests/game.test.ts`, using a helper `ageRound(playId: number, seconds: number)` that runs `UPDATE plays SET started_at = now() - interval '<seconds> seconds' WHERE id = <playId>` through `postgres.exec`:

```ts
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
  const result = await player.submitGuess({ playId: play.id, text: "Carmichael" });
  assert.equal(result.result, "correct");
  assert.equal(result.play.secondsLeft, 0);
});

test("a late guess ends the round without scoring or a strike", async () => {
  const play = await player.startPlay({ promptId: 1, mode: "daily" });
  await ageRound(play.id, 23);
  const result = await player.submitGuess({ playId: play.id, text: "Carmichael" });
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
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx tsx --test tests/game.test.ts`
Expected: the five new tests FAIL (`secondsLeft` undefined, result `"correct"` instead of `"timeout"`). Existing tests pass.

- [ ] **Step 3: Implement**
  - Add the two constants to `server/api/scoring.ts`.
  - `Play` gets `secondsLeft: z.number()`; `GuessResult.result` gets `"timeout"`.
  - `loadPlay`: read the elapsed seconds in the same query with Drizzle `extras` (`sql<number>\`extract(epoch from now() - ${playsTable.startedAt})\``), then `secondsLeft = status === "finished" ? 0 : Math.max(0, ROUND_SECONDS - elapsed)`. Postgres returns the epoch as a string; convert with `Number`.
  - `submitGuess`: add the same elapsed expression to the locked `select` of the play row. If `elapsed > ROUND_SECONDS + GRACE_SECONDS`, set the play finished (`status`, `finishedAt`) and return `{ result: "timeout", guessId: null }` before matching. Leave everything else unchanged.
  - Docs: in `docs/SCHEMA_AND_API.md` add `secondsLeft: number` to `Play`, add `"timeout"` to `submitGuess`'s result, and add to Scoring: "Each round has 20 seconds from when it starts. Guesses more than 2 seconds late end the round with result `timeout`: no points, no strike."

- [ ] **Step 4: Run the whole suite**

Run: `npm test && npx tsc --noEmit`
Expected: 44 tests pass, no type errors. (If `tests/game-pages.test.tsx` fails type-checking because its `play` fixture lacks `secondsLeft`, add `secondsLeft: 12` to the fixture.)

- [ ] **Step 5: Commit**

```bash
git add server tests docs/SCHEMA_AND_API.md
git commit -m "Add a 20 second time limit to rounds, enforced by the server"
```

### Task 2: Dive math

**Files:**
- Create: `utils/dive.ts`
- Test: `tests/dive.test.ts`

**Interfaces:**
- Produces, all from `utils/dive.ts`:
  - `type Layer = { name: string; feet: number; sceneY: number }`
  - `LAYERS: Layer[]` with the Global Constraints feet and `sceneY` (top of that layer in scene pixels): 0, 110, 210, 310, 410, 510, 610.
  - `SCENE_WIDTH = 120`, `SCENE_HEIGHT = 720`, `BOTTOM_FEET = 700`, `CAVE_FLOOR_Y = 706`.
  - `layerAt(feet: number): Layer`: the deepest layer whose `feet` is at or above `feet`.
  - `bucketY(feet: number): number`: scene y of the bucket. Linear between consecutive layers (feet to sceneY), from `LAYERS[0]` bucket position `BUCKET_SURFACE_Y = 72` at 0 ft (in the Old Well basin) down to `CAVE_FLOOR_Y - 12` at 700 ft and beyond. For the surface segment interpolate from 72 to `LAYERS[1].sceneY`.

- [ ] **Step 1: Write failing tests**

```ts
test("layers by depth", () => {
  assert.equal(layerAt(0).name, "The Old Well");
  assert.equal(layerAt(49).name, "The Old Well");
  assert.equal(layerAt(50).name, "Roots");
  assert.equal(layerAt(300).name, "Steam tunnels");
  assert.equal(layerAt(700).name, "The Golden Ram cave");
  assert.equal(layerAt(5000).name, "The Golden Ram cave");
});

test("bucket position in the scene", () => {
  assert.equal(bucketY(0), 72);
  assert.equal(bucketY(50), 110);
  assert.equal(bucketY(87.5), 160);
  assert.equal(bucketY(700), 694);
  assert.equal(bucketY(5000), 694);
  assert.equal(bucketY(-10), 72);
});
```

- [ ] **Step 2: Run and see them fail**

Run: `npx tsx --test tests/dive.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `utils/dive.ts`** to the interface above. Add `tests/dive.test.ts` to nothing else: the `npm test` glob already picks it up.

- [ ] **Step 4: Run**

Run: `npm test`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add utils/dive.ts tests/dive.test.ts
git commit -m "Add dive layers and scene math"
```

### Task 3: Pixel-art scene and theme

**Files:**
- Create: `components/dive/art.ts` (drawing code), `components/dive/dive-scene.tsx` (component), `components/dive/hearts.tsx`
- Modify: `styles/globals.css`, `app/layout.tsx`, `components/header.tsx`, `components/game/navigation.tsx`, `components/scoreboard.tsx`
- Source for the art: `.superpowers/brainstorm/35088-1796164776/content/old-well-dive-v5.html` (the approved mockup: `paintScene`, `RAM`, `BUCKET`, `LANTERN`, `GOLDEN`, `PAL`, the heart SVG path). It is untracked; copy from it.

**Interfaces:**
- Consumes: `SCENE_WIDTH`, `SCENE_HEIGHT`, `bucketY`, `layerAt` from `utils/dive.ts`.
- Produces:
  - `paintScene(ctx: CanvasRenderingContext2D): void` and `drawSprite(ctx, rows: string[], x: number, y: number): void`, plus exported `RAM`, `BUCKET`, `LANTERN`, `GOLDEN` in `components/dive/art.ts`, using the layer `sceneY` values from `LAYERS` instead of literal numbers where they mark layer tops. Keep the mockup's fixed RNG seed so the scene is identical on every load.
  - `<DiveScene feet={number} light={number} lantern={boolean} pop={{ key: number; text: string; golden?: boolean } | null} className?={string} />` in `components/dive/dive-scene.tsx`: a client component filling its parent (`absolute inset-0`). It draws the scene once into a canvas (in a `useEffect`) and uses its data URL as a `background-image` scaled to the container width with `image-rendering: pixelated`. The view keeps the bucket at 45% of the container height: `background-position-y = 0.45 * containerHeight - bucketY(feet) * scale`, clamped so the scene never shows past its bottom or top. Transition `background-position` 700ms ease-out, disabled under reduced motion. Draws the rope, the rider (RAM over BUCKET, LANTERN when `lantern`), the lantern glow as a radial gradient whose strength is `light` (0 to 1), and `pop` as a floating label that animates up and fades (replayed by `key`). The surface view (feet 0) shows the Old Well.
  - `<Hearts used={number} max={number} />` in `components/dive/hearts.tsx`: `max` pixel hearts, `used` of them grey, with sr-only text `"{used} of {max} wrong answers"`.
  - `components/scoreboard.tsx` keeps `GoldenRamTag` and `RarityMeter` (restyled; its label becomes `rarityName(rarity)`: 90+ "Bottom of the well", 65+ "Deep", 35+ "Midway", else "Shallow"). Remove `periodLabel`, `Fouls`, `ScoreCell`, `shotName` once Task 4 stops using them (in this task, leave them so the build stays green).

- [ ] **Step 1: Theme tokens and fonts**
  - `app/layout.tsx`: load `Pixelify_Sans` (weights 400, 600, 700, variable `--font-pixel`) and `Atkinson_Hyperlegible` (400, 700, `--font-body`); `forcedTheme="light"`.
  - `styles/globals.css`: replace the Dean Dome block with the Global Constraints colors (`--background #e8f2fa`, `--foreground #1f2340`, `--card #fff`, `--primary #7bafd4`, `--primary-foreground #1f2340`, `--border #1f2340`, `--muted-foreground #4a5070`, `--gold`, `--heart`, `--ink`), `--font-sans` = body font, `--font-display` = pixel font. Remove the arena body gradient and `argyle-band`. Redefine the shared classes so every page changes with no markup edits: `.scoreboard` and `.scoreboard-cell` (white, 2px ink border, 14px radius, `4px 4px 0` ink shadow), `.led` and `.led-blue` (pixel font, tabular numbers, ink and Carolina, no glow), `.label-caps` (pixel font, sentence case, no letter-spacing, 0.8rem, muted), `.font-display` (pixel font, no uppercase). Restyle `components/ui/button.tsx` default variant: Carolina fill, 2px ink border, 12px radius, `2px 2px 0` ink shadow, pixel font; outline variant white fill with the same border.
- [ ] **Step 2: Header and navigation** to the new look (white bar with ink bottom border; nav as a white outlined pill row, active tab filled Carolina). Remove the argyle band.
- [ ] **Step 3: Art, scene, hearts** as specified in Interfaces.
- [ ] **Step 4: Verify**

Run: `npm test && npx tsc --noEmit && npm run lint`
Expected: all pass. Then start the dev server, temporarily render `<div className="relative h-[680px] w-[360px]"><DiveScene feet={F} light={0.4} lantern pop={null} /></div>` on a scratch page for F = 0, 300, 700 and 2000, screenshot each, and compare with the mockup's phone screens (surface shows the Old Well; 300 ft shows the steam tunnels; 700 and 2000 show the cave floor with no blank area). Delete the scratch page. Screenshot `/`, `/leaderboard`, `/stats`, `/login` to confirm the theme applies.

- [ ] **Step 5: Commit**

```bash
git add app components styles
git commit -m "Old Well theme and pixel-art dive scene"
```

### Task 4: The dive card and question order

**Files:**
- Modify: `components/game/board.tsx`, `components/game/reveal.tsx`, `app/home-page.tsx`, `app/unlimited/[promptId]/round.tsx`, `components/scoreboard.tsx` (remove the unused basketball pieces)
- Create: `components/dive/use-seconds-left.ts`, `components/dive/dive-results.tsx`
- Test: `tests/game-pages.test.tsx`, `tests/dive-timer.test.ts`

**Interfaces:**
- Consumes: Task 1 `Play.secondsLeft`, `"timeout"`, `ROUND_SECONDS`; Task 2 `layerAt`, `BOTTOM_FEET`; Task 3 `DiveScene`, `Hearts`, `GoldenRamTag`.
- Produces:
  - `remainingAt(secondsLeft: number, receivedAt: number, now: number): number` in `components/dive/use-seconds-left.ts`: `max(0, secondsLeft - (now - receivedAt) / 1000)`. And `useSecondsLeft(play: Play | undefined): number`, which restarts from `play.secondsLeft` whenever a new `Play` object arrives and ticks with `requestAnimationFrame`.
  - `endReason(play: Play): "time" | "guesses" | "all"` in `components/game/board.tsx`: `"guesses"` if `strikes >= maxStrikes`, `"all"` if every answer is found, else `"time"`. Titles: "Time's up!", "Out of guesses", "You found them all!".
  - `GameBoard` props become `{ prompt; mode; signedIn; depthBefore?: number; questionNumber?: number; questionCount?: number; onDescend?: () => void; descendLabel?: string; startOnMount?: boolean }`. `depthBefore` defaults to 0 and is added to `play.score` for the scene's feet.
  - `<DiveResults plays={Play[]} />` in `components/dive/dive-results.tsx`: total feet, "Reached the bottom!" when total ≥ `BOTTOM_FEET` else `You reached ${layerAt(total).name.toLowerCase()}` (for example "You reached steam tunnels" becomes "You reached the steam tunnels": prefix "the " unless the name already starts with "The"), Golden Rams found, then an `AnswerReveal` per play under its question text.

Card states in `GameBoard` (scene behind it in a 680px-tall rounded frame, card at the bottom, HUD chips at the top: question steps and `Hearts`; depth "N ft" and the layer name centered under the HUD):
1. Guest: question text, "Sign in to play" link.
2. Signed in, no play yet: "Question N of 3", no question text, one button: `questionNumber === 1 ? "Start the dive" : descendLabel`. Pressing it calls `startPlay`; disabled while pending.
3. In progress: question text, timer bar (width `secondsLeft / ROUND_SECONDS`, orange under 5 s), input and "Drop" submit button, found answers as chips (rare ones, rarity ≥ 65, in gold). Correct answers set the scene `pop` to `+{points} ft` (`+{points} ft, Golden Ram!` when golden). When `useSecondsLeft` reaches 0, call `endPlay` once (guard with a ref).
4. Finished: `endReason` title, "You found N and dropped P ft on this question.", found chips, and the descend button: `onDescend` with `descendLabel` in daily; in Unlimited, the `AnswerReveal` and "Play another" (calls `startPlay` again). Lantern off and `light` 0 when finished by time.
A `"timeout"` guess result shows state 4 directly. `light` while in progress = `0.15 + 0.35 * secondsLeft / ROUND_SECONDS`.

Home page (`app/home-page.tsx`): remove the tabs and the scoreboard total. Keep the existing queries. Hold `current: number | "results"` in state, initialised once, when all three daily play queries have loaded, to the index of the first prompt without a finished play, or `"results"` if all three are finished. Render `GameBoard` for `prompts[current]` with `depthBefore` = sum of earlier plays' scores, `questionNumber = current + 1`, `descendLabel` = "Descend to question {current + 2}" or "Descend to the bottom" for the last, and `onDescend` that advances `current` and sets `startNext = true`. The board is keyed by prompt id and receives `startOnMount={startNext}`; `GameBoard` (new optional prop `startOnMount?: boolean`) calls `startPlay` once after its daily play query loads as null. So a player arriving fresh sees state 2, and a player who pressed Descend goes straight into the question. `"results"` renders `DiveResults`.

- [ ] **Step 1: Write failing tests**

`tests/dive-timer.test.ts`:
```ts
test("time left counts down from what the server sent", () => {
  assert.equal(remainingAt(20, 1000, 1000), 20);
  assert.equal(remainingAt(20, 1000, 6000), 15);
  assert.equal(remainingAt(3, 0, 10_000), 0);
});
```

`tests/game-pages.test.tsx` (replace the four basketball-era board and home tests; keep archive and Unlimited picker tests):
```ts
test("guests see the first question and must sign in", ...)
  // markup has the question, href="/login", no "Start the dive"
test("an unstarted question hides its text behind Start the dive", ...)
  // getMyDailyPlay seeded null: markup matches /Start the dive/, does not match the question text
test("an active question shows the timer, found answers, hearts and depth", ...)
  // play fixture (score 40, strikes 1, secondsLeft 12): matches /Carmichael/, /40 ft/, /1 of 3 wrong answers/, /Drop/; not /Old East/
test("a question that ran out of time waits for Descend", ...)
  // finished play, strikes 0, one answer found of two: matches /Time&#x27;s up!/, /Descend to question 2/; no input
test("the home page opens on the first unfinished question with depth carried over", ...)
  // prompts 1..3; play 1 finished score 120; play 2 null; play 3 null: matches /Question 2 of 3/, /120 ft/
test("the home page shows the dive results when all three are finished", ...)
  // three finished plays scoring 300, 250, 200: matches /Reached the bottom!/, /750 ft/
```
Write each body in the file's existing style (`render`, `setQueryData`, `getQueryKey`). Add `secondsLeft` to every fixture.

- [ ] **Step 2: Run and see them fail**

Run: `npm test`
Expected: the new tests FAIL; `remainingAt` not found.

- [ ] **Step 3: Implement** the hook, `endReason`, the card states, `DiveResults`, the home page order, and the Unlimited round (wrap its board in the same frame; "Play another" as above). Restyle `AnswerReveal` to white rows with ink borders. Then delete `periodLabel`, `Fouls`, `ScoreCell`, `shotName` from `components/scoreboard.tsx` and any leftover basketball copy (`grep -rniE 'period|foul|tip off|buzzer|layup' app components` returns nothing).

- [ ] **Step 4: Verify**

Run: `npm test && npx tsc --noEmit && npm run lint && npm run build`
Expected: all pass. Then in the browser, signed in on the dev server: play question 1 to a timeout (wait 20 s), check "Time's up!" and the scene stays put; press Descend and check question 2 starts with the timer full and depth carried over; reload mid-question and check the timer resumes, not resets; finish all three and check the results. Check at 375px wide.

- [ ] **Step 5: Commit**

```bash
git add app components tests
git commit -m "Play the daily questions as one Old Well dive"
```

### Task 5: The rest of the site

**Files:**
- Modify as needed: `app/leaderboard/leaderboard-page.tsx`, `app/stats/stats-page.tsx`, `components/stats/*`, `app/profile/[handle]/profile-page.tsx`, `app/friends/friends-page.tsx`, `app/archive/page.tsx`, `app/unlimited/page.tsx`, `components/game/category-picker.tsx`, `app/login/page.tsx`, `app/signup/page.tsx`, `app/settings/settings-page.tsx`, `docs/PROJECT_DESCRIPTION.md`, `README.md`

**Interfaces:**
- Consumes: Task 3's classes and tokens. No new exports.

- [ ] **Step 1: Screenshot every page listed** on the dev server at 1280px and 375px wide.
- [ ] **Step 2: Fix what looks wrong** under the new theme: leftover dark-theme colors (`bg-white/5`, `text-carolina` on white with poor contrast, `shadow-[...]` glows, `opacity-80`). Replace with the theme's ink, white and Carolina. Text contrast must be at least 4.5:1 (Carolina `#7bafd4` text on white fails; use it for fills only, ink for text).
- [ ] **Step 3: Docs.** `docs/PROJECT_DESCRIPTION.md`: describe the dive (three questions in order, 20 second timer, depth = points, reach the Golden Ram cave). `README.md`: the `/` line becomes "today's dive: three questions in order".
- [ ] **Step 4: Verify**

Run: `npm test && npx tsc --noEmit && npm run lint && npm run build`
Expected: all pass. Re-screenshot the pages.

- [ ] **Step 5: Commit**

```bash
git add app components docs README.md
git commit -m "Apply the Old Well look to every page"
```
