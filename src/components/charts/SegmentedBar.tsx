export interface Segment {
  label: string;
  value: number;
  className: string;
}

/** Thin 8px "one whole, split into parts" bar with a 2px surface gap between parts. */
export function SegmentedBar({ parts, label }: { parts: Segment[]; label: string }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  const visible = parts.filter((p) => p.value > 0);
  return (
    <div role="img" aria-label={label} className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-track">
      {total > 0 &&
        visible.map((p) => (
          <div key={p.label} className={`h-full first:rounded-l-full last:rounded-r-full ${p.className}`} style={{ width: `${(p.value / total) * 100}%` }} />
        ))}
    </div>
  );
}
