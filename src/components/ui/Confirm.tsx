import { useRef, type ReactNode } from 'react';
import { create } from 'zustand';
import { Sheet } from './Sheet';
import { Button } from './Button';

interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

const useConfirm = create<{ opts?: ConfirmOptions; resolve?: (v: boolean) => void }>(() => ({}));

/** `if (await confirm({ title: 'Delete?' })) …` */
export function confirm(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirm.getState().resolve?.(false);
    useConfirm.setState({ opts, resolve });
  });
}

export function ConfirmHost() {
  const { opts, resolve } = useConfirm();
  const okRef = useRef<HTMLButtonElement>(null);
  const done = (v: boolean) => {
    resolve?.(v);
    useConfirm.setState({ opts: undefined, resolve: undefined });
  };
  return (
    <Sheet open={!!opts} onClose={() => done(false)} size="sm" initialFocus={okRef} closeLabel={opts?.cancelLabel ?? 'Cancel'}>
      <div className="px-1 pb-2 pt-2 text-center">
        <h2 className="text-[20px] font-semibold text-ink">{opts?.title}</h2>
        {opts?.message && <div className="mt-2 text-[17px] leading-relaxed text-ink-2">{opts.message}</div>}
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <Button ref={okRef} size="lg" block variant={opts?.danger ? 'danger' : 'primary'} onClick={() => done(true)}>
          {opts?.confirmLabel ?? 'OK'}
        </Button>
        <Button size="lg" block variant="plain" onClick={() => done(false)}>
          {opts?.cancelLabel ?? 'Cancel'}
        </Button>
      </div>
    </Sheet>
  );
}
