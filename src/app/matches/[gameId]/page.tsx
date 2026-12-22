export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { notFound } from "next/navigation";
import { getMatchSummary, getMatchAiReview } from "@/data/matchSummary";
import { getSeasonOpposition } from "@/data/stats";
import { analyseMatch } from "@/lib/matchInsights";
import { DIFFICULTY_LABEL, DIFFICULTY_TONE, fieldAverage, signed } from "@/lib/opposition";
import { AiReview } from "./AiReview";

type Props = { params: Promise<{ gameId: string }> };

const visitTone = (score: number, isBust: boolean, isCheckout: boolean) => {
  if (isBust) return "bg-red-50 text-red-700 border-red-200";
  if (isCheckout) return "bg-amber-50 text-amber-700 border-amber-200";
  if (score === 180) return "bg-amber-50 text-amber-700 border-amber-200";
  if (score >= 100) return "bg-purple-50 text-purple-700 border-purple-200";
  if (score >= 60) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (score === 26) return "bg-slate-50 text-slate-500 border-slate-200";
  return "bg-slate-50 text-slate-700 border-slate-200";
};

const legAvg = (visits: { score: number; darts: number; isBust: boolean }[]) => {
  const darts = visits.reduce((s, v) => s + v.darts, 0);
  const points = visits.reduce((s, v) => s + (v.isBust ? 0 : v.score), 0);
  return darts > 0 ? ((points / darts) * 3).toFixed(1) : "–";
};

