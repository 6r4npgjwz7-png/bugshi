import { useSyncExternalStore } from "react";
import type { State } from "./ledger";
import { queuePush } from "./cloud";

const KEY = "buqshi-state-v1";
const empty: State = { merchant: null, products: [], customers: [], cashToday: 0, salesToday: 0, salesYesterday: 0, log: [] };
let state: State = empty;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { const raw = localStorage.getItem(KEY); if (raw) state = { ...empty, ...JSON.parse(raw) }; } catch { /* ignore */ }
}
export function setState(next: State | ((s: State) => State), opts?: { local?: boolean }) {
  load();
  state = typeof next === "function" ? next(state) : next;
  localStorage.setItem(KEY, JSON.stringify(state));
  if (!opts?.local) queuePush(state);
  subs.forEach((f) => f());
}
export function useStore() {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => { load(); return state; },
    () => empty,
  );
}
