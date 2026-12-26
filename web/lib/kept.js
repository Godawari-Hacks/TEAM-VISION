// What a visitor typed or checked stays while they move between pages, until the tab is closed or reloaded.
// It is a small store outside React. useKept works like useState, but every component with the same key shares the value.
import { useSyncExternalStore } from "react";

const values = new Map();
const listeners = new Set();

export const peek = (key, initial) => (values.has(key) ? values.get(key) : initial);

export function keep(key, value) {
  values.set(key, value);
  listeners.forEach((tell) => tell());
}

function listen(tell) {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

/** "initial" must be the same value on every render, so keep objects outside the component. */
export function useKept(key, initial) {
  const value = useSyncExternalStore(
    listen,
    () => peek(key, initial),
    () => initial
  );
  return [value, (next) => keep(key, typeof next === "function" ? next(peek(key, initial)) : next)];
}
