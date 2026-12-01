import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/** Inset grouped list, like iOS Settings. */
export function Group({
  title,
  action,
  footer,
  children,
  className = '',
}: {
  title?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 ${className}`}>
      {(title || action) && (
        <div className="mb-2 flex items-end justify-between gap-3 px-1">
          {title && <h2 className="text-[22px] font-bold tracking-tight text-ink">{title}</h2>}
          {action}
        </div>
      )}
      <div className="print-plain overflow-hidden rounded-[20px] bg-surface">{children}</div>
      {footer && <p className="mt-2 px-4 text-[15px] text-ink-2">{footer}</p>}
    </section>
  );
}

/** A tappable row inside a Group, with a hairline divider inset from the left. */
export function Row({
  icon,
  title,
  subtitle,
  value,
  to,
  onClick,
  chevron,
  danger,
  children,
}: {
  icon?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  to?: string;
  onClick?: () => void;
  chevron?: boolean;
  danger?: boolean;
  children?: ReactNode;
}) {
  const body = (
    <>
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 border-b border-line py-2.5 pr-4 group-last/row:border-b-0">
        <span className="min-w-0 flex-1">
          {title && <span className={`block truncate text-[17px] ${danger ? 'text-bad' : 'text-ink'}`}>{title}</span>}
          {subtitle && <span className="block truncate text-[15px] text-ink-2">{subtitle}</span>}
          {children}
        </span>
        {value !== undefined && <span className="shrink-0 text-right text-[17px] text-ink-2">{value}</span>}
        {(chevron ?? !!(to || onClick)) && !danger && <ChevronRight className="h-5 w-5 shrink-0 text-ink-3/70" aria-hidden />}
      </span>
    </>
  );
  const cls = 'group/row flex w-full items-center gap-3 pl-4 text-left transition-colors';
  if (to)
    return (
      <Link to={to} className={`${cls} hover:bg-hover active:bg-hover`}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={`${cls} hover:bg-hover active:bg-hover`}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}

export function PageTitle({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        {subtitle && <p className="text-[15px] font-semibold uppercase tracking-wide text-ink-2">{subtitle}</p>}
        <h1 className="truncate text-[34px] font-bold leading-tight tracking-tight text-ink">{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function Empty({ icon, title, message, action }: { icon?: ReactNode; title: string; message?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand-ink">{icon}</div>}
      <p className="text-[20px] font-semibold text-ink">{title}</p>
      {message && <p className="mt-1.5 max-w-sm text-[17px] text-ink-2">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
