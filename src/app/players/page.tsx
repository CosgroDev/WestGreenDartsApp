import { ActionError } from "@/components/ActionError";
import Link from "next/link";
import { getPlayers } from "@/data/players";
import { createPlayerAction } from "./actions";

export default async function PlayersPage({ searchParams: paramsPromise }: { searchParams?: Promise<{ error?: string; success?: string }> }) {
  const searchParams = await paramsPromise;
  const players = await getPlayers();
  const active = players.filter((p) => p.active);
  const inactive = players.filter((p) => !p.active);
  const error = searchParams?.error;
  const success = searchParams?.success;

  return (
    <main className="flex flex-col gap-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-700">Team roster</p>
        <h1 className="text-2xl font-bold">Players</h1>
        {success && <p className="text-sm text-emerald-700 mt-1" role="status">Player added.</p>}
      </header>
      <ActionError code={error} />

      <section className="card !py-2">
        {active.length ? (
          <div className="divide-y divide-slate-200">{active.map((p) => <PlayerRow key={p.id} player={p} />)}</div>
        ) : (
          <p className="py-3 text-sm text-slate-600">No active players yet. Add one below.</p>
        )}
      </section>

      <details className="card !py-2" open={Boolean(error)}>
        <summary className="font-semibold">Add player</summary>
        <div className="pb-3 pt-2">
        <form action={createPlayerAction} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-700" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              className="input w-full"
              placeholder="Player name"
            />
          </div>
          <label className="flex min-h-[44px] items-center gap-3 text-base text-slate-700">
            <input type="checkbox" name="active" defaultChecked className="h-5 w-5 shrink-0" />
            Active
          </label>
          <button
            type="submit"
            className="btn-primary w-full"
          >
            Save player
          </button>
        </form>
        </div>
      </details>

      {inactive.length > 0 && (
        <details className="card !py-2">
          <summary className="font-semibold">Inactive players ({inactive.length})</summary>
          <div className="divide-y divide-slate-200">{inactive.map((p) => <PlayerRow key={p.id} player={p} />)}</div>
        </details>
      )}
    </main>
  );
}

/** One tap target per player: the whole row opens their page. */
function PlayerRow({ player }: { player: { id: string; name: string; active: boolean } }) {
  const initials = player.name.split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("");
  return (
    <Link href={`/players/${player.id}`} className="flex min-h-[60px] items-center gap-3 py-2" aria-label={`Edit ${player.name}`}>
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${
          player.active ? "border-accent-200 bg-accent-50 text-accent-700" : "border-slate-300 bg-slate-100 text-slate-600"
        }`}
        aria-hidden="true"
      >
        {initials}
      </span>
      <span className={`min-w-0 flex-1 truncate font-semibold ${player.active ? "" : "text-slate-600"}`}>{player.name}</span>
      <span className="shrink-0 text-slate-500" aria-hidden="true">›</span>
    </Link>
  );
}
