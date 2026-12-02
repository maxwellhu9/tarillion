import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { getQueryKey } from "@trpc/react-query";
import superjson from "superjson";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import HomePage from "@/app/(site)/home-page";
import ArchivePage from "@/app/(site)/archive/page";
import UnlimitedPage from "@/app/(site)/unlimited/page";
import DivePage from "@/app/dive/dive-page";
import { endReason, GameBoard } from "@/components/game/board";
import { AnswerReveal } from "@/components/game/reveal";
import { api, type RouterOutputs } from "@/utils/trpc/api";

type Play = RouterOutputs["game"]["getPlay"];
type Prompt = RouterOutputs["prompts"]["getPrompt"];
const prompt: Prompt = {
  id: 1,
  question: "Name a UNC residence hall",
  category: {
    id: 1,
    slug: "campus",
    name: "Campus",
    description: null,
    iconUrl: null,
  },
  dailyDate: "2026-11-29",
  dailyPosition: 1,
  answerCount: 2,
};
const play: Play = {
  id: 1,
  prompt,
  mode: "daily",
  status: "in_progress",
  score: 40,
  strikes: 1,
  maxStrikes: 1,
  secondsLeft: 12,
  foundGolden: false,
  startedAt: new Date("2026-11-29T12:00:00Z"),
  finishedAt: null,
  guesses: [
    {
      id: 1,
      rawText: "Carmichael Hall",
      matchedAnswer: "Carmichael",
      points: 40,
      isGolden: false,
      guessedAt: new Date(),
    },
    {
      id: 2,
      rawText: "wrong",
      matchedAnswer: null,
      points: 0,
      isGolden: false,
      guessedAt: new Date(),
    },
  ],
};

function render(
  element: ReactElement,
  seed: (client: QueryClient) => void = () => {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  seed(queryClient);
  const client = api.createClient({
    links: [
      httpBatchLink({
        url: "http://localhost/api/trpc",
        transformer: superjson,
      }),
    ],
  });
  const markup = renderToStaticMarkup(
    <api.Provider client={client} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <PathnameContext.Provider value="/">{element}</PathnameContext.Provider>
      </QueryClientProvider>
    </api.Provider>,
  );
  queryClient.clear();
  return markup;
}

const prompts = [1, 2, 3].map((id) => ({
  ...prompt,
  id,
  dailyPosition: id,
  question: `Question text ${id}`,
}));
const finished = (id: number, score: number): Play => ({
  ...play,
  id,
  prompt: prompts[id - 1],
  status: "finished",
  score,
  secondsLeft: 0,
});
function seedDaily(client: QueryClient, plays: (Play | null)[]) {
  client.setQueryData(
    getQueryKey(api.prompts.getDailyPrompts, undefined, "query"),
    prompts,
  );
  plays.forEach((dailyPlay, i) =>
    client.setQueryData(
      getQueryKey(api.game.getMyDailyPlay, { promptId: i + 1 }, "query"),
      dailyPlay,
    ),
  );
}

const guess = (
  rawText: string,
  matchedAnswer: string | null,
  isGolden = false,
) => ({
  id: 1,
  rawText,
  matchedAnswer,
  points: matchedAnswer ? 40 : 0,
  isGolden,
  guessedAt: new Date(),
});
const done: Play = { ...play, status: "finished", secondsLeft: 0 };

test("endReason says why a finished question ended", () => {
  assert.equal(
    endReason({ ...done, guesses: [guess("Carmichael Hall", "Carmichael")] }),
    "correct",
  );
  assert.equal(
    endReason({ ...done, guesses: [guess("old east", "Old East", true)] }),
    "golden",
  );
  // Wrong guesses don't end a question; the correct one after them does.
  assert.equal(
    endReason({
      ...done,
      guesses: [guess("Nope", null), guess("Carmichael Hall", "Carmichael")],
    }),
    "correct",
  );
  assert.equal(endReason({ ...done, guesses: [guess("Nope", null)] }), "time");
  assert.equal(endReason({ ...done, guesses: [] }), "time");
});

test("a live time warning and a separate alert region are always present", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "daily", signedIn: true }),
    (client) =>
      client.setQueryData(
        getQueryKey(api.game.getMyDailyPlay, { promptId: 1 }, "query"),
        { ...play, secondsLeft: 4.5 },
      ),
  );
  assert.match(markup, /role="status" aria-live="polite"/);
  assert.match(markup, /role="alert"/);
  assert.match(markup, /5 seconds left/);
});

