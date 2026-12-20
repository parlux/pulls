// Away dates (spec/SPEC-away.md): adding, changing and deleting a trip; Today before, during and after; the heavy
// comeback weights on Today and in the session; the easy-strength bump count restarting after a trip. Made-up numbers.
// Run: node tests/away.test.js  (SHOTS=<dir> for screenshots)
const { openApp, check, done } = require('./harness');

const shot = async (page, name) => { if (process.env.SHOTS) await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {}), await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');
const tiles = page => page.$$eval('.today-rows > [data-program]', els => els.map(e =>
  `${e.dataset.program}:${e.classList.contains('done') ? 'done' : e.classList.contains('later') ? 'later' : 'due'}`).join(' '));

const sess = (id, date) => ({ id, date, started_at: date + 'T07:00:00+11:00', finished_at: date + 'T07:40:00+11:00', day: null, program: 'gslp-v1', note: '', source: 'app', timestamp: date + 'T07:00:00+11:00' });
let p = 0;
const set = (sid, date, exercise, kind, w, r, more = {}) => ({ id: `00000000-0000-4000-8000-${String(++p).padStart(12, '0')}`, session_id: sid, date, exercise, lift: '', position: p, kind,
  weight_kg: w == null ? null : String(w), reps: r, seconds: null, band: null, ring_height_cm: null, target_weight_kg: null, target_reps: null, note: '', timestamp: date + 'T07:00:00+11:00', ...more });
const five = (sid, date, ex, w, last, more) => [set(sid, date, ex, 'work', w, 5, more), set(sid, date, ex, 'work', w, 5, more), set(sid, date, ex, 'amrap', w, last, more)];
const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002';
const heavy = () => ({
  heavy_sessions: [sess(A, '2026-12-21'), sess(B, '2026-12-23')],
  heavy_sets: [
    ...five(A, '2026-12-21', 'bench', 36, 7), ...five(A, '2026-12-21', 'box-squat', 34, 8, { box_height_cm: 62 }),
    set(A, '2026-12-21', 'inverted-row', 'work', null, 7, { ring_height_cm: 60, ring_feet_cm: 40 }), set(A, '2026-12-21', 'inverted-row', 'work', null, 6, { ring_height_cm: 60, ring_feet_cm: 40 }),
    ...five(B, '2026-12-23', 'seated-press', 14, 6), set(B, '2026-12-23', 'deadlift', 'amrap', 46, 7),
    set(B, '2026-12-23', 'chin-up', 'work', null, 7, { band: 'Purple' }), set(B, '2026-12-23', 'chin-up', 'work', null, 6, { band: 'Purple + Red' }),
  ],
});
const trip = { id: '20000000-0000-4000-8000-000000000001', habit: 'away', date: '2026-12-27', note: '2027-01-12 Christmas', timestamp: '2026-12-20T09:00:00Z' };

