"use client";

import { api, type RouterOutputs } from "@/utils/trpc/api";
import { QueryError } from "./query-error";

type Play = RouterOutputs["game"]["getPlay"];

export function AnswerReveal({ play }: { play: Play }) {
  const answers = api.game.revealAnswers.useQuery(
    { promptId: play.prompt.id },
    { retry: false },
  );
  // The API's foundByMe includes past attempts; this screen describes this round.
  const found = new Set(
    play.guesses.flatMap((guess) =>
      guess.matchedAnswer === null ? [] : [guess.matchedAnswer],
    ),
  );

  return (
    <section aria-label="Round results" className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Round complete</h2>
        <p className="text-muted-foreground mt-1">
          {play.score} points · {found.size} of {play.prompt.answerCount}{" "}
          answers found
        </p>
        {play.foundGolden && (
          <p className="mt-2 font-medium text-amber-600 dark:text-amber-400">
            Golden Ram found! Your score includes the 250 point bonus.
          </p>
        )}
      </div>
      <h3 className="font-semibold">All answers</h3>
      <p className="text-muted-foreground text-sm">
        Rarer answers are worth more. Rarity reflects current scoring; your
        earned points are saved with each guess.
      </p>
      {answers.isPending && <p role="status">Revealing answers…</p>}
      {answers.isError && (
        <QueryError
          message="Couldn't reveal the answers."
          retry={() => void answers.refetch()}
        />
      )}
      {answers.data && (
        <ul className="divide-y rounded-md border">
          {answers.data.map((answer) => (
            <li
              key={answer.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3"
            >
              <div>
                <p className="font-medium">
                  {answer.text}
                  {answer.isGolden && (
                    <span className="ml-2 text-amber-600 dark:text-amber-400">
                      Golden Ram
                    </span>
                  )}
                </p>
                <p className="text-muted-foreground text-sm">
                  {found.has(answer.text) ? "Found this round" : "Missed"} ·
                  Found in {Math.round(answer.foundRate * 100)}% of finished
                  plays
                </p>
              </div>
              <span className="text-sm tabular-nums">
                {answer.rarity} pts{answer.isGolden ? " + 250 bonus" : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
