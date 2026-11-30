import { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import type { Category } from '../lib/types';
import { Sheet } from './ui/Sheet';
import { CategoryIcon } from './ui/Bits';

export function CategoryPicker({
  categories,
  value,
  onChange,
  recent,
}: {
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
  recent?: string[];
}) {
  const [open, setOpen] = useState(false);
  const current = categories.find((c) => c.id === value);
  const quick = (recent ?? []).map((id) => categories.find((c) => c.id === id)).filter((c): c is Category => !!c && c.id !== value).slice(0, 3);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-14 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 text-left transition-colors hover:bg-hover focus:border-brand"
      >
        <CategoryIcon category={current} size="sm" />
        <span className="min-w-0 flex-1 truncate text-base font-medium text-ink">{current?.name ?? 'Choose a category'}</span>
        <ChevronDown className="h-5 w-5 text-ink-3" />
      </button>
      {quick.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {quick.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onChange(c.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface pl-1 pr-3 text-sm font-medium text-ink-2 hover:bg-hover hover:text-ink"
            >
              <CategoryIcon category={c} size="sm" />
              <span className="max-w-[9rem] truncate">{c.name}</span>
            </button>
          ))}
        </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Choose category">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categories.map((c) => {
            const active = c.id === value;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onChange(c.id);
                  setOpen(false);
                }}
                className={`relative flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                  active ? 'border-brand bg-brand-soft' : 'border-line hover:bg-hover'
                }`}
              >
                <CategoryIcon category={c} size="sm" />
                <span className="min-w-0 flex-1 text-sm font-medium leading-tight text-ink">{c.name}</span>
                {active && <Check className="h-4 w-4 shrink-0 text-brand-ink" />}
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
