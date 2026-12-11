"use client";

/**
 * "I'm new, how do I get a game going?" A walkthrough at the top of the host page for someone
 * who has just been given the password. Opens by itself the first time in a browser.
 */

const STEPS: { emoji: string; title: string; body: string }[] = [
  {
    emoji: "📺",
    title: "A TV, or a Teams call",
    body: "Same room: plug a laptop into the TV (HDMI) or use the TV's web browser. Remote: start a Teams call and pick “On a Teams call” below; you'll share the game screen there.",
  },
  {
    emoji: "🎮",
    title: "Make 3 choices under “Start a game”",
    body: "What you're playing (Trivia Quiz is easiest the first time: nothing to fill in), who's playing, and a look.",
  },
  {
    emoji: "▶️",
    title: "Press “Start the game →”",
    body: "The game screen opens in a new window. TV: drag it onto the TV, click it once for sound, press F for full screen. Teams: Share → that window, with sound on.",
  },
  {
    emoji: "📱",
    title: "Everyone joins on a phone or a computer",
    body: "Phone: point the camera at the QR code on the screen. Computer: open the join link (on your game screen, press 📋 Copy join link and send it). Then type a name and pick a character. No app, no sign-up.",
  },
  {
    emoji: "🚀",
    title: "Press “Start the game” on your screen",
    body: "Once everyone shows as ready (at least 3 people). From there it runs by itself: question, answer, leaderboard, next.",
  },
];

const HELP: [string, string][] = [
  ["Need a break?", "Press ❚❚ Pause on your screen, or P on the TV."],
  ["TV screen closed or went blank?", "On your game screen, press 📺 TV window ↗."],
  ["Someone dropped out?", "They scan the QR code or open the link again on the same phone or computer, and go right back in."],
  ["Need to stop?", "“End game early…” on the game screen, or “Cancel game” at the top of this page."],
];

export function NewHostGuide({
  open,
  onOpen,
  onClose,
  onTryTrivia,
  onSample,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  /** Pick Trivia Quiz in Start a game and scroll to it. */
  onTryTrivia: () => void;
  onSample: () => void;
}) {
  if (!open) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="panel w-full p-4 flex items-center gap-4 text-left hover:border-accent transition"
      >
        <span className="text-4xl" aria-hidden="true">👋</span>
        <span className="flex-1">
          <span className="font-display text-xl font-bold block">I&apos;m new. How do I get a game going?</span>
          <span className="text-sm text-muted">A 1-minute guide to running your first game.</span>
        </span>
        <span className="btn btn-primary !text-base pointer-events-none">Show me →</span>
      </button>
    );
  }
  return (
    <section className="panel-strong !border-accent p-5 sm:p-7 flex flex-col gap-5 pop-in" aria-labelledby="guide-h">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 id="guide-h" className="font-display text-3xl font-bold">
            👋 Welcome! Here&apos;s how to get a game going
          </h2>
          <p className="text-muted">Five steps, about two minutes. You only need this page and the TV.</p>
        </div>
        <button type="button" className="btn btn-ghost !text-base" onClick={onClose}>
          Got it, hide this
        </button>
      </div>

      <ol className="grid gap-3 md:grid-cols-5">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-2xl bg-black/25 p-4 flex flex-col gap-2">
            <span className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-[var(--accent-ink)] font-display text-lg font-bold">
                {i + 1}
              </span>
              <span className="text-3xl" aria-hidden="true">{s.emoji}</span>
            </span>
            <span className="font-display text-lg font-bold leading-tight">{s.title}</span>
            <span className="text-sm text-muted">{s.body}</span>
          </li>
        ))}
      </ol>

      <div className="flex gap-3 flex-wrap">
        <button type="button" className="btn btn-primary !text-lg" onClick={onTryTrivia}>
          Set me up with a Trivia Quiz →
        </button>
        <button type="button" className="btn btn-ghost !text-lg" onClick={onSample}>
          👀 What will people see?
        </button>
      </div>

      <div>
        <h3 className="font-display text-xl font-bold mb-2">If something comes up during the game</h3>
        <dl className="grid gap-2 sm:grid-cols-2">
          {HELP.map(([q, a]) => (
            <div key={q} className="rounded-xl bg-black/20 px-4 py-3">
              <dt className="font-semibold">{q}</dt>
              <dd className="text-sm text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
