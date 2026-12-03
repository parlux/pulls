// Phase 4: the Today redesign (spec/SPEC-today-redesign.md). Made-up data; runs on today's real date.
const { execSync } = require('child_process');
const { openApp, check, done, ROOT } = require('./harness');

const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {});
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};
const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');
const upNext = page => page.$eval('.up-next', el => el.dataset.program).catch(() => null);
const lines = (page, cls) => page.$$eval(`.today-line${cls}`, els => els.map(e => e.dataset.program));

// Make one program finished today, without touching how it's logged
const finish = {
  calf: page => page.evaluate(() => {
    const ds = localDateKey(new Date());
    const e = { id: newId(), date: ds, timestamp: new Date().toISOString(), dayType: '', assist: '', assistAvg: null, priorActivity: '', soreness: '' };
    calfPlan(ds).forEach(ex => ex.sides.forEach(s => { e[s.key] = Array.from({ length: s.sets }, () => ({ reps: s.target })); }));
    calfLogs = [e, ...calfLogs.filter(l => l.date !== ds)];
    renderAll(true);
  }),
  heavy: page => page.evaluate(() => {
    const ds = localDateKey(new Date()), now = new Date().toISOString(), id = newId();
    heavySessions = [{ id, date: ds, startedAt: now, finishedAt: now, day: 'squat', program: 'gslp-v1', note: '', source: 'app', timestamp: now }, ...heavySessions];
    heavySets = [{ id: newId(), sessionId: id, date: ds, exercise: 'bench', lift: 'bench', position: 152, kind: 'amrap', weightKg: 30, reps: 5, seconds: null, band: '', ringHeightCm: null, doubleJump: null, targetWeightKg: 30, targetReps: 5, note: '', timestamp: now }, ...heavySets];
    renderAll(true);
  }),
  easy: page => page.evaluate(() => { todaySetsFor = () => 99; renderAll(true); }),
};

// Strip what differs between two runs (ids, timestamps) so push bodies can be compared
const norm = b => (b || '').replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 'ID')
  .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)/g, 'TS');

// Log one easy-strength set and one calf set through the UI, and return what was pushed
async function logThroughUi(html, isNew) {
  const app = await openApp({ html });
  const { page } = app;
  await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {});
  if (isNew) await page.click('[data-program=easy] .heavy-start, .today-line[data-program=easy]');
  await page.click('.ex-row[data-key=deadbug]');
  await page.click('#sheetLogBtn');
  await page.evaluate(() => closeLogSheet());
  if (isNew) {
    await page.click('#pageEasy .page-back');
    await page.click('[data-program=calf] .heavy-start, .today-line[data-program=calf]');
  }
  await page.click('.calf-card >> nth=0');
  await page.click('#calfSheetBtn');
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  const out = { workouts: app.posts('workouts').map(p => norm(p.body)), calf_rehab: app.posts('calf_rehab').map(p => norm(p.body)) };
  await app.close();
  return out;
}

