import { useState } from 'react';
import { useStore } from '../lib/store';
import { evaluate } from '../lib/expr';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { AmountInput } from './AmountInput';
import { toast } from './ui/Toast';

export function BudgetSheet({ onClose }: { onClose: () => void }) {
  const settings = useStore((s) => s.data.settings);
  const [text, setText] = useState(settings.budget ? String(settings.budget) : '');
  const [error, setError] = useState<string>();

  const save = () => {
    const v = text.trim() ? evaluate(text) : 0;
    if (v === null || v < 0) return setError('Enter the budget as a number');
    useStore.getState().updateSettings({ budget: v || undefined });
    toast(v ? 'Budget saved' : 'Budget removed');
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title="Total Budget"
      footer={
        <Button variant="primary" size="lg" block onClick={save}>
          Save Budget
        </Button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <p className="mb-4 text-center text-[17px] text-ink-2">How much do you plan to spend in total?</p>
        <AmountInput value={text} onChange={setText} currency={settings.currency} autoFocus label="Total budget" error={!!error} />
        {error && <p className="mt-2 text-center text-[15px] text-bad">{error}</p>}
      </form>
    </Sheet>
  );
}
