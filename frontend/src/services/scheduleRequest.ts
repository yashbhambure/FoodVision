/**
 * Start a request after React commits the effect. A quick dependency change
 * or Strict Mode's setup/cleanup replay can cancel the work before it starts.
 * Preserve any abort or timer cleanup returned by the request.
 */
export function scheduleRequest(start: () => void | (() => void)) {
  let cancelled = false;
  let dispose: void | (() => void);
  queueMicrotask(() => {
    if (!cancelled) dispose = start();
  });
  return () => {
    cancelled = true;
    dispose?.();
  };
}
