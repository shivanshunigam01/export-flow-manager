type BlockedTab = { url: string; onDone?: () => void };

let blocked: BlockedTab | null = null;
const listeners = new Set<() => void>();
const change = (next: BlockedTab | null) => {
  blocked = next;
  listeners.forEach((l) => l());
};

export const blockedTab = {
  get: () => blocked,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  close() {
    const done = blocked?.onDone;
    change(null);
    done?.();
  },
};

/** Call this straight from the click, before waiting for anything. Returns null if the browser blocked the tab. */
export function openTab(url = ""): Window | null {
  const view = window.open(url, "_blank");
  return view && !view.closed ? view : null;
}

/** Asks the user to allow new tabs, with a link that opens this address. */
export function askToOpenTab(url: string, onDone?: () => void) {
  blockedTab.close();
  change({ url, onDone });
}
