import { Link } from 'react-router-dom';
import { CloudCheck, CloudOff, RefreshCw, CloudExclamationPoint, HardDrive } from 'lucide-react';
import { useSync } from '../lib/sync';
import { timeAgo } from '../lib/format';

export function SyncIndicator({ withLabel }: { withLabel?: boolean }) {
  const { connected, status, lastSyncAt } = useSync();
  if (!connected) {
    if (!withLabel) return null;
    return (
      <Link to="/settings#sync" className="inline-flex h-10 items-center gap-2 rounded-xl px-2.5 text-sm text-ink-3 hover:bg-hover">
        <HardDrive className="h-5 w-5" aria-hidden />
        Saved on this device
      </Link>
    );
  }
  const map = {
    syncing: { Icon: RefreshCw, label: 'Syncing…', cls: 'text-brand-ink', spin: true },
    idle: { Icon: CloudCheck, label: lastSyncAt ? `Synced ${timeAgo(lastSyncAt)}` : 'Synced', cls: 'text-good', spin: false },
    offline: { Icon: CloudOff, label: 'Offline – will sync later', cls: 'text-ink-3', spin: false },
    error: { Icon: CloudExclamationPoint, label: 'Sync problem', cls: 'text-warn', spin: false },
    unauthorized: { Icon: CloudExclamationPoint, label: 'Reconnect sync', cls: 'text-bad', spin: false },
    checking: { Icon: RefreshCw, label: 'Connecting…', cls: 'text-ink-3', spin: true },
    unavailable: { Icon: CloudOff, label: 'Sync unavailable', cls: 'text-ink-3', spin: false },
    disconnected: { Icon: CloudOff, label: 'Not connected', cls: 'text-ink-3', spin: false },
  } as const;
  const s = map[status];
  return (
    <Link
      to="/settings#sync"
      title={s.label}
      aria-label={s.label}
      className={`inline-flex h-10 items-center gap-2 rounded-xl px-2.5 text-sm font-medium hover:bg-hover ${s.cls}`}
    >
      <s.Icon className={`h-5 w-5 ${s.spin ? 'animate-spin' : ''}`} aria-hidden />
      {withLabel && <span className="truncate text-ink-2">{s.label}</span>}
    </Link>
  );
}
