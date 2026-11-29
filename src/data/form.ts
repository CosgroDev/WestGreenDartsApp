import { type GameRow, type PlayerRow } from "@/lib/dbRows";
import { allRows } from "@/lib/database";
import { matchKey } from "@/lib/matchKey";
import { supabaseServer } from "@/lib/supabaseServer";

export type MatchResult = {
  result: "W" | "D" | "L";
  date: string;
  opponent: string;
  fixture_id: string;
  /** Position in the fixture: games 1-3 are the first half, 4-6 the second. */
  half: 1 | 2;
};

export type PlayerForm = {
  player_id: string;
  name: string;
  /** Completed matches, most recent first. */
  matches: MatchResult[];
};

/**
 * Recent match form per active player. A "match" is the best-of-2 group of
 * game (leg) records for one player vs one opponent within a fixture —
 * the same grouping the fixture detail page uses.
 */
export async function getPlayerForm(seasonId?: string, shared?: { players: PlayerRow[]; games: GameRow[] }): Promise<PlayerForm[]> {
  const supabase = shared ? null : await supabaseServer();
  if (!supabase && !shared) return [];

  const { data: activePlayers, error: playersErr } = shared ? { data: shared.players.filter(p => p.active === true), error: null } : await allRows(() => supabase!
    .from("players")
    .select("id, name")
    .eq("active", true).order("id", { ascending: true }));
  if (playersErr || !activePlayers || !activePlayers.length) return [];

  const activeIds = new Set(activePlayers.map((p: PlayerRow) => p.id));
  const { data: games, error: gamesErr } = shared ? {
    data: shared.games.filter(g => activeIds.has(g.west_green_player_id ?? "")), error: null
  } : await allRows(() => {
    let query = supabase!.from("games")
      .select("id, match_id, fixture_id, west_green_player_id, opponent_player, winner, status, created_at, completed_at, fixtures!inner(season_id)")
      .eq("deleted", false).in("west_green_player_id", Array.from(activeIds))
      .order("created_at", { ascending: true }).order("id", { ascending: true });
    if (seasonId) query = query.eq("fixtures.season_id", seasonId);
    return query;
  });
  if (gamesErr || !games) return [];

  type Group = {
    player_id: string;
    fixture_id: string;
    opponent: string;
    westWins: number;
    oppWins: number;
    drawFlag: boolean;
    firstDate: string;
    lastDate: string;
    completed: number; inProgress: boolean;
  };
  const groups = new Map<string, Group>();
  games.forEach((g: GameRow) => {
    if (!g.west_green_player_id) return;
    const key = matchKey(g);
    const entry =
      groups.get(key) ||
      ({
        player_id: g.west_green_player_id,
        fixture_id: g.fixture_id,
        opponent: g.opponent_player || "Opponent",
        westWins: 0,
        oppWins: 0,
        drawFlag: false,
        firstDate: g.created_at,
        lastDate: g.created_at,
        completed: 0, inProgress: false
      } as Group);
    if (g.status !== "completed") { entry.inProgress = true; groups.set(key, entry); return; }
    entry.completed++;
    if (g.winner === "west_green") entry.westWins += 1;
    else if (g.winner === "opponent") entry.oppWins += 1;
    // a single completed record with no winner is the legacy draw representation
    else entry.drawFlag = true;
    if (g.created_at < entry.firstDate) entry.firstDate = g.created_at;
    const date = g.completed_at || g.created_at;
    if (date > entry.lastDate) entry.lastDate = date;
    groups.set(key, entry);
  });

  // Order matches within each fixture to derive halves: games 1-3 vs 4-6
  const byFixture = new Map<string, Group[]>();
  groups.forEach((m) => {
    const list = byFixture.get(m.fixture_id) || [];
    list.push(m);
    byFixture.set(m.fixture_id, list);
  });
  const halfByGroup = new Map<Group, 1 | 2>();
  byFixture.forEach((list) => {
    list
      .sort((a, b) => a.firstDate.localeCompare(b.firstDate))
      .forEach((m, idx) => halfByGroup.set(m, idx < 3 ? 1 : 2));
  });

  const perPlayer = new Map<string, MatchResult[]>();
  groups.forEach((m) => {
    if (m.inProgress || (m.completed < 2 && !m.drawFlag)) return;
    const result: "W" | "D" | "L" =
      m.drawFlag || m.westWins === m.oppWins ? "D" : m.westWins > m.oppWins ? "W" : "L";
    const list = perPlayer.get(m.player_id) || [];
    list.push({
      result,
      date: m.lastDate,
      opponent: m.opponent,
      fixture_id: m.fixture_id,
      half: halfByGroup.get(m) ?? 1
    });
    perPlayer.set(m.player_id, list);
  });

  return activePlayers
    .map((p: PlayerRow) => ({
      player_id: p.id,
      name: p.name,
      matches: (perPlayer.get(p.id) || []).sort((a, b) => b.date.localeCompare(a.date))
    }))
    .filter((p) => p.matches.length > 0);
}

