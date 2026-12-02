/**
 * Pixel art for the Old Well dive, drawn at scene scale (1 unit = 1 pixel).
 * The middle 120 px (x 180 to 300) is the original Old Well shaft; the sides
 * carry UNC landmarks and lore (full-screen-dive-v2 mockup).
 */

import {
  CAVE_FLOOR_Y,
  LAYERS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  SHAFT_X,
} from "@/utils/dive";

const W = SCENE_WIDTH;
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
/** Rameses grazing, head down on the right. */
const GRAZER = [
  "..WWWWWWWWW.....",
  ".WWWWWWWWWWWW...",
  "WWWWWWWWWWWWWBB.",
  ".WWWWWWWWWWWB..B",
  ".WWWWWWWWWWBWWB.",
  "..SS....SS.WFFW.",
  "..SS....SS..FEF.",
  "..kk....kk..FNF.",
];
const SKULL = [
  ".hhh........hhh.",
  "h...hKKKKKKh...h",
  "h.hhKKKKKKKKhh.h",
  ".hh.KKKKKKKK.hh.",
  "....KEEKKEEK....",
  "....KEEKKEEK....",
  ".....KKKKKK.....",
  ".....KKKKKK.....",
  "......KEEK......",
  "......KKKK......",
];
/** 3x5 pixel letters for the carved and painted words. */
const GLYPHS: Record<string, string[]> = {
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "7": ["###", "..#", "..#", ".#.", ".#."],
  "9": ["###", "#.#", "###", "..#", "###"],
  "3": ["###", "..#", ".##", "..#", "###"],
  C: ["###", "#..", "#..", "#..", "###"],
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  R: ["##.", "#.#", "##.", "#.#", "#.#"],
  O: ["###", "#.#", "#.#", "#.#", "###"],
  L: ["#..", "#..", "#..", "#..", "###"],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
};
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
  K: "#efe6d2",
  h: "#c9b79c",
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

