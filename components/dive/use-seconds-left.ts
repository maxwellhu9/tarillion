"use client";

import { useEffect, useState } from "react";
import type { RouterOutputs } from "@/utils/trpc/api";

type Play = RouterOutputs["game"]["getPlay"];

/** Seconds left, counting down from what the server sent at `receivedAt` (ms). */
export function remainingAt(
  secondsLeft: number,
  receivedAt: number,
  now: number,
) {
  return Math.max(0, secondsLeft - (now - receivedAt) / 1000);
}

/** Live seconds left for a play. Restarts from `play.secondsLeft` for each new Play object. */
export function useSecondsLeft(play: Play | undefined): number {
  const [tick, setTick] = useState({ play, left: play?.secondsLeft ?? 0 });

  useEffect(() => {
    if (!play || play.secondsLeft <= 0) return;
    const receivedAt = performance.now();
    let frame = requestAnimationFrame(function step() {
      const left = remainingAt(play.secondsLeft, receivedAt, performance.now());
      setTick({ play, left });
      if (left > 0) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [play]);

  // Until the first frame for a new play, use what the server sent.
  return tick.play === play ? tick.left : (play?.secondsLeft ?? 0);
}
