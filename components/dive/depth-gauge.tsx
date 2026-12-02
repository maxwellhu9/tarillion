import { LAYERS, SCENE_HEIGHT, bucketY } from "@/utils/dive";

/** A ruler down the left edge: layer names, and a gold marker at your depth. */
export function DepthGauge({ feet }: { feet: number }) {
  const at = (y: number) => `${(100 * y) / SCENE_HEIGHT}%`;
  return (
    <div
      aria-hidden
      className="border-ink absolute top-20 bottom-6 left-5 hidden w-4 rounded-full border-2 bg-white sm:block"
    >
      {LAYERS.map((layer) => (
        <div
          key={layer.name}
          className="absolute inset-x-0"
          style={{ top: at(layer.sceneY) }}
        >
          <i className="bg-ink absolute -inset-x-0.5 h-0.5" />
          <span className="font-display absolute left-6 -translate-y-1/3 text-xs whitespace-nowrap text-white [text-shadow:1px_1px_0_var(--ink)]">
            {layer.name}
          </span>
        </div>
      ))}
      <b
        className="border-ink bg-gold absolute -left-2 size-6 -translate-y-1/2 rounded-full border-2 motion-safe:transition-[top] motion-safe:duration-700"
        style={{ top: at(bucketY(feet)) }}
      />
    </div>
  );
}
