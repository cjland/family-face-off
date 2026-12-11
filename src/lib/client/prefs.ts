"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Small per-browser host preferences (kept in localStorage, shared across host pages and tabs):
 * - expert: show the advanced tools (detailed settings, characters, demo players, cleanup…)
 * - tvWindow: when starting a game, open the TV screen in its own window automatically
 * - venue: everyone in one room around a TV, or on a Teams call (the game screen is screen-shared)
 * - guideSeen: the "I'm new" guide was closed once, so it no longer opens by itself
 */
export type Venue = "room" | "teams";
type Prefs = { expert: boolean; tvWindow: boolean; guideSeen: boolean; venue: Venue };
const KEY = "ffo-host-prefs";
const DEFAULTS: Prefs = { expert: false, tvWindow: true, guideSeen: false, venue: "room" };
const EVENT = "ffo-prefs-changed";

let cache: { raw: string | null; value: Prefs } = { raw: null, value: DEFAULTS };

function read(): Prefs {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return DEFAULTS;
  }
  if (raw === cache.raw) return cache.value;
  let value = DEFAULTS;
  try {
    value = { ...DEFAULTS, ...(raw ? (JSON.parse(raw) as Partial<Prefs>) : {}) };
  } catch {
    value = DEFAULTS;
  }
  cache = { raw, value };
  return value;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function useHostPrefs() {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULTS);
  const setPref = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ ...read(), [k]: v }));
    } catch {
      /* private mode: the setting just won't stick */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [prefs, setPref] as const;
}

/** The TV window always gets the same name, so opening it again reuses that window. */
export const TV_WINDOW_NAME = "ffo-tv";
