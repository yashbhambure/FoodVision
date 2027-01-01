const key = 'foodvision.useTta';
const change = 'foodvision:tta-change';
let sessionValue: boolean | undefined;

export function getUseTta(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionValue ?? (window.localStorage.getItem(key) === 'true');
  } catch {
    return sessionValue ?? false;
  }
}

export function toggleTta() {
  const enabled = !getUseTta();
  try {
    window.localStorage.setItem(key, String(enabled));
    sessionValue = undefined;
  } catch {
    // Keep the switch usable for this session if storage is unavailable.
    sessionValue = enabled;
  }
  window.dispatchEvent(new Event(change));
}

export function subscribeTta(notify: () => void) {
  window.addEventListener(change, notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener(change, notify);
    window.removeEventListener('storage', notify);
  };
}
