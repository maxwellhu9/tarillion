"use client";

import { AnswerReveal } from "@/components/game/reveal";
import { BOTTOM_FEET, layerAt } from "@/utils/dive";
import type { RouterOutputs } from "@/utils/trpc/api";
import { Chip, DiveFrame, Steps } from "./dive-frame";

type Play = RouterOutputs["game"]["getPlay"];

/** "the steam tunnels", "the Old Well". */
function reachedName(feet: number) {
  const name = layerAt(feet).name;
  return name.startsWith("The")
    ? `the${name.slice(3)}`
    : `the ${name.toLowerCase()}`;
}

/** The end of today's dive: total depth, Golden Rams, then every answer per question. */
export function DiveResults({ plays }: { plays: Play[] }) {
  const total = plays.reduce((sum, play) => sum + play.score, 0);
  const golden = plays.filter((play) => play.foundGolden).length;

  return (
    <div className="space-y-8">
      <DiveFrame
        feet={total}
        light={0.5}
        lantern
        hud={
          <Chip>
            <Steps current={plays.length + 1} count={plays.length} />
            Dive complete
          </Chip>
        }
      >
        <h2 className="font-display text-[21px] leading-tight font-semibold">
          {total >= BOTTOM_FEET
            ? "Reached the bottom!"
            : `You reached ${reachedName(total)}`}
        </h2>
        <p className="mt-1">
          {total.toLocaleString("en-US")} ft today, with {golden} Golden Ram
          {golden === 1 ? "" : "s"}. Come back tomorrow for a new dive.
        </p>
      </DiveFrame>
      {plays.map((play, i) => (
        <section key={play.id} className="space-y-3">
          <h2 className="font-display text-xl font-semibold">
            Question {i + 1}: {play.prompt.question}
          </h2>
          <AnswerReveal play={play} />
        </section>
      ))}
    </div>
  );
}
