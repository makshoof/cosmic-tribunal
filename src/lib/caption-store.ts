import { useSyncExternalStore } from "react";

export type Caption = { speaker: string; text: string } | null;

let caption: Caption = null;
const listeners = new Set<() => void>();

export function setCaption(next: Caption) {
  caption = next;
  for (const listener of listeners) listener();
}

export function clearCaption() {
  if (caption === null) return;
  setCaption(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read() {
  return caption;
}

function readServer(): Caption {
  return null;
}

export function useCaption() {
  return useSyncExternalStore(subscribe, read, readServer);
}