/** Paints the whole scene, surface to cave, into a SCENE_WIDTH x SCENE_HEIGHT canvas. */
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
    px(0, y0, base, W, y1 - y0);
    for (let i = 0; i < n; i++)
      px(
        Math.floor(rnd() * W),
        y0 + Math.floor(rnd() * (y1 - y0)),
        dots[i % dots.length],
        2,
        1,
      );
  };
  const text = (word: string, x: number, y: number, c: string) => {
    for (const ch of word) {
      const rows = GLYPHS[ch];
      rows.forEach((row, dy) =>
        [...row].forEach((on, dx) => on === "#" && px(x + dx, y + dy, c)),
      );
      x += rows[0].length + 1;
    }
  };
  // Left edge of the original 120 px middle strip.
  const M = SHAFT_X - 60;

  // ---- Surface ----
  ["#9fcdea", "#a9d3ee", "#b6dbf1", "#c4e3f5", "#d2eaf8"].forEach((c, i) =>
    px(0, i * 19, c, W, 19),
  );
  const cloud = (x: number, y: number) => {
    px(x + 2, y, "#fff", 8, 2);
    px(x, y + 2, "#fff", 14, 3);
    px(x + 3, y + 5, "#eef7fd", 9, 1);
  };
  [
    [M + 6, 12],
    [M + 90, 26],
    [M + 58, 6],
    [14, 30],
    [88, 8],
    [330, 8],
    [440, 22],
  ].forEach(([x, y]) => cloud(x, y));

  // Bell Tower: tan shaft, open belfry, white cupola and gold spire
  px(40, 34, "#c9b79c", 14, 60);
  px(52, 34, "#b3a083", 2, 60);
  for (let y = 40; y < 92; y += 6) px(40, y, "#bba88a", 14, 1);
  px(46, 48, "#7d6a52", 2, 5);
  px(46, 64, "#7d6a52", 2, 5);
  px(44, 84, "#6b4423", 6, 10);
  px(45, 83, "#6b4423", 4, 1);
  px(39, 26, "#e8e0cf", 16, 8);
  [41, 46, 51].forEach((x) => px(x, 27, "#3a3a46", 2, 6));
  px(46, 30, "#c9a54a", 2, 2);
  px(38, 34, "#f4efe6", 18, 2);
  px(38, 24, "#f4efe6", 18, 2);
  px(41, 16, "#e8e0cf", 12, 8);
  px(43, 18, "#7d6a52", 2, 4);
  px(49, 18, "#7d6a52", 2, 4);
  px(40, 14, "#f4efe6", 14, 2);
  px(43, 11, "#d9cbb3", 8, 3);
  px(45, 9, "#d9cbb3", 4, 2);
  px(46, 2, "#c9a54a", 2, 7);

  // The Davie Poplar: big tulip poplar. One connected crown (shaded
  // underside, highlights inside it) with the trunk running up into it.
  px(117, 44, "#6b4a2b", 7, 50);
  px(114, 90, "#6b4a2b", 13, 4);
  px(119, 60, "#5a3d22", 1, 26);
  const crown: [cx: number, cy: number, rx: number, ry: number][] = [
    [120, 36, 19, 15],
    [106, 43, 11, 9],
    [134, 43, 11, 9],
    [120, 47, 14, 6],
  ];
  const ellipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    c: string,
  ) => {
    for (let r = -ry; r <= ry; r++) {
      const w = Math.round(rx * Math.sqrt(1 - (r / (ry + 0.5)) ** 2));
      px(cx - w, cy + r, c, w * 2, 1);
    }
  };
  const inCrown = (x: number, y: number) =>
    crown.some(
      ([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 0.8,
    );
  // Shadow first, then the crown nudged up, so the underside reads darker.
  crown.forEach(([cx, cy, rx, ry]) => ellipse(cx, cy + 2, rx, ry, "#2f6e3e"));
  crown.forEach(([cx, cy, rx, ry]) => ellipse(cx, cy, rx, ry, "#3f8a4e"));
  // Sunlit top-left, inside the crown.
  ellipse(115, 30, 11, 7, "#4f9a5c");
  ellipse(103, 40, 6, 4, "#4f9a5c");
  ellipse(128, 31, 6, 4, "#4f9a5c");
  // The trunk forks into two branches just inside the bottom of the leaves.
  px(118, 47, "#6b4a2b", 5, 8);
  px(115, 49, "#6b4a2b", 3, 2);
  px(112, 47, "#6b4a2b", 3, 2);
  px(123, 49, "#6b4a2b", 3, 2);
  px(126, 47, "#6b4a2b", 3, 2);
  for (let i = 0; i < 36; i++) {
    const x = 102 + Math.floor(rnd() * 36);
    const y = 24 + Math.floor(rnd() * 26);
    if (inCrown(x, y)) px(x, y, i % 5 ? "#5fb06b" : "#f5a742", 2, 1);
  }

  // Middle: dogwood trees beside the Old Well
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
  tree(M + 8);
  tree(M + 102);

  // South Building: brick, white trim, pediment and cupola
  px(368, 30, "#f4efe6", 16, 12);
  [371, 375, 379].forEach((x) => px(x, 32, "#7d6a52", 2, 6));
  px(366, 28, "#e6dccb", 20, 2);
  px(370, 24, "#d9cbb3", 12, 4);
  px(373, 21, "#d9cbb3", 6, 3);
  px(375, 15, "#c9a54a", 2, 6);
  px(320, 54, "#b5603f", 112, 40);
  for (let y = 56; y < 92; y += 3) px(320, y, "#a4553a", 112, 1);
  for (let r = 0; r < 8; r++) px(374 - 2 * r, 42 + r, "#f4efe6", 4 * r + 4, 1);
  for (let r = 2; r < 8; r++) px(377 - 2 * r, 42 + r, "#b5603f", 4 * r - 2, 1);
  px(318, 50, "#f4efe6", 116, 4);
  px(318, 92, "#e6dccb", 116, 2);
  for (let i = 0; i < 11; i++) {
    const x = 324 + i * 10;
    [60, 76].forEach((y) => {
      if (i === 5 && y === 76) return;
      px(x, y, "#f4efe6", 6, 9);
      px(x + 1, y + 1, "#3e4a66", 4, 7);
      px(x + 1, y + 4, "#f4efe6", 4, 1);
    });
  }
  px(372, 78, "#f4efe6", 9, 16);
  px(373, 81, "#6b4423", 7, 13);
  px(374, 79, "#f7f3ea", 5, 1);
  px(370, 92, "#e6dccb", 13, 2);
  px(320, 89, "#3f8a4e", 46, 5);
  px(386, 89, "#3f8a4e", 46, 5);

  // Grass and the brick path, across the whole width
  px(0, 94, "#5fb06b", W, 4);
  px(0, 98, "#4f9a5c", W, 2);
  px(0, 100, "#e6d9c6", W, ROOTS - 100);
  for (let y = 100; y < ROOTS; y += 3)
    for (let x = (y % 2) * 3; x < W; x += 6) {
      px(x, y, "#b5603f", 5, 2);
      px(x + 5, y, "#8c4630", 1, 2);
    }

  // Students on the quad
  (
    [
      [68, "#7bafd4", "#e8c9a6", "#3a2a1a"],
      [146, "#7bafd4", "#a8724a", "#1f1a14"],
      [158, "#ef5b6a", "#c99a6e", "#6b4423"],
      [304, "#f5c542", "#e8c9a6", "#c98f1c"],
    ] as const
  ).forEach(([x, shirt, skin, hair]) => {
    px(x + 1, 83, hair, 3, 1);
    px(x + 1, 84, skin, 3, 3);
    px(x, 87, shirt, 5, 4);
    px(x - 1, 87, "#3a3a46", 1, 3);
    px(x + 1, 91, "#2e3550", 1, 3);
    px(x + 3, 91, "#2e3550", 1, 3);
  });
  // Rameses grazing
  drawSprite(ctx, GRAZER, 444, 86);
  px(457, 92, "#3f8a4e", 1, 2);
  px(459, 91, "#3f8a4e", 1, 3);

  // Old Well: platform, columns, entablature, dome, cupola
  px(M + 32, 90, "#cfc6b6", 56, 4);
  px(M + 34, 88, "#e2dbcd", 52, 2);
  for (let i = 0; i < 6; i++) {
    const x = M + ((38 + i * 8.6) | 0);
    px(x, 62, "#f6f1e7", 3, 26);
    px(x + 2, 62, "#d6cdbc", 1, 26);
  }
  px(M + 34, 58, "#efe8da", 52, 4);
  px(M + 34, 61, "#cfc6b6", 52, 1);
  for (let r = 0; r < 16; r++) {
    const w = Math.round(Math.sqrt(1 - (r / 16) ** 2) * 24);
    px(M + 60 - w, 57 - r, r % 5 === 0 ? "#d9d0bf" : "#ece4d4", w * 2, 1);
  }
  px(M + 56, 38, "#efe8da", 8, 4);
  px(M + 58, 35, "#d9d0bf", 4, 3);
  px(M + 59, 33, "#c9a54a", 2, 2);
  px(M + 52, 82, "#7d8aa0", 16, 6);
  px(M + 53, 83, "#5c6a82", 14, 4); // the fountain basin

  // ---- Roots ----
  speckle(ROOTS, BRICKS, "#7a5232", ["#6a4529", "#8d6440"], 2000);
  for (let i = 0; i < 37; i++) {
    let x = 6 + i * 13,
      y = ROOTS;
    for (let k = 0; k < 30 + rnd() * 30; k++) {
      px(x, y, "#c9a26b");
      y++;
      if (rnd() < 0.35) x += rnd() < 0.5 ? -1 : 1;
    }
  }
  // a worm
  px(M + 20, 170, "#f29bb0", 6, 2);
  px(M + 25, 168, "#f29bb0", 2, 2);
  px(M + 26, 168, "#1f2340");
  // buried time capsule
  px(52, 144, "#5e3d24", 24, 22);
  px(56, 146, "#5b5b66", 16, 2);
  px(57, 148, "#9aa0ad", 14, 14);
  px(57, 148, "#b9bec9", 2, 14);
  px(69, 148, "#7d8290", 2, 14);
  px(57, 150, "#7d8290", 14, 1);
  px(57, 159, "#7d8290", 14, 1);
  px(60, 152, "#c9a54a", 8, 5);
  px(61, 153, "#8a6a1a", 6, 1);
  px(61, 155, "#8a6a1a", 4, 1);
  px(56, 162, "#5b5b66", 16, 2);
  // pebbles
  [
    [400, 140],
    [430, 176],
    [350, 190],
    [120, 192],
  ].forEach(([x, y]) => {
    px(x, y, "#9a8a7a", 5, 3);
    px(x + 1, y, "#b8aa9a", 2, 1);
  });

  // ---- Old bricks ----
  px(0, BRICKS, "#6e3326", W, STEAM - BRICKS);
  for (let y = BRICKS; y < STEAM; y += 5)
    for (let x = ((y / 5) % 2) * 5 - 5; x < W; x += 10)
      px(
        x + 1,
        y + 1,
        ["#9c4a35", "#a8553d", "#8e4230"][Math.floor(rnd() * 3)],
        9,
        4,
      );
  // the 1793 cornerstone
  px(388, 234, "#4a2018", 38, 22);
  px(390, 236, "#d9cbb3", 34, 18);
  px(390, 236, "#e8e0cf", 34, 1);
  px(390, 236, "#e8e0cf", 1, 18);
  px(423, 237, "#b8a585", 1, 17);
  px(391, 253, "#b8a585", 33, 1);
  text("1793", 400, 243, "#7d6a52");
  px(398, 241, "#b8a585", 18, 1);
  px(398, 249, "#b8a585", 18, 1);

  // ---- Steam tunnels ----
  speckle(STEAM, SPRING, "#34334a", ["#3d3c55", "#2c2b40"], 1200);
  [326, 352, 384].forEach((y, i) => {
    px(0, y, "#c98a4b", W, 5);
    px(0, y, "#e2a96a", W, 1);
    px(0, y + 4, "#8f5c2e", W, 1);
    for (let x = 12 + i * 9; x < W; x += 34) px(x, y - 1, "#7a4a24", 3, 7);
    [M + 20 + i * 40, 90 + i * 30, 330 + i * 50].forEach((x) =>
      px(x, y - 4, "#d9534f", 5, 3),
    );
  });
  [
    [M + 30, 340],
    [M + 86, 370],
    [M + 14, 398],
    [140, 374],
    [24, 398],
    [450, 342],
  ].forEach(([x, y]) => {
    px(x, y, "#dfe4ee", 4, 3);
    px(x + 2, y - 3, "#c6ccda", 4, 3);
    px(x - 1, y - 5, "#aeb5c6", 3, 2);
  });
  // a lost Carolina-blue umbrella
  [2, 5, 6, 7, 8, 8].forEach((w, r) =>
    px(66 - w, 337 + r, "#7bafd4", w * 2, 1),
  );
  for (let x = 58; x < 74; x += 2) px(x, 342, "#4f93c4");
  px(66, 337, "#4f93c4", 1, 6);
  px(66, 335, "#3a3a46", 1, 2);
  px(66, 343, "#3a3a46", 1, 6);
  px(63, 349, "#6b4423", 1, 1);
  px(63, 350, "#6b4423", 4, 1);
  // an old CAROLINA sign, hanging crooked from the pipe
  px(392, 357, "#5b5b66", 1, 7);
  px(418, 357, "#5b5b66", 1, 6);
  px(386, 363, "#f7f3ea", 38, 12);
  px(424, 362, "#f7f3ea", 1, 12);
  px(387, 364, "#4f93c4", 36, 10);
  text("CAROLINA", 389, 366, "#f7f3ea");
  px(386, 363, "#34334a", 2, 2);
  px(410, 372, "#8a6a3a", 3, 2);

  // ---- Underground spring ----
  speckle(SPRING, CLAY, "#2e6f9e", ["#3a7fb0", "#286393"], 1200);
  for (let y = SPRING + 8; y < CLAY; y += 12)
    for (let x = y % 24 ? 4 : 10; x < W; x += 16) px(x, y, "#5fa0cf", 6, 1);
  [
    [M + 16, 470],
    [M + 98, 440],
    [M + 88, 496],
    [74, 436],
    [150, 490],
    [340, 460],
    [450, 430],
  ].forEach(([x, y]) => {
    px(x, y, "#9fd0ef", 2, 2);
    px(x + 2, y - 4, "#9fd0ef");
  });
  const fish = (x: number, y: number, c: string) => {
    px(x, y, c, 5, 3);
    px(x + 5, y - 1, c, 2, 5);
    px(x + 1, y + 1, "#1f2340");
  };
  fish(M + 12, 440, "#f08a4b");
  fish(M + 96, 480, "#f5c542");
  fish(130, 470, "#f29bb0");
  fish(380, 436, "#f08a4b");
  fish(430, 488, "#f5c542");
  // a turtle
  px(50, 448, "#3f7a3a", 14, 2);
  px(48, 450, "#4f8a44", 18, 5);
  [52, 57, 62].forEach((x) => px(x, 451, "#6aa35a", 3, 2));
  px(48, 455, "#c9b46a", 18, 1);
  px(66, 451, "#7fae6a", 4, 3);
  px(68, 452, "#1f2340");
  px(46, 453, "#7fae6a", 2, 1);
  px(49, 456, "#7fae6a", 3, 2);
  px(61, 456, "#7fae6a", 3, 2);

  // ---- Clay and fossils ----
  speckle(CLAY, CAVE, "#b5532f", ["#a0462a", "#c9683f"], 2000);
  const tooth = (x: number, y: number) => {
    for (let r = 0; r < 5; r++)
      px(x + r, y + r, "#efe6d2", 7 - r * 2 > 0 ? 7 - 2 * r : 1, 1);
  };
  tooth(M + 14, 540);
  tooth(M + 98, 575);
  tooth(M + 24, 590);
  // big fossil shark teeth
  const bigTooth = (x: number, y: number) => {
    px(x, y, "#7a5a3a", 10, 2);
    [10, 10, 8, 8, 6, 4, 2].forEach((w, r) =>
      px(x + (10 - w) / 2, y + 2 + r, "#3a3a46", w, 1),
    );
    px(x + 3, y + 3, "#5b5b66", 1, 3);
  };
  bigTooth(40, 530);
  bigTooth(104, 572);
  bigTooth(330, 590);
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
  ].forEach(([x, y]) => px(M + x, y, "#e8d8b8"));
  // a ram skull
  drawSprite(ctx, SKULL, 400, 552);

  // ---- The Golden Ram cave ----
  px(0, CAVE, "#1b1437", W, SCENE_HEIGHT - CAVE);
  for (let i = 0; i < 1040; i++)
    px(
      Math.floor(rnd() * W),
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
    [46, 628, 18],
    [70, 676, 12],
    [96, 640, 10],
    [120, 690, 14],
    [150, 650, 16],
    [164, 672, 9],
    [M + 8, 640, 14],
    [M + 20, 660, 10],
    [M + 100, 630, 16],
    [M + 110, 662, 9],
    [M + 30, 690, 12],
    [M + 118, 686, 14],
    [316, 644, 12],
    [340, 630, 18],
    [364, 668, 10],
    [388, 642, 14],
    [410, 684, 12],
    [436, 636, 16],
    [456, 664, 10],
    [472, 690, 12],
  ].forEach(([x, y, h], i) =>
    crystal(
      x,
      y,
      h,
      i % 2 ? "#8f6ad9" : "#f5c542",
      i % 2 ? "#c3a8f5" : "#fff1b0",
    ),
  );
  px(0, CAVE_FLOOR_Y, "#2c2152", W, SCENE_HEIGHT - CAVE_FLOOR_Y);
  px(0, CAVE_FLOOR_Y, "#3c2e6e", W, 1);
  // The Golden Ram statue on its pedestal, beside the bottom of the shaft
  const g = ctx.createRadialGradient(264, 694, 2, 264, 694, 34);
  g.addColorStop(0, "rgba(245,197,66,0.75)");
  g.addColorStop(1, "rgba(245,197,66,0)");
  ctx.fillStyle = g;
  ctx.fillRect(228, 658, 72, 62);
  px(256, 700, "#c98f1c", 16, 6);
  px(256, 700, "#ffe28a", 16, 1);
  px(254, 706, "#8a6a1a", 20, 2);
  drawSprite(ctx, GOLDEN, 258, 690);

  // The shaft down the middle
  for (let y = ROOTS; y < CAVE_FLOOR_Y; y++) {
    px(M + 48, y, "rgba(10,8,25,0.42)", 24, 1);
    px(M + 47, y, "rgba(255,255,255,0.10)");
    px(M + 72, y, "rgba(0,0,0,0.25)");
  }
}
