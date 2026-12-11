"use client";

import { useEffect, useRef, useState } from "react";
import { formatMinutes } from "@/lib/plan";

/* ---------------- Expert tools switch ---------------- */

export function ExpertSwitch({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`flex items-center gap-2 rounded-full border px-3 min-h-[44px] text-sm font-semibold transition ${
        on
          ? "border-accent bg-accent/15"
          : "border-white/20 bg-black/25 hover:border-white/40"
      }`}
      title="Show or hide the advanced settings and tools"
    >
      <span
        aria-hidden="true"
        className={`relative inline-block h-6 w-11 rounded-full transition ${on ? "bg-accent" : "bg-white/20"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
        />
      </span>
      🛠 Expert tools {on ? "on" : "off"}
    </button>
  );
}

/* ---------------- Tabs ---------------- */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string; badge?: string | number }[];
  value: T;
  onChange: (t: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto rounded-2xl bg-black/30 p-1.5"
    >
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={on}
            aria-controls={`panel-${t.id}`}
            onClick={() => onChange(t.id)}
            className={`flex-1 whitespace-nowrap rounded-xl px-4 min-h-[48px] font-display text-lg font-bold transition ${
              on
                ? "bg-gradient-to-b from-[var(--accent-2)] to-[var(--accent)] text-[var(--accent-ink)] shadow"
                : "text-ink/80 hover:bg-white/10"
            }`}
          >
            {t.label}
            {t.badge !== undefined && t.badge !== "" && (
              <span
                className={`ml-2 rounded-full px-2 py-0.5 text-sm ${on ? "bg-black/20" : "bg-white/15"}`}
              >
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- How one question plays (visual timeline) ---------------- */

type Step = { emoji: string; label: string; seconds: number; note: string };

/**
 * One question's loop as coloured blocks sized by how long each part takes, plus the whole
 * game's length. Driven by the real settings, so it changes as the host changes them.
 */
export function HowItRuns({
  countdownSeconds,
  questionSeconds,
  revealSeconds = 10,
  boardSeconds = 5,
  spotlight,
  autoplay,
  questions,
  totalMinutes,
  mode,
}: {
  countdownSeconds: number;
  questionSeconds: number;
  revealSeconds?: number;
  boardSeconds?: number;
  spotlight: boolean;
  autoplay: boolean;
  questions: number;
  /** The game length, worked out the same way as the planner table. */
  totalMinutes: number;
  mode: "personal" | "quiz" | "custom";
}) {
  const reveal = spotlight ? Math.max(revealSeconds, 16) : revealSeconds;
  const steps: Step[] = [
    { emoji: "⏱", label: "Get ready", seconds: countdownSeconds, note: `${countdownSeconds}…1 on the TV` },
    { emoji: "❓", label: "Question", seconds: questionSeconds, note: "Everyone taps A–D on their phone" },
    { emoji: "✅", label: "Answer", seconds: reveal, note: spotlight ? "Right answer, then winner & loser spotlights" : "The right answer and who picked what" },
    { emoji: "🏆", label: "Leaderboard", seconds: boardSeconds * 2, note: "Scores so far" },
  ];
  const loop = steps.reduce((a, s) => a + s.seconds, 0);
  const colours = ["bg-sky-400/80", "bg-[var(--accent)]", "bg-emerald-400/80", "bg-fuchsia-400/80"];
  return (
    <div className="flex flex-col gap-4">
      {/* Before / loop / after */}
      <ol className="grid gap-3 md:grid-cols-[1fr_2.4fr_1fr] items-stretch">
        <li className="rounded-2xl bg-black/25 p-4 flex flex-col gap-1">
          <span className="text-3xl" aria-hidden="true">📱</span>
          <span className="font-display text-lg font-bold">1. Everyone joins</span>
          <span className="text-sm text-muted">
            {mode === "personal"
              ? "Scan the QR on the TV, pick a name and character, and answer 8 quick questions about yourself."
              : "Scan the QR on the TV, pick a name and character. Nothing to fill in."}
          </span>
        </li>
        <li className="rounded-2xl border-2 border-dashed border-accent/60 bg-black/20 p-4 flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="font-display text-lg font-bold">
              2. Each question 🔁 × {questions}
            </span>
            <span className="text-sm text-muted tabular-nums">about {loop} seconds each</span>
          </div>
          <div className="flex h-10 w-full overflow-hidden rounded-xl" aria-hidden="true">
            {steps.map((s, i) => (
              <div
                key={s.label}
                className={`${colours[i]} flex items-center justify-center text-lg text-black/80 border-r-2 border-black/30 last:border-r-0`}
                style={{ flexGrow: s.seconds, flexBasis: 0 }}
                title={`${s.label}: ${s.seconds}s`}
              >
                {s.emoji}
              </div>
            ))}
          </div>
          <ul className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {steps.map((s, i) => (
              <li key={s.label} className="flex gap-2 items-start">
                <span className={`mt-1.5 h-3 w-3 flex-none rounded-full ${colours[i]}`} aria-hidden="true" />
                <span className="text-sm">
                  <strong>{s.label}</strong> · {s.seconds}s
                  <span className="block text-muted">{s.note}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            {autoplay
              ? "Autoplay is on: this all runs by itself. Pause any time from your screen or press P on the TV."
              : "Autoplay is off: you press Next after each step."}
          </p>
        </li>
        <li className="rounded-2xl bg-black/25 p-4 flex flex-col gap-1">
          <span className="text-3xl" aria-hidden="true">🥇</span>
          <span className="font-display text-lg font-bold">3. Winners!</span>
          <span className="text-sm text-muted">Podium, confetti and final scores for everyone.</span>
        </li>
      </ol>
      <p className="text-lg">
        Whole game: <strong className="text-accent-2">about {formatMinutes(totalMinutes)}</strong>{" "}
        <span className="text-muted text-base">({questions} questions)</span>
      </p>
    </div>
  );
}

/* ---------------- The TV screen, shrunk to fit ---------------- */

export function TvFrame({ src, title = "TV screen preview" }: { src: string; title?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = width / 1920;
  return (
    <div ref={ref} className="relative w-full overflow-hidden rounded-xl bg-black aspect-video ring-2 ring-white/15">
      {width > 0 && (
        <iframe
          title={title}
          src={src}
          className="absolute left-0 top-0 border-0 origin-top-left"
          style={{ width: 1920, height: 1080, transform: `scale(${scale})` }}
        />
      )}
    </div>
  );
}

/* ---------------- Numbered step header ---------------- */

export function StepHeading({ n, title, done, hint }: { n: number; title: string; done?: boolean; hint?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`grid h-10 w-10 flex-none place-items-center rounded-full font-display text-xl font-bold ${
          done ? "bg-emerald-400 text-black" : "bg-accent text-[var(--accent-ink)]"
        }`}
        aria-hidden="true"
      >
        {done ? "✓" : n}
      </span>
      <span>
        <span className="font-display text-2xl font-bold block leading-tight">{title}</span>
        {hint && <span className="text-sm text-muted">{hint}</span>}
      </span>
    </div>
  );
}

/* ---------------- "Are you sure?": tap E, N, D in order ---------------- */

/**
 * Hard-to-do-by-accident confirmation: a small trigger opens a box where the host taps three
 * letters in order (a wrong tap starts over) before the red button works.
 */
export function TapToConfirm({
  trigger,
  triggerClassName = "text-sm text-muted underline underline-offset-4 min-h-[44px] px-2 hover:text-bad",
  title,
  body,
  confirmLabel,
  keepLabel = "Keep playing",
  word = "END",
  busy,
  onConfirm,
}: {
  trigger: React.ReactNode;
  triggerClassName?: string;
  title: string;
  body: string;
  confirmLabel: string;
  keepLabel?: string;
  word?: string;
  busy?: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const close = () => {
    setOpen(false);
    setTyped("");
  };
  if (!open) {
    return (
      <button type="button" className={triggerClassName} disabled={busy} onClick={() => setOpen(true)}>
        {trigger}
      </button>
    );
  }
  const letters = word.split("");
  const ok = typed === word;
  return (
    <div className="basis-full panel-strong !border-bad p-4 flex flex-col gap-3 pop-in" role="alertdialog" aria-label={title}>
      <p className="font-display text-xl font-bold text-bad">{title}</p>
      <p className="text-sm text-muted">{body}</p>
      <div className="flex flex-col gap-2">
        <span className="text-sm">
          Tap{" "}
          {letters.map((l, i) => (
            <span key={i}>
              <strong>{l}</strong>
              {i < letters.length - 1 ? ", " : ""}
            </span>
          ))}{" "}
          in order to confirm
        </span>
        <div className="flex gap-2" role="group" aria-label="Confirmation letters">
          {letters.map((letter, i) => {
            const done = typed.length > i;
            return (
              <button
                key={i}
                type="button"
                aria-label={`Tap ${letter}`}
                aria-pressed={done}
                className={`w-16 h-16 rounded-2xl font-display text-3xl font-bold border-2 transition ${
                  done ? "bg-bad text-white border-bad" : "bg-black/30 border-white/25 hover:border-white/60"
                }`}
                onClick={() => setTyped((t) => (word.startsWith(t + letter) ? t + letter : ""))}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex gap-3 flex-wrap">
        <button
          type="button"
          className="btn btn-danger !text-base"
          disabled={!ok || busy}
          onClick={() => {
            onConfirm();
            close();
          }}
        >
          {confirmLabel}
        </button>
        <button type="button" className="btn btn-ghost !text-base" onClick={close}>
          {keepLabel}
        </button>
      </div>
    </div>
  );
}
