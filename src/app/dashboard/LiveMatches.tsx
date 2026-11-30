"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { LiveMatch, LiveMatchesPayload, LiveSide } from "@/lib/liveMatch";

/** How often to check for a new score while a leg is being played. */
const LIVE_POLL_MS = 4000;
/** How often to check whether a match has started. */
const IDLE_POLL_MS = 20000;
const RETRY_POLL_MS = 10000;

const isActive = (matches: LiveMatch[]) => matches.some((m) => m.state === "live" || m.state === "between_legs");

/**
 * The dashboard's live scoreboard. It asks the server for changes every few
 * seconds while a match is on and the page is visible, so spectators no longer
 * have to refresh after every visit.
 */
export function LiveMatches({ initial }: { initial: LiveMatchesPayload }) {
  const [matches, setMatches] = useState<LiveMatch[]>(initial.matches ?? []);
  const [reconnecting, setReconnecting] = useState(false);
  const version = useRef(initial.version);
  const shown = useRef(matches);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let signedOut = false;
    const visible = () => document.visibilityState === "visible";
    const schedule = (ms: number) => {
      clearTimeout(timer);
      if (!signedOut && visible()) timer = setTimeout(poll, ms);
    };
    async function poll() {
      controller?.abort();
      const current = (controller = new AbortController());
      try {
        const response = await fetch(`/api/live-matches?v=${encodeURIComponent(version.current)}`, {
          cache: "no-store", signal: current.signal
        });
        if (response.status === 401) { signedOut = true; return; }
        if (!response.ok) throw new Error(`Live scores returned ${response.status}`);
        const body = (await response.json()) as LiveMatchesPayload;
        version.current = body.version;
        if (body.matches) { shown.current = body.matches; setMatches(body.matches); }
        setReconnecting(false);
        schedule(isActive(shown.current) ? LIVE_POLL_MS : IDLE_POLL_MS);
      } catch {
        if (current.signal.aborted) return;
        setReconnecting(true);
        schedule(RETRY_POLL_MS);
      }
    }
    // A phone that was locked or switched away catches up as soon as it is back.
    const onVisibility = () => { if (visible()) void poll(); else clearTimeout(timer); };
    document.addEventListener("visibilitychange", onVisibility);
    schedule(isActive(shown.current) ? LIVE_POLL_MS : IDLE_POLL_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(timer);
      controller?.abort();
    };
  }, []);

  if (!matches.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {matches.map((match) => <Scoreboard key={match.gameId} match={match} reconnecting={reconnecting} />)}
    </div>
  );
}

function statusLabel(match: LiveMatch) {
  if (match.state === "live") return `Live · Leg ${match.leg}`;
  if (match.state === "between_legs") return `Leg ${match.leg} done · next leg starting`;
  if (match.state === "unfinished") return "Unfinished match";
  return "Full time";
}

function resultLine(match: LiveMatch) {
  const score = `${match.west.legs}–${match.opponent.legs}`;
  if (match.winner === "west") return `${match.west.name} wins ${score}`;
  if (match.winner === "opponent") return `${match.opponent.name} wins ${score}`;
  return `Drawn ${score}`;
}

function Scoreboard({ match, reconnecting }: { match: LiveMatch; reconnecting: boolean }) {
  const live = match.state === "live";
  const thrower = match.throwing === "west" ? match.west : match.throwing === "opponent" ? match.opponent : null;
  const scoringHref = `/scoring?game=${match.gameId}&fixture=${match.fixtureId}&home=${match.home ? "1" : "0"}`;
  return (
    <section className="card !border-emerald-300" aria-label={`Match: ${match.west.name} vs ${match.opponent.name}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-800">
          {live && <span className="live-dot" aria-hidden="true" />}
          {statusLabel(match)}
        </p>
        {match.fixtureOpponent && (
          <p className="truncate text-xs text-slate-500">vs {match.fixtureOpponent} · {match.home ? "Home" : "Away"}</p>
        )}
      </div>

      {match.state === "finished" && <h2 className="mt-1 text-lg font-bold">{resultLine(match)}</h2>}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <SidePanel side={match.west} throwing={match.throwing === "west"} tone="text-emerald-700" />
        <SidePanel side={match.opponent} throwing={match.throwing === "opponent"} tone="text-slate-800" />
      </div>

      {thrower && match.finishHint && (
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
          🎯 {thrower.name} on {thrower.remaining}: <span className="tracking-wide">{match.finishHint}</span>
        </p>
      )}

      <p className="sr-only" aria-live="polite">
        {match.west.name} {match.west.remaining} left, {match.opponent.name} {match.opponent.remaining} left
        {thrower ? `. ${thrower.name} to throw` : ""}
      </p>

      {reconnecting && match.state !== "finished" && (
        <p role="status" className="mt-2 text-xs text-amber-700">Connection lost — the score will catch up when it returns.</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {match.state === "finished"
          ? <Link className="btn-primary" href={`/matches/${match.gameId}`}>Match summary</Link>
          : <Link className="btn-secondary" href={scoringHref}>{match.state === "unfinished" ? "Resume scoring" : "Score this match"}</Link>}
        <Link className="btn-secondary" href={`/fixtures/${match.fixtureId}`}>View fixture</Link>
      </div>
    </section>
  );
}

function SidePanel({ side, throwing, tone }: { side: LiveSide; throwing: boolean; tone: string }) {
  return (
    <div className={`score-panel live-panel ${throwing ? "active" : ""}`}>
      <p className="truncate text-sm font-semibold text-slate-700">{side.name}</p>
      <p key={side.remaining} className={`score-remaining score-pop mt-1 text-5xl ${tone}`}>{side.remaining}</p>
      <div className="mt-2 flex items-center justify-center gap-1.5" aria-label={`${side.legs} legs won`}>
        {[0, 1].map((i) => <span key={i} className={`leg-dot ${i < side.legs ? "won" : ""}`} />)}
      </div>
      <p className={`mt-1 text-[10px] font-bold uppercase tracking-widest ${throwing ? "text-emerald-700" : "text-transparent"}`}>
        ● Throwing
      </p>
      <p className="mt-1 text-xs text-slate-500 tabular-nums">
        {side.last ? (side.last.bust ? <span className="font-semibold text-red-600">Bust</span> : <>Last {side.last.score}</>) : "—"}
        {side.average !== null && <> · Avg {side.average.toFixed(1)}</>}
      </p>
    </div>
  );
}
