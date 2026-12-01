import { percent } from '../../lib/format';

export type BudgetTone = 'ok' | 'warn' | 'over' | 'none';

export function budgetTone(spent: number, budget: number): BudgetTone {
  if (!(budget > 0)) return 'none';
  const r = spent / budget;
  return r > 1 ? 'over' : r >= 0.85 ? 'warn' : 'ok';
}

/**
 * Budget ring (a radial meter). The fill carries severity: blue → amber from 85% → red when over,
 * on a lighter track of the same ramp. The percentage is always printed in the middle.
 */
export function BudgetRing({ spent, budget, size = 168, stroke = 18 }: { spent: number; budget: number; size?: number; stroke?: number }) {
  const ratio = budget > 0 ? spent / budget : 0;
  const tone = budgetTone(spent, budget);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(1, ratio)) * c;
  const color = tone === 'over' ? 'var(--meter-bad)' : tone === 'warn' ? 'var(--meter-warn)' : 'var(--series)';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${percent(ratio)} of the budget used`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        {filled > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dasharray 0.6s ease' }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-rounded text-[34px] font-bold leading-none tracking-tight text-ink">{percent(ratio)}</span>
        <span className="mt-1 text-[15px] text-ink-2">used</span>
      </div>
    </div>
  );
}
