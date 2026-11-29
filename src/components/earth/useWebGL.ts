"use client";

import { useSyncExternalStore } from "react";
import { canUseWebGL } from "@/lib/utils";

function subscribe() {
  return () => {};
}

export function useWebGL() {
  return useSyncExternalStore(subscribe, canUseWebGL, () => false);
}
