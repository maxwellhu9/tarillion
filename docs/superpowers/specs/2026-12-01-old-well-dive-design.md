# Old Well dive: design

Date: 2026-12-01. Author: Ethan Tran, with Claude.

## Why

Today's game screen is a dark Dean Dome scoreboard where all three daily prompts can be picked from tabs. We want the game to feel cute, modern, and like a descent: you start at the Old Well and try to reach the bottom, and the rarer your answers, the deeper you go. The three daily questions come one at a time with a short, gentle timer, so a day's game is one quick dive.

## Goals

- One dive per day. Questions 1, 2, and 3 are played in order, and your depth carries over between them.
- Depth in feet = points. Rare answers drop you further. A Golden Ram answer drops you 250 ft more.
- The background is a pixel-art shaft below the Old Well that scrolls as you sink, through seven layers.
- A 20 second timer per question, enforced by the server so the leaderboard is fair.
- Between questions the game waits for the player: "Time's up!" (or "Out of guesses") and a Descend button.
- A cute, modern look across the whole site, replacing the scoreboard theme.

## Non-goals

- No new database tables or columns. A dive is today's three daily plays.
- No sound, no avatars, no sharing image. The Share button in the mockup is out of scope.
- No change to how answers are matched or how rarity is scored.

## Anti-goals

- The timer must not feel stressful: no ticking sound, no flashing, no red countdown.
- Reloading the page must not reset the timer or give extra time.
- Players must never lose saved progress because of the new flow (a reload resumes where they were).

## Approaches considered

- A. Browser-only timer. Simplest, but anyone can block the "time's up" call and keep guessing, which hurts the daily leaderboard.
- **B. Browser timer, enforced by the server (chosen).** Same experience as A. The server also rejects guesses that arrive after the round's time is up, and finishes the round. About 10 lines in the game router, no schema change.
- C. A new "dive" table tying the three plays together. Not needed: the three daily plays already add up to the day's score.

## The dive

Layers, in feet from the surface (tunable constants in one place):

| Feet | Layer | Look |
| --- | --- | --- |
| 0 | The Old Well | Carolina-blue sky, clouds, dogwoods, brick path, the Old Well rotunda |
| 50 | Roots | Brown dirt, oak roots, a worm |
| 125 | Old bricks | Red brick foundations |
| 225 | Steam tunnels | Dark tunnel, copper pipes, red valves, steam |
| 350 | Underground spring | Blue water, ripples, bubbles, two fish |
| 500 | Clay and fossils | Red clay, shark teeth, a shell |
| 700 | The Golden Ram cave | Dark purple, gold and purple crystals, a gold glow at the bottom |

Depth is the day's total score so far (sum of the three daily plays), shown as "486 ft" with the current layer's name. In Unlimited, depth is that one play's score.

Rameses rides a wooden bucket on a rope down the middle of the shaft, with a small lantern. The scene scrolls smoothly to the new depth after each correct answer, and a "+74 ft" label floats up beside the bucket. The Golden Ram adds a gold "+250 Golden Ram" label.

Below 700 ft the scene stays at the cave floor.

## Flow

Daily:

1. The page opens on the first question you haven't finished. If all three are done, it shows the results.
2. Before a question starts, the card shows the question number and a Descend button (question 1's button says "Start the dive"). The timer only starts when you press it.
3. During a question: question text, the timer bar, the answer input, the answers found so far, and three hearts for wrong answers.
4. The question ends when the timer runs out, on the third wrong answer, or when every answer is found. The card then says "Time's up!", "Out of guesses", or "You found them all!", lists what you found and how far you dropped on this question, and shows "Descend to question 2" (or 3). After question 3 the button is "Descend to the bottom".
5. The results screen shows total depth, the deepest layer reached, Golden Rams found, and all answers for all three questions with rarity (the existing reveal, restyled). "Reached the bottom!" only if depth is at least 700 ft; otherwise "You reached the steam tunnels" and so on.

Unlimited: the same card and scene for one question. After it ends, the card shows the answers and "Play another".

Guests see the scene at the surface and the first question, with "Sign in to play".

## Timer

- 20 seconds per question, defined once as a shared constant (`ROUND_SECONDS`) next to `MAX_STRIKES` in `server/api/scoring.ts`.
- The server sends `secondsLeft` with each play, computed from `started_at` and the database's own clock, so a wrong clock on the player's device doesn't matter. The browser counts down from that.
- The bar drains smoothly, turns orange in the last 5 seconds, and the lantern's light dims with it. When it reaches zero, the browser calls `endPlay` and shows "Time's up!".
- The server rejects any guess more than 2 seconds after time is up (to allow for slow connections), finishes the round, and returns the finished play, so the browser shows "Time's up!".
- A reload mid-question resumes with the real time left. If time ran out while the player was away, they see "Time's up!" for that question.
- A player who leaves mid-question and never comes back keeps an unfinished play, which leaderboards already ignore. That's how it works today, so we leave it.
- The server doesn't force the order of the three questions; the page does. Skipping ahead through the API gains nothing, since each question has its own timer.

## Look

- Light theme only. Page background `#e8f2fa`, ink `#1f2340` for text and outlines, white cards, Carolina blue `#7bafd4` for main buttons, gold `#f5c542` for the Golden Ram, red `#ef5b6a` for hearts.
- Cards and buttons have 2-3px ink outlines, rounded corners (12-18px), and a solid offset shadow (4px 4px 0 ink).
- Type: Pixelify Sans for headings, numbers, and buttons. Atkinson Hyperlegible for body text. Both from `next/font/google`, replacing Inter, Oswald, and Orbitron.
- Basketball wording goes away: "periods" become "Question 1 of 3", "fouls" become wrong answers (hearts), "Tip off" becomes "Start the dive", and the shot rarity names (Layup to Buzzer-beater) become the depth layer names.
- Other pages (leaderboard, stats, profile, friends, archive, Unlimited picker, login, signup, settings) get the new look mostly by redefining the shared classes they already use (`scoreboard`, `scoreboard-cell`, `led`, `label-caps`, `font-display`) and the theme colors in `styles/globals.css`, with small per-page fixes where something looks off.
- Motion: the scene scroll and the "+ft" label only. With reduced motion, the scene jumps to the new depth and the label just appears.

## Pixel art

The art is drawn in code at 120 pixels wide (scene is 120 x 720), then scaled up with crisp pixels. It's ported from the approved mockup. Sprites: Rameses, the bucket, the lantern, the Golden Ram, hearts. The scene is drawn once in the browser to a canvas and reused as the background image.

## Testing

- Server: guesses after time is up are rejected and finish the round; guesses within the 2 second grace count; `secondsLeft` is correct for new and resumed plays; existing game tests still pass.
- Pages: the existing page tests are updated for the new wording, plus tests for the question order and the "Time's up!" card with its Descend button.

## Left to the builder

- Exact component split and file names.
- Easing and timing of the scene scroll.
- How each page looks once the shared classes are redefined, within the look above.
- Layout on wide screens (the mockup centers a phone-width game column).
