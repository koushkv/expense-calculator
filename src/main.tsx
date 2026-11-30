import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { initPersistence } from './lib/store';
import { initTheme } from './lib/prefs';
import { initSync } from './lib/sync';
import { initInstall } from './lib/install';

initTheme();
initPersistence();
initInstall();
initSync();

// Ask the browser to keep our data even when the device is low on space.
if (navigator.storage?.persist) void navigator.storage.persist().catch(() => undefined);

createRoot(document.getElementById('root')!).render(<App />);
