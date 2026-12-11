"use client";

import { QuestionLibrary } from "@/components/QuestionLibrary";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_DRAFT, SettingsForm, type SettingsDraft } from "@/components/SettingsForm";
import { ExpertSwitch, HowItRuns, StepHeading, Tabs, TapToConfirm } from "@/components/host/HostBits";
import { SampleQuestion } from "@/components/host/SampleQuestion";
import { NewHostGuide } from "@/components/host/NewHostGuide";
import { Banner, Spinner, Stage, TitleMark } from "@/components/ui";
import { api, ApiClientError } from "@/lib/client/api";
import { loadPicks } from "@/lib/client/picks";
import { TV_WINDOW_NAME, useHostPrefs } from "@/lib/client/prefs";
import { groupDisplayName, groupKind, groupStoredName, type GroupKind } from "@/lib/groups";
import { defaultBonusCount } from "@/lib/bonus";
import { OVERHEAD_SECONDS_PER_QUESTION, plannedMinutes, plannedQuestions } from "@/lib/plan";
import { THEMES } from "@/lib/settings";
import { THEME_INFO } from "@/lib/themes";
import { BUILT_IN_QUIZZES, quizSettings, type QuizPreset } from "@/lib/quizPresets";

type GameRow = {
  code: string;
  title: string;
  phase: string;
  createdAt: string;
  expiresAt: string;
  playerCount: number;
  theme: string;
  familyId: string;
  familyName: string;
  settings?: Partial<SettingsDraft> & Record<string, unknown>;
};
type FamilyRow = { id: string; name: string; gameCount: number };
type Me = { host: true; aiAvailable: boolean; demoTools: boolean };
type CustomGroup = { name: string; count: number };
type Mode = "personal" | "quiz" | "custom";
type Tab = "modes" | "plan" | "library" | "recent";

const PHASE_LABEL: Record<string, string> = {
  LOBBY: "Waiting for players",
  PREPARING: "Getting ready",
  QUESTION: "Playing",
  REVEAL: "Playing",
  LEADERBOARD: "Playing",
  FINISHED: "Finished",
  CANCELLED: "Cancelled",
};
const LIVE = new Set(["LOBBY", "PREPARING", "QUESTION", "REVEAL", "LEADERBOARD"]);

const MODE_CARDS: {
  id: Mode;
  emoji: string;
  name: string;
  tagline: string;
  steps: [string, string][];
  goodFor: string;
}[] = [
  {
    id: "personal",
    emoji: "🙋",
    name: "Get Personal",
    tagline: "How well do you know each other?",
    steps: [
      ["📱", "Everyone answers 8 quick questions about themselves on their phone"],
      ["📺", "The TV asks: “What is Sam's favorite food?”"],
      ["👆", "Everyone else guesses A, B, C or D"],
      ["🏆", "1,000 points for each right guess"],
    ],
    goodFor: "Families, reunions, and team icebreakers",
  },
  {
    id: "quiz",
    emoji: "🧠",
    name: "Trivia Quiz",
    tagline: "Ready-made trivia. Nothing to fill in.",
    steps: [
      ["📱", "Everyone joins with the QR code"],
      ["🎯", "Pick a quiz type: Family Mix, Movie Night, Brainiac…"],
      ["📺", "Questions go easy to hard on the TV"],
      ["⚡", "Right answers score, quickest gets a little extra"],
    ],
    goodFor: "Quick games, mixed ages, and work groups",
  },
  {
    id: "custom",
    emoji: "📝",
    name: "Custom",
    tagline: "Your own questions.",
    steps: [
      ["⬇️", "Download the spreadsheet template (Question library tab)"],
      ["✏️", "Fill in questions and 4 choices each"],
      ["⬆️", "Upload it and pick your groups"],
      ["📺", "Play it just like trivia"],
    ],
    goodFor: "Company trivia, training refreshers, family history",
  },
];