export default async function MatchSummaryPage({ params: paramsPromise }: Props) {
  const params = await paramsPromise;
  const [match, aiReview] = await Promise.all([
    getMatchSummary(params.gameId),
    getMatchAiReview(params.gameId)
  ]);
  if (!match) return notFound();

  // The season's typical opponent is the yardstick for a hard or an easy game.
  const fieldAvg = fieldAverage(await getSeasonOpposition(match.seasonId));
  const insights = analyseMatch(match, fieldAvg);
  const opp = match.opponent;
  const num = (n: number | null | undefined, digits = 1) => (n === null || n === undefined ? "–" : n.toFixed(digits));
  // Both columns cover the same legs: the ones with opponent visits recorded.
  const own = opp?.player;
  const versus: { label: string; own: string; opp: string }[] = opp && own
    ? [
        { label: "3-dart avg", own: num(own.threeDartAvg), opp: num(opp.threeDartAvg) },
        { label: "First 9", own: num(own.firstNineAvg), opp: num(opp.firstNineAvg) },
        {
          label: "Checkouts",
          own: own.checkoutAttempts > 0 ? `${own.checkoutHits}/${own.checkoutAttempts}` : "–",
          opp: opp.checkoutAttempts > 0 ? `${opp.checkoutHits}/${opp.checkoutAttempts}` : "–"
        },
        { label: "High finish", own: String(own.highFinish ?? "–"), opp: String(opp.highFinish ?? "–") },
        { label: "Best leg (darts)", own: String(own.bestLegDarts ?? "–"), opp: String(opp.bestLegDarts ?? "–") },
        { label: "100+", own: String(own.bands.hundredPlus), opp: String(opp.bands.hundredPlus) },
        { label: "Busts", own: String(own.busts), opp: String(opp.busts) }
      ]
    : [];
  const avgGap =
    opp && opp.playerThreeDartAvg !== null && opp.threeDartAvg !== null ? opp.playerThreeDartAvg - opp.threeDartAvg : null;
  const resultTone =
    match.result === "win"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : match.result === "loss"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <main className="flex flex-col gap-4 fade-up">
      <header className="flex items-center gap-3">
        <Link
          href={`/fixtures/${match.fixtureId}`}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
          aria-label="Back to fixture"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-700">Match summary</p>
          <h1 className="truncate text-xl font-bold">
            {match.westPlayerName} vs {match.opponentPlayer}
          </h1>
          <p className="text-xs text-slate-500">{match.fixtureLabel}</p>
        </div>
      </header>

      <section className={`card flex items-center justify-between !py-4 ${resultTone.includes("emerald") ? "!border-emerald-200" : match.result === "loss" ? "!border-red-200" : "!border-amber-200"}`}>
        <div>
          <span className={`chip border ${resultTone}`}>
            {match.result === "win" ? "Win" : match.result === "loss" ? "Loss" : "Draw"}
          </span>
          {insights.difficulty && (
            <span className={`chip ml-1.5 border ${DIFFICULTY_TONE[insights.difficulty]}`}>
              {DIFFICULTY_LABEL[insights.difficulty]}
            </span>
          )}
          <p className="mt-2 text-sm text-slate-600">{insights.headline}</p>
        </div>
        <p className="score-remaining text-5xl">
          {match.westLegs}
          <span className="text-slate-500">-</span>
          {match.oppLegs}
        </p>
      </section>

      <section className="card">
        <h2 className="text-lg font-semibold mb-3">The numbers</h2>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-50 px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">3DA</p>
            <p className="mt-1 text-xl font-bold">{match.threeDartAvg !== null ? match.threeDartAvg.toFixed(1) : "–"}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">First 9</p>
            <p className="mt-1 text-xl font-bold">{match.firstNineAvg !== null ? match.firstNineAvg.toFixed(1) : "–"}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Checkout</p>
            <p className="mt-1 text-xl font-bold">
              {match.checkoutAttempts > 0 ? `${match.checkoutHits}/${match.checkoutAttempts}` : "–"}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">High finish</p>
            <p className="mt-1 text-xl font-bold text-amber-700">{match.highFinish ?? "–"}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Best leg</p>
            <p className="mt-1 text-xl font-bold">
              {match.bestLegDarts !== null ? `${match.bestLegDarts} darts` : "–"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Busts</p>
            <p className={`mt-1 text-xl font-bold ${match.busts > 0 ? "text-red-600" : ""}`}>{match.busts}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {match.bands.oneEighty > 0 && (
            <span className="chip border border-amber-200 bg-amber-50 text-amber-700">{match.bands.oneEighty} × 180</span>
          )}
          {match.bands.oneFortyPlus > 0 && (
            <span className="chip border border-purple-200 bg-purple-50 text-purple-700">{match.bands.oneFortyPlus} × 140+</span>
          )}
          {match.bands.hundredPlus > 0 && (
            <span className="chip border border-emerald-200 bg-emerald-50 text-emerald-700">{match.bands.hundredPlus} × 100+</span>
          )}
          {match.bands.sixtyPlus > 0 && (
            <span className="chip border border-slate-200 bg-slate-50 text-slate-700">{match.bands.sixtyPlus} × 60+</span>
          )}
          {match.bands.twentySix > 0 && (
            <span className="chip border border-slate-200 bg-slate-50 text-slate-500">{match.bands.twentySix} × 26</span>
          )}
        </div>
      </section>

      {opp && (
        <section className="card">
          <h2 className="text-lg font-semibold">Head to head</h2>
          <p className="mb-3 text-xs text-slate-500">
            {avgGap !== null && (
              <>
                {match.westPlayerName} {signed(avgGap)} on average.{" "}
              </>
            )}
            {insights.difficulty && fieldAvg !== null
              ? `${DIFFICULTY_LABEL[insights.difficulty]}: a typical opponent this season averages ${fieldAvg.toFixed(1)}.`
              : "Not enough opponent data this season yet to rate how hard the game was."}
          </p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                <th className="pb-1 text-left font-semibold">{match.westPlayerName}</th>
                <th className="pb-1 text-center font-semibold" aria-label="Statistic" />
                <th className="pb-1 text-right font-semibold">{match.opponentPlayer}</th>
              </tr>
            </thead>
            <tbody>
              {versus.map((row) => (
                <tr key={row.label} className="border-t border-slate-100">
                  <td className="py-1.5 text-left font-bold tabular-nums">{row.own}</td>
                  <td className="py-1.5 text-center text-xs text-slate-500">{row.label}</td>
                  <td className="py-1.5 text-right font-bold tabular-nums">{row.opp}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {opp.legsWithVisits < match.legs.length && (
            <p className="mt-2 text-[11px] text-slate-500">
              Opponent visits were recorded for {opp.legsWithVisits} of {match.legs.length} legs; this table compares those legs only.
            </p>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="text-lg font-semibold mb-2">Leg by leg</h2>
        <div className="flex flex-col gap-3">
          {match.legs.map((leg, i) => (
            <div key={leg.gameId} className="rounded-2xl border border-slate-200 bg-slate-50/40 p-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold">
                  Leg {i + 1}{" "}
                  <span
                    className={`chip ml-1 border ${
                      leg.winner === "west"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : leg.winner === "opponent"
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {leg.winner === "west" ? `${match.westPlayerName} won` : leg.winner === "opponent" ? `${match.opponentPlayer} won` : "Draw"}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  {leg.dartsTotal} darts{leg.threeDartAvg !== null ? ` · ${leg.threeDartAvg.toFixed(1)} avg` : ""}
                </p>
              </div>
              {leg.visits.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {leg.visits.map((v, j) => (
                    <span
                      key={j}
                      className={`inline-flex items-center rounded-lg border px-2 py-1 text-sm font-semibold ${visitTone(v.score, v.isBust, v.isCheckout)}`}
                      title={v.isBust ? `Bust — stayed on ${v.remainingAfter}` : v.isCheckout ? `Checkout: ${v.score}` : `${v.remainingAfter} left`}
                    >
                      {v.score}
                      {v.isBust && <span className="ml-1 text-[10px]">✕</span>}
                      {v.isCheckout && <span className="ml-1 text-[10px]">🎯</span>}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">No visit data recorded for this leg.</p>
              )}
              {(leg.opponentVisits ?? []).length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2">
                  <p className="text-xs text-slate-500">
                    {match.opponentPlayer} · {(leg.opponentVisits ?? []).reduce((s, v) => s + v.darts, 0)} darts ·{" "}
                    {legAvg(leg.opponentVisits ?? [])} avg
                    {leg.winner === "west"
                      ? ` · left on ${(leg.opponentVisits ?? []).at(-1)?.remainingAfter}`
                      : leg.winner === "opponent" && leg.visits.length > 0
                      ? ` · ${match.westPlayerName} left on ${leg.visits.at(-1)?.remainingAfter}`
                      : ""}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 opacity-80">
                    {(leg.opponentVisits ?? []).map((v, j) => (
                      <span
                        key={j}
                        className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-semibold ${visitTone(v.score, v.isBust, v.isCheckout)}`}
                        title={v.isBust ? `Bust — stayed on ${v.remainingAfter}` : v.isCheckout ? `Checkout: ${v.score}` : `${v.remainingAfter} left`}
                      >
                        {v.score}
                        {v.isBust && <span className="ml-1 text-[10px]">✕</span>}
                        {v.isCheckout && <span className="ml-1 text-[10px]">🎯</span>}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          {match.westPlayerName}&apos;s visits first, then {match.opponentPlayer}&apos;s where they were recorded. 🎯 checkout · ✕ bust
        </p>
      </section>

      <section className="card">
        <h2 className="text-lg font-semibold mb-2">Coach&apos;s verdict</h2>
        <div className="flex flex-col gap-3">
          {insights.strengths.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 mb-1">What went well</p>
              <ul className="flex flex-col gap-1.5">
                {insights.strengths.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-700">
                    <span className="text-emerald-700" aria-hidden="true">✓</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {insights.workOns.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 mb-1">Work-ons</p>
              <ul className="flex flex-col gap-1.5">
                {insights.workOns.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-700">
                    <span className="text-amber-700" aria-hidden="true">▲</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {insights.practice.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-purple-700 mb-1">Practice this week</p>
              <div className="flex flex-col gap-2">
                {insights.practice.map((p) => (
                  <Link
                    key={p.title}
                    href={p.href}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-purple-200 bg-purple-50/40 px-4 py-2.5 transition hover:border-purple-300"
                  >
                    <div>
                      <p className="font-semibold text-purple-700">{p.title}</p>
                      <p className="text-xs text-slate-600">{p.reason}</p>
                    </div>
                    <span className="text-purple-700" aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="card !border-amber-200" style={{ boxShadow: "0 0 24px rgb(var(--c-amber-700) / 0.08)" }}>
        <h2 className="text-lg font-semibold mb-2">✨ AI performance review</h2>
        <AiReview
          gameId={params.gameId}
          configured={Boolean(process.env.ANTHROPIC_API_KEY)}
          initialReview={aiReview.review}
        />
        {aiReview.reviewAt && (
          <p className="mt-3 text-[11px] text-slate-400">
            Saved {new Date(aiReview.reviewAt).toLocaleDateString()}
          </p>
        )}
      </section>
    </main>
  );
}
