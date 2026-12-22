import { ActionError } from "@/components/ActionError";
import Link from "next/link";
import { getPracticeSessions, getPracticePlayerStats } from "@/data/practice";
import { getPlayers } from "@/data/players";
import { StatBar } from "@/components/StatBar";
import { createPracticeSessionAction } from "./actions";

const SESSION_STATUS: Record<string, string> = { in_progress: "in progress", completed: "finished", cancelled: "cancelled" };

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PracticePage({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const actionError = (await searchParams)?.error;
  const [sessions, players, practiceStats] = await Promise.all([
    getPracticeSessions(),
    getPlayers(),
    getPracticePlayerStats(),
  ]);

  return (
    <main className="flex flex-col gap-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-700">Practice arena</p>
        <h1 className="text-2xl font-bold">Practice sessions</h1>
      </header>
      <ActionError code={actionError} />

      {/* Quick links to other practice games */}
      <section className="card">
        <h2 className="text-base font-semibold mb-2 text-slate-700">Practice games</h2>
        <div className="flex flex-col gap-2">
          <Link
            href="/practice/121"
            className="flex items-center justify-between rounded-md border border-purple-200 bg-purple-50 px-4 py-3 hover:bg-purple-100"
          >
            <div>
              <p className="font-semibold text-purple-900">121 Challenge</p>
              <p className="text-xs text-purple-600 mt-0.5">Progress from checkout 121 → 170</p>
            </div>
            <span className="text-purple-700 font-semibold text-sm">Play →</span>
          </Link>
          <Link
            href="/practice/doubles"
            className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 hover:bg-emerald-100"
          >
            <div>
              <p className="font-semibold text-emerald-900">Doubles Switch</p>
              <p className="text-xs text-emerald-700 mt-0.5">Team doubles drill — rotate then random</p>
            </div>
            <span className="text-emerald-700 font-semibold text-sm">Play →</span>
          </Link>
          <Link
            href="/practice/checkout"
            className="flex items-center justify-between rounded-md border border-blue-200 bg-blue-50 px-4 py-3 hover:bg-blue-100"
          >
            <div>
              <p className="font-semibold text-blue-900">Random Checkout</p>
              <p className="text-xs text-blue-600 mt-0.5">Finish a random 2–170 checkout</p>
            </div>
            <span className="text-blue-700 font-semibold text-sm">Play →</span>
          </Link>
          <Link
            href="/pub-games/killer"
            className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-4 py-3 hover:bg-amber-100"
          >
            <div>
              <p className="font-semibold text-amber-900">Killer</p>
              <p className="text-xs text-amber-600 mt-0.5">Pub game for two or more players</p>
            </div>
            <span className="text-amber-700 font-semibold text-sm">Play →</span>
          </Link>
        </div>
      </section>

      <section className="card">
        <h2 className="text-lg font-semibold mb-3">Start a session</h2>
        <form action={createPracticeSessionAction} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-700" htmlFor="playerA">
              Player A (WGD)
            </label>
            <select id="playerA" name="playerA" className="input w-full">
              <option value="">Select player</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-700" htmlFor="playerB">
              Player B (WGD)
            </label>
            <select id="playerB" name="playerB" className="input w-full">
              <option value="">Select player</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-700" htmlFor="startScore">
              Start score
            </label>
            <select id="startScore" name="startScore" className="input w-full" defaultValue="501">
              <option value="301">301</option>
              <option value="501">501</option>
              <option value="701">701</option>
            </select>
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <p className="text-sm text-slate-700">Legs to play</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { value: "1", label: "1", sub: "single" },
                { value: "3", label: "3", sub: "best of 3" },
                { value: "5", label: "5", sub: "best of 5" },
                { value: "7", label: "7", sub: "best of 7" },
              ].map((opt) => (
                <label key={opt.value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="legs"
                    value={opt.value}
                    defaultChecked={opt.value === "3"}
                    className="peer sr-only"
                  />
                  <span className="flex flex-col items-center justify-center rounded-md border border-slate-300 px-2 py-3 text-center text-slate-700 hover:border-accent-300 peer-checked:border-accent-500 peer-checked:bg-accent-600 peer-checked:text-on-accent">
                    <span className="text-xl font-bold leading-none">{opt.label}</span>
                    <span className="text-xs mt-1 opacity-75">{opt.sub}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <button
            type="submit"
            className="btn-primary w-full sm:col-span-2"
          >
            Start practice
          </button>
        </form>
      </section>

      {practiceStats.length > 0 && (
        <>
          <section className="card">
            <h2 className="text-lg font-semibold mb-3">Player stats</h2>
            <div className="flex flex-col gap-2">
              {practiceStats.map((p) => {
                const diff = p.legs_won - (p.legs_played - p.legs_won);
                const diffColor = diff > 0 ? "bg-emerald-50 text-emerald-700" : diff < 0 ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-700";
                const diffLabel = diff > 0 ? `+${diff}` : `${diff}`;
                return (
                  <div key={p.player_id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-md border border-slate-200 px-3 py-3 text-sm">
                    <div className="w-full sm:w-auto">
                      <p className="font-semibold">{p.name}</p>
                      <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <StatBar label="3DA" value={p.three_dart_avg} max={80} />
                        <StatBar label="First 9" value={p.first_nine_avg} max={100} />
                      </div>
                      <div className="mt-1 flex gap-3 text-xs text-slate-500">
                        {p.high_finish && <span>High finish: <strong className="text-slate-700">{p.high_finish}</strong></span>}
                        {p.twenty_six > 0 && <span>26s: <strong className="text-slate-700">{p.twenty_six}</strong></span>}
                        {p.one_eighty > 0 && <span className="text-purple-700">180s: <strong>{p.one_eighty}</strong></span>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-full bg-emerald-50 text-emerald-700 px-4 py-1.5 text-sm font-semibold">
                        Won {p.legs_won}
                      </span>
                      <span className="rounded-full bg-slate-100 text-slate-700 px-4 py-1.5 text-sm font-semibold">
                        Played {p.legs_played}
                      </span>
                      <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${diffColor}`}>
                        {diffLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {practiceStats.some((p) => p.one_eighty > 0) && (
            <section className="card">
              <h2 className="text-lg font-semibold mb-2">180s hit</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {practiceStats
                  .filter((p) => p.one_eighty > 0)
                  .map((p) => (
                    <div key={p.player_id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm">
                      <span className="font-semibold">{p.name}</span>
                      <span className="rounded-full bg-purple-50 text-purple-700 px-3 py-1 text-sm font-semibold">
                        {p.one_eighty} × 180
                      </span>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </>
      )}

      <section className="card">
        <h2 className="text-lg font-semibold mb-3">Recent sessions</h2>
        {!sessions.length ? (
          <p className="text-sm text-slate-600">No practice sessions yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5 text-sm">
                <div className="flex flex-col">
                  <span className="font-semibold">
                    {s.player_a_name || "Player A"} vs {s.player_b_name || "Player B"}
                  </span>
                  <span className="text-slate-500 text-xs mt-0.5">
                    {s.start_score} · {s.legs_to_play} leg{s.legs_to_play !== 1 ? "s" : ""} · {SESSION_STATUS[s.status] ?? s.status}
                  </span>
                </div>
                <Link
                  href={`/practice/scoring?session=${s.id}`}
                  className="btn-primary"
                >
                  Open
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
