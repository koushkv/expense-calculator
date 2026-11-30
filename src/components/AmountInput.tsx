import { forwardRef, useState } from 'react';
import { Calculator, Delete } from 'lucide-react';
import { evaluate, isExpression } from '../lib/expr';
import { currencySymbol, money } from '../lib/format';

const KEYS = ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'] as const;

/**
 * Amount field that doubles as a calculator: type `20*380 + 150`, or open the keypad.
 */
export const AmountInput = forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (v: string) => void;
    currency: string;
    id?: string;
    large?: boolean;
    disabled?: boolean;
    error?: boolean;
    autoFocus?: boolean;
  }
>(function AmountInput({ value, onChange, currency, id, large, disabled, error, autoFocus }, ref) {
  const [pad, setPad] = useState(false);
  const result = evaluate(value);
  const showResult = isExpression(value) && result !== null;

  const press = (k: (typeof KEYS)[number]) => {
    if (k === 'C') return onChange('');
    if (k === '⌫') return onChange(value.slice(0, -1));
    if (k === '=') {
      if (result !== null) onChange(String(result));
      return;
    }
    const map: Record<string, string> = { '×': '*', '÷': '/', '−': '-' };
    onChange(value + (map[k] ?? k));
  };

  return (
    <div>
      <div
        className={`flex items-center gap-2 rounded-2xl border bg-surface px-4 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${
          error ? 'border-bad' : 'border-line'
        } ${large ? 'h-16' : 'h-12'} ${disabled ? 'opacity-70' : ''}`}
      >
        <span className={`shrink-0 font-semibold text-ink-3 ${large ? 'text-2xl' : 'text-lg'}`}>{currencySymbol(currency)}</span>
        <input
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => {
            if (showResult) onChange(String(result));
          }}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="next"
          placeholder="0"
          disabled={disabled}
          readOnly={pad}
          autoFocus={autoFocus}
          data-autofocus={autoFocus ? '' : undefined}
          aria-invalid={error || undefined}
          className={`tnum min-w-0 flex-1 bg-transparent font-semibold text-ink outline-none placeholder:text-ink-3/60 ${large ? 'text-3xl' : 'text-xl'}`}
        />
        {!disabled && (
          <button
            type="button"
            onClick={() => setPad((p) => !p)}
            aria-pressed={pad}
            aria-label="Calculator"
            title="Calculator"
            className={`-mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
              pad ? 'bg-brand text-on-brand' : 'text-ink-2 hover:bg-hover'
            }`}
          >
            <Calculator className="h-5 w-5" />
          </button>
        )}
      </div>
      {showResult && (
        <p className="tnum mt-1.5 text-sm text-ink-2">
          = <span className="font-semibold text-ink">{money(result!, currency)}</span>
        </p>
      )}
      {pad && !disabled && (
        <div className="mt-3 grid grid-cols-4 gap-2 rounded-2xl bg-sunken p-2">
          {KEYS.map((k) => {
            const op = ['÷', '×', '−', '+', '(', ')'].includes(k);
            const strong = k === '=';
            return (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                aria-label={k === '⌫' ? 'Backspace' : k === 'C' ? 'Clear' : k}
                className={`flex h-12 items-center justify-center rounded-xl text-lg font-semibold transition-colors active:scale-[0.97] ${
                  strong
                    ? 'bg-brand text-on-brand hover:bg-brand-strong'
                    : op
                      ? 'bg-surface text-brand-ink hover:bg-hover'
                      : k === 'C'
                        ? 'bg-surface text-bad hover:bg-hover'
                        : 'bg-surface text-ink hover:bg-hover'
                }`}
              >
                {k === '⌫' ? <Delete className="h-5 w-5" /> : k}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

/** Parse what's in an amount box (plain number or calculation). */
export function amountValue(text: string): number | null {
  return evaluate(text);
}
