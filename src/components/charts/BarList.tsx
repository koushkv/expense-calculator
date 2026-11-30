import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { percent } from '../../lib/format';

export interface BarItem {
  key: string;
  label: string;
  value: number;
  valueLabel: string;
  sub?: string;
  icon?: ReactNode;
  to?: string;
}

/**
 * Ranked horizontal bars (one series, one hue). Every row is direct-labelled with its amount and share,
 * so the bar is a visual aid and no value depends on hovering.
 */
export function BarList({ items, total, max }: { items: BarItem[]; total: number; max?: number }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="divide-y divide-line/70">
      {items.map((item) => {
        const inner = (
          <>
            <div className="flex items-center gap-3">
              {item.icon}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[15px] font-medium text-ink">{item.label}</span>
                  <span className="tnum shrink-0 text-[15px] font-semibold text-ink">{item.valueLabel}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="h-2 flex-1" aria-hidden>
                    <div
                      className="h-full rounded-r-[4px] bg-series-1"
                      style={{ width: `${Math.max(item.value > 0 ? 1.5 : 0, (item.value / top) * 100)}%` }}
                    />
                  </div>
                  <span className="tnum w-24 shrink-0 text-right text-xs text-ink-3">
                    {percent(total > 0 ? item.value / total : 0)}
                    {item.sub ? ` · ${item.sub}` : ''}
                  </span>
                </div>
              </div>
            </div>
          </>
        );
        return (
          <li key={item.key}>
            {item.to ? (
              <Link to={item.to} className="-mx-2 block rounded-xl px-2 py-2.5 transition-colors hover:bg-hover">
                {inner}
              </Link>
            ) : (
              <div className="py-2.5">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
