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
    <Sheet
      open={!!opts}
      onClose={() => done(false)}
      title={opts?.title}
      size="sm"
      initialFocus={okRef}
      footer={
        <div className="flex gap-3">
          <Button block onClick={() => done(false)}>
            {opts?.cancelLabel ?? 'Cancel'}
          </Button>
          <Button ref={okRef} block variant={opts?.danger ? 'danger' : 'primary'} onClick={() => done(true)}>
            {opts?.confirmLabel ?? 'OK'}
          </Button>
        </div>
      }
    >
      {opts?.message && <div className="text-[15px] leading-relaxed text-ink-2">{opts.message}</div>}
    </Sheet>
  );
}
