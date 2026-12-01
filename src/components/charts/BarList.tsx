import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { percent } from '../../lib/format';

export interface BarItem {
  key: string;
  label: string;
  value: number;
  valueLabel: string;
  icon?: ReactNode;
  to?: string;
}

/**
 * Ranked rows with a thin single-hue bar. Every row prints its amount and share,
 * so nothing depends on reading the bar or hovering.
 */
export function BarList({ items, total }: { items: BarItem[]; total: number }) {
  const top = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul>
      {items.map((item) => {
        const inner = (
          <>
            {item.icon}
            <div className="min-w-0 flex-1 border-b border-line py-3 pr-4 group-last/bar:border-b-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[17px] text-ink">{item.label}</span>
                <span className="tnum shrink-0 text-[17px] font-semibold text-ink">{item.valueLabel}</span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-track" aria-hidden>
                  <div className="h-full rounded-full bg-series" style={{ width: `${item.value > 0 ? Math.max(2, (item.value / top) * 100) : 0}%` }} />
                </div>
                <span className="tnum w-11 shrink-0 text-right text-[15px] text-ink-2">{percent(total > 0 ? item.value / total : 0)}</span>
                {item.to && <ChevronRight className="-mr-1 h-5 w-5 shrink-0 text-ink-3/70" aria-hidden />}
              </div>
            </div>
          </>
        );
        const cls = 'flex items-center gap-3 pl-4';
        return (
          <li key={item.key} className="group/bar">
            {item.to ? (
              <Link to={item.to} className={`${cls} transition-colors hover:bg-hover active:bg-hover`}>
                {inner}
              </Link>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
