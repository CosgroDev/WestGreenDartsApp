# West Green Darts — technical architecture

## Overview

- **Frontend and server**: Next.js 15 (App Router) on React 19, deployed to Vercel. Pages are server components; scoring screens, charts and forms are client components. Tailwind for styling, `recharts` for charts.
- **Database**: Supabase-hosted Postgres. The app talks to it only from the server, through PostgREST with the service-role key.
- **Access**: one shared team PIN. No per-user accounts.
- **AI**: match, fixture-night, season and player reviews are generated with the Anthropic API and stored in the database.
- **League table**: standings are read from the league's public site and cached.

## Directory map

| Path | Contents |
| --- | --- |
| `src/app/` | Routes. Each feature folder holds its page, client components and an `actions.ts` of server actions. |
| `src/app/api/` | Route handlers: CSV/JSON exports and the league snapshot/insights endpoints. |
| `src/data/` | Database reads. One module per feature; all go through `supabaseServer()`. |
| `src/lib/` | Pure logic (scoring rules, finish routes, statistics, AI prompt building) plus the session, validation and database helpers. |
| `src/components/` | Shared UI. |
| `supabase/migrations/` | Timestamped SQL migrations. The chain builds the full schema from an empty database. |
| `__tests__/` | Jest unit tests. |
| `scripts/test-database.mjs` | Applies the migrations to an in-memory Postgres (PGlite) and exercises the scoring RPCs. |

## Access and sessions

1. `/pin` posts the PIN to `enterPinAction` (`src/app/pin/actions.ts`). Failed attempts are counted per client in the `pin_attempts` table and locked out after repeated failures.
2. The PIN is checked against `PIN_HASH` (SHA-256 of `PIN_SALT:pin`).
3. On success the server sets `wgd_session`: an httpOnly cookie holding an expiry, a random ID and an HMAC-SHA-256 signature keyed by `SESSION_SECRET` (`src/lib/session.ts`). It lasts 30 days. Changing the secret, the team ID or the PIN hash invalidates every session.
4. `src/middleware.ts` verifies the cookie on every non-public route. Pages redirect to `/pin`; `/api/*` returns 401.
5. `supabaseServer()` verifies the session again before creating a database client, so a server action or route handler cannot reach the database without one.

There is no browser Supabase client and no anon-key access. Row-level security is enabled on every table with all grants revoked from `anon` and `authenticated`; only `service_role` can read or write.

## Data model

Core tables: `teams`, `players`, `seasons`, `fixtures`, `games` (one row per leg; legs of one match share `match_id`), `scoring_events` (one row per visit, for both sides).

A fixture's status is not stored; `src/lib/fixtureResult.ts` works it out and every screen uses it. A fixture is in progress from its first game until all six matches have both legs played, including between games and between legs. A night that ended short of six is settled on what was played 12 hours after its start time or latest leg, and the dashboard then flags it.

Practice and drills: `practice_sessions`/`practice_games`/`practice_events`, `game_121_*`, `checkout_practice_*`, `doubles_practice_*`.

Stored AI output: `games.ai_review`, `fixtures.ai_team_review`, `seasons.ai_summary`, `player_ai_insights`.

Every table carries `team_id`. The app serves one team, set by the `TEAM_ID` environment variable.

## Scoring

Scoring is event-based: each visit is a `scoring_events` row, and state is rebuilt from the rows.

- Writes go through one transactional RPC, `wgd_score_command` (record, undo, new leg), or `wgd_score_command_state`, which also returns the new state. The function locks the parent row, checks the caller's `revision` against the stored one and rejects stale requests, so two devices cannot interleave.
- Each request carries a client-generated request ID. Replaying the same ID is a no-op, which makes retry after a lost response safe.
- `wgd_score_snapshot` returns a consistent view of a game in one call. `src/lib/stableRead.ts` is the fallback when the RPC is absent.
- Double-out rules, bust handling and checkout validation live in `src/lib/scoringUtils.ts` and are mirrored in the RPC.

- The league scoring screen keeps the one unconfirmed visit in local storage (`src/lib/pendingVisit.ts`) and resends it, with the same request ID, if the page reloads before the server answers.

### Live scoreboard

The dashboard shows every match in progress (and, for 15 minutes, its result) as a live scoreboard. There is no browser database client, so spectators poll instead of subscribing: `src/app/dashboard/LiveMatches.tsx` calls `GET /api/live-matches?v=<version>` every 4 seconds while a leg is on and the page is visible (every 20 seconds otherwise, to notice a match starting). The version is built from each shown game's `revision`, which every scoring command bumps, so an unchanged poll costs one small `games` query; visits are read only when something changed (`src/data/liveMatches.ts`). Which games to show and what each board says is pure logic in `src/lib/liveMatch.ts`. A leg left in progress for over 12 hours is shown as unfinished rather than live.

