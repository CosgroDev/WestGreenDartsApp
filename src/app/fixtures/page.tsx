import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ActionError } from "@/components/ActionError";
export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { getFixtures } from "@/data/fixtures";
import { getSeasons } from "@/data/seasons";
import { getPlayerForm, suggestTeam } from "@/data/form";
import { FormPills } from "@/components/FormPills";
import { deleteFixtureAction } from "./actions";
import { CreateFixtureForm } from "./CreateFixtureForm";
import { SeasonFilter } from "./SeasonFilter";

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(date));
}

export default async function FixturesPage({
  searchParams: paramsPromise
}: {
  searchParams?: Promise<{ season?: string; error?: string }>;
}) {
  const searchParams = await paramsPromise;
  const actionError = searchParams?.error;
  const seasons = await getSeasons();
  // dedupe by name but keep id; pick first occurrence
  const uniqueSeasons = seasons.filter(
    (s, idx, arr) => arr.findIndex((t) => t.name === s.name) === idx
  );
  const uniqueSeasonNames = uniqueSeasons.map((s) => s.name);
  const defaultSeasonId =
    uniqueSeasons.find((s) => s.is_current)?.id ?? uniqueSeasons[0]?.id ?? "";
  const activeSeasonName = uniqueSeasons.find((s) => s.is_current)?.name ?? uniqueSeasons[0]?.name ?? "";

  // "all" means the user explicitly chose no filter; otherwise fall back to the active season
  const seasonFilterName =
    searchParams?.season === "all"
      ? undefined
      : (searchParams?.season || activeSeasonName || undefined);

  const defaultSeasonName = searchParams?.season || activeSeasonName || "all";

  const selectedSeasonId = seasonFilterName ? uniqueSeasons.find(s => s.name === seasonFilterName)?.id : undefined;
  const fixtures = seasonFilterName && !selectedSeasonId ? [] : await getFixtures(selectedSeasonId);
  // derive record from the filtered fixtures (fixtures can draw, individual legs cannot)
  const completedGames = fixtures.flatMap((f) => f.games || []).filter((g) => g.status === "completed");
  const legWins = completedGames.filter((g) => g.winner === "west_green").length;
  const legLosses = completedGames.filter((g) => g.winner === "opponent").length;
  const legsFor = legWins;
  const legsAgainst = legLosses;
  const fixtureWins = fixtures.filter((f) => f.status === "win").length;
  const fixtureLosses = fixtures.filter((f) => f.status === "loss").length;
  const fixtureDraws = fixtures.filter((f) => f.status === "draw").length;

  // Next upcoming fixture (future-dated)
  const now = new Date();
  const upcoming = fixtures
    .filter((f) => new Date(f.starts_at) > now)
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())[0];

  // Split into active (no final result yet) and completed.
  // Upcoming list leads with the next game: future fixtures soonest-first,
  // then any older in-progress ones. Completed shows most recent first.
  const time = (f: (typeof fixtures)[number]) => new Date(f.starts_at).getTime();
  const activeFixtures = fixtures
    .filter((f) => f.status === "in_progress" || f.status === "scheduled")
    .sort((a, b) => {
      const aFuture = time(a) >= now.getTime();
      const bFuture = time(b) >= now.getTime();
      if (aFuture !== bFuture) return aFuture ? -1 : 1;
      return aFuture ? time(a) - time(b) : time(b) - time(a);
    });
  const completedFixtures = fixtures
    .filter((f) => f.status === "win" || f.status === "loss" || f.status === "draw")
    .sort((a, b) => time(b) - time(a));

  // Fixtures with games added but not yet finished — these are the matches
  // currently being played, surfaced prominently at the top of the page.
  const inProgressFixtures = fixtures
    .filter((f) => f.status === "in_progress")
    .sort((a, b) => time(b) - time(a));

  // Suggested team for the next fixture, from recent form
  const suggestion = upcoming ? suggestTeam(await getPlayerForm(selectedSeasonId)) : null;

  const renderFixture = (fixture: (typeof fixtures)[number]) => (
    <div key={fixture.id} className="card hover:border-accent-200 transition py-3">
      <div className="flex justify-between items-start gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">{fixture.season}</span>
            <span className="rounded-full bg-accent-50 text-accent-700 px-2 py-0.5 text-xs">
              {fixture.home ? "Home" : "Away"}
            </span>
            {fixture.status && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                  fixture.status === "win"
                    ? "bg-emerald-50 text-emerald-700"
                    : fixture.status === "loss"
                    ? "bg-red-50 text-red-700"
                    : fixture.status === "draw"
                    ? "bg-amber-50 text-amber-700"
                    : fixture.status === "in_progress"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {fixture.status === "in_progress" && (
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-600" />
                  </span>
                )}
                {fixture.status === "win"
                  ? "Win"
                  : fixture.status === "loss"
                  ? "Loss"
                  : fixture.status === "draw"
                  ? "Draw"
                  : fixture.status === "in_progress"
                  ? "In progress"
                  : "Upcoming"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold">
              {fixture.home ? "Home vs" : "Away @"} {fixture.opponent}
            </h2>
            <span className="text-sm text-slate-600">{formatDate(fixture.starts_at)}</span>
          </div>
          {fixture.venue && <p className="text-sm text-slate-600">{fixture.venue}</p>}
          {fixture.notes && <p className="text-xs text-slate-500 line-clamp-2">{fixture.notes}</p>}
        </div>
        <div className="flex items-start gap-2">
          <Link
            href={`/fixtures/${fixture.id}`}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-accent-200 bg-accent-50 text-accent-700 hover:bg-accent-100"
            title="Open fixture"
            aria-label="Open fixture"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </Link>
          {fixture.games_count === 0 && (
            <form action={deleteFixtureAction}>
              <input type="hidden" name="fixtureId" value={fixture.id} />
              <ConfirmSubmit
                label="Delete fixture"
                title={`Delete the fixture against ${fixture.opponent}?`}
                detail="This cannot be undone."
                confirmLabel="Delete fixture"
                className="rounded-full border border-slate-300 w-11 h-11 flex items-center justify-center text-slate-500 hover:border-red-200 hover:text-red-600"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <main className="flex flex-col gap-4">
      <header className="card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-700">Match calendar</p>
            <h1 className="text-2xl font-bold">Fixtures</h1>
            <p className="mt-1 text-sm text-slate-500">{fixtures.length} fixture{fixtures.length === 1 ? "" : "s"}</p>
          </div>
          <Link href="/seasons" className="chip border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100">
            Manage seasons
          </Link>
        </div>
        <div className="mt-3">
          <SeasonFilter seasonNames={uniqueSeasonNames} selected={defaultSeasonName} />
        </div>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <p className="text-xs text-emerald-700 uppercase tracking-wide">Fixture wins</p>
            <p className="text-lg font-semibold text-emerald-900">{fixtureWins}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-xs text-amber-700 uppercase tracking-wide">Fixture draws</p>
            <p className="text-lg font-semibold text-amber-900">{fixtureDraws}</p>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
            <p className="text-xs text-red-700 uppercase tracking-wide">Fixture losses</p>
            <p className="text-lg font-semibold text-red-900">{fixtureLosses}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-xs text-slate-600 uppercase tracking-wide">+/− Legs</p>
            <p
              className={`text-lg font-semibold ${
                legsFor - legsAgainst > 0
                  ? "text-emerald-800"
                  : legsFor - legsAgainst < 0
                  ? "text-red-800"
                  : "text-slate-900"
              }`}
            >
              {legsFor - legsAgainst > 0 ? "+" : ""}
              {legsFor - legsAgainst}
            </p>
            <p className="text-xs text-slate-500">
              {legsFor} for / {legsAgainst} against
            </p>
          </div>
        </div>
      </header>
      <ActionError code={actionError} />

      {inProgressFixtures.length > 0 && (
        <section className="card !border-amber-300" style={{ boxShadow: "0 0 24px rgb(var(--c-amber-500) / 0.18)" }}>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-600" />
            </span>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
              {inProgressFixtures.length === 1 ? "Game in progress" : "Games in progress"}
            </p>
          </div>
          <div className="mt-3 flex flex-col gap-3">
            {inProgressFixtures.map((f) => (
              <div key={f.id} className="flex justify-between items-center gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <h2 className="text-lg font-bold truncate">
                    {f.home ? "Home vs" : "Away @"} {f.opponent}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {f.games_count} game{f.games_count === 1 ? "" : "s"} added · {formatDate(f.starts_at)}
                  </p>
                </div>
                <Link href={`/fixtures/${f.id}`} className="btn-primary text-sm shrink-0">
                  Open
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {upcoming && (
        <section className="card !border-accent-200" style={{ boxShadow: "0 0 24px rgb(var(--c-accent-700) / 0.12)" }}>
          <div className="flex justify-between items-start gap-3">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-700">
                Next match ·{" "}
                {(() => {
                  const days = Math.ceil((new Date(upcoming.starts_at).getTime() - now.getTime()) / 86400000);
                  return days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
                })()}
              </p>
              <h2 className="text-lg font-bold">
                {upcoming.home ? "Home vs" : "Away @"} {upcoming.opponent}
              </h2>
              <p className="text-sm text-slate-600">{formatDate(upcoming.starts_at)}</p>
              {upcoming.venue && <p className="text-sm text-slate-500">{upcoming.venue}</p>}
            </div>
            <Link href={`/fixtures/${upcoming.id}`} className="btn-primary text-sm">
              Open
            </Link>
          </div>
        </section>
      )}

      {upcoming && suggestion && (suggestion.picks.length > 0 || suggestion.openSpots < suggestion.teamSize) && (
        <section className="card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Suggested team</h2>
              <p className="text-xs text-slate-500">
                vs {upcoming.opponent} · win your last match, or draw it without it being your second draw on the bounce, and you keep your spot. Two draws in a row loses it, and the count starts again once you play back in.
                Half tags show where a player&apos;s record is strongest (games 1–3 vs 4–6).
              </p>
            </div>
            <span className="chip border border-slate-200 bg-slate-50 text-slate-500">Just a suggestion</span>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {suggestion.picks.map((p) => (
              <div
                key={p.player_id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 px-4 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-emerald-700" aria-hidden="true">✓</span>
                  <span className="truncate font-semibold">{p.name}</span>
                  <span className="hidden sm:inline text-xs text-slate-500">{p.reason}</span>
                </div>
                <div className="flex items-center gap-2">
                  {p.halfPreference && (
                    <span
                      className={`chip ${
                        p.halfPreference.half === 1
                          ? "border border-blue-200 bg-blue-50 text-blue-700"
                          : "border border-purple-200 bg-purple-50 text-purple-700"
                      }`}
                      title={p.halfPreference.note}
                    >
                      {p.halfPreference.half === 1 ? "1st half" : "2nd half"}
                    </span>
                  )}
                  <FormPills form={p.form} max={2} />
                </div>
              </div>
            ))}
            {Array.from({ length: suggestion.openSpots }).map((_, i) => (
              <div
                key={`open-${i}`}
                className="flex items-center gap-2 rounded-2xl border border-dashed border-amber-300 bg-amber-50/30 px-4 py-2.5"
              >
                <span className="text-amber-700" aria-hidden="true">★</span>
                <span className="font-semibold text-amber-700">Spot up for grabs</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <details className="card">
        <summary className="text-lg font-semibold cursor-pointer select-none flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent-50 text-lg font-bold text-accent-700">
            +
          </span>
          <span>Add fixture</span>
          <span className="ml-auto text-xs font-normal text-slate-500">tap to expand</span>
        </summary>
        <div className="mt-3">
          <CreateFixtureForm seasons={uniqueSeasons} defaultSeasonId={defaultSeasonId} />
        </div>
      </details>

      <details open className="card">
        <summary className="cursor-pointer select-none flex items-center gap-2">
          <span className="text-lg font-semibold">Upcoming &amp; in progress</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
            {activeFixtures.length}
          </span>
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {activeFixtures.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming fixtures.</p>
          ) : (
            activeFixtures.map(renderFixture)
          )}
        </div>
      </details>

      {completedFixtures.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer select-none flex items-center gap-2">
            <span className="text-lg font-semibold">Completed</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              {completedFixtures.length}
            </span>
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            {completedFixtures.map(renderFixture)}
          </div>
        </details>
      )}
    </main>
  );
}
