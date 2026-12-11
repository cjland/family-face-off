"use client";

import { useState } from "react";
import { enterFullscreen, guessDevice, type PlayerDevice } from "@/lib/client/device";

/** First thing a new player sees: are you on a phone or a computer? */
export function DeviceChoice({ onPick }: { onPick: (d: PlayerDevice) => void }) {
  const [guess] = useState<PlayerDevice>(() => (typeof window === "undefined" ? "phone" : guessDevice()));
  const options: { id: PlayerDevice; emoji: string; title: string; note: string }[] = [
    { id: "phone", emoji: "📱", title: "On a phone", note: "Tap your answers" },
    { id: "pc", emoji: "💻", title: "On a computer", note: "Big full-screen layout. Click, or press A–D" },
  ];
  return (
    <section className="panel p-5 flex flex-col gap-4" aria-labelledby="device-h">
      <h2 id="device-h" className="font-display text-2xl font-bold text-center">
        How are you playing?
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              // The click counts as permission to go full screen.
              if (o.id === "pc") enterFullscreen();
              onPick(o.id);
            }}
            className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-5 min-h-[140px] text-center transition hover:border-accent ${
              guess === o.id ? "border-accent bg-accent/10" : "border-white/15 bg-black/20"
            }`}
          >
            <span className="text-5xl" aria-hidden="true">{o.emoji}</span>
            <span className="font-display text-xl font-bold">{o.title}</span>
            <span className="text-sm text-muted">{o.note}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted text-center">You can switch later from the top of the game screen.</p>
    </section>
  );
}
