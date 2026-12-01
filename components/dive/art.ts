/**
 * Pixel art for the Old Well dive, drawn at scene scale (1 unit = 1 pixel).
 * Copied from the approved mockup (old-well-dive-v5).
 */

import { CAVE_FLOOR_Y, LAYERS, SCENE_HEIGHT, SCENE_WIDTH } from "@/utils/dive";

const S = SCENE_WIDTH;
const [, ROOTS, BRICKS, STEAM, SPRING, CLAY, CAVE] = LAYERS.map(
  (l) => l.sceneY,
);

export const RAM = [
  "..BB....BB..",
  ".B..B..B..B.",
  ".B.BWWWWB.B.",
  "..BWWWWWWB..",
  "..WWFFFFWW..",
  ".WWFEFFEFWW.",
  ".WSFFFFFFSW.",
  ".WSWFNNFWSW.",
  "..WWWWWWWW..",
];
export const BUCKET = [
  "......r.......",
  "..r.......r...",
  "DDDDDDDDDDDDDD",
  ".wwwwwwwwwwww.",
  ".mmwwwwwwwwmm.",
  "..wwwwwwwwww..",
  "..mmwwwwwwmm..",
  "...wwwwwwww...",
];
export const LANTERN = [".k.", "kyk", "yYy", "kyk"];
export const GOLDEN = [
  "..GG....GG..",
  ".G..G..G..G.",
  ".G.GggggG.G.",
  "..GggggggG..",
  "..ggffffgg..",
  ".ggfEffEfgg.",
  ".ggffffffgg.",
  ".gggfNNfggg.",
  "..gggggggg..",
  "..g.g..g.g..",
];
const PAL: Record<string, string> = {
  B: "#4f93c4",
  W: "#f7f3ea",
  S: "#dcd4c4",
  F: "#e8d9c4",
  E: "#1f2340",
  N: "#d98a8a",
  D: "#6b4423",
  w: "#8a5a30",
  m: "#5b5b66",
  r: "#d9b77e",
  k: "#3a3a46",
  y: "#f5c542",
  Y: "#fff1b0",
  G: "#c98f1c",
  g: "#f5c542",
  f: "#ffe28a",
};

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
) {
  rows.forEach((row, dy) =>
    [...row].forEach((ch, dx) => {
      if (!PAL[ch]) return;
      ctx.fillStyle = PAL[ch];
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }),
  );
}

