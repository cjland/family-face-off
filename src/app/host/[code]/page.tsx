"use client";

import { QuestionCountPicker } from "@/components/QuestionCountPicker";
import { defaultBonusCount, DIFFICULTY_LABEL, roundLabel } from "@/lib/bonus";
import { formatMinutes, plannedMinutes, plannedQuestions } from "@/lib/plan";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { GuessList, LockInList } from "@/components/RoundPanels";
import { SettingsForm, type SettingsDraft } from "@/components/SettingsForm";
import { AnswerTile, Avatar, Banner, CountdownRing, Leaderboard, QrCode, Spinner, Stage, TitleMark } from "@/components/ui";
import { useGameState, useServerNow } from "@/hooks/useGameState";
import { api, ApiClientError, joinUrlFor, prettyUrl } from "@/lib/client/api";
import type { GameStateDTO } from "@/lib/dto";
import { isPhotoPiece } from "@/lib/pieces";
import { ExpertSwitch, StepHeading, TapToConfirm, TvFrame } from "@/components/host/HostBits";
import { TV_WINDOW_NAME, useHostPrefs, type Venue } from "@/lib/client/prefs";

type Preview = {
  mode: "personal" | "quiz" | "custom";
  readyPlayers: number;
  totalPlayers: number;
  maxPerPlayer: number;
  suggestedPerPlayer: number;
  /** Quiz / Custom: trivia questions available, and the planned number. */
  available: number;
  suggestedQuestions: number;
  questionSeconds: number;
};

