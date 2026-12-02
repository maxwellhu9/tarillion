"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { BUCKET, LANTERN, RAM, drawSprite, paintScene } from "./art";
import { cn } from "@/utils/cn";
import {
  SCENE_HEIGHT,
  SCENE_WIDTH,
  SHAFT_X,
  bucketY,
  sceneScale,
} from "@/utils/dive";

/** The painted scene as a data URL, made once per page load. */
let sceneUrl: string | null = null;
function getSceneUrl() {
  if (!sceneUrl) {
    const canvas = document.createElement("canvas");
    canvas.width = SCENE_WIDTH;
    canvas.height = SCENE_HEIGHT;
    paintScene(canvas.getContext("2d")!);
    sceneUrl = canvas.toDataURL();
  }
  return sceneUrl;
}

/** Rider sprite cells: Rameses (12 wide) over the bucket (14 wide), lantern on the right. */
const RIDER_W = 16;
const RIDER_H = 15;
const BUCKET_W = 14;
/** Scene y of the grass line and of the Old Well's cupola top. */
const GROUND_Y = 94;
const CUPOLA_Y = 34;

export function DiveScene({
  feet,
  light,
  lantern,
  pop,
  dark = 0,
  groundAt,
  className,
}: {
  feet: number;
  light: number;
  lantern: boolean;
  pop: { key: number; text: string; golden?: boolean } | null;
  /** 0 to 1: dims the whole scene, e.g. when time ran out. */
  dark?: number;
  /**
   * Home page only: put the grass line at this fraction of the height (sky
   * colour fills above the art) and hang the rope from the Old Well's cupola.
   */
  groundAt?: number;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const riderRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Measure before the first paint: a ResizeObserver alone reports only after
  // the browser has painted, which flashed a blank frame on every Descend.
  useLayoutEffect(() => {
    const box = boxRef.current!;
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const ready = size.w > 0;
  useLayoutEffect(() => {
    if (!riderRef.current) return;
    const ctx = riderRef.current.getContext("2d")!;
    ctx.clearRect(0, 0, RIDER_W, RIDER_H);
    drawSprite(ctx, RAM, 1, 0);
    drawSprite(ctx, BUCKET, 0, 7);
    if (lantern) drawSprite(ctx, LANTERN, 13, 10);
  }, [lantern, ready]);

  // Scene pixels to screen pixels in whole steps; the rider is drawn a bit larger.
  const scale = sceneScale(size.w);
  const riderScale = (scale * 4) / 3;
  const bucket = bucketY(feet) * scale;
  // Keep the bucket at 40% of the height, but never show past the scene's ends.
  const offset =
    groundAt === undefined
      ? Math.min(
          0,
          Math.max(size.h - SCENE_HEIGHT * scale, 0.4 * size.h - bucket),
        )
      : groundAt * size.h - GROUND_Y * scale;
  const riderTop = offset + bucket;
  const ropeTop = groundAt === undefined ? 0 : offset + CUPOLA_Y * scale;
  // The shaft sits at the horizontal centre; narrow screens see the middle strip.
  const centerX = size.w / 2;
  const sceneLeft = centerX - SHAFT_X * scale;
  const glowRadius = (70 + light * 120) * (scale / 3);
  const ease = "motion-safe:duration-700 ease-out";

  return (
    <div
      ref={boxRef}
      aria-hidden
      className={cn("absolute inset-0 overflow-hidden", className)}
      // Sky at the surface, cave dark below, while the scene is painted.
      style={{ background: feet > 0 ? "#1b1437" : "#9fcdea" }}
    >
      {ready && (
        <>
          <div
            className={cn(
              "absolute inset-0 bg-no-repeat [image-rendering:pixelated] motion-safe:transition-[background-position]",
              ease,
            )}
            style={{
              backgroundImage: `url(${getSceneUrl()})`,
              backgroundSize: `${SCENE_WIDTH * scale}px auto`,
              backgroundPosition: `${sceneLeft}px ${offset}px`,
            }}
          />
          <div
            className={cn(
              "absolute top-0 border-l border-[#8a6a3a] bg-[#d9b77e] motion-safe:transition-[height]",
              ease,
            )}
            style={{
              left: centerX - 1.5,
              width: 3,
              top: ropeTop,
              height: riderTop + 4 - ropeTop,
            }}
          />
          <canvas
            ref={riderRef}
            width={RIDER_W}
            height={RIDER_H}
            className={cn(
              "absolute [image-rendering:pixelated] motion-safe:transition-[top]",
              ease,
            )}
            style={{
              left: centerX - (BUCKET_W / 2) * riderScale,
              top: riderTop,
              width: RIDER_W * riderScale,
              height: RIDER_H * riderScale,
            }}
          />
          <div
            className={cn(
              "pointer-events-none absolute rounded-full motion-safe:transition-[top]",
              ease,
            )}
            style={{
              left: centerX + 2 - glowRadius,
              top: riderTop + 10 * riderScale - glowRadius,
              width: glowRadius * 2,
              height: glowRadius * 2,
              background: `radial-gradient(closest-side, rgba(255,226,140,${light}), rgba(255,226,140,0))`,
            }}
          />
          {pop && (
            <span
              key={pop.key}
              className={cn(
                "font-display dive-pop absolute text-lg font-bold whitespace-nowrap [text-shadow:2px_2px_0_var(--ink)]",
                pop.golden ? "text-[#ffe28a]" : "text-white",
              )}
              style={{ left: centerX + 9 * riderScale, top: riderTop - 40 }}
            >
              {pop.text}
            </span>
          )}
          {dark > 0 && (
            <div
              className="absolute inset-0"
              style={{ background: `rgba(10,8,25,${dark})` }}
            />
          )}
        </>
      )}
    </div>
  );
}
