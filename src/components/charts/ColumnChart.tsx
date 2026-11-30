import { useLayoutEffect, useRef, useState } from 'react';

export interface Column {
  key: string;
  label: string;
  /** Long label for the tooltip, e.g. "November 2026". */
  title: string;
  value: number;
  detail?: string;
}

function niceStep(max: number, ticks: number) {
  const raw = max / ticks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return nice * mag;
}

/**
 * Single-series column chart: ≤24px columns with 4px rounded caps on a hairline grid.
 * Each column has a full-height hover/tap target and a tooltip; the latest column is direct-labelled.
 */
export function ColumnChart({
  data,
  format,
  formatAxis,
  height = 220,
  ariaLabel,
}: {
  data: Column[];
  format: (v: number) => string;
  formatAxis: (v: number) => string;
  height?: number;
  ariaLabel: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    setWidth(Math.floor(el.clientWidth));
    return () => ro.disconnect();
  }, []);

  const max = Math.max(0, ...data.map((d) => d.value));
  const step = max > 0 ? niceStep(max, 4) : 1;
  const top = max > 0 ? Math.ceil(max / step) * step : 4;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);

  const axisW = Math.max(36, ...ticks.map((t) => formatAxis(t).length * 7 + 10));
  const padTop = 22;
  const padBottom = 26;
  const plotW = width - axisW - 4;
  const plotH = height - padTop - padBottom;
  const band = data.length ? plotW / data.length : plotW;
  const colW = Math.max(6, Math.min(24, band * 0.56));
  const y = (v: number) => padTop + plotH - (top > 0 ? (v / top) * plotH : 0);
  const labelEvery = Math.ceil(data.length / Math.max(1, Math.floor(plotW / 44)));
  const last = data.length - 1;
  const tip = active !== null ? data[active] : null;

  return (
    <div ref={wrap} className="relative w-full min-w-0 select-none" style={{ height }} onMouseLeave={() => setActive(null)}>
      {width > 0 && (
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block overflow-visible">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={axisW} x2={width} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--line-strong)' : 'var(--grid)'} strokeWidth={1} shapeRendering="crispEdges" />
            <text x={axisW - 8} y={y(t)} dy="0.32em" textAnchor="end" className="tnum fill-ink-3 text-[11px]">
              {formatAxis(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = axisW + band * i + band / 2;
          const h = Math.max(0, y(0) - y(d.value));
          const x = cx - colW / 2;
          const r = Math.min(4, h, colW / 2);
          const yTop = y(0) - h;
          const path =
            h > 0
              ? `M${x},${y(0)} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + colW - r} Q${x + colW},${yTop} ${x + colW},${yTop + r} V${y(0)} Z`
              : '';
          const dim = active !== null && active !== i;
          return (
            <g key={d.key}>
              {path && <path d={path} className="fill-series-1 transition-opacity" opacity={dim ? 0.45 : 1} />}
              {(i % labelEvery === 0 || i === last) && (
                <text x={cx} y={height - 8} textAnchor="middle" className={`text-[11px] ${active === i ? 'fill-ink' : 'fill-ink-3'}`}>
                  {d.label}
                </text>
              )}
              {i === last && d.value > 0 && active === null && (
                <text x={cx} y={yTop - 6} textAnchor="middle" className="tnum fill-ink text-[11px] font-semibold">
                  {formatAxis(d.value)}
                </text>
              )}
              <rect
                x={axisW + band * i}
                y={padTop}
                width={band}
                height={plotH + padBottom}
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={`${d.title}: ${format(d.value)}`}
                className="cursor-pointer outline-none"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(active === i ? null : i)}
              />
            </g>
          );
        })}
      </svg>
      )}
      {width > 0 && tip && active !== null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-lg"
          style={{
            left: Math.min(Math.max(axisW + band * active + band / 2, 70), width - 70),
            top: Math.max(y(tip.value) - 8, 56),
          }}
        >
          <div className="text-xs text-ink-3">{tip.title}</div>
          <div className="tnum font-semibold text-ink">{format(tip.value)}</div>
          {tip.detail && <div className="text-xs text-ink-3">{tip.detail}</div>}
        </div>
      )}
    </div>
  );
}
