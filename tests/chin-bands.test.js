// Chin-ups: a set past 8 gets its own lighter band next time; a band changed on one set leaves a differently planned set alone. Made-up numbers.
const tapLog = async (page, n = 1) => { for (let i = 0; i < n; i++) await page.click('#hsLogBtn'); };
const { openApp, check, done, heavyFirst, heavyPlan, ROOT } = require('./harness');
// Fixtures are old and the tests run on today's date: no comeback after a break (tests/away.test.js covers it)
const HTML = require('fs').readFileSync(require('path').join(ROOT, 'index.html'), 'utf8').replace('comeback: {', 'comeback: null, _comeback: {');
const sess = (id, date) => ({ id, date, started_at: date + 'T07:00:00+11:00', finished_at: date + 'T07:40:00+11:00', day: null, program: 'hevy', note: '', source: 'hevy', timestamp: date + 'T07:00:00+11:00' });
let p = 0;
const set = (sid, date, exercise, kind, w, r) => ({ id: `00000000-0000-4000-8000-${String(++p).padStart(12, '0')}`, session_id: sid, date, exercise, lift: '', position: p, kind,
  weight_kg: w == null ? null : String(w), reps: r, seconds: null, band: null, ring_height_cm: null, target_weight_kg: null, target_reps: null, note: '', timestamp: date + 'T07:00:00+11:00' });
const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002';
const tables = () => ({
  heavy_sessions: [sess(A, '2026-11-02'), sess(B, '2026-11-04')],
  heavy_sets: [
    set(A, '2026-11-02', 'box-squat', 'work', 40, 5), set(A, '2026-11-02', 'box-squat', 'work', 40, 5), set(A, '2026-11-02', 'box-squat', 'amrap', 40, 9),
    set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'amrap', 25, 7),
    {...set(A, '2026-11-02', 'chin-up', 'work', null, 10), band: 'Purple'}, {...set(A, '2026-11-02', 'chin-up', 'work', null, 7), band: 'Purple'},
    set(B, '2026-11-04', 'deadlift', 'warmup', 30, 5), set(B, '2026-11-04', 'deadlift', 'amrap', 60, 7),
    set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'amrap', 45, 6),
    set(B, '2026-11-04', 'inverted-row', 'work', null, 7), set(B, '2026-11-04', 'inverted-row', 'work', null, 6),
  ],
});
const shot = async (page, name) => { if (process.env.SHOTS) await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {}), await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');
const logged = page => page.evaluate(() => { const s = activeHeavySession(); return s ? heavySets.filter(x => x.sessionId === s.id).sort((a, b) => a.position - b.position) : []; });
(async () => {
  const app = await openApp({ html: HTML, tables: tables() });
  const { page } = app;
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await heavyFirst(page);
  const plan = () => page.evaluate(() => { const b = hsPlan().blocks[2]; return { ex: b.exercise, needs: b.needs, slots: b.slots.map(s => s.band) }; });
  let pl = await plan();
  check('next chin plan: set 1 Orange, set 2 Purple', pl.ex === 'chin-up' && !pl.needs && JSON.stringify(pl.slots) === '["Orange","Purple"]', JSON.stringify(pl));
  await page.click('.today-row[data-program=heavy]'); await page.click('.hs-pill:nth-child(3)');
  check('set 1 draft on Orange', /pill active[^>]*>.*?Orange/.test(await page.$eval('.hs-bands', el => el.innerHTML)));
  await page.click('.hs-bands .pill:text-is("Red")');
  await tapLog(page, 1);
  pl = await plan();
  check('changing set 1 band leaves set 2 Purple', JSON.stringify(pl.slots) === '["Red","Purple"]', JSON.stringify(pl));
  check('set 2 draft on Purple', /pill active[^>]*>.*?Purple/.test(await page.$eval('.hs-bands', el => el.innerHTML)), await page.$eval('.hs-bands', el => el.innerHTML));
  check('no page errors', !errs.length, errs.join('; '));
  await app.close?.(); done();
})();
