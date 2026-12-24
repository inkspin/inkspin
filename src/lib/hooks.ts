"use client";

import { useEffect, useSyncExternalStore } from "react";
import { loadSoundPreference, setSoundEnabled, soundEnabled, subscribeSound } from "./sound";

function subscribeMedia(query: string) {
  return (cb: () => void) => {
    const m = window.matchMedia(query);
    m.addEventListener("change", cb);
    return () => m.removeEventListener("change", cb);
  };
}

const subReduced = subscribeMedia("(prefers-reduced-motion: reduce)");

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subReduced,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

export function useSound(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribeSound, soundEnabled, () => false);
  useEffect(() => {
    loadSoundPreference();
  }, []);
  return [on, setSoundEnabled];
}

/* theme: "day" | "night", stored on <html data-theme> */
const themeListeners = new Set<() => void>();
function readTheme(): "day" | "night" {
  return document.documentElement.dataset.theme === "night" ? "night" : "day";
}
export function setTheme(t: "day" | "night") {
  if (t === "night") document.documentElement.dataset.theme = "night";
  else delete document.documentElement.dataset.theme;
  try {
    localStorage.setItem("inkspin:theme", t);
  } catch {}
  themeListeners.forEach((l) => l());
}
export function useTheme(): ["day" | "night", (t: "day" | "night") => void] {
  const theme = useSyncExternalStore(
    (cb) => {
      themeListeners.add(cb);
      return () => themeListeners.delete(cb);
    },
    readTheme,
    () => "day" as const,
  );
  return [theme, setTheme];
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
