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
import { GameBoard } from "@/components/game/board";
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

test("guests can see the prompt and must sign in to play", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "daily", signedIn: false }),
  );
  assert.match(markup, /Name a UNC residence hall/);
  assert.match(markup, /href="\/login"/);
  assert.doesNotMatch(markup, /Your answer|Carmichael|Old East/);
});

test("an active board shows saved answers, score, strikes, and guess input without revealing answers", () => {
  const markup = render(
    createElement(GameBoard, { prompt, mode: "daily", signedIn: true }),
    (client) => {
      client.setQueryData(
        getQueryKey(api.game.getMyDailyPlay, { promptId: 1 }, "query"),
        play,
      );
    },
  );
  assert.match(markup, /Your answer/);
  assert.match(markup, /Carmichael/);
  assert.match(markup, /\+40/);
  assert.match(markup, /1\/2/);
  assert.match(markup, /1\/3/);
  assert.match(markup, /Wrong guesses: wrong/);
  assert.doesNotMatch(markup, /Old East|Round complete|All answers/);
});

test("the home page totals all three daily scores and reports completed rounds", () => {
  const prompts = [1, 2, 3].map((id) => ({ ...prompt, id, dailyPosition: id }));
  const markup = render(
    createElement(HomePage, { user: { id: "player" } }),
    (client) => {
      client.setQueryData(
        getQueryKey(api.prompts.getDailyPrompts, undefined, "query"),
        prompts,
      );
      for (const dailyPrompt of prompts) {
        client.setQueryData(
          getQueryKey(
            api.game.getMyDailyPlay,
            { promptId: dailyPrompt.id },
            "query",
          ),
          {
            ...play,
            id: dailyPrompt.id,
            prompt: dailyPrompt,
            status: "finished",
            score: dailyPrompt.id * 40,
          },
        );
      }
      client.setQueryData(
        getQueryKey(api.game.revealAnswers, { promptId: 1 }, "query"),
        [],
      );
    },
  );
  assert.match(markup, /Daily score: 240/);
  assert.match(markup, /3\/3 rounds complete/);
  assert.match(markup, /completed today&#x27;s challenge/);
  assert.match(markup, /Round complete/);
  assert.doesNotMatch(
    markup,
    /Your answer|Start or resume round|Play this prompt again/,
  );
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
  assert.match(markup, /Round complete/);
  assert.match(markup, /Found this round/);
  assert.match(markup, /Missed/);
  assert.match(markup, /Golden Ram/);
  assert.match(markup, /95 pts \+ 250 bonus/);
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
