"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

/**
 * How a player is playing: on a phone, or on a computer. Asked once when they first join and
 * remembered in this browser. Computer players get a bigger, wider, full-screen layout.
 */
export type PlayerDevice = "phone" | "pc";
const KEY = "ffo-player-device";
const EVENT = "ffo-device-changed";

function read(): PlayerDevice | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "phone" || v === "pc" ? v : null;
  } catch {
    return null;
  }
}
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** [device or null if not asked yet, set it, whether the page has loaded in the browser] */
export function usePlayerDevice() {
  const device = useSyncExternalStore(subscribe, read, () => null);
  const loaded = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const set = useCallback((d: PlayerDevice) => {
    try {
      window.localStorage.setItem(KEY, d);
    } catch {
      /* private mode: we'll just ask again next time */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [device, set, loaded] as const;
}

/** Best guess for highlighting an answer: a mouse means a computer. */
export function guessDevice(): PlayerDevice {
  try {
    return window.matchMedia("(pointer: fine)").matches ? "pc" : "phone";
  } catch {
    return "phone";
  }
}

/** Computer mode makes everything bigger: the whole page's text scales up while it's on. */
export function useComputerScale(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const html = document.documentElement;
    const before = html.style.fontSize;
    html.style.fontSize = "125%";
    return () => {
      html.style.fontSize = before;
    };
  }, [on]);
}

export function enterFullscreen() {
  try {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
  } catch {
    /* not supported (e.g. iPhone Safari): fine */
  }
}

export function toggleFullscreen() {
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else enterFullscreen();
  } catch {
    /* ignore */
  }
}