export default function HostConsole() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  const { state, error, offsetMs, refresh } = useGameState(`/api/games/${code}/state?view=host`);
  const [busy, setBusy] = useState(false);
  const [prefs, setPref] = useHostPrefs();
  const expert = prefs.expert;
  const [tvHere, setTvHere] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "success" | "info"; text: string } | null>(null);

  const act = useCallback(
    async (fn: () => Promise<unknown>, ok?: string) => {
      setBusy(true);
      setNotice(null);
      try {
        await fn();
        if (ok) setNotice({ kind: "success", text: ok });
      } catch (err) {
        if (err instanceof ApiClientError && err.code === "VERSION_CONFLICT") {
          setNotice({ kind: "info", text: "The game moved on already. Refreshed." });
        } else {
          setNotice({ kind: "error", text: err instanceof Error ? err.message : "Something went wrong." });
        }
      } finally {
        setBusy(false);
        refresh();
      }
    },
    [refresh],
  );

  if (error && (error.status === 401 || error.status === 404)) {
    return (
      <Stage theme="classic">
        <main className="mx-auto max-w-lg px-5 py-16 flex flex-col gap-4 items-center text-center">
          <Banner kind="error">{error.status === 401 ? "Please sign in as the host first." : error.message}</Banner>
          <Link className="btn btn-primary" href="/host">
            Go to host dashboard
          </Link>
        </main>
      </Stage>
    );
  }
  if (!state) {
    return (
      <Stage theme="classic">
        <Spinner label="Loading game" />
        {error && error.status >= 500 && (
          <div className="mx-auto max-w-lg px-5">
            <Banner kind="error">
              Couldn&apos;t load the game ({error.message}). If the app was just updated, run the latest <code>neon-setup.sql</code> in the
              Neon SQL Editor, then check <code>/api/health</code>. Retrying…
            </Banner>
          </div>
        )}
      </Stage>
    );
  }

  const action = (a: string, ok?: string) =>
    act(() => api(`/api/games/${code}/action`, { method: "POST", body: { action: a, expectedVersion: state.version } }), ok);
  const tvUrl = `/display/${code}?key=${state.host?.displayKey ?? ""}`;
  const openTv = () => window.open(tvUrl, TV_WINDOW_NAME);
  const tv = { url: tvUrl, here: tvHere, setHere: setTvHere, open: openTv };

  return (
    <Stage theme={state.theme}>
      <main className="mx-auto max-w-6xl px-4 py-6 flex flex-col gap-6">
        <header className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <Link href="/host" className="btn btn-ghost !text-base" aria-label="Back to dashboard">
              ‹ Games
            </Link>
            <TitleMark title={state.title} family={state.familyName} theme={state.theme} size="sm" />
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="panel px-4 py-2 font-display text-2xl tracking-[0.3em]" aria-label={`Game code ${code}`}>
              {code}
            </span>
            {state.phase !== "LOBBY" && (
              <>
            <button type="button" className="btn btn-ghost !text-base" onClick={openTv}>
              📺 TV window ↗
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={tvHere}
              className={`btn ${tvHere ? "btn-primary" : "btn-ghost"} !text-base`}
              onClick={() => setTvHere(!tvHere)}
            >
              {tvHere ? "Hide TV preview" : "Show TV here"}
            </button>
              </>
            )}
            {expert && (
              <a className="btn btn-ghost !text-base" href={`/host/${code}/simulate`} target="_blank" rel="noopener">
                📱 Simulate phones ↗
              </a>
            )}
            <ExpertSwitch on={expert} onChange={(v) => setPref("expert", v)} />
          </div>
        </header>

        {error && error.status === 0 && <Banner kind="error">{error.message}</Banner>}
        {notice && <Banner kind={notice.kind === "info" ? "info" : notice.kind}>{notice.text}</Banner>}
        {tvHere && state.phase !== "LOBBY" && (
          <section className="panel p-3 flex flex-col gap-2" aria-label="TV screen">
            <TvFrame src={tvUrl} />
            <p className="text-sm text-muted px-1">
              This is exactly what the TV shows. Sound plays from here too after you click inside it.
            </p>
          </section>
        )}

        {state.phase === "LOBBY" && <LobbyControls state={state} code={code} busy={busy} act={act} expert={expert} tv={tv} />}
        {state.phase === "PREPARING" && (
          <section className="panel p-6 flex flex-col gap-4">
            <h2 className="font-display text-3xl font-bold">Questions are ready</h2>
            <p className="text-lg">
              {state.host?.plannedRounds ?? 0} questions for {state.counts.players} players. The roster and answers are locked.
            </p>
            {state.host?.prepareNote && <Banner kind="info">{state.host.prepareNote}</Banner>}
            <div className="flex gap-3 flex-wrap">
              <button className="btn btn-primary" disabled={busy || !state.host?.plannedRounds} onClick={() => action("open")}>
                Start first question
              </button>
              {expert && (
                <button className="btn btn-ghost" disabled={busy} onClick={() => action("prepare", "Questions regenerated.")}>
                  Regenerate questions
                </button>
              )}
              <EndButton busy={busy} onEnd={() => action("end")} />
            </div>
          </section>
        )}
        {(state.phase === "QUESTION" || state.phase === "REVEAL" || state.phase === "LEADERBOARD") && state.round && (
          <RoundControls state={state} offsetMs={offsetMs} busy={busy} action={action} />
        )}
        {state.phase === "FINISHED" && (
          <section className="panel p-6 flex flex-col gap-4">
            <h2 className="font-display text-3xl font-bold">Game over: final standings</h2>
            {state.standings && <Leaderboard standings={state.standings} pageSize={10} showAccuracy />}
            <Link href="/host" className="btn btn-primary self-start">
              Back to dashboard
            </Link>
          </section>
        )}
      </main>
    </Stage>
  );
}

/** Ending the game is deliberately hard to do by accident: tap E, N, D to confirm. */
function EndButton({ busy, onEnd }: { busy: boolean; onEnd: () => void }) {
  return (
    <TapToConfirm
      trigger="End game early…"
      triggerClassName="ml-auto text-sm text-muted underline underline-offset-4 min-h-[44px] px-2 hover:text-bad"
      title="Are you sure you want to end the game?"
      body="This ends it for everyone and jumps straight to the final results. It can't be undone."
      confirmLabel="Yes, end the game"
      busy={busy}
      onConfirm={onEnd}
    />
  );
}