export type HalfPreference = {
  half: 1 | 2;
  note: string;
} | null;

export type TeamSuggestion = {
  /** Players who qualify automatically, with the rule they satisfied. */
  picks: {
    player_id: string;
    name: string;
    reason: string;
    form: ("W" | "D" | "L")[];
    /** Which half of the fixture suits them, when they've played in both. */
    halfPreference: HalfPreference;
  }[];
  openSpots: number;
  teamSize: number;
};

/**
 * Where does a player perform best — games 1-3 (early) or 4-6 (late)?
 * Needs results in both halves; ties mean no preference.
 */
export function halfPreference(matches: MatchResult[]): HalfPreference {
  const recordFor = (half: 1 | 2) => {
    const inHalf = matches.filter((m) => m.half === half);
    const wins = inHalf.filter((m) => m.result === "W").length;
    return { played: inHalf.length, wins, rate: inHalf.length ? wins / inHalf.length : 0 };
  };
  const first = recordFor(1);
  const second = recordFor(2);
  if (!first.played || !second.played || first.rate === second.rate) return null;
  const better = first.rate > second.rate ? 1 : 2;
  const rec = better === 1 ? first : second;
  return {
    half: better as 1 | 2,
    note: `wins ${rec.wins}/${rec.played} ${better === 1 ? "early" : "late"}`
  };
}

/**
 * How many draws in a row a player is on *towards the limit*, counted up to
 * and including their latest match. Two draws on the bounce costs the spot,
 * and the player then has to win it back in the play-off games, so that
 * second draw also restarts the count: the next match they play is draw 1
 * again. Wins and losses reset it too. `matches` is most recent first.
 */
export function drawStreak(matches: MatchResult[]): number {
  let streak = 0;
  for (let i = matches.length - 1; i >= 0; i--) {
    if (matches[i].result !== "D") streak = 0;
    else streak = streak === 1 ? 2 : 1;
  }
  return streak;
}

/**
 * Suggested team for the next fixture:
 * - won their last match -> in
 * - drew their last match, and it's the first of a fresh run of draws -> in
 * Two draws on the bounce loses the spot. Losing it restarts the draw count,
 * so a player who wins their way back in and draws again keeps their spot.
 * Anything else leaves the spot up for grabs. A loss before the drawn
 * game doesn't matter: a single draw still holds your spot.
 */
export function suggestTeam(form: PlayerForm[], teamSize = 6): TeamSuggestion {
  const qualified = form
    .map((p) => {
      const lastTwo = p.matches.slice(0, 2).map((m) => m.result);
      const last = lastTwo[0];
      const previous = lastTwo[1];

      let reason: string | null = null;
      if (last === "W") reason = "Won last match";
      else if (last === "D" && drawStreak(p.matches) === 1)
        reason = previous === "D" ? "Drew last match (draw count restarted)" : "Drew last match";
      if (!reason) return null;

      const wins = lastTwo.filter((r) => r === "W").length;
      return {
        player_id: p.player_id,
        name: p.name,
        reason,
        form: p.matches.slice(0, 5).map((m) => m.result),
        halfPreference: halfPreference(p.matches),
        wins,
        lastDate: p.matches[0]?.date ?? ""
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .sort((a, b) => b.wins - a.wins || b.lastDate.localeCompare(a.lastDate));

  const picks = qualified
    .slice(0, teamSize)
    .map(({ player_id, name, reason, form, halfPreference }) => ({
      player_id,
      name,
      reason,
      form,
      halfPreference
    }));
  return { picks, openSpots: Math.max(0, teamSize - picks.length), teamSize };
}
