export type Layer = { name: string; feet: number; sceneY: number };

export const SCENE_WIDTH = 480;
/** Centre x of the shaft (the Old Well) in scene pixels. */
export const SHAFT_X = 240;
export const SCENE_HEIGHT = 720;
export const BOTTOM_FEET = 300;
export const CAVE_FLOOR_Y = 706;
export const BUCKET_SURFACE_Y = 72;

export const LAYERS: Layer[] = [
  { name: "The Old Well", feet: 0, sceneY: 0 },
  { name: "Roots", feet: 20, sceneY: 110 },
  { name: "Old bricks", feet: 50, sceneY: 210 },
  { name: "Steam tunnels", feet: 90, sceneY: 310 },
  { name: "Underground spring", feet: 140, sceneY: 410 },
  { name: "Clay and fossils", feet: 200, sceneY: 510 },
  { name: "The Golden Ram cave", feet: 300, sceneY: 610 },
];

// Bucket path: (feet, y) points, linear between them.
const PATH: [number, number][] = [
  [0, BUCKET_SURFACE_Y],
  ...LAYERS.slice(1).map((l): [number, number] => [l.feet, l.sceneY]),
];
PATH[PATH.length - 1][1] = CAVE_FLOOR_Y - 12;

export function layerAt(feet: number): Layer {
  return [...LAYERS].reverse().find((l) => l.feet <= feet) ?? LAYERS[0];
}

export function bucketY(feet: number): number {
  if (feet <= 0) return PATH[0][1];
  if (feet >= BOTTOM_FEET) return PATH[PATH.length - 1][1];
  const i = PATH.findIndex(([f]) => f > feet);
  const [f0, y0] = PATH[i - 1];
  const [f1, y1] = PATH[i];
  return y0 + ((feet - f0) / (f1 - f0)) * (y1 - y0);
}

/** Whole-pixel scale so the scene covers the viewport width, at least 3x. */
export function sceneScale(viewportWidth: number): number {
  return Math.max(3, Math.ceil(viewportWidth / SCENE_WIDTH));
}
