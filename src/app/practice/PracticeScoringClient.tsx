"use client";
import { useScoreTask } from "@/lib/useScoreTask";
import { ScoreSaveStatus } from "@/components/ScoreSaveStatus";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { canFinishFrom } from "@/lib/scoringUtils";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { CheckoutDartsPrompt, ScoreKeypad } from "@/app/scoring/parts";
import type { LegStats } from "@/lib/scoringUtils";
import {
  loadPracticeStateAction,
  recordPracticeVisitAction,
  undoLastPracticeVisitAction,
  deletePracticeSessionFromScoringAction,
} from "./scoring/actions";

const START_FALLBACK = 501;

function StatGrid({ stats, name }: { stats: LegStats; name: string }) {
  const b = stats.buckets;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold text-slate-700 truncate">{name}</p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-slate-600">
        <span>
          3DA: <strong>{stats.threeDartAvg != null ? stats.threeDartAvg.toFixed(1) : "–"}</strong>
        </span>
        <span>
          F9: <strong>{stats.firstNineAvg != null ? stats.firstNineAvg.toFixed(1) : "–"}</strong>
        </span>
        <span>
          Darts: <strong>{stats.totalDarts}</strong>
        </span>
        <span>
          High: <strong>{stats.highFinish ?? "–"}</strong>
        </span>
        {b.t180 > 0 && (
          <span className="text-purple-700 col-span-2">
            180s: <strong>{b.t180}</strong>
          </span>
        )}
        {b.t170 > 0 && (
          <span>
            170+: <strong>{b.t170}</strong>
          </span>
        )}
        {b.t140 > 0 && (
          <span>
            140+: <strong>{b.t140}</strong>
          </span>
        )}
        {b.t120 > 0 && (
          <span>
            120+: <strong>{b.t120}</strong>
          </span>
        )}
        {b.t100 > 0 && (
          <span>
            100+: <strong>{b.t100}</strong>
          </span>
        )}
        {b.t80 > 0 && (
          <span>
            80+: <strong>{b.t80}</strong>
          </span>
        )}
        {b.t60 > 0 && (
          <span>
            60+: <strong>{b.t60}</strong>
          </span>
        )}
        {b.t26 > 0 && (
          <span>
            26s: <strong>{b.t26}</strong>
          </span>
        )}
      </div>
    </div>
  );
}

