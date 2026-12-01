import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { getQueryKey } from "@trpc/react-query";
import superjson from "superjson";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import HomePage from "@/app/home-page";
import ArchivePage from "@/app/archive/page";
import UnlimitedPage from "@/app/unlimited/page";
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
  maxStrikes: 3,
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

test("endReason says why a finished question ended", () => {
  assert.equal(endReason({ ...play, strikes: 3 }), "guesses");
  assert.equal(
    endReason({ ...play, prompt: { ...prompt, answerCount: 1 } }),
    "all",
  );
  assert.equal(endReason(play), "time");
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

test("guests see the first question and must sign in", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "daily", signedIn: false }),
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
  assert.match(markup, /Start the dive/);
  assert.doesNotMatch(markup, /Name a UNC residence hall/);
});

test("an active question shows the timer, found answers, hearts and depth", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "daily", signedIn: true }),
    (client) =>
      client.setQueryData(
        getQueryKey(api.game.getMyDailyPlay, { promptId: 1 }, "query"),
        play,
      ),
  );
  assert.match(markup, /Name a UNC residence hall/);
  assert.match(markup, /role="progressbar"/);
  assert.match(markup, /Carmichael/);
  assert.match(markup, /40 ft/);
  assert.match(markup, /1 of 3 wrong answers/);
  assert.match(markup, /Drop/);
  assert.doesNotMatch(markup, /Old East/);
});

test("a question that ran out of time waits for Descend", () => {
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
        { ...play, status: "finished", strikes: 0, secondsLeft: 0 },
      ),
  );
  assert.match(markup, /Time&#x27;s up!/);
  assert.match(markup, /You found 1 and dropped 40 ft on this question/);
  assert.match(markup, /Descend to question 2/);
  assert.match(markup, /<h2 tabindex="-1"/);
  assert.doesNotMatch(markup, /<input/);
});

test("the home page opens on the first unfinished question with depth carried over", () => {
  const markup = render(
    createElement(HomePage, { user: { id: "player" } }),
    (client) => seedDaily(client, [finished(1, 120), null, null]),
  );
  assert.match(markup, /Question 2 of 3/);
  assert.match(markup, /120 ft/);
  assert.doesNotMatch(markup, /Question text/);
});

test("the home page shows the dive results when all three are finished", () => {
  const markup = render(
    createElement(HomePage, { user: { id: "player" } }),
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
