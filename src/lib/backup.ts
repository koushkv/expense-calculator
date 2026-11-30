import type { AppData } from './types';
import { normalizeData } from './merge';
import { blobToDataUrl, dataUrlToBlob, getReceiptBlob, storeReceiptBlob } from './receipts';
import { loadReceipt } from './sync';

export interface BackupFile {
  app: 'expense-calculator';
  version: 1;
  exportedAt: string;
  data: AppData;
  receipts?: Record<string, string>;
}

export async function createBackup(data: AppData, includePhotos = true): Promise<BackupFile> {
  const receipts: Record<string, string> = {};
  if (includePhotos) {
    for (const e of data.expenses) {
      if (e.deleted) continue;
      for (const id of e.receiptIds ?? []) {
        const blob = (await getReceiptBlob(id).catch(() => undefined)) ?? (await loadReceipt(id));
        if (blob) receipts[id] = await blobToDataUrl(blob);
      }
    }
  }
  return { app: 'expense-calculator', version: 1, exportedAt: new Date().toISOString(), data, receipts };
}

export async function readBackup(text: string): Promise<{ data: AppData; photos: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('This file is not a valid backup.');
  }
  const obj = parsed as Partial<BackupFile>;
  const data = normalizeData(obj && typeof obj === 'object' && 'data' in obj ? obj.data : parsed);
  let photos = 0;
  if (obj.receipts && typeof obj.receipts === 'object') {
    for (const [id, url] of Object.entries(obj.receipts)) {
      if (typeof url !== 'string' || !url.startsWith('data:image/')) continue;
      try {
        const existing = await getReceiptBlob(id);
        if (!existing) await storeReceiptBlob(id, await dataUrlToBlob(url), false);
        photos++;
      } catch {
        /* skip broken photo */
      }
    }
  }
  return { data, photos };
}