(async () => {
  const errs = [];

  // ── 1. Before the trip: add it from the menu ──
  let app = await openApp({ now: '2026-12-22T01:00:00Z', tables: heavy() });
  let page = app.page;
  page.on('pageerror', e => errs.push(e.message));
  await page.click('#menuBtn');
  await page.click('button[aria-label="Away dates"]');
  check('Away dialog opens with no trips', await page.isVisible('#awayDialog') && /No trips yet/.test(await text(page, '#awayList')));
  await page.fill('#awayFrom', '2027-01-12');
  await page.fill('#awayTo', '2026-12-27');
  await page.click('#awaySave');
  check('last day before the first is refused', /before the first/.test(await text(page, '#awayError')) && !(await page.evaluate(() => awayTrips().length)));
  await page.fill('#awayFrom', '2026-12-27');
  await page.fill('#awayTo', '2027-01-12');
  await page.fill('#awayNote', 'Christmas');
  await page.click('#awaySave');
  await page.waitForTimeout(600);
  check('the trip is listed', /Sun 27 Dec – Tue 12 Jan Christmas/.test(await text(page, '#awayList')), await text(page, '#awayList'));
  const pushed = app.posts('checkins').map(r => r.body).join('');
  check('pushed as a checkins row: habit away, from 27 Dec, note "2027-01-12 Christmas"',
    /"habit":"away"/.test(pushed) && /"date":"2026-12-27"/.test(pushed) && /"note":"2027-01-12 Christmas"/.test(pushed), pushed);
  await shot(page, 'away-dialog');
  // Change it, then change it back
  await page.click('#awayList button');
  check('tapping a trip fills the form, with Save and Delete', await page.inputValue('#awayTo') === '2027-01-12' && await page.isVisible('#awayDelete') && (await page.textContent('#awaySave')) === 'Save');
  await page.fill('#awayTo', '2027-01-11');
  await page.click('#awaySave');
  await page.waitForTimeout(300);
  check('changing it keeps one trip, with the new last day', await page.evaluate(() => JSON.stringify(awayTrips().map(t => [t.from, t.to, t.note]))) === '[["2026-12-27","2027-01-11","Christmas"]]');
  await page.click('#awayList button');
  await page.fill('#awayTo', '2027-01-12');
  await page.click('#awaySave');
  await page.click('#awayDialog button:has-text("Close")');
  check('Today, the week before: "Away from Sun 27 Dec"', /Away from Sun 27 Dec/.test(await text(page, '#todayHome')), await text(page, '#todayHome'));
  await page.click('#menuBtn');
  check('the menu shows the next trip', /Sun 27 Dec/.test(await text(page, '#awayMenuNote')));
  await page.click('#menuBtn');
  await shot(page, 'away-before');
  await app.close();

  // ── 2. While away ──
  app = await openApp({ now: '2026-12-30T01:00:00Z', tables: { ...heavy(), checkins: [trip] } });
  page = app.page;
  page.on('pageerror', e => errs.push(e.message));
  await page.evaluate(() => { HEAVY_PROGRAM.liftDays = [0, 1, 2, 3, 4, 5, 6]; renderToday(); });
  let home = await text(page, '#todayHome');
  check('Away card: until Tue 12 Jan', /AWAY Until Tue 12 Jan/.test(home), home);
  const t = await tiles(page);
  check('easy and heavy paused, calf unchanged', /easy:later/.test(t) && /heavy:later/.test(t) && !/Paused/.test(await text(page, '.today-row[data-program=calf]'))
    && /Paused while away/.test(await text(page, '.today-row[data-program=easy]')) && /Paused while away/.test(await text(page, '.today-row[data-program=heavy]')), t + ' | ' + home);
  check('calf row has no away ring', !/AWAY/.test(await text(page, '.today-row[data-program=calf]')));
  check('no ALL DONE while away', !/ALL DONE/.test(home));
  await shot(page, 'away-during');
  await app.close();

  // ── 3. Back: Wed 13 Jan, 21 days after the last session ──
  app = await openApp({ now: '2027-01-13T01:00:00Z', tables: { ...heavy(), checkins: [trip] } });
  page = app.page;
  page.on('pageerror', e => errs.push(e.message));
  await page.evaluate(() => { calfPlan = () => []; renderToday(); });
  home = await text(page, '#todayHome');
  check('no Away card once back', !/AWAY/.test(home), home);
  const plan = await page.evaluate(() => heavyCardInfo().next.lifts.map(l => `${l.exercise}:${l.weightKg ?? l.ringFeetCm}`).join(' '));
  check('heavy plan: bench 32 (90% of 37), box squat 30, ring rows heels 45', plan === 'bench:32 box-squat:30 inverted-row:45', plan);
  check('Today: "Back after 21 days off · weights at 90%"', /Back after 21 days off · weights at 90%/.test(await text(page, '.today-row[data-program=heavy]')), await text(page, '.today-row[data-program=heavy]'));
  await shot(page, 'away-back');
  await page.click('.today-row[data-program=heavy]');
  await page.waitForSelector('.hs-lift-head');
  const head = await text(page, '.hs-lift-head');
  check('session: "Bench · 32 kg · back to 37"', /Bench · 32 kg · back to 37/i.test(head), head);
  await shot(page, 'away-session');

  // Easy strength: a run before the trip doesn't carry over; it starts again from 13 Jan
  const st = await page.evaluate(() => {
    inTrack = () => true;
    const tg = { sets: 1, repsPerSet: 5 };
    targetSince = () => '';
    logs = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2027-01-13']
      .map(d => ({ id: d, date: d, pushup: { sets: 1, reps: 5 } }));
    return targetStreak('pushup', tg);
  });
  check('easy bump count restarts after the trip: 1 day, 1 session', st.day === 1 && st.session === 1, JSON.stringify(st));
  await app.close();

  // ── 4. Delete a trip ──
  app = await openApp({ now: '2026-12-22T01:00:00Z', tables: { checkins: [{ ...trip }] } });
  page = app.page;
  page.on('pageerror', e => errs.push(e.message));
  await page.evaluate(() => { window.confirm = () => true; openAway(); });
  await page.click('#awayList button');
  await page.click('#awayDelete');
  await page.waitForTimeout(600);
  check('deleting removes the trip and pushes a delete', !(await page.evaluate(() => awayTrips().length))
    && app.state.requests.some(r => r.method === 'DELETE' && r.table === 'checkins' && r.search.includes(trip.id)));
  check('Today no longer mentions it', !/Away from/.test(await text(page, '#todayHome')));
  await app.close();

  check('no page errors', !errs.length, errs.join(' | '));
  done();
})().catch(e => { console.error(e); process.exit(1); });
