/**
 * Receipt / bill photos live in IndexedDB (they're too big for localStorage).
 * Photos are resized and compressed on the device first, so they stay small and sync quickly.
 */
import { uid } from './id';

interface ReceiptRow {
  id: string;
  blob: Blob;
  uploaded: boolean;
  createdAt: number;
}

const DB_NAME = 'ec-receipts';
const STORE = 'receipts';
let dbPromise: Promise<IDBDatabase> | undefined;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => (dbPromise = undefined));
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const t = d.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

const getRow = (id: string) => tx<ReceiptRow | undefined>('readonly', (s) => s.get(id));
const putRow = (row: ReceiptRow) => tx('readwrite', (s) => s.put(row));

export async function listPendingUploads(): Promise<string[]> {
  const rows = await tx<ReceiptRow[]>('readonly', (s) => s.getAll());
  return rows.filter((r) => !r.uploaded).map((r) => r.id);
}

export async function getReceiptBlob(id: string): Promise<Blob | undefined> {
  return (await getRow(id))?.blob;
}

export async function storeReceiptBlob(id: string, blob: Blob, uploaded: boolean) {
  await putRow({ id, blob, uploaded, createdAt: Date.now() });
}

export async function markUploaded(id: string) {
  const row = await getRow(id);
  if (row && !row.uploaded) await putRow({ ...row, uploaded: true });
}

export async function clearAllReceipts() {
  await tx('readwrite', (s) => s.clear());
}

export async function deleteReceiptLocal(id: string) {
  await tx('readwrite', (s) => s.delete(id));
}

async function loadImage(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Resize to at most 1600px on the long side and encode as JPEG (~150–400 KB). */
export async function compressImage(file: File, maxSide = 1600, quality = 0.74): Promise<Blob> {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
  if (!blob) throw new Error('Could not process image');
  return blob;
}

/** Save a photo picked by the user. Returns the new receipt id. */
export async function addReceipt(file: File): Promise<string> {
  const blob = await compressImage(file);
  const id = uid();
  await storeReceiptBlob(id, blob, false);
  return id;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}