/* ================= Sign in ================= */

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1fr] items-center w-full max-w-4xl">
      <div className="flex flex-col gap-4">
        <h2 className="font-display text-4xl font-bold">Host a game in 3 steps</h2>
        {[
          ["🔑", "Sign in", "with the host password"],
          ["🎮", "Pick a game", "Get Personal, Trivia, or your own questions"],
          ["📺", "Put it on the TV or a Teams call", "everyone joins on a phone or a computer"],
        ].map(([e, t, d], i) => (
          <div key={t} className="flex items-center gap-4 rounded-2xl bg-black/25 p-4">
            <span className="text-4xl" aria-hidden="true">{e}</span>
            <span>
              <span className="font-display text-xl font-bold block">
                {i + 1}. {t}
              </span>
              <span className="text-muted">{d}</span>
            </span>
          </div>
        ))}
      </div>
      <form
        className="panel p-6 flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api("/api/host/login", { method: "POST", body: { password } });
            onDone();
          } catch (err) {
            setError(err instanceof ApiClientError ? err.message : "Login failed.");
            // Wrong password (not "too many tries"): show the owner's hint.
            if (err instanceof ApiClientError && err.status === 401) setHint(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="font-display text-3xl font-bold">Host sign in</h2>
        <label htmlFor="pw" className="font-semibold">
          Host password
        </label>
        <input
          id="pw"
          className="input"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <Banner kind="error">{error}</Banner>}
        {hint && (
          <p className="rounded-xl bg-black/30 px-4 py-3 text-base" role="note">
            💡 <strong>Hint:</strong> a type of fruit that is red and hangs from a tree, followed by the first 5 numbers in a
            row.
          </p>
        )}
        <button className="btn btn-primary !text-xl" disabled={busy || !password}>
          {busy ? "Signing in…" : "Sign in →"}
        </button>
        <p className="text-sm text-muted">
          Just playing? You don&apos;t need this. Scan the QR code on the TV, or open the join link you were sent.
        </p>
      </form>
    </div>
  );
}

/* ================= Who's playing (family or work team) ================= */

