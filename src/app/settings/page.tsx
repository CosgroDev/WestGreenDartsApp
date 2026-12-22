import { cookies } from "next/headers";
import { THEME_COOKIE, readThemeChoice } from "@/lib/themes";
import { ThemePicker } from "./ThemePicker";
import { ActionError } from "@/components/ActionError";
import Link from "next/link";
import { getSeasons } from "@/data/seasons";
import { setCurrentSeasonAction } from "@/app/seasons/actions";
import { signOutAction } from "@/app/pin/actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SettingsPage({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const actionError = (await searchParams)?.error;
  const theme = readThemeChoice((await cookies()).get(THEME_COOKIE)?.value);
  const seasons = await getSeasons();
  const uniqueSeasons = seasons.filter(
    (s, idx, arr) => arr.findIndex((t) => t.name.toLowerCase() === s.name.toLowerCase()) === idx
  );

  return (
    <main className="flex flex-col gap-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-700">App</p>
        <h1 className="text-2xl font-bold">Settings</h1>
      </header>
      <ActionError code={actionError} />

      <section className="card">
        <h2 className="text-lg font-semibold mb-1">Appearance</h2>
        <p className="text-sm text-slate-600 mb-4">
          Pick a colour scheme for this phone. Nobody else&apos;s changes.
        </p>
        <ThemePicker initial={theme} />
      </section>

      <section className="card">
        <h2 className="text-lg font-semibold mb-1">Active season</h2>
        <p className="text-sm text-slate-600 mb-4">
          The active season filters the dashboard stats and is the default selection across the app.
        </p>

        {!uniqueSeasons.length ? (
          <div>
            <p className="text-sm text-slate-600 mb-3">No seasons found.</p>
            <Link href="/seasons" className="text-sm text-accent-700 font-semibold hover:underline">
              Add a season →
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {uniqueSeasons.map((s) => {
              const setAction = setCurrentSeasonAction.bind(null, s.id);
              return (
                <div
                  key={s.id}
                  className={`flex items-center justify-between rounded-md border px-4 py-3 ${
                    s.is_current
                      ? "border-accent-300 bg-accent-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    {s.is_current && (
                      <p className="text-sm text-accent-700 font-medium">Active</p>
                    )}
                  </div>
                  {s.is_current ? (
                    <span className="rounded-full bg-accent-100 text-accent-800 px-3 py-1 text-xs font-semibold">
                      Active
                    </span>
                  ) : (
                    <form action={setAction}>
                      <button
                        type="submit"
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:border-accent-400 hover:bg-accent-50 hover:text-accent-800"
                      >
                        Set active
                      </button>
                    </form>
                  )}
                </div>
              );
            })}

            <div className="mt-2 pt-2 border-t border-slate-100">
              <Link href="/seasons" className="text-sm text-accent-700 font-semibold hover:underline">
                Manage seasons (add / remove) →
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="text-lg font-semibold mb-1">This device</h2>
        <p className="text-sm text-slate-600 mb-4">
          Locking asks for the team PIN again on this device only. Other devices stay unlocked.
        </p>
        <form action={signOutAction}>
          <button
            type="submit"
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-800"
          >
            Lock this device
          </button>
        </form>
      </section>
    </main>
  );
}
