import { CalendarRange } from 'lucide-react';
import { RANGE_LABELS, type DateRange, type RangePreset } from '../lib/dates';
import { Input } from './ui/Field';

const PRESETS = Object.keys(RANGE_LABELS) as RangePreset[];

export function RangePicker({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative inline-flex">
        <span className="sr-only">Date range</span>
        <CalendarRange className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <select
          value={value.preset}
          onChange={(e) => onChange({ ...value, preset: e.target.value as RangePreset })}
          className="h-10 appearance-none rounded-xl border border-line bg-surface pl-9 pr-8 text-[15px] font-medium text-ink outline-none hover:bg-hover focus:border-brand"
        >
          {PRESETS.map((p) => (
            <option key={p} value={p}>
              {RANGE_LABELS[p]}
            </option>
          ))}
        </select>
        <svg className="pointer-events-none absolute right-3 top-1/2 h-3 w-3 -translate-y-1/2 text-ink-3" viewBox="0 0 12 12" aria-hidden>
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </label>
      {value.preset === 'custom' && (
        <div className="flex items-center gap-2">
          <Input type="date" aria-label="From" value={value.from ?? ''} onChange={(e) => onChange({ ...value, from: e.target.value })} className="h-10 w-auto" />
          <span className="text-ink-3">to</span>
          <Input type="date" aria-label="To" value={value.to ?? ''} onChange={(e) => onChange({ ...value, to: e.target.value })} className="h-10 w-auto" />
        </div>
      )}
    </div>
  );
}

/** Read / write a date range from URL search params (so filters survive Back and can be linked to). */
export function rangeFromParams(p: URLSearchParams, fallback: RangePreset = 'all'): DateRange {
  const preset = (p.get('range') as RangePreset) || fallback;
  return { preset: PRESETS.includes(preset) ? preset : fallback, from: p.get('from') ?? undefined, to: p.get('to') ?? undefined };
}

export function rangeToParams(p: URLSearchParams, r: DateRange, fallback: RangePreset = 'all') {
  if (r.preset === fallback) p.delete('range');
  else p.set('range', r.preset);
  if (r.preset === 'custom' && r.from) p.set('from', r.from);
  else p.delete('from');
  if (r.preset === 'custom' && r.to) p.set('to', r.to);
  else p.delete('to');
}