function GroupChooser({
  groups,
  value,
  onChange,
  onAdded,
}: {
  groups: FamilyRow[];
  value: string;
  onChange: (id: string) => void;
  onAdded: (id: string, label: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<GroupKind>("family");
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const preview = name.trim() ? groupDisplayName(groupStoredName(name, kind)) : "";

  if (adding) {
    return (
      <form
        className="flex flex-col gap-3 rounded-2xl bg-black/25 p-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setErr(null);
          try {
            const r = await api<{ family: { id: string; name: string } }>("/api/families", {
              method: "POST",
              body: { name: groupStoredName(name, kind) },
            });
            onAdded(r.family.id, groupDisplayName(r.family.name));
            setName("");
            setAdding(false);
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : "Couldn't add that group.");
          }
        }}
      >
        <div className="flex gap-2" role="radiogroup" aria-label="Kind of group">
          {(
            [
              ["family", "👪 A family"],
              ["team", "💼 A work team or group"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`btn ${kind === k ? "btn-primary" : "btn-ghost"} !text-base flex-1`}
            >
              {l}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">{kind === "family" ? "Family last name" : "Team or group name"}</span>
          <input
            className="input"
            maxLength={34}
            autoFocus
            placeholder={kind === "family" ? "e.g. Rodriguez" : "e.g. Marketing, Night Shift Crew"}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {preview && (
          <p className="text-sm text-muted">
            The TV will say: <strong className="text-ink">{preview}</strong>
          </p>
        )}
        {err && <Banner kind="error">{err}</Banner>}
        <div className="flex gap-2">
          <button className="btn btn-primary !text-base" disabled={!name.trim()}>
            Add
          </button>
          <button type="button" className="btn btn-ghost !text-base" onClick={() => setAdding(false)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex gap-2 flex-wrap items-center">
      <select
        className="input !w-auto min-w-[240px] flex-1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Who's playing"
      >
        {groups.map((f) => (
          <option key={f.id} value={f.id}>
            {groupDisplayName(f.name)}
          </option>
        ))}
      </select>
      <button type="button" className="btn btn-ghost !text-base" onClick={() => setAdding(true)}>
        + New family or team
      </button>
    </div>
  );
}

/* ================= Page ================= */

export default function HostDashboard() {
  const router = useRouter();
  const [prefs, setPref] = useHostPrefs();
  const expert = prefs.expert;
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  const [gamesList, setGames] = useState<GameRow[]>([]);
  const [familiesList, setFamilies] = useState<FamilyRow[]>([]);
  const [familyId, setFamilyId] = useState<string>("");
  const [filter, setFilter] = useState<string>("all");
  const [tab, setTab] = useState<Tab>("modes");
  const [busy, setBusy] = useState(false);
  const [guideOpen, setGuideOpen] = useState<boolean | null>(null);
  const [flash, setFlash] = useState(false);
  const [sample, setSample] = useState<{ mode: Mode; theme: SettingsDraft["theme"] } | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  // Quick start
  const [quickMode, setQuickMode] = useState<Mode>("personal");
  const [quickQuiz, setQuickQuiz] = useState("family-mix");
  const [quickTheme, setQuickTheme] = useState<SettingsDraft["theme"]>("classic");
  const [quickGroups, setQuickGroups] = useState<string[]>([]);
  const [savedQuizzes, setSavedQuizzes] = useState<QuizPreset[]>([]);
  const [customGroups, setCustomGroups] = useState<CustomGroup[]>([]);

  // Plan a game (full setup)
  const [title, setTitle] = useState("Family Face-Off");
  const [draft, setDraft] = useState<SettingsDraft>(DEFAULT_DRAFT);

  const load = useCallback(async () => {
    try {
      const m = await api<Me>("/api/host/me");
      setMe(m);
      const [g, f] = await Promise.all([
        api<{ games: GameRow[] }>("/api/games"),
        api<{ families: FamilyRow[] }>("/api/families"),
      ]);
      setGames(g.games);
      setFamilies(f.families);
      setFamilyId((cur) => cur || (f.families.find((x) => x.name === "Land") ?? f.families[0])?.id || "");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) setMe(null);
      else setMessage({ kind: "error", text: err instanceof Error ? err.message : "Could not load games." });
    } finally {
      setChecked(true);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const loadCustom = useCallback(() => {
    api<{ groups: CustomGroup[] }>("/api/questions")
      .then((r) => {
        setCustomGroups(r.groups);
        setQuickGroups((cur) => (cur.length ? cur.filter((n) => r.groups.some((g) => g.name === n)) : r.groups.map((g) => g.name)));
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!me) return;
    api<{ quizzes: QuizPreset[] }>("/api/quizzes")
      .then((r) => setSavedQuizzes(r.quizzes))
      .catch(() => {});
    const t = setTimeout(loadCustom, 0);
    window.addEventListener("questions-changed", loadCustom);
    return () => {
      clearTimeout(t);
      window.removeEventListener("questions-changed", loadCustom);
    };
  }, [me, loadCustom]);

  // Coming from the question library's "Create a game with these": use the picks in Plan a game.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("picks") !== "1") return;
    const t = setTimeout(() => {
      const p = loadPicks();
      if (!p.promptIds.length && !p.questionIds.length) return;
      setDraft((d) => ({
        ...d,
        promptIds: p.promptIds,
        questionIds: p.questionIds,
        mode: p.promptIds.length ? "personal" : "quiz",
        ...(p.promptIds.length ? {} : { roundCount: Math.min(Math.max(p.questionIds.length, 1), 80) }),
        ...(p.promptIds.length && p.questionIds.length ? { bonusQuestions: true } : {}),
      }));
      setTab("plan");
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // The guide opens by itself until it has been closed once in this browser.
  const showGuide = guideOpen ?? !prefs.guideSeen;
  const closeGuide = () => {
    setGuideOpen(false);
    setPref("guideSeen", true);
  };
  const goToStart = () => {
    document.getElementById("quick-start")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setFlash(true);
    setTimeout(() => setFlash(false), 2200);
  };

  const allQuizzes = useMemo(() => [...BUILT_IN_QUIZZES, ...savedQuizzes], [savedQuizzes]);
  const liveGames = gamesList.filter((g) => LIVE.has(g.phase));

  /**
   * Create the game, then go to its host screen. The TV window has to be opened during the click
   * itself (browsers block pop-ups opened later), so it opens blank and is pointed at the TV
   * screen once the game exists.
   */
  const create = async (body: unknown) => {
    const tv = prefs.tvWindow ? window.open("", TV_WINDOW_NAME) : null;
    try {
      tv?.document.write(
        '<body style="background:#120a2e;color:#fff;font:600 32px system-ui;display:grid;place-items:center;height:100vh;margin:0">Setting up the TV screen…</body>',
      );
    } catch {
      /* not our page any more: fine */
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await api<{ code: string }>("/api/games", { method: "POST", body });
      if (tv) {
        try {
          const st = await api<{ host?: { displayKey?: string } }>(`/api/games/${res.code}/state?view=host`);
          tv.location.href = `/display/${res.code}?key=${st.host?.displayKey ?? ""}`;
        } catch {
          tv.close();
        }
      }
      router.push(`/host/${res.code}`);
    } catch (err) {
      tv?.close();
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Could not create the game." });
      setBusy(false);
    }
  };

  const quickStart = () => {
    const quiz = allQuizzes.find((q) => q.id === quickQuiz) ?? BUILT_IN_QUIZZES[0];
    void create({
      // A work team plays "Team Face-Off"; families keep the usual name.
      title: groupKind(familiesList.find((f) => f.id === familyId)?.name ?? "") === "team" ? "Team Face-Off" : "Family Face-Off",
      familyId: familyId || undefined,
      settings: {
        ...DEFAULT_DRAFT,
        theme: quickTheme,
        mode: quickMode,
        ...(quickMode === "quiz" ? quizSettings(quiz) : {}),
        ...(quickMode === "custom" ? { questionGroups: quickGroups, roundCount: 20 } : {}),
      },
    });
  };

  /** Cancel = the host's "end game" action: everyone's phone and the TV go to the end screen. */
  const cancelGame = async (code: string) => {
    setBusy(true);
    try {
      // Every host action carries the game's current version, so read it first.
      const st = await api<{ version: number }>(`/api/games/${code}/state?view=host`);
      await api(`/api/games/${code}/action`, { method: "POST", body: { action: "end", expectedVersion: st.version } });
      setMessage({ kind: "success", text: `Game ${code} was cancelled.` });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't cancel that game." });
    } finally {
      setBusy(false);
      void load();
    }
  };

  const likeThis = (g: GameRow) => {
    if (!g.settings) return;
    setDraft({ ...DEFAULT_DRAFT, ...(g.settings as Partial<SettingsDraft>) } as SettingsDraft);
    setTitle(g.title);
    setFamilyId(g.familyId);
    setTab("plan");
    setMessage({ kind: "success", text: `Copied the settings from game ${g.code}. Change anything you like, then press Create game.` });
  };

  if (!checked) {
    return (
      <Stage theme="classic">
        <Spinner />
      </Stage>
    );
  }

  const groupChooser = (
    <GroupChooser
      groups={familiesList}
      value={familyId}
      onChange={setFamilyId}
      onAdded={(id, label) => {
        setFamilyId(id);
        setMessage({ kind: "success", text: `Added ${label}.` });
        void load();
      }}
    />
  );

  // Plan-a-game estimate
  const planQuestions =
    draft.mode === "personal"
      ? plannedQuestions(draft.plannedPlayers ?? 12, draft.perPlayer ?? 3)
      : draft.roundCount;
  const planBonus =
    draft.mode === "personal" && draft.bonusQuestions
      ? Math.max(0, Math.min(draft.bonusCount ?? defaultBonusCount(draft.perPlayer ?? 3), planQuestions - 1))
      : 0;

  return (
    <Stage theme={tab === "plan" ? draft.theme : quickTheme}>
      <main className="mx-auto max-w-6xl px-4 sm:px-5 py-6 flex flex-col gap-6">
        <header className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link href="/" className="btn btn-ghost !text-base" aria-label="Back to the main page">
              🏠 Home
            </Link>
            <Link href="/" aria-hidden="true" tabIndex={-1}>
              <TitleMark title="Family Face-Off" theme={quickTheme} size="sm" />
            </Link>
          </div>
          {me && (
            <nav className="flex flex-wrap items-center gap-2" aria-label="Host tools">
              {expert && (
                <>
                  <Link className="btn btn-ghost !text-base" href="/host/characters">
                    🧩 Characters
                  </Link>
                  <Link className="btn btn-ghost !text-base" href="/host/expansion">
                    🛠 Expansion
                  </Link>
                </>
              )}
              <ExpertSwitch on={expert} onChange={(v) => setPref("expert", v)} />
              <button
                className="btn btn-ghost !text-base"
                onClick={async () => {
                  await api("/api/host/logout", { method: "POST" }).catch(() => {});
                  setMe(null);
                }}
              >
                Sign out
              </button>
            </nav>
          )}
        </header>

        {!me ? (
          <div className="flex justify-center py-6">
            <Login onDone={load} />
          </div>
        ) : (
          <>
            <NewHostGuide
              open={showGuide}
              onOpen={() => setGuideOpen(true)}
              onClose={closeGuide}
              onTryTrivia={() => {
                setQuickMode("quiz");
                setQuickQuiz("family-mix");
                goToStart();
              }}
              onSample={() => setSample({ mode: quickMode, theme: quickTheme })}
            />
            {message && <Banner kind={message.kind}>{message.text}</Banner>}

            {/* Games already going: jump in, or cancel (tap E-N-D to confirm). */}
            {liveGames.map((g) => (
              <div key={g.code} className="panel-strong p-4 flex items-center gap-3 flex-wrap">
                <span className="text-3xl" aria-hidden="true">🟢</span>
                <span className="flex-1 min-w-[200px]">
                  <strong className="font-display text-xl">
                    Game {g.code} is {g.phase === "LOBBY" ? "waiting for players" : "in progress"}
                  </strong>
                  <span className="block text-sm text-muted">
                    {groupDisplayName(g.familyName)} · {g.playerCount} players
                  </span>
                </span>
                <Link className="btn btn-primary !text-base" href={`/host/${g.code}`}>
                  Jump in →
                </Link>
                <TapToConfirm
                  trigger="Cancel game"
                  triggerClassName="btn btn-ghost !text-base hover:!border-bad"
                  title={`Cancel game ${g.code}?`}
                  body="This ends the game for everyone right now. Phones and the TV go to the end screen. It can't be undone."
                  confirmLabel="Yes, cancel the game"
                  keepLabel="No, keep it"
                  busy={busy}
                  onConfirm={() => void cancelGame(g.code)}
                />
              </div>
            ))}

            {/* ---------- Quick start: the 99% path ---------- */}
            <section
              className={`panel p-5 sm:p-7 flex flex-col gap-6 border-accent scroll-mt-4 transition-shadow ${flash ? "ring-4 ring-accent shadow-[0_0_40px_var(--accent)]" : ""}`}
              aria-labelledby="quick-start"
            >
              <div>
                <h2 id="quick-start" className="font-display text-4xl font-bold">
                  ⚡ Start a game
                </h2>
                <p className="text-muted">Three quick choices and you&apos;re playing. Everything else has good defaults.</p>
              </div>

              <div className="flex flex-col gap-3">
                <StepHeading n={1} title="What are we playing?" />
                <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Game">
                  {MODE_CARDS.map((m) => {
                    const on = quickMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setQuickMode(m.id)}
                        className={`flex items-center gap-3 text-left rounded-2xl border-2 p-4 min-h-[88px] transition ${
                          on ? "border-accent bg-accent/15 scale-[1.01]" : "border-white/15 bg-black/20 hover:border-white/40"
                        }`}
                      >
                        <span className="text-5xl" aria-hidden="true">{m.emoji}</span>
                        <span>
                          <span className="font-display text-xl font-bold block">{m.name}</span>
                          <span className="text-sm text-muted">{m.tagline}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {quickMode === "quiz" && (
                  <div className="flex gap-2 flex-wrap pl-1" role="radiogroup" aria-label="Quiz type">
                    {allQuizzes.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        role="radio"
                        aria-checked={quickQuiz === q.id}
                        title={q.about}
                        onClick={() => setQuickQuiz(q.id)}
                        className={`btn ${quickQuiz === q.id ? "btn-primary" : "btn-ghost"} !text-base !min-h-[44px]`}
                      >
                        {q.emoji} {q.name}
                      </button>
                    ))}
                  </div>
                )}
                {quickMode === "custom" &&
                  (customGroups.length === 0 ? (
                    <Banner kind="info">
                      No custom questions yet.{" "}
                      <button type="button" className="underline font-semibold" onClick={() => setTab("library")}>
                        Open the Question library
                      </button>{" "}
                      to download the template and upload yours.
                    </Banner>
                  ) : (
                    <div className="flex gap-2 flex-wrap pl-1" role="group" aria-label="Question groups">
                      {customGroups.map((g) => {
                        const on = quickGroups.includes(g.name);
                        return (
                          <button
                            key={g.name}
                            type="button"
                            aria-pressed={on}
                            onClick={() =>
                              setQuickGroups((cur) => (on ? cur.filter((x) => x !== g.name) : [...cur, g.name]))
                            }
                            className={`btn ${on ? "btn-primary" : "btn-ghost"} !text-base !min-h-[44px]`}
                          >
                            {on ? "✓ " : ""}
                            {g.name} ({g.count})
                          </button>
                        );
                      })}
                    </div>
                  ))}
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col gap-3">
                  <StepHeading n={2} title="Who's playing?" hint="A family or a work team" />
                  {groupChooser}
                </div>
                <div className="flex flex-col gap-3">
                  <StepHeading n={3} title="Pick a look" />
                  <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Theme">
                    {THEMES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={quickTheme === t}
                        onClick={() => setQuickTheme(t)}
                        className={`btn ${quickTheme === t ? "btn-primary" : "btn-ghost"} !text-base !min-h-[44px]`}
                      >
                        {THEME_INFO[t].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-white/10 pt-5">
                <span className="font-semibold">Where is everyone?</span>
                <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Where is everyone">
                  {(
                    [
                      ["room", "🛋 In the same room (TV)"],
                      ["teams", "💻 On a Teams call"],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={prefs.venue === v}
                      onClick={() => setPref("venue", v)}
                      className={`btn ${prefs.venue === v ? "btn-primary" : "btn-ghost"} !text-base !min-h-[44px]`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  className="btn btn-primary !text-2xl !px-10 !min-h-[64px] whitespace-nowrap"
                  disabled={busy || (quickMode === "custom" && quickGroups.length === 0)}
                  onClick={quickStart}
                >
                  {busy ? "Starting…" : "Start the game →"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost !text-base"
                  onClick={() => setSample({ mode: quickMode, theme: quickTheme })}
                >
                  👀 See a sample question
                </button>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 h-6 w-6 accent-[var(--accent)]"
                    checked={prefs.tvWindow}
                    onChange={(e) => setPref("tvWindow", e.target.checked)}
                  />
                  <span>
                    <span className="font-semibold">Open the game screen in a new window</span>
                    <span className="block text-sm text-muted">
                      {prefs.venue === "teams"
                        ? "In Teams, press Share and pick that window, with sound on. You can also open it later."
                        : "Drag that window onto the TV and press F for full screen. You can also open it later."}
                    </span>
                  </span>
                </label>
              </div>
            </section>

            {/* ---------- Tabs ---------- */}
            <Tabs<Tab>
              label="Host sections"
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "modes", label: "🎮 Game modes" },
                { id: "plan", label: "🗺 Plan a game" },
                { id: "library", label: "📚 Question library" },
                { id: "recent", label: "🕘 Recent games", badge: gamesList.length || "" },
              ]}
            />

            <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
              {tab === "modes" && (
                <div className="grid gap-4 lg:grid-cols-3">
                  {MODE_CARDS.map((m) => (
                    <section key={m.id} className="panel p-5 flex flex-col gap-4">
                      <div className="flex items-center gap-3">
                        <span className="text-5xl" aria-hidden="true">{m.emoji}</span>
                        <div>
                          <h3 className="font-display text-2xl font-bold">{m.name}</h3>
                          <p className="text-sm text-muted">{m.tagline}</p>
                        </div>
                      </div>
                      <ol className="flex flex-col gap-2">
                        {m.steps.map(([e, t], i) => (
                          <li key={t} className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2">
                            <span className="text-2xl w-8 text-center" aria-hidden="true">{e}</span>
                            <span className="text-sm">
                              <strong className="text-accent-2">{i + 1}.</strong> {t}
                            </span>
                          </li>
                        ))}
                      </ol>
                      <p className="text-sm">
                        <span className="text-muted">Great for:</span> {m.goodFor}
                      </p>
                      <div className="flex gap-2 mt-auto flex-wrap">
                        <button
                          className="btn btn-primary !text-base flex-1"
                          onClick={() => {
                            setQuickMode(m.id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                        >
                          Play {m.name} →
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost !text-base"
                          onClick={() => setSample({ mode: m.id, theme: quickTheme })}
                        >
                          👀 Sample
                        </button>
                      </div>
                    </section>
                  ))}
                </div>
              )}

              {tab === "plan" && (
                <section className="panel p-5 sm:p-6 flex flex-col gap-6" aria-labelledby="plan-h">
                  <div>
                    <h2 id="plan-h" className="font-display text-3xl font-bold">
                      Plan a game
                    </h2>
                    <p className="text-muted">
                      Choose exactly how the game runs. The picture below updates as you change things, so you can see how long it
                      will take. Not sure? The Start a game button above uses good defaults.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-black/20 p-4">
                    <h3 className="font-display text-xl font-bold mb-3">How your game will run</h3>
                    <HowItRuns
                      mode={draft.mode}
                      countdownSeconds={draft.countdownSeconds}
                      questionSeconds={draft.questionSeconds}
                      spotlight={draft.shameSpotlight}
                      autoplay={draft.autoNext}
                      questions={planQuestions + planBonus}
                      totalMinutes={
                        plannedMinutes(planQuestions, draft.questionSeconds) +
                        Math.round((planBonus * (20 + OVERHEAD_SECONDS_PER_QUESTION)) / 60)
                      }
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <span className="font-semibold">Who&apos;s playing</span>
                      {groupChooser}
                    </div>
                    <label className="flex flex-col gap-2">
                      <span className="font-semibold">Game title (shown on the TV)</span>
                      <input className="input" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
                    </label>
                  </div>
                  <SettingsForm value={draft} onChange={setDraft} aiAvailable={me.aiAvailable} expert={expert} />
                  <button
                    className="btn btn-primary !text-xl self-start"
                    disabled={busy}
                    onClick={() => create({ title, settings: draft, familyId: familyId || undefined })}
                  >
                    {busy ? "Creating…" : "Create game →"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost !text-base self-start"
                    onClick={() => setSample({ mode: draft.mode, theme: draft.theme })}
                  >
                    👀 See a sample question
                  </button>
                </section>
              )}

              {tab === "library" && (
                <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr] items-start">
                  <section className="panel p-5 flex flex-col gap-3">
                    <h2 className="font-display text-2xl font-bold">🔎 Browse every question</h2>
                    <p className="text-muted">
                      See all the “about you” questions, the built-in trivia and your uploads, sorted by category. Tick the ones
                      you want and build a game from just those.
                    </p>
                    <Link href="/host/library" className="btn btn-primary !text-base self-start">
                      Open the full library →
                    </Link>
                  </section>
                  <QuestionLibrary onChange={loadCustom} />
                </div>
              )}

              {tab === "recent" && (
                <section className="panel p-5 sm:p-6 flex flex-col gap-4" aria-labelledby="recent">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <h2 id="recent" className="font-display text-3xl font-bold">
                      Recent games
                    </h2>
                    {expert && (
                      <button
                        className="btn btn-ghost !text-base"
                        onClick={async () => {
                          const r = await api<{ deletedGames: number }>("/api/host/cleanup", { method: "POST" });
                          setMessage({ kind: "success", text: `Cleanup done. Removed ${r.deletedGames} expired game(s).` });
                          void load();
                        }}
                      >
                        Delete expired data
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-muted">Games and answers are kept for 7 days, then removed.</p>
                  {familiesList.length > 1 && (
                    <div className="flex gap-2 flex-wrap" role="group" aria-label="Filter by group">
                      {[{ id: "all", name: "" }, ...familiesList].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`btn ${filter === f.id ? "btn-primary" : "btn-ghost"} !text-sm !min-h-[40px]`}
                          aria-pressed={filter === f.id}
                          onClick={() => setFilter(f.id)}
                        >
                          {f.id === "all" ? "Everyone" : groupDisplayName(f.name)}
                        </button>
                      ))}
                    </div>
                  )}
                  {gamesList.length === 0 ? (
                    <p className="text-muted">No games yet. Start one above!</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {gamesList
                        .filter((g) => filter === "all" || g.familyId === filter)
                        .map((g) => (
                          <li key={g.code} className="flex flex-wrap items-center gap-2 rounded-xl bg-black/25 px-4 py-3">
                            <span className="flex-1 min-w-[200px]">
                              <span className="flex items-baseline gap-2 min-w-0">
                                <span className="font-display text-xl font-bold tracking-widest">{g.code}</span>
                                <span className="truncate font-semibold">{g.title}</span>
                              </span>
                              <span className="block truncate text-sm text-accent-2">{groupDisplayName(g.familyName)}</span>
                              <span className="block text-sm text-muted">
                                {LIVE.has(g.phase) && "🟢 "}
                                {PHASE_LABEL[g.phase] ?? g.phase} · {g.playerCount} players ·{" "}
                                {new Date(g.createdAt).toLocaleString(undefined, {
                                  month: "short",
                                  day: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit",
                                })}
                              </span>
                            </span>
                            <Link
                              className={`btn ${LIVE.has(g.phase) ? "btn-primary" : "btn-ghost"} !text-sm !min-h-[44px] !px-4`}
                              href={`/host/${g.code}`}
                            >
                              {LIVE.has(g.phase) ? "Jump in" : "Open"}
                            </Link>
                            {g.settings && (
                              <button
                                className="btn btn-ghost !text-sm !min-h-[44px] !px-3"
                                title="Set up a new game with this game's settings"
                                aria-label={`Play again like ${g.code}`}
                                onClick={() => likeThis(g)}
                              >
                                ↻ Play again
                              </button>
                            )}
                            <button
                              className="btn btn-danger !text-sm !min-h-[44px] !px-4"
                              onClick={async () => {
                                if (!window.confirm(`Delete game ${g.code} and all of its answers? This can't be undone.`)) return;
                                await api(`/api/games/${g.code}`, { method: "DELETE" });
                                void load();
                              }}
                            >
                              Delete
                            </button>
                          </li>
                        ))}
                    </ul>
                  )}
                </section>
              )}
            </div>

            {expert && <AboutPanel />}
            {sample && <SampleQuestion mode={sample.mode} theme={sample.theme} onClose={() => setSample(null)} />}
          </>
        )}
      </main>
    </Stage>
  );
}

const GITHUB_URL = "https://github.com/cjland/family-face-off";

/** Version, last code update and where the code and instructions live. */
function AboutPanel() {
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev";
  const commit = process.env.NEXT_PUBLIC_APP_COMMIT ?? "";
  const updatedIso = process.env.NEXT_PUBLIC_APP_UPDATED ?? "";
  const updated = updatedIso
    ? new Date(updatedIso).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "unknown";
  return (
    <section className="panel p-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm" aria-label="About">
      <span>
        <span className="text-muted">Version </span>
        <strong>{version}</strong>
        {commit && (
          <a
            className="ml-2 text-muted underline underline-offset-2 font-mono"
            href={`${GITHUB_URL}/commit/${commit}`}
            target="_blank"
            rel="noreferrer"
          >
            {commit}
          </a>
        )}
      </span>
      <span>
        <span className="text-muted">Last code update </span>
        {updated}
      </span>
      <a className="underline underline-offset-2 ml-auto" href={GITHUB_URL} target="_blank" rel="noreferrer">
        Instructions and code on GitHub ↗
      </a>
    </section>
  );
}
