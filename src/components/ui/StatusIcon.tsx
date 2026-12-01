import { CircleCheck, CircleDashed, Clock } from 'lucide-react';
import type { PaymentStatus } from '../../lib/types';

const STYLE: Record<PaymentStatus, { color: string; Icon: typeof Clock }> = {
  paid: { color: '#34c759', Icon: CircleCheck },
  partial: { color: '#ff9500', Icon: Clock },
  unpaid: { color: '#ff3b30', Icon: CircleDashed },
};

/** iOS-style rounded square for a payment state (always shown with its label). */
export function StatusIcon({ status }: { status: PaymentStatus }) {
  const { color, Icon } = STYLE[status];
  return (
    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: color }} aria-hidden>
      <Icon className="h-5 w-5" />
    </span>
  );
}