export default function PracticeScoringClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const gameId = searchParams.get("game");
  const sessionId = searchParams.get("session");

  const [remainingA, setRemainingA] = useState<number>(START_FALLBACK);
  const [remainingB, setRemainingB] = useState<number>(START_FALLBACK);
  const [inputScore, setInputScore] = useState(0);
  const [activeSide, setActiveSide] = useState<"a" | "b">("a");
  const [finishHintA, setFinishHintA] = useState<string | null>(null);
  const [finishHintB, setFinishHintB] = useState<string | null>(null);
  const { pending, run: startTransition, error: saveError, saved, retry: retrySave, clearError: clearSaveError } = useScoreTask();
  const [meta, setMeta] = useState<any>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const [statsA, setStatsA] = useState<LegStats | null>(null);
  const [statsB, setStatsB] = useState<LegStats | null>(null);
  const [finishScore, setFinishScore] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const applyState = (res: any) => {
    if (!res.ok) return;
    setRemainingA(res.remainingA ?? START_FALLBACK);
    setRemainingB(res.remainingB ?? START_FALLBACK);
    setFinishHintA(res.finishHintA ?? null);
    setFinishHintB(res.finishHintB ?? null);
    setMeta(res.meta ?? null);
    const last = res.visits?.[res.visits.length - 1];
    setActiveSide(last ? (last.thrower === "player_a" ? "b" : "a") : ((res.meta?.leg_index ?? 1) % 2 ? "a" : "b"));
    setStatsA(res.statsA ?? null);
    setStatsB(res.statsB ?? null);
  };

  useEffect(() => {
    if (!gameId) return;
    startTransition(async () => {
      const res = await loadPracticeStateAction(gameId);
      if (!res.ok || !res.meta) throw new Error(res.message || "Could not load this game.");
      applyState(res);
    });
  }, [gameId]);

  const playerAName = meta?.practice_sessions?.player_a?.name ?? "Player A";
  const playerBName = meta?.practice_sessions?.player_b?.name ?? "Player B";
  const gameStatus = meta?.status ?? "in_progress";
  const winner = meta?.winner ?? null;
  const legIndex = meta?.leg_index ?? 1;
  const legsToPlay = meta?.practice_sessions?.legs_to_play ?? 1;
  const sessionStatus = meta?.practice_sessions?.status ?? "in_progress";

  const handleKey = (n: number) => {
    if (pending || saveError) return;
    setInputScore((prev) => {
      const next = Number(`${prev}${n}`);
      return next > 180 ? prev : next;
    });
  };

  /** A score that finishes the leg asks how many darts it took before it is saved. */
  const enterScore = (score: number) => {
    if (pending || saveError) return;
    const left = activeSide === "a" ? remainingA : remainingB;
    if (score === left && canFinishFrom(left)) setFinishScore(score);
    else saveVisit(score, 3);
  };

  const saveVisit = (score: number, darts: number) => {
    if (!gameId || !meta || gameStatus === "completed") return;
    if (pending || saveError) return;
    const requestId = crypto.randomUUID();
    startTransition(async () => {
      const res = await recordPracticeVisitAction(gameId, activeSide, score, darts, meta?.revision, requestId);
      if (!res.ok) throw new Error(res.message ?? "Could not save the score.");
      setAlert(null);
      setInputScore(0);
      setFinishScore(null);
      const reload = res;
      applyState(reload);
      if (reload.ok && reload.meta?.status !== "completed") {
        setActiveSide(activeSide === "a" ? "b" : "a");
      }
    });
  };

  const undo = () => {
    if (!gameId || !meta || pending || saveError) return;
    const requestId = crypto.randomUUID();
    startTransition(async () => {
      const res = await undoLastPracticeVisitAction(gameId, meta?.revision, requestId);
      if (!res.ok) throw new Error(res.message || "Could not update the score.");
      const reload = res;
      applyState(reload);
      setAlert(null);
      const thrower = (res as any).undidThrower;
      if (thrower === "player_a") setActiveSide("a");
      else if (thrower === "player_b") setActiveSide("b");
    });
  };

  const reloadLatest = () => {
    if (!gameId || pending) return;
    startTransition(async () => {
      const res = await loadPracticeStateAction(gameId);
      if (!res.ok || !res.meta) throw new Error(res.message || "Could not reload the score.");
      applyState(res); clearSaveError(); setAlert(null);
    });
  };

  const goToNextLeg = () => {
    if (!sessionId) return;
    router.push(`/practice/scoring?session=${sessionId}`);
    router.refresh();
  };

  const deleteSession = () => {
    if (!sessionId) return;
    startTransition(async () => {
      const deleted = await deletePracticeSessionFromScoringAction(sessionId);
      if (!deleted.ok) { setAlert(deleted.message || "Could not delete session"); return; }
      router.push("/practice");
    });
  };

  if (!gameId) {
    return <div className="card text-sm text-slate-600"><p>Loading…</p><ScoreSaveStatus pending={pending} saved={saved} error={saveError} retry={retrySave} reload={reloadLatest} /></div>;
  }

  const deleteControls = confirmDelete ? (
      <div className="flex items-center gap-2">
        <span className="text-sm text-slate-600 flex-1">Delete this session?</span>
        <button
          className="btn-danger-fill"
          onClick={deleteSession}
          disabled={pending || saveError !== null || !meta}
        >
          Yes, delete
        </button>
        <button
          className="btn-secondary text-sm"
          onClick={() => setConfirmDelete(false)}
        >
          Cancel
        </button>
      </div>
    ) : (
      <button
        className="btn-danger text-sm"
        onClick={() => setConfirmDelete(true)}
      >
        Delete session
      </button>
    );

  // Post-leg summary
  if (gameStatus === "completed") {
    const winnerName = winner === "player_a" ? playerAName : winner === "player_b" ? playerBName : "–";
    return (
      <div className="flex flex-col gap-4">
        <div className="card">
          <p className="text-sm text-slate-600">Leg {legIndex} of {legsToPlay}</p>
          <h2 className="text-2xl font-semibold mt-0.5">{winnerName} wins!</h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className={`card ${winner === "player_a" ? "border-emerald-300 ring-1 ring-emerald-200" : ""}`}>
            {winner === "player_a" && (
              <p className="text-xs font-semibold text-emerald-700 mb-1">Winner</p>
            )}
            {statsA && <StatGrid stats={statsA} name={playerAName} />}
          </div>
          <div className={`card ${winner === "player_b" ? "border-emerald-300 ring-1 ring-emerald-200" : ""}`}>
            {winner === "player_b" && (
              <p className="text-xs font-semibold text-emerald-700 mb-1">Winner</p>
            )}
            {statsB && <StatGrid stats={statsB} name={playerBName} />}
          </div>
        </div>

        <div className="card flex flex-col gap-2">
          <ScoreSaveStatus pending={pending} saved={saved} error={saveError} retry={retrySave} reload={reloadLatest} />
          {alert && <p role="alert" className="text-sm text-red-700">{alert}</p>}
          <button onClick={undo} disabled={pending || saveError !== null} className="btn-secondary">Undo checkout</button>
          {sessionStatus === "completed" ? (
            <>
              <p className="text-sm font-semibold text-slate-700">Session complete</p>
              <p className="text-xs text-slate-600">{legsToPlay} leg{legsToPlay !== 1 ? "s" : ""} played</p>
              <a
                href="/dashboard"
                className="btn-primary w-full"
              >
                Dashboard
              </a>
              <a
                href="/practice"
                className="btn-secondary text-sm"
              >
                Back to sessions
              </a>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                Leg {legIndex + 1} of {legsToPlay} ready
              </p>
              <button
                onClick={goToNextLeg}
                className="btn-primary w-full"
              >
                Start leg {legIndex + 1}
              </button>
              <a
                href="/practice"
                className="btn-secondary text-sm"
              >
                Back to sessions
              </a>
            </>
          )}
          <div className="border-t border-slate-100 pt-2">
            {deleteControls}
          </div>
        </div>
      </div>
    );
  }

  // In-progress scoring: the same layout, keypad and quick scores as a league match
  const locked = pending || saveError !== null || !meta;
  const throwerName = activeSide === "a" ? playerAName : playerBName;
  const remaining = activeSide === "a" ? remainingA : remainingB;
  const finishHint = activeSide === "a" ? finishHintA : finishHintB;

  const scorePanel = (side: "a" | "b") => {
    const throwing = activeSide === side;
    return (
      <button
        type="button"
        className={`score-panel min-w-0 ${throwing ? "active" : ""}`}
        onClick={() => setActiveSide(side)}
        disabled={locked || finishScore !== null}
      >
        <p className="max-w-full truncate text-sm font-semibold text-slate-700">{side === "a" ? playerAName : playerBName}</p>
        <p className={`score-remaining play-remaining mt-1 ${side === "a" ? "text-accent-700" : "text-slate-800"}`}>
          {side === "a" ? remainingA : remainingB}
        </p>
        <p className={`mt-0.5 text-xs font-bold uppercase leading-4 tracking-widest ${throwing ? "text-accent-700" : "text-transparent"}`}>
          ● Throwing
        </p>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="play-layout">
        <div className="play-board">
          <header className="flex items-center justify-between gap-2">
            <a
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
              href="/practice"
              aria-label="Back to practice"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </a>
            <h1 className="text-lg font-bold">Practice</h1>
            <span className="chip bg-slate-100 text-slate-700">Leg {legIndex} of {legsToPlay}</span>
          </header>
          <section className="grid grid-cols-2 gap-2">
            {scorePanel("a")}
            {scorePanel("b")}
          </section>
          {finishHint && (
            <div className="finish-banner play-finish">
              <span aria-hidden="true">🎯</span>
              <span>{remaining} out: <span className="tracking-wide">{finishHint}</span></span>
            </div>
          )}
          {alert && <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{alert}</div>}
          <ConnectionBanner />
          {/* Reserved height: "Saving…" must not move the keys under a thumb. */}
          <div className="min-h-[20px]">
            <ScoreSaveStatus pending={pending} saved={saved} error={saveError} retry={retrySave} reload={reloadLatest} />
          </div>
        </div>

        <section className="card play-entry flex flex-col gap-1.5 !p-2">
          {finishScore !== null ? (
            <CheckoutDartsPrompt
              score={finishScore}
              keyClass=""
              disabled={locked}
              onDarts={(darts) => saveVisit(finishScore, darts)}
              onCancel={() => setFinishScore(null)}
            />
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 pr-3">
                <button
                  type="button"
                  className="btn-secondary h-11 shrink-0 !px-3 !py-0 text-sm"
                  onClick={undo}
                  disabled={locked}
                  aria-label="Undo last score"
                >
                  ↩ Undo
                </button>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-600">{throwerName} scored</span>
                <span className="score-remaining text-4xl text-slate-900">{inputScore}</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[26, 45, 60, 85, 100, 140].map((score) => (
                  <button key={score} type="button" className="quick-score" onClick={() => enterScore(score)} disabled={locked}>
                    {score}
                  </button>
                ))}
              </div>
              <ScoreKeypad
                keyClass=""
                disabled={locked}
                onDigit={handleKey}
                onDelete={() => setInputScore((value) => Math.floor(value / 10))}
                onEnter={() => enterScore(inputScore)}
              />
            </>
          )}
        </section>
      </div>

      {meta && (
        <div className="card grid grid-cols-2 gap-3">
          {statsA && <StatGrid stats={statsA} name={playerAName} />}
          {statsB && <StatGrid stats={statsB} name={playerBName} />}
        </div>
      )}

      <div className="card">{deleteControls}</div>
    </div>
  );
}
