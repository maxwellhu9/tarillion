import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import { layerAt } from "@/utils/dive";
import { DepthGauge } from "./depth-gauge";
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

/**
 * The full-screen dive: the scene fills the viewport, a top bar with the
 * question steps, depth and Exit, the depth gauge on the left, and one card
 * at the bottom.
 */
export function DiveFrame({
  title,
  feet,
  light,
  lantern,
  pop = null,
  dark,
  hud,
  exitHref = "/",
  children,
}: {
  /** The page heading, for screen readers. */
  title: string;
  feet: number;
  light: number;
  lantern: boolean;
  pop?: { key: number; text: string; golden?: boolean } | null;
  dark?: number;
  hud: ReactNode;
  exitHref?: string;
  children: ReactNode;
}) {
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <h1 className="sr-only">{title}</h1>
      <DiveScene
        feet={feet}
        light={light}
        lantern={lantern}
        pop={pop}
        dark={dark}
      />
      <DepthGauge feet={feet} />
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-4">
        {hud}
        <p className="font-display text-center text-3xl leading-tight font-bold text-white [text-shadow:3px_3px_0_var(--ink)] sm:text-4xl">
          {feet.toLocaleString("en-US")} ft
          <small className="block text-sm font-semibold [text-shadow:2px_2px_0_var(--ink)]">
            {layerAt(feet).name}
          </small>
        </p>
        <Link
          href={exitHref}
          className="font-display border-ink bg-card hover:bg-secondary rounded-full border-2 px-3 py-1 text-[15px] font-semibold shadow-[2px_2px_0_var(--ink)]"
        >
          Exit
        </Link>
      </div>
      <div className="border-ink bg-card absolute inset-x-3 bottom-3 mx-auto max-h-[60dvh] max-w-[560px] overflow-y-auto rounded-[18px] border-[3px] p-4 shadow-[4px_4px_0_var(--ink)] sm:bottom-6">
        {children}
      </div>
    </main>
  );
}
