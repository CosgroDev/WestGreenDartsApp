// End-to-end smoke test of the production build against the local stack:
// access control, PIN lockout, sign-in, scoring a leg, undo, the dashboard and
// locking the device. Run `npm run build` first with
// NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3101, then `npm run test:smoke`.
import { createDatabase, startStack, watchPage, hashPin } from './lib/localStack.mjs';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');

const db = await createDatabase();
const team = randomUUID(), player = randomUUID(), season = randomUUID(), fixture = randomUUID(), game = randomUUID(), match = randomUUID();
await db.query('insert into teams(id,name) values($1,$2)', [team, 'Smoke team']);
await db.query('insert into players(id,team_id,name) values($1,$2,$3)', [player, team, 'Smoke Player']);
await db.query('insert into seasons(id,team_id,name,is_current) values($1,$2,$3,true)', [season, team, '26/27']);
await db.query('insert into fixtures(id,team_id,season_id,starts_at,home,opponent) values($1,$2,$3,$4,true,$5)', [fixture, team, season, '2026-09-28T20:00:00Z', 'Smoke Visitors']);
await db.query('insert into games(id,team_id,fixture_id,match_id,west_green_player_id,opponent_player,west_green_starts) values($1,$2,$3,$4,$5,$6,true)', [game, team, fixture, match, player, 'Visitor One']);

const spare = randomUUID();
await db.query('insert into fixtures(id,team_id,season_id,starts_at,home,opponent) values($1,$2,$3,$4,true,$5)', [spare, team, season, '2027-03-01T20:00:00Z', 'Spare Visitors']);