(async () => {
  const errs = [];

  // ── Logging regression: the same taps push the same rows as before the redesign (c23e143^ = the app just before it) ──
  const oldHtml = execSync('git show c23e143^:index.html', { cwd: ROOT }).toString();
  if (oldHtml.includes('id="dayTagPills"')) {
    const before = await logThroughUi(oldHtml, false);
    const after = await logThroughUi(undefined, true);
    check('easy-strength set from the program page pushes the same row as before', before.workouts.length > 0 && JSON.stringify(before.workouts) === JSON.stringify(after.workouts), `${after.workouts}\n      vs ${before.workouts}`);
    check('calf set from the program page pushes the same row as before', before.calf_rehab.length > 0 && JSON.stringify(before.calf_rehab) === JSON.stringify(after.calf_rehab), `${after.calf_rehab}\n      vs ${before.calf_rehab}`);
  } else console.log('(skipped push regression: origin/main already has the redesign)');

  const app = await openApp();
  const { page } = app;
  page.on('pageerror', e => errs.push(e.message));
  await page.waitForSelector('.up-next');
  await page.evaluate(() => { HEAVY_PROGRAM.liftDays = [0, 1, 2, 3, 4, 5, 6]; renderToday(); }); // today counts as a lifting day
  const calfOn = await page.evaluate(() => calfPlan(localDateKey(new Date())).length > 0);

  // ── Header ⋯ menu ──
  check('no day-tag pills or tag-a-day input', !(await page.$('#dayTagPills')) && !(await page.$('#tagDayInput')));
  check('menu closed, sync dot on the button shows synced', !(await page.isVisible('#navMenu')) && await page.$eval('#syncDot', el => el.classList.contains('ok')));
  await page.click('#menuBtn');
  check('menu shows sync status and refresh', await page.isVisible('#navMenu') && /✓/.test(await text(page, '#navMenu')) && /Refresh/.test(await text(page, '#navMenu')));
  await shot(page, 't0-menu');
  await page.click('#refreshBtn');
  check('refresh closes the menu and syncs', !(await page.isVisible('#navMenu')));
  await page.waitForFunction(() => document.getElementById('syncLabel').textContent.includes('✓'));
  await page.click('#menuBtn');
  await page.click('h1');
  check('tapping elsewhere closes the menu', !(await page.isVisible('#navMenu')));

  // ── State 1: nothing done ──
  if (calfOn) {
    check('1. nothing done → calf up next, heavy then easy under Also today', await upNext(page) === 'calf' && JSON.stringify(await lines(page, ':not(.done)')) === '["heavy","easy"]');
    const fits = await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight);
    check('with everything due, Today fits on one phone screen', fits, await page.evaluate(() => `${document.scrollingElement.scrollHeight} > ${innerHeight}`));
    await shot(page, 't1-nothing-done');

    // Program page and back
    await page.click('[data-program=calf] .heavy-start');
    check('calf opens its program page', await page.isVisible('#pageCalf') && !(await page.isVisible('#todayHome')) && await page.isVisible('.calf-card'));
    await shot(page, 't1b-calf-page');
    await page.click('#pageCalf .page-back');
    check('back returns to Today', await page.isVisible('#todayHome') && !(await page.isVisible('#pageCalf')));

    // ── State 2: calf done ──
    await finish.calf(page);
    check('2. calf done → heavy up next, calf under Done', await upNext(page) === 'heavy' && JSON.stringify(await lines(page, '.done')) === '["calf"]' && await page.isVisible('.heavy-card'));
    await shot(page, 't2-calf-done');
  } else {
    console.log('(calf has no plan today: states 1–2 checked as the off day)');
  }

  // ── State 3: calf and heavy done ──
  if (!calfOn) await page.evaluate(() => renderAll(true));
  await finish.heavy(page);
  check('3. heavy done → easy strength up next, heavy under Done', await upNext(page) === 'easy' && (await lines(page, '.done')).includes('heavy'), await text(page, '#todayHome'));
  await shot(page, 't3-calf-heavy-done');

  // Easy strength page: logging there updates Today
  let t;
  const before = await text(page, '.up-next');
  await page.click('[data-program=easy] .heavy-start');
  check('easy strength opens its page with its cards', await page.isVisible('#pageEasy') && await page.isVisible('.ex-row'));
  await page.click('.ex-row[data-key=deadbug]');
  await page.click('#sheetLogBtn');
  await page.evaluate(() => closeLogSheet());
  await page.click('.tab-btn#tabToday');
  check('Today tab goes back from a program page', await page.isVisible('#todayHome'));
  const after = await text(page, '.up-next');
  check('Today shows the set just logged', before !== after && /1 of \d+ sets today/.test(after), `${before} → ${after}`);

  // ── State 4: everything done ──
  await finish.easy(page);
  check('4. everything done → all done, three lines under Done', /ALL DONE TODAY/.test(await text(page, '#todayHome')) && (await lines(page, '.done')).length === 3);
  await shot(page, 't4-all-done');
  await app.close();

  // ── State 5: not a lifting day ──
  const app6 = await openApp();
  app6.page.on('pageerror', e => errs.push(e.message));
  await app6.page.waitForSelector('.up-next');
  const exp = await app6.page.evaluate(() => {
    const ds = localDateKey(new Date()), dow = new Date(ds + 'T12:00:00').getDay();
    HEAVY_PROGRAM.liftDays = [(dow + 2) % 7]; renderToday();
    return fmtDow(addDaysKey(ds, 2)).slice(0, 3);
  });
  t = await text(app6.page, '#todayHome');
  check('5. not a lifting day → heavy at the bottom under Not today, with the next lifting day', /Not today Heavy · \w+ day Next /i.test(t) && t.includes(`Next ${exp}`)
    && await upNext(app6.page) !== 'heavy' && /not today/i.test(t.slice(-200)), t);
  await shot(app6.page, 't5-not-lifting-day');
  await app6.page.click('.today-line.later[data-program=heavy]');
  check('it can still be started (sessions can move days)', await app6.page.isVisible('#heavySession'));
  await app6.close();

  // ── A calf off day ──
  const app5 = await openApp();
  app5.page.on('pageerror', e => errs.push(e.message));
  await app5.page.waitForSelector('.up-next');
  await app5.page.evaluate(() => { calfPlan = () => []; HEAVY_PROGRAM.liftDays = [0, 1, 2, 3, 4, 5, 6]; renderToday(); });
  check('calf off day → heavy up next, calf under Done as an off day', await upNext(app5.page) === 'heavy' && /Calf rehab Off day/.test(await text(app5.page, '.today-line.done')));
  await shot(app5.page, 't5-calf-off');
  await app5.close();

  check('no page errors', errs.length === 0, errs.join('; '));
  done();
})();
