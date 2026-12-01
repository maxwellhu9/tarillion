"use client";

import { api, type RouterOutputs } from "@/utils/trpc/api";
import { GoldenRamTag, RarityMeter } from "@/components/scoreboard";
import { cn } from "@/utils/cn";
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
      <div
        className={cn(
          "scoreboard p-4 text-center",
          play.foundGolden && "border-gold/60",
        )}
      >
        <p className="label-caps text-carolina">Final</p>
        <h2 className="font-display mt-1 text-2xl">Round complete</h2>
        <p className="led mt-2 text-5xl font-black">{play.score}</p>
        <p className="text-muted-foreground mt-2 text-sm">
          {play.score} points · {found.size} of {play.prompt.answerCount}{" "}
          answers found
        </p>
        {play.foundGolden && (
          <p className="font-display text-gold mt-2">
            Golden Ram found! Your score includes the 250 point bonus.
          </p>
        )}
      </div>
      <div>
        <h3 className="label-caps">All answers</h3>
        <p className="text-muted-foreground mt-1 text-sm">
          Rarer answers are worth more, from a Layup to a Buzzer-beater. Rarity
          reflects current scoring; your earned points are saved with each
          guess.
        </p>
      </div>
      {answers.isPending && <p role="status">Revealing answers…</p>}
      {answers.isError && (
        <QueryError
          message="Couldn't reveal the answers."
          retry={() => void answers.refetch()}
        />
      )}
      {answers.data && (
        <ul className="divide-y overflow-hidden rounded-md border">
          {answers.data.map((answer) => {
            const hit = found.has(answer.text);
            return (
              <li
                key={answer.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 px-3 py-2.5",
                  hit ? "bg-carolina/[0.07]" : "bg-white/[0.015]",
                )}
              >
                <div className="min-w-0">
                  <p
                    className={cn("font-medium", !hit && "text-foreground/80")}
                  >
                    {answer.text}
                    {answer.isGolden && <GoldenRamTag />}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    <span className={hit ? "text-carolina" : undefined}>
                      {hit ? "Found this round" : "Missed"}
                    </span>{" "}
                    · Found in {Math.round(answer.foundRate * 100)}% of finished
                    plays
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={cn(
                      "font-led text-sm tabular-nums",
                      answer.isGolden ? "text-gold" : "text-led",
                    )}
                  >
                    {answer.rarity} pts{answer.isGolden ? " + 250 bonus" : ""}
                  </span>
                  <RarityMeter
                    rarity={answer.rarity}
                    golden={answer.isGolden}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
