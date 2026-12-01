import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import { layerAt } from "@/utils/dive";
import { DiveScene } from "./dive-scene";

/** A pill on the scene's HUD. */
export function Chip({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-display border-ink bg-card inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-[15px] font-semibold shadow-[2px_2px_0_var(--ink)]",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Steps for questions 1..count: done in Carolina, the current one in gold. */
export function Steps({ current, count }: { current: number; count: number }) {
  return (
    <span aria-hidden className="inline-flex gap-1">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          className={cn(
            "border-ink size-2.5 rounded-[3px] border-2",
            i + 1 < current
              ? "bg-carolina"
              : i + 1 === current
                ? "bg-gold"
                : "bg-white",
          )}
        />
      ))}
    </span>
  );
}

/** The phone-sized dive: scene behind, HUD chips on top, depth, and a card at the bottom. */
export function DiveFrame({
  feet,
  light,
  lantern,
  pop = null,
  dark,
  hud,
  children,
}: {
  feet: number;
  light: number;
  lantern: boolean;
  pop?: { key: number; text: string; golden?: boolean } | null;
  dark?: number;
  hud: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="border-ink relative mx-auto h-[680px] w-full max-w-[420px] overflow-hidden rounded-[28px] border-[3px] shadow-[6px_6px_0_var(--ink)]">
      <DiveScene
        feet={feet}
        light={light}
        lantern={lantern}
        pop={pop}
        dark={dark}
      />
      <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
        {hud}
      </div>
      <p className="font-display absolute inset-x-0 top-[62px] text-center text-[34px] leading-tight font-bold text-white [text-shadow:3px_3px_0_var(--ink)]">
        {feet.toLocaleString("en-US")} ft
        <small className="block text-[15px] font-semibold [text-shadow:2px_2px_0_var(--ink)]">
          {layerAt(feet).name}
        </small>
      </p>
      <div className="border-ink bg-card absolute inset-x-3 bottom-3 max-h-[calc(100%-9rem)] overflow-y-auto rounded-[18px] border-[3px] p-3.5 shadow-[4px_4px_0_var(--ink)]">
        {children}
      </div>
    </div>
  );
}

/** Found answers as chips; rare ones (65+ ft) in gold. */
export function FoundChips({
  guesses,
}: {
  guesses: { id: number; matchedAnswer: string | null; points: number }[];
}) {
  const found = guesses.filter((guess) => guess.matchedAnswer !== null);
  if (found.length === 0) return null;
  return (
    <ul aria-label="Found answers" className="mt-2.5 flex flex-wrap gap-1.5">
      {found.map((guess) => (
        <li
          key={guess.id}
          className={cn(
            "border-ink rounded-full border-2 px-2 text-[13px]",
            guess.points >= 65 ? "bg-[#fff3c9]" : "bg-secondary",
          )}
        >
          {guess.matchedAnswer}
        </li>
      ))}
    </ul>
  );
}
