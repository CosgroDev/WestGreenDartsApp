import { ActionError } from "@/components/ActionError";
import { getSeasons } from "@/data/seasons";
import { createSeasonAction, setCurrentSeasonAction } from "./actions";

export default async function SeasonsPage({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const actionError = (await searchParams)?.error;
  const seasons = await getSeasons();
  const uniqueSeasons = seasons.filter(
    (s, idx, arr) => arr.findIndex((t) => t.name.toLowerCase() === s.name.toLowerCase()) === idx
  );

  return (
    <main className="flex flex-col gap-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-700">Seasons</p>
        <h1 className="text-2xl font-bold">Manage Seasons</h1>
      </header>
      <ActionError code={actionError} />

      <section className="card">
        <h2 className="text-lg font-semibold mb-3">Add season</h2>
        <form action={createSeasonAction} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-slate-700" htmlFor="name">
              Season name (YY/YY)
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              pattern="^[0-9]{2}/[0-9]{2}$"
              className="input w-full"
              placeholder="25/26"
            />
          </div>
          <label className="flex min-h-[44px] items-center gap-3 text-base text-slate-700">
            <input type="checkbox" name="is_current" className="h-5 w-5 shrink-0" />
            Set as current
          </label>
          <button
            type="submit"
            className="btn-primary w-full"
          >
            Save season
          </button>
        </form>
      </section>

      <section className="card">
        {!uniqueSeasons.length ? (
          <p className="text-sm text-slate-600">No seasons yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {uniqueSeasons.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2"
              >
                <div>
                  <p className="font-semibold">{s.name}</p>
                  {s.is_current && <p className="text-sm text-accent-700">Current</p>}
                </div>
                {!s.is_current && (
                  <form
                    action={async () => {
                      "use server";
                      await setCurrentSeasonAction(s.id);
                    }}
                  >
                    <button
                      type="submit"
                      className="btn-secondary text-sm"
                    >
                      Set current
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
