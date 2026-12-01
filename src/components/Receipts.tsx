import { useEffect, useRef, useState } from 'react';
import { Camera, ImageOff, LoaderCircle, X, Download } from 'lucide-react';
import { addReceipt } from '../lib/receipts';
import { loadReceipt } from '../lib/sync';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { toast } from './ui/Toast';

function useReceiptUrl(id: string) {
  const [state, setState] = useState<{ url?: string; missing?: boolean }>({});
  useEffect(() => {
    let url: string | undefined;
    let alive = true;
    loadReceipt(id).then((blob) => {
      if (!alive) return;
      if (blob) {
        url = URL.createObjectURL(blob);
        setState({ url });
      } else setState({ missing: true });
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return state;
}

export function ReceiptThumb({ id, onOpen, onRemove }: { id: string; onOpen?: () => void; onRemove?: () => void }) {
  const { url, missing } = useReceiptUrl(id);
  return (
    <div className="relative h-20 w-20 shrink-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-fill"
        aria-label="Open photo"
      >
        {url ? (
          <img src={url} alt="Bill or receipt" className="h-full w-full object-cover" />
        ) : missing ? (
          <ImageOff className="h-5 w-5 text-ink-3" />
        ) : (
          <LoaderCircle className="h-5 w-5 animate-spin text-ink-3" />
        )}
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove photo"
          className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-surface shadow-md"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function ReceiptViewer({ id, onClose }: { id?: string; onClose: () => void }) {
  return (
    <Sheet open={!!id} onClose={onClose} title="Bill photo" size="lg" closeLabel="Done">
      {id && <ViewerBody id={id} />}
    </Sheet>
  );
}

function ViewerBody({ id }: { id: string }) {
  const { url, missing } = useReceiptUrl(id);
  if (missing) return <p className="py-10 text-center text-ink-3">This photo is not available on this device yet.</p>;
  if (!url) return <LoaderCircle className="mx-auto my-10 h-6 w-6 animate-spin text-ink-3" />;
  return (
    <div className="space-y-3">
      <img src={url} alt="Bill or receipt" className="mx-auto max-h-[70dvh] w-auto rounded-xl" />
      <a href={url} download={`receipt-${id.slice(0, 8)}.jpg`} className="block">
        <Button block size="lg" icon={<Download className="h-5 w-5" />}>
          Save photo
        </Button>
      </a>
    </div>
  );
}

export function ReceiptPicker({ ids, onAdd, onRemove, readOnly }: { ids: string[]; onAdd?: (id: string) => void; onRemove?: (id: string) => void; readOnly?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<string>();

  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        if (!f.type.startsWith('image/')) continue;
        onAdd?.(await addReceipt(f));
      }
    } catch {
      toast('Could not add that photo. Please try another one.', { tone: 'error' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      {ids.map((id) => (
        <ReceiptThumb key={id} id={id} onOpen={() => setViewing(id)} onRemove={readOnly ? undefined : () => onRemove?.(id)} />
      ))}
      {!readOnly && <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-fill text-[13px] font-semibold text-brand-ink hover:brightness-95"
      >
        {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
        {busy ? 'Adding…' : 'Photo'}
      </button>}
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
      <ReceiptViewer id={viewing} onClose={() => setViewing(undefined)} />
    </div>
  );
}
