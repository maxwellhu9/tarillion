/**
 * Small pieces shared by the game screens.
 */

import { cn } from "@/utils/cn";

/** "1st", "2nd", "3rd": daily rounds are shown as periods. */
export function periodLabel(position: number | null | undefined) {
  if (position === 1) return "1st";
  if (position === 2) return "2nd";
  if (position === 3) return "3rd";
  return position ? `${position}th` : "—";
}

/** A labelled cell of the scoreboard, e.g. SCORE / FOUND / FOULS. */
export function ScoreCell({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("scoreboard-cell px-3 py-2 text-center", className)}>
      <dt className="label-caps">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

/** Strikes as basketball fouls: filled red lights for each one used. */
export function Fouls({ strikes, max }: { strikes: number; max: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 py-1.5">
      <span className="sr-only">
        {strikes}/{max}
      </span>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "h-4 w-4 rounded-full border",
            i < strikes
              ? "border-ink bg-foul border-2"
              : "border-ink bg-muted border-2",
          )}
        />
      ))}
    </span>
  );
}

const SHOTS = [
  { min: 90, name: "Buzzer-beater" },
  { min: 65, name: "Three" },
  { min: 35, name: "Jumper" },
  { min: 0, name: "Layup" },
];

/** How rare an answer is, as a shot: Layup (common) to Buzzer-beater. */
export function shotName(rarity: number) {
  return SHOTS.find((shot) => rarity >= shot.min)!.name;
}

const DEPTHS = [
  { min: 90, name: "Bottom of the well" },
  { min: 65, name: "Deep" },
  { min: 35, name: "Midway" },
  { min: 0, name: "Shallow" },
];

/** How rare an answer is, as a depth: Shallow (common) to Bottom of the well. */
export function rarityName(rarity: number) {
  return DEPTHS.find((depth) => rarity >= depth.min)!.name;
}

export function RarityMeter({
  rarity,
  golden,
}: {
  rarity: number;
  golden?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="border-ink bg-muted h-2.5 w-20 overflow-hidden rounded-full border-2"
        aria-hidden
      >
        <div
          className={cn(
            "h-full rounded-full",
            golden ? "bg-gold" : "bg-carolina",
          )}
          style={{ width: `${Math.max(4, Math.min(100, rarity))}%` }}
        />
      </div>
      <span className="label-caps text-xs">{rarityName(rarity)}</span>
    </div>
  );
}

/** The gold chip shown next to a Golden Ram answer. */
export function GoldenRamTag() {
  return (
    <span className="font-display border-ink bg-gold text-ink ml-2 inline-flex items-center rounded-full border-2 px-2 py-0.5 text-[0.7rem] font-semibold">
      Golden Ram
    </span>
  );
}
