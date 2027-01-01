import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

// Keep browser-only content out of both the static export and its first hydration pass.
export function useHydrated() {
  return useSyncExternalStore(subscribe, client, server);
}