test("guests see the question and must sign in", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "unlimited", signedIn: false }),
  );
  assert.match(markup, /Name a UNC residence hall/);
  assert.match(markup, /href="\/login"/);
  assert.doesNotMatch(markup, /Start the dive/);
});

test("an unstarted question hides its text behind Start the dive", () => {
  const markup = render(
    createElement(GameBoard, {
      prompt,
      mode: "daily",
      signedIn: true,
      questionNumber: 1,
      questionCount: 3,
    }),
    (client) =>
      client.setQueryData(
        getQueryKey(api.game.getMyDailyPlay, { promptId: 1 }, "query"),
        null,
      ),
  );
  assert.match(markup, /Question 1 of 3/);
  assert.match(markup, /Start the dive/);
  assert.doesNotMatch(markup, /Name a UNC residence hall/);
});

test("an active question shows the timer, one answer box and depth", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "daily", signedIn: true }),
    (client) =>
      client.setQueryData(
        getQueryKey(api.game.getMyDailyPlay, { promptId: 1 }, "query"),
        { ...play, score: 0, guesses: [] },
      ),
  );
  assert.match(markup, /Name a UNC residence hall/);
  assert.match(markup, /role="progressbar"/);
  assert.match(markup, /0 ft/);
  assert.match(markup, /Drop/);
  assert.equal(markup.match(/<input/g)?.length, 1);
  assert.doesNotMatch(markup, /wrong answers/);
});

test("time running out after wrong guesses waits for Descend", () => {
  const markup = render(
    createElement(GameBoard, {
      prompt,
      mode: "daily",
      signedIn: true,
      questionNumber: 1,
      questionCount: 3,
      descendLabel: "Descend to question 2",
      onDescend: () => {},
    }),
    (client) =>
      client.setQueryData(
        getQueryKey(api.game.getMyDailyPlay, { promptId: 1 }, "query"),
        { ...done, score: 0, guesses: [guess("Nope", null)] },
      ),
  );
  assert.match(markup, /Time&#x27;s up!/);
  assert.match(markup, /No answer in time/);
  assert.doesNotMatch(markup, /Not an answer/);
  assert.match(markup, /\+0 ft/);
  assert.match(markup, /Descend to question 2/);
  assert.match(markup, /<h2 tabindex="-1"/);
  assert.doesNotMatch(markup, /<input/);
});

test("a correct answer says Nice find! with the feet dropped", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "daily", signedIn: true }),
    (client) =>
      client.setQueryData(
        getQueryKey(api.game.getMyDailyPlay, { promptId: 1 }, "query"),
        { ...done, guesses: [guess("Carmichael Hall", "Carmichael")] },
      ),
  );
  assert.match(markup, /Nice find!/);
  assert.match(markup, /Your answer: Carmichael Hall/);
  assert.match(markup, /\+40 ft/);
});

test("the home page asks guests to sign in instead of descending", () => {
  const markup = render(createElement(HomePage, { user: null }), (client) =>
    seedDaily(client, []),
  );
  assert.match(markup, /Sign in to dive/);
  assert.match(
    markup,
    /Three questions, 20 seconds each to find a right answer\./,
  );
  assert.doesNotMatch(markup, /href="\/dive"/);
});

test("the home page offers Descend before today's dive", () => {
  const markup = render(
    createElement(HomePage, { user: { id: "player" } }),
    (client) => seedDaily(client, [null, null, null]),
  );
  assert.match(markup, /Descend/);
  assert.match(markup, /href="\/dive"/);
});

