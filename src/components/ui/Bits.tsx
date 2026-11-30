import type { Category, PaymentStatus } from '../../lib/types';
import { categoryIcon, COLOR_CLASSES } from '../../lib/icons';
import { CircleCheck, Clock, CircleDashed } from 'lucide-react';

export function CategoryIcon({ category, size = 'md' }: { category?: Pick<Category, 'icon' | 'color'>; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = categoryIcon(category?.icon);
  const box = size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl';
  const icon = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${box} ${COLOR_CLASSES[category?.color ?? 'slate']}`} aria-hidden>
      <Icon className={icon} />
    </span>
  );
}

const STATUS = {
  paid: { label: 'Paid', cls: 'bg-good-soft text-good', Icon: CircleCheck },
  partial: { label: 'Part paid', cls: 'bg-warn-soft text-warn', Icon: Clock },
  unpaid: { label: 'Not paid', cls: 'bg-bad-soft text-bad', Icon: CircleDashed },
} as const;

/** Status always shows an icon + label, never colour alone. */
export function StatusBadge({ status, compact }: { status: PaymentStatus; compact?: boolean }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${s.cls}`}>
      <s.Icon className="h-3.5 w-3.5" aria-hidden />
      {!compact && s.label}
      {compact && <span className="sr-only">{s.label}</span>}
    </span>
  );
}
