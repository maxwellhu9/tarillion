"use client";

import { api, type RouterOutputs } from "@/utils/trpc/api";
import { GoldenRamTag, RarityMeter } from "@/components/scoreboard";
import { QueryError } from "./query-error";

type Play = RouterOutputs["game"]["getPlay"];

/** Every answer for a finished play, rarest first, marking what this play found. */
export function AnswerReveal({ play }: { play: Play }) {
  const answers = api.game.revealAnswers.useQuery(
    { promptId: play.prompt.id },
    { retry: false },
  );
  // The API's foundByMe includes past attempts; this list describes this play.
  const found = new Set(
    play.guesses.flatMap((guess) =>
      guess.matchedAnswer === null ? [] : [guess.matchedAnswer],
    ),
  );

  if (answers.isPending) return <p role="status">Revealing answers…</p>;
  if (answers.isError)
    return (
      <QueryError
        message="Couldn't reveal the answers."
        retry={() => void answers.refetch()}
      />
    );
  return (
    <ul aria-label="All answers" className="space-y-2">
      {answers.data.map((answer) => {
        const hit = found.has(answer.text);
        return (
          <li
            key={answer.id}
            className="border-ink flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 bg-white px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="font-medium">
                {answer.text}
                {answer.isGolden && <GoldenRamTag />}
              </p>
              <p className="text-muted-foreground text-xs">
                <span className={hit ? "text-ink font-bold" : undefined}>
                  {hit ? "Found this round" : "Missed"}
                </span>{" "}
                · Found in {Math.round(answer.foundRate * 100)}% of finished
                plays
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="font-display text-sm tabular-nums">
                {answer.rarity} ft{answer.isGolden ? " + 250 bonus" : ""}
              </span>
              <RarityMeter rarity={answer.rarity} golden={answer.isGolden} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
