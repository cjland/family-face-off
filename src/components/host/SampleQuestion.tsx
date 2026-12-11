"use client";

import { useEffect, useState } from "react";
import { AnswerTile, CountdownRing } from "@/components/ui";
import type { Theme } from "@/lib/settings";
import { THEME_INFO } from "@/lib/themes";

type Mode = "personal" | "quiz" | "custom";

/** Made-up sample questions, one per mode, to show what players will see. */
const SAMPLES: Record<Mode, { label: string; question: string; options: string[]; correct: number; footnote: string }> = {
  personal: {
    label: "Question 3 of 24",
    question: "What is Sam's favorite food?",
    options: ["Tacos", "Pizza", "Sushi", "Pasta"],
    correct: 1,
    footnote: "Sam submitted this! Sam sits this one out, everyone else guesses.",
  },
  quiz: {
    label: "Question 3 of 20 · Space & Astronomy",
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Jupiter", "Mars", "Mercury"],
    correct: 2,
    footnote: "Built-in trivia. Questions go from easy to hard.",
  },
  custom: {
    label: "Question 3 of 20 · Your questions",
    question: "In which year did our team throw its first holiday party?",
    options: ["2015", "2017", "2019", "2021"],
    correct: 1,
    footnote: "Your own question and four choices, from the spreadsheet you upload.",
  },
};

/**
 * Pop-up preview: the TV and a phone showing a made-up question in the chosen theme, with a
 * button to flip to the answer reveal. Nothing is sent anywhere.
 */
export function SampleQuestion({ mode, theme, onClose }: { mode: Mode; theme: Theme; onClose: () => void }) {
  const s = SAMPLES[mode];
  const [revealed, setRevealed] = useState(false);
  const [left, setLeft] = useState(20_000);
  const [picked, setPicked] = useState<number | null>(null);

  // A gentle loop so the timer looks alive: 20s down to 0, then back to 20.
  useEffect(() => {
    if (revealed) return;
    const t = setInterval(() => setLeft((l) => (l <= 0 ? 20_000 : l - 250)), 250);
    return () => clearInterval(t);
  }, [revealed]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const options = s.options.map((label, i) => ({ id: String(i), label }));
  const counts = [2, 6, 1, 3];
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Sample question"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div data-theme={theme} className="w-full max-w-6xl rounded-3xl p-4 sm:p-6 flex flex-col gap-4 shadow-2xl pop-in" style={{ background: "linear-gradient(160deg, var(--bg-1), var(--bg-2))", color: "var(--text)" }}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">👀 Sample question</h2>
            <p className="text-sm text-muted">
              A made-up example in the {THEME_INFO[theme].label} look. In a real game the TV and phones look like this.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary !text-base" onClick={() => setRevealed((r) => !r)}>
              {revealed ? "↺ Back to the question" : "Show the answer ✅"}
            </button>
            <button type="button" className="btn btn-ghost !text-base" onClick={onClose} aria-label="Close sample">
              ✕ Close
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px] items-start">
          {/* The TV */}
          <figure className="flex flex-col gap-2">
            <div className="rounded-2xl ring-4 ring-black/60 bg-black/30 p-4 sm:p-6 flex flex-col gap-4 aspect-video overflow-hidden">
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-lg sm:text-xl text-accent-2">{s.label}</span>
                {!revealed && <CountdownRing remainingMs={left} durationMs={20_000} paused={false} size={64} />}
              </div>
              <p className="font-display text-2xl sm:text-4xl font-bold leading-tight">{s.question}</p>
              <div className="grid grid-cols-2 gap-3 flex-1 content-start">
                {options.map((o, i) => (
                  <AnswerTile
                    key={o.id}
                    index={i}
                    option={o}
                    state={revealed ? (i === s.correct ? "correct" : "dim") : "idle"}
                    count={revealed ? counts[i] : undefined}
                  />
                ))}
              </div>
              <p className="text-sm sm:text-base text-muted">
                {revealed ? `Correct answer: ${s.options[s.correct]}. ${s.footnote}` : "9 of 12 locked in"}
              </p>
            </div>
            <figcaption className="text-center text-sm text-muted">📺 The TV</figcaption>
          </figure>

          {/* A phone */}
          <figure className="flex flex-col gap-2 items-center">
            <div className="w-[240px] rounded-[2rem] ring-4 ring-black/70 bg-black/40 p-3 flex flex-col gap-2 min-h-[440px]">
              <div className="mx-auto h-1.5 w-16 rounded-full bg-white/25" aria-hidden="true" />
              <p className="text-xs text-muted text-center">{s.label}</p>
              <p className="font-display text-base font-bold leading-snug text-center">{s.question}</p>
              {revealed ? (
                <div className="flex-1 grid place-items-center text-center gap-1">
                  {picked === null ? (
                    <p className="text-muted">Tap an answer first, then show the answer.</p>
                  ) : picked === s.correct ? (
                    <p className="font-display text-2xl font-bold text-good">✔ Right! +1,000</p>
                  ) : (
                    <p className="font-display text-xl font-bold">
                      Not this time
                      <span className="block text-base text-muted font-normal">It was {s.options[s.correct]}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {options.map((o, i) => (
                    <AnswerTile
                      key={o.id}
                      index={i}
                      option={o}
                      state={picked === i ? "selected" : picked !== null ? "dim" : "idle"}
                      onClick={() => setPicked(i)}
                    />
                  ))}
                  <p className="text-xs text-muted text-center">{picked === null ? "Try it: tap an answer" : "🔒 Locked in"}</p>
                </div>
              )}
            </div>
            <figcaption className="text-sm text-muted">📱 Each player&apos;s phone</figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}
