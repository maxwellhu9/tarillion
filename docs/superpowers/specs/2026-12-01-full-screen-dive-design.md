# Full-screen dive, one answer per question: design

Date: 2026-12-01. Builds on `2026-12-01-old-well-dive-design.md` (PR #10). Mockup: `.superpowers/brainstorm/42558-1796169210/content/full-screen-dive-v2.html`.

## Why

The dive lives in a phone-sized box in the middle of the page, which wastes most of a laptop screen. We want a real home page, then a game that fills the whole screen, with more UNC buildings, mascots and lore to look at. Answering as many as you can in 20 seconds also feels frantic; one considered answer per question fits "pick the rarest answer you're sure of" better.

## Decisions

### One answer per question
- Each question accepts exactly one guess. A correct guess scores its rarity (5 to 100 ft), plus 250 ft for the Golden Ram. A wrong guess scores 0 and the bucket stays put. Either way the question ends right after the guess.
- The 20 second timer stays. If it runs out with no answer, the question scores 0 ("Time's up!").
- Strikes and hearts go away. End titles: "Nice find!" (correct), "Golden Ram!" (Golden Ram), "Not an answer" (wrong), "Time's up!" (timeout). The card then shows the answer you gave, the feet you dropped and the Descend button.
- Three questions per day, as now.

### Depths, rescaled for one answer
Layer tops in feet: The Old Well 0, Roots 20, Old bricks 50, Steam tunnels 90, Underground spring 140, Clay and fossils 200, The Golden Ram cave 300. "Reached the bottom!" at 300 ft. (Three strong answers reach the clay; reaching the cave takes a Golden Ram or near-perfect answers.)

### Pages
- `/` is the home page: the surface scene fills the page behind the header. A card shows today's date, the three categories, your streak and best depth (signed in), and a big Descend button. Guests get "Sign in to dive". If today's dive is finished, the card shows your result and a link to the results.
- `/dive` is the game: no header or navigation, the scene fills the whole viewport, an Exit chip returns home. Reloading resumes where you were. The finished dive shows results on the same screen.
- `/unlimited/[promptId]` uses the same full-screen game for one question.

### The wider scene
- The scene is redrawn 480 pixels wide (still 720 tall). The shaft stays in the middle (center x = 240); the existing art is the middle 120 pixels.
- Both sides get lore per layer. Surface: Bell Tower, South Building, the Davie Poplar, students, Rameses grazing. Roots: a buried time capsule. Old bricks: the 1793 cornerstone. Steam tunnels: a lost umbrella, an old Carolina sign. Spring: a turtle, fish. Clay: shark teeth, a ram skull. Cave: the Golden Ram statue and crystals.
- The scene scales with whole-pixel steps so its width covers the viewport (at least 3x); phones see the middle strip. The bucket stays at about 40% of the viewport height.
- A depth gauge on the left edge shows the layer names and a marker at your depth (hidden under 640px wide).

### Question bank
Add 3 daily prompts per day for December 6 to December 19 (42 prompts), spread across all six categories, including Dining. Each has 12 or more answers with aliases, base rarities, and one niche Golden Ram (base rarity 90+). Answers are checked against sources. They are added to the seed file only; running the seed against the shared database is the team's call.

## Not changing
Schema, scoring formula (rarity), leaderboards and stats queries, the server's 20 second limit and grace.

## Testing
Server: a second guess on a play is rejected; a wrong first guess finishes the play with 0. Pages: home card states; the game's end card for each outcome; one answer box only. Math: the new layer depths. Seed: every new prompt has a Golden Ram and at least 12 answers, and no two prompts share a date and position.
