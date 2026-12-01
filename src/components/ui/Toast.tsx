import { create } from 'zustand';
import { CircleCheck, Info, TriangleExclamationPoint, X } from 'lucide-react';

type Tone = 'success' | 'info' | 'error';
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
  action?: { label: string; onClick: () => void };
}

const useToasts = create<{ items: ToastItem[] }>(() => ({ items: [] }));
let next = 1;

export function toast(message: string, opts: { tone?: Tone; action?: ToastItem['action']; duration?: number } = {}) {
  const id = next++;
  const item: ToastItem = { id, message, tone: opts.tone ?? 'success', action: opts.action };
  // One message at a time: a new one replaces the old, so there is never more than one "Undo".
  useToasts.setState({ items: [item] });
  setTimeout(() => dismiss(id), opts.duration ?? (opts.action ? 6000 : 3200));
}

function dismiss(id: number) {
  useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }));
}

const icons = { success: CircleCheck, info: Info, error: TriangleExclamationPoint };
const tones = { success: 'text-good', info: 'text-brand-ink', error: 'text-bad' };

export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(148px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6"
    >
      {items.map((t) => {
        const Icon = icons[t.tone];
        return (
          <div
            key={t.id}
            role="status"
            className="animate-toast pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3.5 text-[17px] text-surface shadow-xl"
          >
            <Icon className={`h-5 w-5 shrink-0 ${tones[t.tone]} brightness-150`} aria-hidden />
            <span className="min-w-0 flex-1">{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="shrink-0 rounded-full px-3 py-1 font-semibold text-[#64b5ff] hover:bg-white/10 dark:text-brand-ink"
                onClick={() => {
                  t.action!.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Dismiss" className="shrink-0 rounded-lg p-1 opacity-70 hover:opacity-100" onClick={() => dismiss(t.id)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
