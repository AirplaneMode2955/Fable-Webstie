"use client";

import { useEffect, useState } from "react";
import { emptyStats, cleanResult, applyResult } from "../../lib/cards/gamemath";

// Everything lives in this browser: the game in progress, settings and records.
const PRE = "cards:";
export function load(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(PRE + key)) ?? fallback; } catch { return fallback; }
}
export function save(key, v) {
  try {
    if (v == null) localStorage.removeItem(PRE + key);
    else localStorage.setItem(PRE + key, JSON.stringify(v));
  } catch { /* private mode: the game still works, it just isn't remembered */ }
}

const current = () => load("stats") || emptyStats();

// Recording the same game twice is harmless: applyResult skips ids it has seen.
export function record(result) {
  save("stats", applyResult(current(), cleanResult(result)));
  window.dispatchEvent(new Event("cards:stats"));
}

export function useStats() {
  const [stats, setStats] = useState(emptyStats);
  useEffect(() => {
    const on = () => setStats(current());
    on();
    window.addEventListener("cards:stats", on);
    return () => window.removeEventListener("cards:stats", on);
  }, []);
  return stats;
}
