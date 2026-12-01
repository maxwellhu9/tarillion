/**
 * Small pieces shared by the game screens.
 */

import { cn } from "@/utils/cn";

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
