import { LAYERS, SCENE_HEIGHT, bucketY } from "@/utils/dive";

/**
 * A ruler down the left edge: layer names, and a gold marker at your depth.
 * Only from 1024px wide, where the labels clear the centred 560px card.
 */
export function DepthGauge({ feet }: { feet: number }) {
  const at = (y: number) => `${(100 * y) / SCENE_HEIGHT}%`;
  return (
    <div
      aria-hidden
      className="border-ink absolute top-20 bottom-6 left-5 hidden w-4 rounded-full border-2 bg-white lg:block"
    >
      {LAYERS.map((layer) => (
        <div
          key={layer.name}
          className="absolute inset-x-0"
          style={{ top: at(layer.sceneY) }}
        >
          <i className="bg-ink absolute -inset-x-0.5 h-0.5" />
          <span className="font-display border-ink text-ink absolute left-6 -translate-y-1/2 rounded-md border-2 bg-white px-1.5 text-xs whitespace-nowrap">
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