test("the home page shows today's result once the dive is finished", () => {
  const markup = render(
    createElement(HomePage, { user: { id: "player" } }),
    (client) =>
      seedDaily(client, [finished(1, 120), finished(2, 90), finished(3, 60)]),
  );
  assert.match(markup, /You reached 270 ft/);
  assert.match(markup, /See your results/);
  assert.doesNotMatch(markup, />Descend</);
});

test("the dive opens on the first unfinished question with depth carried over", () => {
  const markup = render(
    createElement(DivePage, { user: { id: "player" } }),
    (client) =>
      seedDaily(client, [
        finished(1, 120),
        { ...play, id: 2, prompt: prompts[1], score: 0, guesses: [] },
        null,
      ]),
  );
  assert.match(markup, /Question 2 of 3/);
  assert.equal(markup.match(/<input/g)?.length, 1);
  assert.match(markup, /120 ft/);
});

test("the dive shows the results when all three are finished", () => {
  const markup = render(
    createElement(DivePage, { user: { id: "player" } }),
    (client) => {
      seedDaily(client, [finished(1, 300), finished(2, 250), finished(3, 200)]);
      for (const id of [1, 2, 3])
        client.setQueryData(
          getQueryKey(api.game.revealAnswers, { promptId: id }, "query"),
          [],
        );
    },
  );
  assert.match(markup, /Reached the bottom!/);
  assert.match(markup, /750 ft/);
  assert.match(markup, /Question text 3/);
  assert.match(markup, /href="\/"/);
  // Each question is a collapsed <details> with a one-line summary.
  assert.equal(markup.match(/<details/g)?.length, 3);
  assert.doesNotMatch(markup, /<details[^>]* open/);
  assert.match(markup, /\+300 ft/);
});

test("guests on the dive see the surface and sign in", () => {
  const markup = render(createElement(DivePage, { user: null }), (client) =>
    seedDaily(client, []),
  );
  assert.match(markup, /Sign in to dive/);
  assert.doesNotMatch(markup, /<input/);
});

test("the reveal shows this round's found and missed answers even after earlier Unlimited attempts", () => {
  const markup = render(
    createElement(AnswerReveal, { play: { ...play, status: "finished" } }),
    (client) => {
      client.setQueryData(
        getQueryKey(api.game.revealAnswers, { promptId: 1 }, "query"),
        [
          {
            id: 1,
            text: "Carmichael",
            rarity: 40,
            foundRate: 0.6,
            isGolden: false,
            foundByMe: true,
          },
          {
            id: 2,
            text: "Old East",
            rarity: 95,
            foundRate: 0.05,
            isGolden: true,
            foundByMe: true,
          },
        ],
      );
    },
  );
  assert.match(markup, /Found this round/);
  assert.match(markup, /Missed/);
  assert.match(markup, /Golden Ram/);
  assert.match(markup, /95 ft \+ 250 bonus/);
});

test("archive renders category options, playable prompt links, and pagination", () => {
  const markup = render(createElement(ArchivePage), (client) => {
    client.setQueryData(
      getQueryKey(api.categories.getCategories, undefined, "query"),
      [prompt.category],
    );
    client.setQueryData(
      getQueryKey(api.prompts.getArchive, { limit: 12 }, "infinite"),
      {
        pages: [{ items: [prompt], nextCursor: 12 }],
        pageParams: [undefined],
      },
    );
  });
  assert.match(markup, /<option value="campus">Campus<\/option>/);
  assert.match(markup, /Name a UNC residence hall/);
  assert.match(markup, /href="\/unlimited\/1"/);
  assert.match(markup, /Load more prompts/);
});

test("Unlimited renders category options and a link to the random prompt", () => {
  const markup = render(createElement(UnlimitedPage), (client) => {
    client.setQueryData(
      getQueryKey(api.categories.getCategories, undefined, "query"),
      [prompt.category],
    );
    client.setQueryData(getQueryKey(api.prompts.getRandomPrompt, {}, "query"), {
      ...prompt,
      dailyDate: null,
      dailyPosition: null,
    });
  });
  assert.match(markup, /<option value="campus">Campus<\/option>/);
  assert.match(markup, /Find a random prompt/);
  assert.match(markup, /href="\/unlimited\/1"/);
  assert.match(markup, /Play this prompt/);
});