/** Paints the whole shaft, surface to cave, into a SCENE_WIDTH x SCENE_HEIGHT canvas. */
export function paintScene(ctx: CanvasRenderingContext2D) {
  // Fixed seed so the scene is identical on every load.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const speckle = (
    y0: number,
    y1: number,
    base: string,
    dots: string[],
    n: number,
  ) => {
    px(0, y0, base, S, y1 - y0);
    for (let i = 0; i < n; i++)
      px(
        Math.floor(rnd() * S),
        y0 + Math.floor(rnd() * (y1 - y0)),
        dots[i % dots.length],
        2,
        1,
      );
  };

  // Sky, stepped bands
  ["#9fcdea", "#a9d3ee", "#b6dbf1", "#c4e3f5", "#d2eaf8"].forEach((c, i) =>
    px(0, i * 19, c, S, 19),
  );
  const cloud = (x: number, y: number) => {
    px(x + 2, y, "#fff", 8, 2);
    px(x, y + 2, "#fff", 14, 3);
    px(x + 3, y + 5, "#eef7fd", 9, 1);
  };
  cloud(6, 12);
  cloud(90, 26);
  cloud(58, 6);
  // Dogwood trees
  const tree = (x: number) => {
    px(x + 3, 80, "#6b4a2b", 2, 16);
    px(x, 70, "#4f9a5c", 8, 11);
    px(x + 1, 67, "#5fb06b", 6, 4);
    [
      [1, 71],
      [5, 73],
      [2, 76],
      [6, 69],
    ].forEach(([dx, dy]) => px(x + dx, dy, "#fff6f8"));
  };
  tree(8);
  tree(102);
  // Grass and bricks
  px(0, 94, "#5fb06b", S, 4);
  px(0, 98, "#4f9a5c", S, 2);
  px(0, 100, "#e6d9c6", S, ROOTS - 100);
  for (let y = 100; y < ROOTS; y += 3)
    for (let x = (y % 2) * 3; x < S; x += 6) {
      px(x, y, "#b5603f", 5, 2);
      px(x + 5, y, "#8c4630", 1, 2);
    }
  // Old Well: platform, columns, entablature, dome, cupola
  px(32, 90, "#cfc6b6", 56, 4);
  px(34, 88, "#e2dbcd", 52, 2);
  for (let i = 0; i < 6; i++) {
    const x = (38 + i * 8.6) | 0;
    px(x, 62, "#f6f1e7", 3, 26);
    px(x + 2, 62, "#d6cdbc", 1, 26);
  }
  px(34, 58, "#efe8da", 52, 4);
  px(34, 61, "#cfc6b6", 52, 1);
  for (let r = 0; r < 16; r++) {
    const w = Math.round(Math.sqrt(1 - (r / 16) ** 2) * 24);
    px(60 - w, 57 - r, r % 5 === 0 ? "#d9d0bf" : "#ece4d4", w * 2, 1);
  }
  px(56, 38, "#efe8da", 8, 4);
  px(58, 35, "#d9d0bf", 4, 3);
  px(59, 33, "#c9a54a", 2, 2);
  px(52, 82, "#7d8aa0", 16, 6);
  px(53, 83, "#5c6a82", 14, 4); // the fountain basin

  // Roots
  speckle(ROOTS, BRICKS, "#7a5232", ["#6a4529", "#8d6440"], 500);
  for (let i = 0; i < 9; i++) {
    let x = 6 + i * 13,
      y = ROOTS;
    for (let k = 0; k < 30 + rnd() * 30; k++) {
      px(x, y, "#c9a26b");
      y++;
      if (rnd() < 0.35) x += rnd() < 0.5 ? -1 : 1;
    }
  }
  px(20, 170, "#f29bb0", 6, 2);
  px(25, 168, "#f29bb0", 2, 2);
  px(26, 168, "#1f2340");

  // Old bricks
  px(0, BRICKS, "#6e3326", S, STEAM - BRICKS);
  for (let y = BRICKS; y < STEAM; y += 5)
    for (let x = ((y / 5) % 2) * 5 - 5; x < S; x += 10)
      px(
        x + 1,
        y + 1,
        ["#9c4a35", "#a8553d", "#8e4230"][Math.floor(rnd() * 3)],
        9,
        4,
      );

  // Steam tunnels
  speckle(STEAM, SPRING, "#34334a", ["#3d3c55", "#2c2b40"], 300);
  [326, 352, 384].forEach((y, i) => {
    px(0, y, "#c98a4b", S, 5);
    px(0, y, "#e2a96a", S, 1);
    px(0, y + 4, "#8f5c2e", S, 1);
    for (let x = 12 + i * 9; x < S; x += 34) px(x, y - 1, "#7a4a24", 3, 7);
    px(i * 40 + 20, y - 4, "#d9534f", 5, 3);
  });
  [
    [30, 340],
    [86, 370],
    [14, 398],
  ].forEach(([x, y]) => {
    px(x, y, "#dfe4ee", 4, 3);
    px(x + 2, y - 3, "#c6ccda", 4, 3);
    px(x - 1, y - 5, "#aeb5c6", 3, 2);
  });

  // Underground spring
  speckle(SPRING, CLAY, "#2e6f9e", ["#3a7fb0", "#286393"], 300);
  for (let y = SPRING + 8; y < CLAY; y += 12)
    for (let x = y % 24 ? 4 : 10; x < S; x += 16) px(x, y, "#5fa0cf", 6, 1);
  [
    [16, 470],
    [98, 440],
    [88, 496],
  ].forEach(([x, y]) => {
    px(x, y, "#9fd0ef", 2, 2);
    px(x + 2, y - 4, "#9fd0ef");
  });
  const fish = (x: number, y: number, c: string) => {
    px(x, y, c, 5, 3);
    px(x + 5, y - 1, c, 2, 5);
    px(x + 1, y + 1, "#1f2340");
  };
  fish(12, 440, "#f08a4b");
  fish(96, 480, "#f5c542");

  // Clay and fossils
  speckle(CLAY, CAVE, "#b5532f", ["#a0462a", "#c9683f"], 500);
  const tooth = (x: number, y: number) => {
    for (let r = 0; r < 5; r++)
      px(x + r, y + r, "#efe6d2", 7 - r * 2 > 0 ? 7 - 2 * r : 1, 1);
  };
  tooth(14, 540);
  tooth(98, 575);
  tooth(24, 590);
  [
    [90, 530],
    [91, 529],
    [92, 529],
    [93, 530],
    [93, 532],
    [92, 533],
    [90, 533],
    [89, 532],
    [89, 531],
    [91, 531],
    [92, 531],
  ].forEach(([x, y]) => px(x, y, "#e8d8b8"));

  // The Golden Ram cave
  px(0, CAVE, "#1b1437", S, SCENE_HEIGHT - CAVE);
  for (let i = 0; i < 260; i++)
    px(
      Math.floor(rnd() * S),
      CAVE + Math.floor(rnd() * (SCENE_HEIGHT - CAVE)),
      "#2c2152",
      2,
      1,
    );
  const crystal = (x: number, y: number, h: number, c: string, hi: string) => {
    for (let r = 0; r < h; r++) {
      const w = Math.max(1, Math.round((r / h) * 4));
      px(x - w + 2, y + r, c, w * 2, 1);
    }
    px(x + 1, y + 1, hi, 1, h - 2);
  };
  [
    [8, 640, 14],
    [20, 660, 10],
    [100, 630, 16],
    [110, 662, 9],
    [30, 690, 12],
    [90, 688, 14],
  ].forEach(([x, y, h], i) =>
    crystal(
      x,
      y,
      h,
      i % 2 ? "#8f6ad9" : "#f5c542",
      i % 2 ? "#c3a8f5" : "#fff1b0",
    ),
  );
  px(0, CAVE_FLOOR_Y, "#2c2152", S, SCENE_HEIGHT - CAVE_FLOOR_Y);
  px(0, CAVE_FLOOR_Y, "#3c2e6e", S, 1);
  // Golden ram glow at the bottom
  const g = ctx.createRadialGradient(60, 700, 2, 60, 700, 30);
  g.addColorStop(0, "rgba(245,197,66,0.75)");
  g.addColorStop(1, "rgba(245,197,66,0)");
  ctx.fillStyle = g;
  ctx.fillRect(20, 660, 80, 60);

  // The shaft down the middle
  for (let y = ROOTS; y < CAVE_FLOOR_Y; y++) {
    px(48, y, "rgba(10,8,25,0.42)", 24, 1);
    px(47, y, "rgba(255,255,255,0.10)");
    px(72, y, "rgba(0,0,0,0.25)");
  }
}
