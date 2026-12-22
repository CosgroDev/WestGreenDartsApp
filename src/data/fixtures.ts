import { type FixtureRow, type GameStatusRow, type SeasonRef } from "@/lib/dbRows";
import { allRows } from "@/lib/database";
import { fixtureResult, matchInProgress, nightOver, type FixtureResult } from "@/lib/fixtureResult";
import { matchKey } from "@/lib/matchKey";
import { supabaseServer } from "@/lib/supabaseServer";

export type Fixture = {
  id: string;
  season: string;
  starts_at: string;
  opponent: string;
  venue: string | null;
  notes: string | null;
  home: boolean;
  games_count: number;
  status?: FixtureResult;
  games?: { winner: string | null; status: string; deleted?: boolean | null }[];
};

export type FixtureDetail = {
  id: string;
  season: string;
  seasonId: string | null;
  starts_at: string;
  opponent: string;
  venue: string | null;
  notes: string | null;
  home: boolean;
  aiTeamReview: string | null;
  aiTeamReviewAt: string | null;
};

function statusOf(startsAt: string, games: GameStatusRow[]): FixtureResult {
  const over = nightOver(startsAt, games, Date.now());
  const matches = new Map<string, GameStatusRow[]>();
  for (const game of games) {
    const key = matchKey(game);
    matches.set(key, [...(matches.get(key) ?? []), game]);
  }
  return fixtureResult([...matches.values()].map((legs) => ({
    inProgress: matchInProgress(legs, over),
    westWins: legs.filter((g) => g.status === "completed" && g.winner === "west_green").length,
    oppWins: legs.filter((g) => g.status === "completed" && g.winner === "opponent").length
  })), over);
}

export async function getFixtures(seasonId?: string, includeGames = true): Promise<Fixture[]> {
  const supabase = await supabaseServer();
  if (!supabase) return [];

  const { data, error } = await allRows(() => {
    let query = supabase
    .from("fixtures")
    .select(
      `id, starts_at, opponent, venue, notes, home,
       seasons(name)
       ${includeGames ? ", games:games(status,winner,deleted,match_id,west_green_player_id,opponent_player,created_at)" : ""}`
    )
    .order("starts_at", { ascending: true }).order("id", { ascending: true });
    if (seasonId) query = query.eq("season_id", seasonId);
    return query;
  });

  if (error || !data) return [];

  return data.map((f: FixtureRow) => {
    const seasonName = Array.isArray(f.seasons) ? f.seasons[0]?.name ?? "" : f.seasons?.name ?? "";
    const activeGames = (f.games || []).filter((g: GameStatusRow) => g.deleted === false || g.deleted == null);
    return {
      id: f.id,
      season: seasonName,
      starts_at: f.starts_at,
      opponent: f.opponent,
      venue: f.venue,
      notes: f.notes,
      home: f.home,
      games_count: activeGames.length,
      games: activeGames,
      status: includeGames ? statusOf(f.starts_at, activeGames) : undefined
    };
  });
}

export async function getFixtureById(id: string): Promise<FixtureDetail | null> {
  const supabase = await supabaseServer();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("fixtures")
    .select("id, starts_at, opponent, venue, notes, home, season_id, ai_team_review, ai_team_review_at, seasons(name)")
    .eq("id", id)
    .single();

  if (error || !data) return null;

  const seasonName = Array.isArray(data.seasons)
    ? data.seasons[0]?.name ?? ""
    : (data.seasons as SeasonRef | null)?.name ?? "";

  return {
    id: data.id,
    season: seasonName,
    seasonId: data.season_id ?? null,
    starts_at: data.starts_at,
    opponent: data.opponent,
    venue: data.venue,
    notes: data.notes,
    home: data.home,
    aiTeamReview: data.ai_team_review ?? null,
    aiTeamReviewAt: data.ai_team_review_at ?? null
  };
}

export async function getTeamRecord(seasonIds?: string[]): Promise<{
  legWins: number;
  legLosses: number;
  legDraws: number;
  legsFor: number;
  legsAgainst: number;
}> {
  const supabase = await supabaseServer();
  if (!supabase)
    return { legWins: 0, legLosses: 0, legDraws: 0, legsFor: 0, legsAgainst: 0 };

  // Fetch games joined to fixtures to filter by season ids
  let gameQuery = supabase
    .from("games")
    .select("winner, status, fixtures!inner(season_id)")
    .eq("deleted", false)
    .eq("status", "completed");

  if (seasonIds && seasonIds.length) {
    gameQuery = gameQuery.in("fixtures.season_id", seasonIds);
  }

  const { data, error } = await gameQuery;

  if (error || !data)
    return { legWins: 0, legLosses: 0, legDraws: 0, legsFor: 0, legsAgainst: 0 };

  const legWins = data.filter((g) => g.winner === "west_green").length;
  const legLosses = data.filter((g) => g.winner === "opponent").length;
  const legDraws = data.filter((g) => g.winner === null).length;
  const legsFor = legWins + legDraws;
  const legsAgainst = legLosses + legDraws;
  return { legWins, legLosses, legDraws, legsFor, legsAgainst };
}