Do not change these RPC signatures without a plan for old and new app instances running side by side during a deploy.

## Colour schemes

`src/lib/themes.ts` is the only place colours are set. The root layout reads the `wgd_theme` cookie and sends the chosen scheme's CSS variables with the page, so there is no flash of the wrong colours. Settings → Appearance (`src/app/settings/ThemePicker.tsx`) previews a scheme and stores it with a server action. The choice belongs to the phone; nothing is saved in the database.

- Tailwind's `slate`, `accent`, `emerald`, `red`, `amber`, `purple` and `blue` shades resolve to those variables. Low shades are surfaces and high shades are text in every scheme.
- `accent` is the scheme's own colour. `emerald` means won, saved or good, and stays green in every scheme. Pick by meaning.
- Solid buttons are `bg-accent-600 text-on-accent`, or a `-fill` colour (such as `bg-red-fill`) with `text-white`.
- `__tests__/themes.test.ts` checks contrast for every scheme. To add one, append it to `THEMES`; it appears in Settings by itself.

## Statistics

Statistics are computed in TypeScript from the season's games and events (`src/data/stats.ts`, `src/data/form.ts`, `src/data/seasonSummary.ts`). The loaded season is cached per season and invalidated whenever a score, undo or deletion changes it. Busts count darts but not points; averages are points over darts across legs, not a mean of leg averages.

Opponent visits are stored in `scoring_events` with `thrower = 'opponent'`, and the statistics use them (`src/lib/opposition.ts`):

- Every player card, the team card and each leg in the game log carry the opponents' three-dart average and the player's average against it. The comparison is like for like: legs scored before opponent visits were stored are left out on both sides, and the figures are null when no leg has them.
- A game is rated hard, even or easy by comparing the opponent's average with the average of every opponent faced that season (`getSeasonOpposition`). The rating needs at least 10 legs of opponent data in the season and a gap of 4 or more; otherwise it is not shown.
- Both throwers are read in the same paged query and split in code, so the opponent figures cost no extra round trips.

## AI reviews

`src/lib/aiCoaching.ts` holds the prompts and the derived numbers fed to the model; `src/lib/playerInsights.ts` holds the season-long derivations. `src/lib/aiReview.ts` owns the API call. Each review is generated once and stored; the season summary and player insight regenerate when new results arrive.

What the model is shown decides how much a review can say, so the payloads are built from every visit rather than from the stat tiles:

- Both throwers' visits are read in throw order (`splitLegEvents` in `src/data/matchSummary.ts`), so each visit carries what the other player had left at the time. Legs scored before opponent visits were stored have none; every opponent block is then null and the prompts tell the model to say nothing about the opponent.
- `deriveMatch` works out how each leg was lost (with finish chances, or never reaching one), what was left, one-dart-finish conversion, the leg record with and against the throw, and the comparison with what the opponent threw (who out-scored whom, who reached a finish first, finishing with the opponent also on a finish).
- The season review adds a squad-wide profile and a night-by-night timeline (`deriveSquadSeason`) and the league table when the league site can be read. The player insight adds the player's logged practice (`practiceContext`).

When changing a payload, change the description of it in the matching system prompt too: the prompt is the only thing that tells the model what a field means.

## Caching

- Pages are dynamic. Season statistics are cached with `unstable_cache` under a per-season tag.
- The league source is cached and refreshed on a schedule around match night (`src/data/liveLeague.ts`, `src/lib/leagueRefresh.ts`).

## Testing

- `npm test` — Jest unit tests for the pure logic and data aggregators.
- `npm run test:database` — migrations and scoring RPCs against a real Postgres engine (PGlite).
- `scripts/verify-performance.mjs` — browser check of the scoring screens against a local adapter, run manually.

## Mobile rules

Most people use the app on a phone. Every page must meet these, and `npm run test:smoke` checks them (`scripts/lib/mobileChecks.mjs`) on a 320px and a 390px phone, with contrast checked in every colour scheme:

- No sideways scrolling. Controls are at least 44px, form text at least 16px (iPhones zoom in on anything smaller) and other text at least 12px.
- Use the shared classes in `globals.css`: `btn-primary`, `btn-secondary`, `btn-danger`, `btn-danger-fill`, `input` and `tap-link`. They carry the sizes.
- The league and practice scorers share `.play-layout` and `ScoreKeypad`, and show every control without scrolling at seven phone sizes. The 121 scorer has its own layout, checked by `scripts/verify-performance.mjs`; sideways or with a keyboard open its controls can be under 44px.
- The app loads no web font, so every phone shows its own. Layouts are checked in the test machine's font and in a wide one.
- Dashboard sections are tabs (`src/components/Tabs.tsx`); the open tab is in the address as `?tab=`. Add a new page to the list in `scripts/smoke.mjs`.
