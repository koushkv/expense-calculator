import { forwardRef, useState } from 'react';
import { Calculator, Delete } from 'lucide-react';
import { evaluate, isExpression } from '../lib/expr';
import { currencySymbol, money } from '../lib/format';

const KEYS = ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'] as const;

interface Props {
  value: string;
  onChange: (v: string) => void;
  currency: string;
  id?: string;
  /** Big centred figure (default) or a normal-height field. */
  variant?: 'hero' | 'field';
  error?: boolean;
  autoFocus?: boolean;
  label?: string;
}

/**
 * Amount box that doubles as a calculator: type `20*380 + 150`, or open the keypad.
 */
export const AmountInput = forwardRef<HTMLInputElement, Props>(function AmountInput(
  { value, onChange, currency, id, variant = 'hero', error, autoFocus, label },
  ref,
) {
  const [pad, setPad] = useState(false);
  const result = evaluate(value);
  const showResult = isExpression(value) && result !== null;
  const hero = variant === 'hero';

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

  const input = (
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
      enterKeyHint="done"
      placeholder="0"
      readOnly={pad}
      autoFocus={autoFocus}
      data-autofocus={autoFocus ? '' : undefined}
      aria-label={label}
      aria-invalid={error || undefined}
      className={
        hero
          ? 'font-rounded min-w-0 max-w-full bg-transparent text-center text-[52px] font-bold leading-none tracking-tight text-ink outline-none placeholder:text-ink-3/50'
          : 'tnum min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-3'
      }
      style={hero ? { width: `${Math.max(1.2, value.length * 0.62 + 0.4)}em` } : undefined}
    />
  );

  return (
    <div>
      {hero ? (
        <div className={`flex flex-col items-center rounded-[20px] bg-surface px-4 pb-4 pt-6 ${error ? 'ring-2 ring-bad' : ''}`}>
          <div className="flex max-w-full items-center justify-center gap-1">
            <span className="font-rounded text-[40px] font-semibold text-ink-3">{currencySymbol(currency)}</span>
            {input}
          </div>
          <div className="mt-3 flex min-h-9 items-center gap-3">
            {showResult && <span className="tnum text-[17px] text-ink-2">= {money(result!, currency)}</span>}
            <button
              type="button"
              onClick={() => setPad((p) => !p)}
              aria-pressed={pad}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold transition-colors ${
                pad ? 'bg-brand text-on-brand' : 'bg-fill text-ink-2 hover:text-ink'
              }`}
            >
              <Calculator className="h-4 w-4" />
              Calculator
            </button>
          </div>
        </div>
      ) : (
        <div className={`flex h-12 items-center gap-2 rounded-xl bg-fill px-4 focus-within:ring-2 focus-within:ring-brand/40 ${error ? 'ring-2 ring-bad' : ''}`}>
          <span className="text-[17px] text-ink-2">{currencySymbol(currency)}</span>
          {input}
          <button type="button" onClick={() => setPad((p) => !p)} aria-pressed={pad} aria-label="Calculator" className={`-mr-2 rounded-full p-2 ${pad ? 'text-brand-ink' : 'text-ink-3'}`}>
            <Calculator className="h-5 w-5" />
          </button>
        </div>
      )}
      {!hero && showResult && <p className="tnum mt-1.5 text-[15px] text-ink-2">= {money(result!, currency)}</p>}
      {pad && (
        <div className="mt-3 grid grid-cols-4 gap-2 rounded-[20px] bg-surface p-2">
          {KEYS.map((k) => {
            const op = ['÷', '×', '−', '+', '(', ')'].includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                aria-label={k === '⌫' ? 'Backspace' : k === 'C' ? 'Clear' : k}
                className={`font-rounded flex h-14 items-center justify-center rounded-2xl text-[24px] font-semibold transition-colors active:scale-[0.96] ${
                  k === '='
                    ? 'bg-brand text-on-brand'
                    : op
                      ? 'bg-brand-soft text-brand-ink'
                      : k === 'C'
                        ? 'bg-fill text-bad'
                        : 'bg-fill text-ink'
                }`}
              >
                {k === '⌫' ? <Delete className="h-6 w-6" /> : k}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
