import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { initPersistence } from './lib/store';
import { initTheme } from './lib/prefs';
import { initSync } from './lib/sync';
import { initInstall } from './lib/install';
import { useUI } from './lib/ui';

initTheme();
initPersistence();
initInstall();
initSync();

// Ask the browser to keep our data even when the device is low on space.
if (navigator.storage?.persist) void navigator.storage.persist().catch(() => undefined);

createRoot(document.getElementById('root')!).render(<App />);

// When a new version is deployed, switch to it right away (the app caches itself to work offline,
// which would otherwise keep showing the old version until it was reopened twice).
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    const reload = () => {
      reloading = true;
      window.location.reload();
    };
    // Never interrupt someone typing an expense: wait until the form is closed.
    if (!useUI.getState().editor && !document.querySelector('[role="dialog"]')) reload();
    else {
      const stop = useUI.subscribe((s) => {
        if (!s.editor) {
          stop();
          reload();
        }
      });
    }
  });
  const checkForUpdate = () => navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => undefined);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate();
  });
  setInterval(checkForUpdate, 30 * 60 * 1000);
}
