import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import type { Category } from '../lib/types';
import { useStore } from '../lib/store';
import { CategoryIcon } from './ui/CategoryIcon';
import { Button } from './ui/Button';
import { Input } from './ui/Field';

/** Category choice as big pills, plus "New" to type a category that isn't there yet. */
export function CategoryPills({ categories, value, onChange }: { categories: Category[]; value: string; onChange: (id: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const add = () => {
    const n = name.trim();
    if (!n) return;
    const c = useStore.getState().addCategory(n);
    onChange(c.id);
    setName('');
    setAdding(false);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
        {categories.map((c) => {
          const active = c.id === value;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(c.id)}
              className={`inline-flex h-11 items-center gap-2 rounded-full pl-1.5 pr-4 text-[16px] font-medium transition-all ${
                active ? 'bg-brand text-on-brand shadow-sm' : 'bg-surface text-ink hover:bg-hover'
              }`}
            >
              {active ? (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                  <Check className="h-5 w-5" strokeWidth={2.6} />
                </span>
              ) : (
                <span className="[&>span]:rounded-full [&>span]:h-8 [&>span]:w-8">
                  <CategoryIcon category={c} size="sm" />
                </span>
              )}
              {c.name}
            </button>
          );
        })}
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border-2 border-dashed border-brand/40 px-4 text-[16px] font-semibold text-brand-ink hover:bg-brand-soft"
          >
            <Plus className="h-5 w-5" /> New
          </button>
        )}
      </div>
      {adding && (
        <div className="mt-3 flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
              if (e.key === 'Escape') {
                e.stopPropagation();
                setAdding(false);
              }
            }}
            placeholder="e.g. Waterproofing"
            autoFocus
            enterKeyHint="done"
            aria-label="New category name"
            className="bg-surface"
          />
          <Button variant="primary" onClick={add} disabled={!name.trim()}>
            Add
          </Button>
          <Button variant="plain" onClick={() => setAdding(false)} className="px-3">
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
