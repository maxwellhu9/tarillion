/** Pixel hearts for wrong answers: `used` of `max` turn grey. */
export function Hearts({ used, max }: { used: number; max: number }) {
  return (
    <span className="inline-flex items-center gap-[3px]">
      <span className="sr-only">
        {used} of {max} wrong answers
      </span>
      {Array.from({ length: max }, (_, i) => (
        <svg
          key={i}
          aria-hidden
          width="14"
          height="12"
          viewBox="0 0 7 6"
          shapeRendering="crispEdges"
        >
          <path
            fill={i < used ? "#d6dbe6" : "var(--heart)"}
            stroke="var(--ink)"
            strokeWidth=".6"
            d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z"
          />
        </svg>
      ))}
    </span>
  );
}