mkdirSync('smoke-verification', { recursive: true });
const stack = await startStack({ db, team, pinHash: hashPin('4826') });
const url = path => stack.baseUrl + path;
const until = async (what, check, timeout = 15000) => {
  const end = Date.now() + timeout;
  for (;;) {
    if (await check()) return;
    if (Date.now() > end) throw new Error('Timed out waiting for: ' + what);
    await new Promise(r => setTimeout(r, 100));
  }
};
const one = async (sql, params) => (await db.query(sql, params)).rows[0];
let browser, page;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  page = await context.newPage();
  const errors = watchPage(page);
  const key = digit => page.locator('.keypad-key').filter({ hasText: new RegExp('^' + digit + '$') });
  const type = async value => { for (const digit of String(value)) await key(digit).click(); };

  // 1. Nothing is reachable without a session.
  const api = await context.request.get(url('/api/exports/events'), { maxRedirects: 0 });
  assert.equal(api.status(), 401);
  const response = await page.goto(url('/dashboard'));
  assert.ok(page.url().includes('/pin'), 'Dashboard is not gated: ' + page.url());
  for (const header of ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy']) {
    assert.ok(response.headers()[header], 'Missing security header ' + header);
  }
  console.log('SMOKE_GATE_PASS: pages redirect to the PIN, the API answers 401, security headers are set');

  // 2. Wrong PINs lock the client out; the right PIN is refused while locked.
  const unlock = page.getByRole('button', { name: 'Unlock', exact: true });
  const alert = page.locator('p[role=alert]');
  for (let attempt = 1; attempt <= 5; attempt++) {
    await type('0000'); await unlock.click();
    await until('failed attempt ' + attempt, async () => (await one('select coalesce(max(failures),0)::int n from pin_attempts')).n === attempt);
    await until('keypad to unlock', async () => !(await key(1).isDisabled()));
  }
  await until('lockout message', async () => /Too many attempts/.test(await alert.textContent()));
  await type('4826'); await unlock.click();
  await until('refusal while locked', async () => /Too many attempts/.test(await alert.textContent()) && !(await key(1).isDisabled()));
  assert.ok(page.url().includes('/pin'), 'A locked-out client signed in');
  console.log('SMOKE_LOCKOUT_PASS: five wrong PINs lock the client, and the correct PIN is refused while locked');

  // 3. Once the lock expires the correct PIN signs in.
  await db.query("update pin_attempts set locked_until = now() - interval '1 second'");
  await type('4826'); await unlock.click();
  await page.waitForURL('**/dashboard');
  assert.equal((await one('select count(*)::int n from pin_attempts')).n, 0, 'Successful sign-in clears the attempt record');
  await page.getByRole('link', { name: 'Score this match', exact: true }).waitFor();
  console.log('SMOKE_SIGN_IN_PASS');

  // 4. Score a full leg: 180, 180, 141 against two opponent visits.
  await page.goto(url(`/scoring?game=${game}&fixture=${fixture}&home=1`));
  const enter = page.getByRole('button', { name: 'Enter score', exact: true });
  const revision = async id => (await one('select revision from games where id=$1', [id])).revision;
  const visit = async (score, expected) => {
    await until('keypad ready', async () => await enter.isVisible() && !(await enter.isDisabled()));
    await type(score); await enter.click();
    if (expected !== undefined) await until('revision ' + expected, async () => Number(await revision(game)) === expected);
  };
  await visit(180, 1); await visit(100, 2); await visit(180, 3); await visit(100, 4);
  await visit(141);
  await page.getByRole('button', { name: '3 darts', exact: true }).click();
  await until('leg one to complete', async () => (await one('select status from games where id=$1', [game])).status === 'completed');
  const first = await one('select winner, darts_thrown from games where id=$1', [game]);
  assert.equal(first.winner, 'west_green');
  await until('leg two to open', async () => (await one("select count(*)::int n from games where match_id=$1 and status='in_progress' and not deleted", [match])).n === 1);
  const legTwo = (await one("select id from games where match_id=$1 and status='in_progress' and not deleted", [match])).id;
  await page.waitForURL('**game=' + legTwo + '**');
  console.log('SMOKE_LEG_PASS: nine-dart leg recorded, winner stored, leg two opened');

  // 5. Undo removes the visit it was asked to remove.
  const live = async () => (await one('select count(*)::int n from scoring_events where game_id=$1 and not is_deleted', [legTwo])).n;
  await until('keypad ready', async () => await enter.isVisible() && !(await enter.isDisabled()));
  await type(60); await enter.click();
  await until('leg two visit', async () => await live() === 1);
  await until('keypad ready', async () => !(await enter.isDisabled()));
  await page.getByRole('button', { name: /Undo last score/ }).click();
  await until('undo', async () => await live() === 0);
  console.log('SMOKE_UNDO_PASS');

  // 5b. A visit that was sent but never confirmed is resent after a reload,
  //     and resending one that did save does not record it twice.
  const pending = { gameId: legTwo, score: 45, side: 'opponent', darts: 3, revision: Number(await revision(legTwo)), requestId: randomUUID(), at: Date.now() };
  await page.evaluate(v => localStorage.setItem('wgd_pending_visit', JSON.stringify(v)), pending);
  await page.reload();
  await page.getByText('The 45 entered before the page reloaded has been saved.').waitFor();
  assert.equal(await live(), 1);
  assert.equal((await one('select score from scoring_events where game_id=$1 and not is_deleted', [legTwo])).score, 45);
  assert.equal(await page.evaluate(() => localStorage.getItem('wgd_pending_visit')), null);
  await page.evaluate(v => localStorage.setItem('wgd_pending_visit', JSON.stringify(v)), { ...pending, at: Date.now() });
  await page.reload();
  await until('replay to settle', async () => await page.evaluate(() => localStorage.getItem('wgd_pending_visit')) === null);
  await until('keypad ready', async () => await enter.isVisible() && !(await enter.isDisabled()));
  assert.equal(await live(), 1, 'A replayed visit was recorded twice');
  console.log('SMOKE_RELOAD_RECOVERY_PASS: an unconfirmed visit is resent once after a reload');

  // 5c. A spectator's dashboard follows the match without being reloaded.
  const spectatorContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await spectatorContext.addCookies([stack.sessionCookie()]);
  const spectator = await spectatorContext.newPage();
  const spectatorErrors = watchPage(spectator);
  await spectator.goto(url('/dashboard'));
  const board = spectator.getByRole('region', { name: 'Match: Smoke Player vs Visitor One' });
  await board.getByText('Live · Leg 2').waitFor();
  await board.getByText('456', { exact: true }).waitFor();
  await spectator.evaluate(() => { window.__notReloaded = true; });
  await until('keypad ready', async () => await enter.isVisible() && !(await enter.isDisabled()));
  await type(100); await enter.click();
  await board.getByText('401', { exact: true }).waitFor({ timeout: 15000 });
  await board.getByText('Last 100').waitFor();
  assert.equal(await spectator.evaluate(() => window.__notReloaded), true, 'The spectator page reloaded to show the score');
  assert.ok(await spectator.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Live scoreboard overflows a phone screen');
  await spectator.screenshot({ path: 'smoke-verification/live-scoreboard.png' });
  assert.deepEqual(spectatorErrors, [], 'Script errors on the spectator dashboard');
  await spectatorContext.close();
  console.log('SMOKE_SPECTATOR_PASS: the dashboard scoreboard updates without a reload');

  // 5d. Losing the connection is announced on the scoring screen.
  await context.setOffline(true);
  await page.getByText(/No connection/).waitFor();
  await context.setOffline(false);
  await page.getByText('Back online.').waitFor();
  console.log('SMOKE_OFFLINE_NOTICE_PASS');

  // 5e. Every scoring control is on screen without scrolling, on small and large
  //     phones, upright and sideways, with the checkout hint showing.
  const westVisit = page.getByRole('button', { name: /^Smoke Player/ });
  for (const score of [180, 80]) {
    const before = Number(await revision(legTwo));
    await until('keypad ready', async () => await enter.isVisible() && !(await enter.isDisabled()));
    await westVisit.click();
    await type(score); await enter.click();
    await until('visit to save', async () => Number(await revision(legTwo)) === before + 1);
  }
  await page.getByText(/^141 out:/).waitFor();
  const startUrl = page.url();
  for (const [width, height] of [[320, 568], [360, 640], [390, 664], [390, 844], [568, 320], [667, 300], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto(startUrl);
    await until('keypad ready', async () => await enter.isVisible() && !(await enter.isDisabled()));
    const problems = await page.evaluate(() => {
      const found = document.documentElement.scrollWidth > innerWidth ? ['page scrolls sideways'] : [];
      for (const button of document.querySelectorAll('.play-layout button, .play-layout a')) {
        const box = button.getBoundingClientRect(), name = button.getAttribute('aria-label') || button.textContent;
        if (box.top < 0 || box.left < 0 || box.bottom > innerHeight || box.right > innerWidth) found.push(name + ' is off screen');
        if (box.height < 43.5) found.push(name + ' is only ' + box.height + 'px tall');
      }
      return found;
    });
    assert.deepEqual(problems, [], `Scoring screen at ${width}x${height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  console.log('SMOKE_SCORER_FIT_PASS: every scoring control is visible and at least 44px tall at seven phone sizes');

  // 5f. Deleting asks first.
  await page.goto(url('/fixtures'));
  const fixtureExists = async () => Boolean(await one('select 1 from fixtures where id=$1', [spare]));
  const remove = page.getByRole('button', { name: 'Delete fixture', exact: true });
  await remove.first().click();
  const sheet = page.getByRole('dialog', { name: 'Delete the fixture against Spare Visitors?' });
  await sheet.getByRole('button', { name: 'Cancel', exact: true }).click();
  await sheet.waitFor({ state: 'hidden' });
  assert.ok(await fixtureExists(), 'Cancel deleted the fixture');
  await remove.first().click();
  await sheet.getByRole('button', { name: 'Delete fixture', exact: true }).click();
  await until('fixture to be deleted', async () => !(await fixtureExists()));
  console.log('SMOKE_CONFIRM_DELETE_PASS');

  // 5g. A colour scheme applies at once, survives a reload and stays on this phone.
  const background = p => p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  await page.goto(url('/settings'));
  await page.getByText('Daylight', { exact: true }).click();
  await until('the scheme to apply', async () => await background(page) === 'rgb(233, 238, 244)');
  await until('the scheme to be stored', async () => (await context.cookies()).some(c => c.name === 'wgd_theme' && c.value === 'daylight'));
  await page.goto(url('/fixtures'));
  assert.equal(await background(page), 'rgb(233, 238, 244)', 'The scheme was lost on the next page');
  assert.equal(await page.locator('meta[name=theme-color]').getAttribute('content'), '#e9eef4');
  const otherPhone = await browser.newContext();
  const otherPage = await otherPhone.newPage();
  await otherPage.goto(url('/pin'));
  assert.equal(await background(otherPage), 'rgb(7, 13, 24)', 'The scheme leaked to another phone');
  await otherPhone.close();
  await page.goto(url('/settings'));
  await page.getByText('Match Night', { exact: true }).click();
  await until('the scheme to be stored', async () => (await context.cookies()).some(c => c.name === 'wgd_theme' && c.value === 'match-night'));
  console.log('SMOKE_THEME_PASS');

  // 6. The dashboard reflects the leg that was just played.
  //    Season statistics are cached: the completed leg must have dropped the
  //    cache, and a second load must be served from it.
  // The live scoreboard reads the visits of the leg in progress; only statistics reads count here.
  const eventReads = () => stack.trace.filter(t => t.table === 'scoring_events' && !decodeURIComponent(t.query).includes('game_id=in.(' + legTwo + ')')).length;
  let before = eventReads();
  await page.goto(url('/dashboard'));
  await page.getByText('Smoke Player').first().waitFor();
  assert.ok(eventReads() > before, 'The dashboard served statistics from before the leg was played');
  const bodyText = await page.locator('body').innerText();
  assert.ok(/100(\.0)?%/.test(bodyText), 'The dashboard does not show the leg that was just won');
  before = eventReads();
  await page.reload(); await page.getByText('Smoke Player').first().waitFor();
  assert.equal(eventReads(), before, 'A repeat dashboard load re-read every scoring event');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Dashboard overflows a phone screen');
  await page.screenshot({ path: 'smoke-verification/dashboard.png', fullPage: true });
  // Fetched from the page: the session cookie is Secure, which the browser honours on localhost.
  const exported = await page.evaluate(async path => { const r = await fetch(path); return { status: r.status, rows: await r.json() }; },
    '/api/exports/events?format=json&game=' + game);
  assert.equal(exported.status, 200);
  assert.equal(exported.rows.length, 5);
  console.log('SMOKE_DASHBOARD_PASS: fresh result after scoring, cached repeat load, export returns the five visits');

  // 7. Locking the device ends the session.
  await page.goto(url('/settings'));
  await page.getByRole('button', { name: 'Lock this device', exact: true }).click();
  await page.waitForURL('**/pin');
  await page.goto(url('/dashboard'));
  assert.ok(page.url().includes('/pin'), 'Session survived locking the device');
  console.log('SMOKE_LOCK_PASS');

  assert.deepEqual(errors, [], 'Script errors or Content-Security-Policy violations');
  console.log('SMOKE_PASS');
} catch (error) {
  if (page) await page.screenshot({ path: 'smoke-verification/failure.png', fullPage: true }).catch(() => {});
  throw error;
} finally {
  if (browser) await browser.close();
  await stack.stop(); await db.close();
}
