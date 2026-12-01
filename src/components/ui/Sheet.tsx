import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { popModal, pushModal } from '../../lib/modalHistory';

let openCount = 0;

/**
 * Bottom sheet on phones, centred dialog on larger screens.
 * Closes with Esc, the backdrop, the X button, or the phone's Back button.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  initialFocus,
  closeLabel = 'Cancel',
  headerAction,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Text of the top-left button that closes the sheet. */
  closeLabel?: string;
  headerAction?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    let closedByHistory = false;
    const id = pushModal(() => {
      closedByHistory = true;
      closeRef.current();
    });
    openCount++;
    document.body.style.overflow = 'hidden';
    const prevFocus = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => {
      // Don't steal focus if something inside the sheet (e.g. an autoFocus field) already has it.
      if (panel.current?.contains(document.activeElement) && document.activeElement !== panel.current) return;
      const target = initialFocus?.current ?? panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current;
      target?.focus({ preventScroll: true });
    }, 30);
    return () => {
      clearTimeout(t);
      if (!closedByHistory) popModal(id);
      openCount--;
      if (openCount === 0) document.body.style.overflow = '';
      prevFocus?.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab' && panel.current) {
        const items = panel.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  const width = size === 'sm' ? 'sm:max-w-md' : size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="animate-fade absolute inset-0 bg-black/40" onClick={() => closeRef.current()} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        className={`animate-sheet relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[14px] bg-page shadow-2xl outline-none sm:max-h-[88dvh] sm:rounded-[20px] ${width}`}
      >
        <div className="mx-auto mt-2 h-[5px] w-9 shrink-0 rounded-full bg-ink-3/40 sm:hidden" aria-hidden />
        <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 pb-2 pt-1.5 sm:pt-3">
          <button type="button" onClick={() => closeRef.current()} className="justify-self-start rounded-full px-3 py-2 text-[17px] text-brand-ink hover:bg-hover">
            {closeLabel}
          </button>
          <div className="min-w-0 text-center">
            {title && <h2 className="truncate text-[17px] font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="truncate text-[13px] text-ink-2">{subtitle}</p>}
          </div>
          <div className="justify-self-end">{headerAction}</div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-2 sm:px-5">{children}</div>
        {footer && <div className="pb-safe shrink-0 bg-page px-4 pb-3 pt-2 sm:px-5 sm:pb-5">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
