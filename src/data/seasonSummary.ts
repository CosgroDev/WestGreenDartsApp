import { fixtureOf, type GameRow } from "@/lib/dbRows";
import { allRows } from "@/lib/database";
import { matchKey } from "@/lib/matchKey";
import { MATCHES_PER_FIXTURE, matchInProgress, nightOver } from "@/lib/fixtureResult";
import { supabaseServer } from "@/lib/supabaseServer";

export type SeasonFixtureResult = {
  fixtureId: string;
  opponent: string;
  home: boolean;
  startsAt: string;
  result: "win" | "loss" | "draw";
  matchWins: number;
  matchDraws: number;
  matchLosses: number;
  legsFor: number;
  legsAgainst: number;
};

export type SeasonFixtureAnomaly = {
  fixtureId: string;
  opponent: string;
  startsAt: string;
  matchesFound: number;
};

export type SeasonFixtureInProgress = {
  fixtureId: string;
  opponent: string;
  home: boolean;
  startsAt: string;
};

export type SeasonToDate = {
  seasonId: string;
  /** Completed fixtures act as the summary's fingerprint — it is regenerated
   *  whenever this count changes (i.e. another fixture has finished). */
  completedFixtures: number;
  fixtures: SeasonFixtureResult[];
  fixtureWins: number;
  fixtureDraws: number;
  fixtureLosses: number;
  /** Fixtures being played tonight, including between games. */
  inProgress: SeasonFixtureInProgress[];
  /** Fixtures whose night is over, where every live game is completed but the matchup count isn't
   *  6 — usually a match was deleted (e.g. a scoring correction gone wrong)
   *  and never re-entered. These fixtures look "finished" on the fixtures
   *  page but are silently excluded here and from the AI summary, so they're
   *  surfaced instead of just dropped. */
  anomalies: SeasonFixtureAnomaly[];
};

/**
 * Season-to-date fixture results: every *completed* fixture in the season
 * (all 6 matches in, none still in progress) rolled up to a win/draw/loss and
 * leg count, most recent last. `completedFixtures` is the fingerprint the
 * dashboard uses to decide when the AI season summary needs regenerating.
 */
export async function getSeasonToDate(seasonId: string, sharedGames?: GameRow[]): Promise<SeasonToDate | null> {
  const supabase = sharedGames ? null : await supabaseServer();
  if ((!supabase && !sharedGames) || !seasonId) return null;

  const { data: games, error } = sharedGames ? { data: sharedGames, error: null } : await allRows(() => supabase!
    .from("games")
    .select(
      "id, match_id, fixture_id, west_green_player_id, opponent_player, winner, status, created_at, fixtures!inner(id, opponent, home, starts_at, season_id)"
    )
    .eq("deleted", false)
    .eq("fixtures.season_id", seasonId).order("id", { ascending: true }));
  if (error || !games) return null;

  // Group games -> fixtures -> matches (player + opponent), like the fixture page.
  const byFixture = new Map<string, GameRow[]>();
  games.forEach((g: GameRow) => {
    const list = byFixture.get(g.fixture_id) ?? [];
    list.push(g);
    byFixture.set(g.fixture_id, list);
  });

  const fixtures: SeasonFixtureResult[] = [];
  const anomalies: SeasonFixtureAnomaly[] = [];
  const inProgress: SeasonFixtureInProgress[] = [];
  const now = Date.now();
  for (const list of byFixture.values()) {
    const matches = new Map<string, GameRow[]>();
    list.forEach((g: GameRow) => {
      const key = matchKey(g);
      const arr = matches.get(key) ?? [];
      arr.push(g);
      matches.set(key, arr);
    });

    const f = fixtureOf(list[0]);
    const over = nightOver(f.starts_at, list, now);
    const anyInProgress = [...matches.values()].some((legs) => matchInProgress(legs, over));
    if (!over && (anyInProgress || matches.size < MATCHES_PER_FIXTURE)) {
      inProgress.push({ fixtureId: f.id, opponent: f.opponent, home: f.home, startsAt: f.starts_at });
      continue;
    }
    if (matches.size !== MATCHES_PER_FIXTURE && !anyInProgress) {
      // Every live game is settled but the matchup count is off — a match
      // was likely deleted rather than the night being genuinely unfinished.
      anomalies.push({ fixtureId: f.id, opponent: f.opponent, startsAt: f.starts_at, matchesFound: matches.size });
    }
    // Only count a fixture once it is fully played out.
    if (matches.size < MATCHES_PER_FIXTURE || anyInProgress) continue;

    let matchWins = 0;
    let matchDraws = 0;
    let matchLosses = 0;
    let legsFor = 0;
    let legsAgainst = 0;
    for (const arr of matches.values()) {
      const completed = arr.filter((g: GameRow) => g.status === "completed");
      const westWins = completed.filter((g: GameRow) => g.winner === "west_green").length;
      const oppWins = completed.filter((g: GameRow) => g.winner === "opponent").length;
      legsFor += westWins;
      legsAgainst += oppWins;
      if (westWins > oppWins) matchWins += 1;
      else if (oppWins > westWins) matchLosses += 1;
      else matchDraws += 1;
    }

    fixtures.push({
      fixtureId: f.id,
      opponent: f.opponent,
      home: f.home,
      startsAt: f.starts_at,
      result: matchWins > matchLosses ? "win" : matchLosses > matchWins ? "loss" : "draw",
      matchWins,
      matchDraws,
      matchLosses,
      legsFor,
      legsAgainst
    });
  }

  fixtures.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return {
    seasonId,
    completedFixtures: fixtures.length,
    fixtures,
    fixtureWins: fixtures.filter((f) => f.result === "win").length,
    fixtureDraws: fixtures.filter((f) => f.result === "draw").length,
    fixtureLosses: fixtures.filter((f) => f.result === "loss").length,
    inProgress,
    anomalies
  };
}

// The stored summary is read defensively (separate query) so the dashboard
// still renders if the ai_season_summary columns haven't been migrated yet.
export async function getStoredSeasonSummary(
  seasonId: string
): Promise<{ summary: string | null; at: string | null; fixtures: number | null }> {
  const supabase = await supabaseServer();
  if (!supabase || !seasonId) return { summary: null, at: null, fixtures: null };

  const { data, error } = await supabase
    .from("seasons")
    .select("ai_season_summary, ai_season_summary_at, ai_season_summary_fixtures")
    .eq("id", seasonId)
    .single();
  if (error || !data) return { summary: null, at: null, fixtures: null };

  return {
    summary: data.ai_season_summary ?? null,
    at: data.ai_season_summary_at ?? null,
    fixtures: data.ai_season_summary_fixtures ?? null
  };
}
