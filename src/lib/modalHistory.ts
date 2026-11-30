/**
 * Lets the phone's Back button close an open sheet instead of leaving the page.
 * Each open sheet adds one history entry; closing it with a button removes that entry again.
 */
type Entry = { id: number; close: () => void };

const stack: Entry[] = [];
let skip = 0;
let nextId = 1;
let waiters: (() => void)[] = [];
let listening = false;

function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('popstate', () => {
    if (skip > 0) {
      skip--;
      if (skip === 0) {
        const w = waiters;
        waiters = [];
        w.forEach((fn) => fn());
      }
      return;
    }
    const top = stack.pop();
    top?.close();
  });
}

export function pushModal(close: () => void): number {
  listen();
  const id = nextId++;
  stack.push({ id, close });
  try {
    history.pushState({ ...(history.state ?? {}), ecModal: id }, '');
  } catch {
    /* ignore */
  }
  return id;
}

/** The sheet closed itself (button, Esc, backdrop): drop its history entry. */
export function popModal(id: number) {
  const idx = stack.findIndex((e) => e.id === id);
  if (idx === -1) return;
  if (idx === stack.length - 1) {
    stack.pop();
    skip++;
    history.back();
  } else {
    stack.splice(idx, 1);
  }
}

/** Run `fn` once any pending history step from closing a sheet has finished (use before navigating). */
export function afterModalsSettle(fn: () => void) {
  if (skip === 0) fn();
  else waiters.push(fn);
}
