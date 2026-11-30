/** Budget meter: the fill carries severity (normal → warning ≥ 85% → over budget), on a lighter track of the same ramp. */
export function Meter({ value, max, className = '', label }: { value: number; max: number; className?: string; label?: string }) {
  const ratio = max > 0 ? value / max : 0;
  const width = Math.max(0, Math.min(1, ratio)) * 100;
  const fill = ratio > 1 ? 'bg-meter-bad' : ratio >= 0.85 ? 'bg-meter-warn' : 'bg-series-1';
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={`h-2 w-full overflow-hidden rounded-full bg-track ${className}`}
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ${fill}`} style={{ width: `${width}%` }} />
    </div>
  );
}

export function meterTone(value: number, max: number): 'ok' | 'warn' | 'over' | 'none' {
  if (!(max > 0)) return 'none';
  const r = value / max;
  return r > 1 ? 'over' : r >= 0.85 ? 'warn' : 'ok';
}
