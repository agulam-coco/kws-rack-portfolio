import { useSyncExternalStore } from "react";

// The project you're pointing at, by its drive on the rack or by its name in
// the list. Both light up together, and the cable follows (Cables.tsx).
let current: string | null = null;
const listeners = new Set<() => void>();

export function setActive(id: string | null) {
    if (id === current) return;
    current = id;
    listeners.forEach((fn) => fn());
}
export const getActive = () => current;
export const onActive = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const useActive = () => useSyncExternalStore(onActive, getActive);
