import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export function Card({ children, className = '', as: Tag = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' }) {
  return <Tag className={`print-plain min-w-0 rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>{children}</Tag>;
}

export function CardHeader({
  title,
  subtitle,
  action,
  link,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  link?: { to: string; label: string };
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {subtitle && <p className="text-sm text-ink-3">{subtitle}</p>}
      </div>
      {action}
      {link && (
        <Link to={link.to} className="no-print -mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-lg px-1.5 py-1 text-sm font-medium text-brand-ink hover:bg-hover">
          {link.label}
          <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, message, action }: { icon?: ReactNode; title: string; message?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {icon && <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">{icon}</div>}
      <p className="text-base font-semibold text-ink">{title}</p>
      {message && <p className="mt-1 max-w-sm text-[15px] text-ink-3">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
      <div className="min-w-0">
        {/* Phones already show the page title in the top bar. */}
        <h1 className="hidden text-[28px] font-semibold tracking-tight text-ink lg:block">{title}</h1>
        {subtitle && <p className="text-[15px] text-ink-3 lg:mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
