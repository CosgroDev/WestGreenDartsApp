import { must, teamDb } from "@/lib/actionResult";
import { embedded, type Embedded, type Side } from "@/lib/dbRows";
import {
  buildLiveMatch, FINISHED_VISIBLE_MS, liveVersion, pickLiveGames,
  type LiveEvent, type LiveGameHead, type LiveMatchesPayload
} from "@/lib/liveMatch";

type GameDetail = {
  id: string;
  fixture_id: string;
  opponent_player: string;
  west_green_starts: boolean;
  created_at: string;
  players: Embedded<{ name: string }>;
  fixtures: Embedded<{ opponent: string; home: boolean }>;
};

/**
 * The matches for the dashboard's live scoreboard. A poll that already holds
 * the current version costs one small query; the visits are read only when a
 * shown game changed.
 */
export async function getLiveMatches(knownVersion?: string): Promise<LiveMatchesPayload> {
  const { db, teamId } = await teamDb();
  const now = Date.now();
  const cutoff = new Date(now - FINISHED_VISIBLE_MS).toISOString();

  const heads = must(await db.from("games")
    .select("id, match_id, status, winner, revision, created_at, completed_at")
    .eq("team_id", teamId).eq("deleted", false)
    .or(`status.eq.in_progress,completed_at.gte."${cutoff}"`), "Live match lookup") as (LiveGameHead & { winner: Side | null })[];
  const shown = pickLiveGames(heads ?? [], now);
  const version = liveVersion(shown);
  if (knownVersion !== undefined && knownVersion === version) return { version, matches: null };
  if (!shown.length) return { version, matches: [] };

  const ids = shown.map((g) => g.id);
  const matchIds = shown.flatMap((g) => g.match_id ? [g.match_id] : []);
  const [details, events, legs] = await Promise.all([
    db.from("games")
      .select("id, fixture_id, opponent_player, west_green_starts, created_at, players:west_green_player_id(name), fixtures(opponent, home)")
      .in("id", ids),
    db.from("scoring_events")
      .select("game_id, thrower, score, darts, remaining_after, is_bust, throw_index")
      .in("game_id", ids).eq("is_deleted", false)
      .order("throw_index", { ascending: true }).order("id", { ascending: true }),
    matchIds.length
      ? db.from("games").select("match_id, winner")
        .in("match_id", matchIds).eq("deleted", false).eq("status", "completed")
      : Promise.resolve({ data: [], error: null })
  ]);
  const detailRows = (must(details, "Live match details") ?? []) as unknown as GameDetail[];
  const eventRows = (must(events, "Live match visits") ?? []) as (LiveEvent & { game_id: string })[];
  const legRows = (must(legs, "Live match legs") ?? []) as { match_id: string; winner: Side | null }[];

  const matches = shown.flatMap((head) => {
    const game = detailRows.find((d) => d.id === head.id);
    if (!game) return [];
    const fixture = embedded(game.fixtures);
    const completedWinners = head.match_id
      ? legRows.filter((l) => l.match_id === head.match_id).map((l) => l.winner)
      : head.status === "completed" ? [head.winner] : [];
    return [buildLiveMatch({
      gameId: game.id,
      fixtureId: game.fixture_id,
      home: Boolean(fixture?.home),
      fixtureOpponent: fixture?.opponent ?? "",
      status: head.status,
      westName: embedded(game.players)?.name ?? "West Green",
      opponentName: game.opponent_player || "Opponent",
      westStarts: game.west_green_starts,
      startedAt: game.created_at,
      now,
      events: eventRows.filter((e) => e.game_id === head.id),
      completedWinners
    })];
  });
  return { version, matches };
}