function LobbyControls({
  state,
  code,
  busy,
  act,
  expert,
  tv,
}: {
  state: GameStateDTO;
  code: string;
  busy: boolean;
  act: (fn: () => Promise<unknown>, ok?: string) => Promise<void>;
  expert: boolean;
  tv: { url: string; here: boolean; setHere: (v: boolean) => void; open: () => void };
}) {
  const joinUrl = useMemo(() => joinUrlFor(code), [code]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SettingsDraft>({
    theme: state.theme,
    roundCount: state.settings.roundCount,
    questionSeconds: state.settings.questionSeconds,
    speedBonus: state.settings.speedBonus,
    autoReveal: state.settings.autoReveal,
    overtimeSeconds: state.settings.overtimeSeconds,
    autoNext: state.settings.autoNext,
    aiDistractors: state.host?.aiDistractors ?? false,
    music: state.music,
    taunts: state.taunts,
    shameSpotlight: state.shameSpotlight,
    sound: state.sound,
    animations: state.animations,
    voice: state.voice,
    boards: state.boards,
    perPlayer: state.settings.perPlayer ?? undefined,
    plannedPlayers: state.settings.plannedPlayers ?? undefined,
    fastestBonus: state.settings.fastestBonus,
    bonusQuestions: state.settings.bonusQuestions,
    bonusCount: state.settings.bonusCount ?? undefined,
    pieceGroups: state.settings.pieceGroups as SettingsDraft["pieceGroups"],
    mode: state.mode,
    questionGroups: state.settings.questionGroups,
    speedQuestions: state.settings.speedQuestions,
    speedCount: state.settings.speedCount ?? undefined,
    speedSeconds: state.settings.speedSeconds,
    autoAway: state.settings.autoAway,
    countdownSeconds: state.countdownSeconds,
    characterPacks: state.settings.characterPacks,
    triviaCategories: state.settings.triviaCategories,
    triviaDifficulty: state.settings.triviaDifficulty,
    quizName: state.settings.quizName ?? undefined,
  });
  const roster = state.host?.roster.filter((p) => p.active) ?? [];
  const ready = roster.filter((p) => p.ready).length;
  const unready = roster.length - ready;

  const [startDialog, setStartDialog] = useState<Preview | null>(null);
  const [perPlayer, setPerPlayer] = useState(2);
  const [questions, setQuestions] = useState(10);

  const openStart = () =>
    act(async () => {
      const p = await api<Preview>(`/api/games/${code}/preview`);
      setPerPlayer(p.suggestedPerPlayer);
      setQuestions(p.suggestedQuestions);
      setStartDialog(p);
    });

  const trivia = startDialog && startDialog.mode !== "personal";
  const confirmStart = () =>
    act(async () => {
      await api(`/api/games/${code}/start`, {
        method: "POST",
        body: trivia ? { excludeUnready: unready > 0, roundCount: questions } : { excludeUnready: unready > 0, perPlayer },
      });
      setStartDialog(null);
    });

  const [prefs, setPref] = useHostPrefs();
  const venue = prefs.venue;
  const setVenue = (v: Venue) => setPref("venue", v);
  const [copied, setCopied] = useState(false);
  const bots = roster.filter((p) => p.isBot).length;
  return (
    <div className="flex flex-col gap-6">
      {/* Step 1: the TV, or a Teams call */}
      <section className="panel p-5 sm:p-6 flex flex-col gap-4" aria-label="Step 1: put the game on the TV or share it on Teams">
        <StepHeading n={1} title={venue === "teams" ? "Share the game on your Teams call" : "Put the game on the TV"} />
        <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Where is everyone">
          {(
            [
              ["room", "🛋 Same room (TV)"],
              ["teams", "💻 Teams call"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={venue === v}
              onClick={() => setVenue(v)}
              className={`btn ${venue === v ? "btn-primary" : "btn-ghost"} !text-base !min-h-[44px]`}
            >
              {l}
            </button>
          ))}
        </div>
        {venue === "teams" ? (
          <ol className="flex flex-col gap-3">
            <li className="flex flex-wrap items-center gap-3">
              <span className="font-display text-xl font-bold text-accent-2">1.</span>
              <button type="button" className="btn btn-primary !text-base" onClick={tv.open}>
                📺 Open the game screen in a new window ↗
              </button>
            </li>
            <li className="flex gap-3">
              <span className="font-display text-xl font-bold text-accent-2">2.</span>
              <span>
                In Teams, press <strong>Share</strong> and pick <strong>that window</strong> (not your whole screen, so this
                control page stays private). Turn on <strong>Include sound</strong> so everyone hears the music and announcer.
              </span>
            </li>
            <li className="flex flex-wrap items-center gap-3">
              <span className="font-display text-xl font-bold text-accent-2">3.</span>
              <span className="flex-1 min-w-[220px]">
                Post the join link in the meeting chat. People tap it on their phone, or scan the QR code on the shared screen.
              </span>
              <button
                type="button"
                className="btn btn-ghost !text-base"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`Join the game: ${joinUrl}`);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  } catch {
                    window.prompt("Copy this join link:", joinUrl);
                  }
                }}
              >
                {copied ? "✓ Copied! Paste it in the chat" : "📋 Copy join link"}
              </button>
            </li>
            <li className="flex gap-3">
              <span className="font-display text-xl font-bold text-accent-2">4.</span>
              <span>Keep this page open on your side to start, pause or end the game.</span>
            </li>
          </ol>
        ) : (
          <>
            <div className="flex gap-3 flex-wrap">
              <button type="button" className="btn btn-primary !text-lg" onClick={tv.open}>
                📺 Open the TV screen in a new window ↗
              </button>
            </div>
            <p className="text-sm text-muted">
              Use a laptop plugged into the TV, or the TV&apos;s own web browser. Drag the new window onto the TV, click it once
              (so sound can play), then press <strong>F</strong> for full screen.
            </p>
          </>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={tv.here}
          className={`btn ${tv.here ? "btn-primary" : "btn-ghost"} !text-base self-start`}
          onClick={() => tv.setHere(!tv.here)}
        >
          {tv.here ? "Hide the preview" : "👀 Preview the game screen here"}
        </button>
        {tv.here && <TvFrame src={tv.url} />}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        {/* Step 2: join */}
        <section className="panel p-5 sm:p-6 flex flex-col gap-4" aria-label="Step 2: everyone joins">
          <StepHeading n={2} title="Everyone joins" hint="On a phone or a computer, whichever they have handy" done={ready >= 3} />
          <div className="grid gap-4 sm:grid-cols-2 items-start">
            <div className="flex flex-col items-center gap-2 text-center rounded-2xl bg-black/20 p-3">
              <span className="font-semibold">📱 On a phone</span>
              <QrCode url={joinUrl} size={170} label={`QR code to join game ${code}`} />
              <span className="text-sm text-muted">Point the camera at the code (it&apos;s on the TV too)</span>
            </div>
            <div className="flex flex-col gap-2 rounded-2xl bg-black/20 p-3">
              <span className="font-semibold text-center">💻 On a computer</span>
              <span className="text-sm text-muted">Open this link in any web browser:</span>
              <span className="font-semibold text-accent-2 break-all">{prettyUrl(joinUrl)}</span>
              <button
                type="button"
                className="btn btn-ghost !text-base"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`Join the game: ${joinUrl}`);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  } catch {
                    window.prompt("Copy this join link:", joinUrl);
                  }
                }}
              >
                {copied ? "✓ Copied!" : "📋 Copy join link"}
              </button>
              <span className="text-sm text-muted">
                Game code <strong className="font-display tracking-[0.25em] text-ink">{code}</strong>. They answer with the mouse,
                or keys A–D and Enter.
              </span>
            </div>
          </div>
          {/\blocalhost|127\.0\.0\.1/.test(joinUrl) && (
            <Banner kind="info">
              Phones can&apos;t open &quot;localhost&quot;. Set NEXT_PUBLIC_APP_URL to your computer&apos;s network address (see README) or use the
              deployed site.
            </Banner>
          )}
        </section>

        {/* Step 3: start */}
        <section className="panel p-5 sm:p-6 flex flex-col gap-4" aria-label="Step 3: start">
          <StepHeading n={3} title="Start when everyone's in" hint={`${MODE_LABEL[state.mode]} · ${state.settings.questionSeconds}-second questions · autoplay ${state.settings.autoNext ? "on" : "off"}`} />
          <div className="flex items-center gap-4 flex-wrap" aria-live="polite">
            <span className="font-display text-5xl font-bold text-good tabular-nums">{ready}</span>
            <span className="text-lg leading-tight">
              ready to play
              {unready > 0 && (
                <span className="block text-muted text-base">
                  {unready} still {state.mode === "personal" ? "answering their questions" : "joining"}
                </span>
              )}
            </span>
            <button className="btn btn-primary !text-2xl !px-8 !min-h-[64px] ml-auto" disabled={busy || ready < 3} onClick={openStart}>
              Start the game →
            </button>
          </div>
          {ready < 3 && <p className="text-sm text-muted">You need at least 3 ready players to start.</p>}
          {/* Testing on your own: fill the room with made-up players who answer by themselves. */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-black/20 px-3 py-2">
            <span className="text-sm flex-1 min-w-[180px]">
              🧪 <strong>Just testing?</strong> Add made-up players who answer by themselves.
            </span>
            {state.host?.demoTools ? (
              <>
                <button
                  type="button"
                  className="btn btn-ghost !text-sm !min-h-[44px]"
                  disabled={busy || bots >= 12}
                  onClick={() =>
                    act(
                      () => api(`/api/games/${code}/demo-players`, { method: "POST", body: { count: 3 } }),
                      "Added 3 test players.",
                    )
                  }
                >
                  + Add 3 test players{bots ? ` (${bots}/12)` : ""}
                </button>
                {bots > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost !text-sm !min-h-[44px]"
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        for (const p of roster.filter((x) => x.isBot)) {
                          await api(`/api/games/${code}/players/${p.id}`, { method: "DELETE" });
                        }
                      }, "Removed the test players.")
                    }
                  >
                    Remove test players
                  </button>
                )}
              </>
            ) : (
              <span className="text-sm text-muted basis-full">
                Test players are turned off on this site. Whoever runs it can turn them on by adding the setting{" "}
                <code>ENABLE_DEMO_TOOLS=true</code> in Vercel (Settings → Environment Variables) and redeploying.
              </span>
            )}
          </div>
        {startDialog && (
          <div className="panel-strong p-5 flex flex-col gap-4 pop-in" role="dialog" aria-labelledby="start-title">
            <h3 id="start-title" className="font-display text-2xl font-bold">
              {startDialog.readyPlayers} players are ready. How many questions about each person?
            </h3>
            {unready > 0 && (
              <Banner kind="info">
                {unready} {unready === 1 ? "person is" : "people are"} still answering and will watch instead of play.
              </Banner>
            )}
            {trivia ? (
              startDialog.available === 0 ? (
                <Banner kind="error">
                  {startDialog.mode === "custom"
                    ? "No questions to play. Pick an uploaded question group in Game settings (or upload one on the host page)."
                    : "No trivia questions are loaded. Run the latest neon-setup.sql."}
                </Banner>
              ) : (
                <QuestionCountPicker available={startDialog.available} value={questions} onChange={setQuestions} seconds={startDialog.questionSeconds} />
              )
            ) : startDialog.maxPerPlayer === 0 ? (
              <Banner kind="error">Not enough different questions yet. Wait for more answers.</Banner>
            ) : (
              <>
                <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Questions per person">
                  {Array.from({ length: startDialog.maxPerPlayer }, (_, i) => i + 1).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={perPlayer === k}
                      className={`btn ${perPlayer === k ? "btn-primary" : "btn-ghost"} !min-w-[56px]`}
                      onClick={() => setPerPlayer(k)}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <p className="text-lg">
                  {perPlayer} × {startDialog.readyPlayers} people = <strong>{plannedQuestions(startDialog.readyPlayers, perPlayer)} questions</strong>, about{" "}
                  {formatMinutes(plannedMinutes(plannedQuestions(startDialog.readyPlayers, perPlayer), startDialog.questionSeconds))}
                  {state.settings.bonusQuestions &&
                    `, plus ${Math.min(state.settings.bonusCount ?? defaultBonusCount(perPlayer), Math.max(0, plannedQuestions(startDialog.readyPlayers, perPlayer) - 1))} 🎁 bonus`}
                  .
                </p>
                <p className="text-sm text-muted">
                  Up to {startDialog.maxPerPlayer} per person is possible without ever repeating a question.
                </p>
              </>
            )}
            <div className="flex gap-3">
              <button
                className="btn btn-primary"
                disabled={busy || (trivia ? startDialog.available === 0 : startDialog.maxPerPlayer === 0)}
                onClick={confirmStart}
              >
                Lock roster & start
              </button>
              <button className="btn btn-ghost" disabled={busy} onClick={() => setStartDialog(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {roster.length === 0 ? (
          <p className="text-muted">Nobody has joined yet. Share the QR code!</p>
        ) : (
          <ul className="flex flex-col gap-2 max-h-[360px] overflow-auto pr-1">
            {roster.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2">
                <Avatar name={p.name} piece={p.piece} size={40} />
                <span className={`text-xl ${p.ready ? "text-good" : "text-muted"}`} aria-hidden="true">
                  {p.ready ? "✔" : "…"}
                </span>
                <span className="flex-1 min-w-0 truncate font-semibold">
                  {p.name} {p.isBot && <span className="text-xs text-muted font-normal">(demo bot)</span>}
                </span>
                <span className="text-sm text-muted">{p.ready ? "Ready" : `${p.answered}/8 answered`}</span>
                {expert && isPhotoPiece(p.piece) && (
                  <button
                    className="btn btn-ghost !min-h-[44px] !px-3 !text-sm"
                    disabled={busy}
                    aria-label={`Remove ${p.name}'s photo`}
                    onClick={() => {
                      if (window.confirm(`Remove ${p.name}'s photo? They'll get a game piece instead.`)) {
                        void act(() => api(`/api/games/${code}/players/${p.id}/photo`, { method: "DELETE" }));
                      }
                    }}
                  >
                    Remove photo
                  </button>
                )}
                <button
                  className="btn btn-ghost !min-h-[44px] !px-3 !text-sm"
                  disabled={busy}
                  aria-label={`Remove ${p.name}`}
                  onClick={() => {
                    if (window.confirm(`Remove ${p.name} from the game?`)) {
                      void act(() => api(`/api/games/${code}/players/${p.id}`, { method: "DELETE" }));
                    }
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

          <details open={editing} onToggle={(e) => setEditing((e.target as HTMLDetailsElement).open)} className="rounded-xl bg-black/20 p-4">
            <summary className="cursor-pointer font-semibold">⚙️ Change game settings</summary>
            <div className="mt-4 flex flex-col gap-4">
              <SettingsForm
                value={draft}
                onChange={setDraft}
                expert={expert}
                aiAvailable={state.host?.aiAvailable ?? false}
                picked={{ prompts: state.settings.pickedPrompts, questions: state.settings.pickedQuestions }}
              />
              <button
                className="btn btn-primary self-start !text-base"
                disabled={busy}
                onClick={() => act(() => api(`/api/games/${code}/settings`, { method: "PATCH", body: draft }), "Settings saved.")}
              >
                Save settings
              </button>
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}

const MODE_LABEL: Record<string, string> = { personal: "🙋 Get Personal", quiz: "🧠 Trivia Quiz", custom: "📝 Custom" };

function RoundControls({
  state,
  offsetMs,
  busy,
  action,
}: {
  state: GameStateDTO;
  offsetMs: number;
  busy: boolean;
  action: (a: string, ok?: string) => Promise<void>;
}) {
  const round = state.round!;
  const isQuestion = state.phase === "QUESTION";
  const now = useServerNow(offsetMs, isQuestion && !round.paused);
  const remaining = round.paused || !round.deadlineAt ? round.remainingMs : Math.max(0, new Date(round.deadlineAt).getTime() - now);
  const reveal = state.reveal;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className="panel p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <span className="font-display text-xl text-accent-2">
            {roundLabel(round)}
            {round.bonus && ` · ${DIFFICULTY_LABEL[round.bonus.difficulty]}, up to ${round.bonus.points.toLocaleString()}`}
          </span>
          {isQuestion && <CountdownRing remainingMs={now ? remaining : round.remainingMs} durationMs={round.durationMs} paused={round.paused} size={88} />}
        </div>
        <h2 className="font-display text-3xl font-bold leading-tight">{round.questionText}</h2>
        {round.clue && <p className="text-2xl font-display">“{round.clue}” <span className="text-muted text-base">({round.promptText})</span></p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {round.options.map((o, i) => (
            <AnswerTile
              key={o.id}
              index={i}
              option={o}
              state={reveal ? (o.id === reveal.correctOptionId ? "correct" : "dim") : "idle"}
              count={reveal ? reveal.distribution[o.id] ?? 0 : undefined}
            />
          ))}
        </div>
        <p className="text-lg" aria-live="polite">
          {round.answeredCount} of {round.eligibleCount} locked in
          {round.paused && <strong className="ml-2 text-accent">· Paused</strong>}
        </p>
        {reveal && (
          <Banner kind="success">
            Correct answer: <strong>{reveal.answerText}</strong>
            {round.bonus ? " (bonus question)" : <>, submitted by <strong>{reveal.subjectName}</strong></>}
          </Banner>
        )}
        <div className="flex gap-3 flex-wrap">
          {isQuestion ? (
            <>
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => {
                  const missing = round.eligibleCount - round.answeredCount;
                  if (missing > 0 && !window.confirm(`${missing} ${missing === 1 ? "person hasn't" : "people haven't"} locked in yet. Reveal anyway?`)) return;
                  void action("reveal");
                }}
              >
                Reveal answer
              </button>
              {round.paused ? (
                <button className="btn btn-ghost" disabled={busy} onClick={() => action("resume")}>
                  ▶ Resume
                </button>
              ) : (
                <button className="btn btn-ghost" disabled={busy} onClick={() => action("pause")}>
                  ❚❚ Pause
                </button>
              )}
              <button
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Skip this question? Nobody scores for it.")) void action("skip");
                }}
              >
                Skip question
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-primary" disabled={busy} onClick={() => action("next")}>
                {state.phase === "REVEAL" ? "Show leaderboard ➜" : round.number >= round.total ? "Show final results ➜" : "Next question ➜"}
              </button>
              {state.autoplay &&
                (state.paused ? (
                  <button className="btn btn-ghost" disabled={busy} onClick={() => action("resume")}>
                    ▶ Resume autoplay
                  </button>
                ) : (
                  <button className="btn btn-ghost" disabled={busy} onClick={() => action("pause")}>
                    ❚❚ Pause here
                  </button>
                ))}
            </>
          )}
          <EndButton busy={busy} onEnd={() => action("end")} />
        </div>
        <p className="text-sm text-muted">
          {state.settings.autoReveal ? `Auto reveal is on (+${state.settings.overtimeSeconds}s after time runs out). ` : ""}
          {state.settings.autoNext
            ? `Autoplay is on: the answer shows for ${state.settings.revealSeconds}s, then ${state.settings.leaderboardPageSeconds}s per leaderboard page, then the next question. `
            : ""}
          The correct answer stays hidden here until the reveal, so you can play along on your phone too.
        </p>
      </section>
      <section className="panel p-6 flex flex-col gap-4">
        {state.phase === "QUESTION" && (
          <>
            <h2 className="font-display text-2xl font-bold">
              Locking in · {round.answeredCount}/{round.eligibleCount}
            </h2>
            <LockInList state={state} overtime={Boolean(now) && remaining <= 0 && !round.paused} />
          </>
        )}
        {state.phase === "REVEAL" && (
          <>
            <h2 className="font-display text-2xl font-bold">Who guessed what</h2>
            <GuessList state={state} />
          </>
        )}
        {state.phase === "LEADERBOARD" && state.standings && (
          <>
            <h2 className="font-display text-2xl font-bold">Leaderboard</h2>
            <Leaderboard standings={state.standings} pageSize={12} showAccuracy />
          </>
        )}
      </section>
    </div>
  );
}
