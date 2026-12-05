// Squat depth drill (Easy Strength): the plan worked out from rated sessions, and logging + rating it on the sheet.
const { openApp, check, done } = require('./harness');

(async () => {
  const errs = [];
  const app = await openApp();
  const { page } = app;
  page.on('pageerror', e => errs.push(e.message));
  await page.waitForSelector('.today-rows');

  // ── The plan, from made-up rated sessions on past dates ──
  const plans = await page.evaluate(() => {
    const out = [];
    let ds = '2026-01-01';
    const sess = (box, kg, rating) => {
      ds = addDaysKey(ds, 1);
      const l = { id: newId(), timestamp: ds + 'T08:00:00.000Z', date: ds, notes: '' };
      EXERCISES.forEach(ex => { l[ex.key] = { variant: '', sets: null, reps: null }; });
      l.squat = { variant: kg != null ? 'Bar' : 'Broomstick', sets: 1, reps: 5, box, kg };
      logs.unshift({ ...l }, { ...l, id: newId(), timestamp: ds + 'T08:01:00.000Z' });
      if (rating) checkins.unshift({ id: newId(), habit: 'squat:rating', date: ds, note: rating, timestamp: ds + 'T09:00:00.000Z' });
    };
    const plan = () => { const p = squatPlan(addDaysKey(ds, 1)); return `${p.stage}:${p.box}:${p.kg}:${p.atDepth}`; };
    logs = logs.filter(l => l.squat.reps == null);
    checkins = checkins.filter(c => !c.habit.startsWith('squat:'));
    out.push(plan());                         // nothing yet
    sess(48, null, 'clean'); out.push(plan());  // 48 clean → 46
    sess(46, null, 'grind'); out.push(plan());  // grind → back up to 48
    sess(48, null, null); out.push(plan());     // unrated: no move
    sess(48, null, 'clean'); out.push(plan());  // → 46
    checkins.unshift({ id: newId(), habit: 'squat:depth', date: addDaysKey(ds, 1), note: '42', timestamp: ds + 'T10:00:00.000Z' });
    sess(46, null, 'clean'); out.push(plan());  // → 44
    sess(44, null, 'clean'); out.push(plan());  // → 42, stops at full depth
    sess(42, null, 'clean'); out.push(plan());  // 1 of 2 at full depth
    sess(42, null, 'clean'); out.push(plan());  // 2 of 2 → stage 2, 6 cm above full depth with the 8 kg bar
    sess(48, 8, 'clean'); out.push(plan());     // → 46
    sess(46, 8, 'grind'); out.push(plan());     // → 48
    sess(48, 8, 'clean'); sess(46, 8, 'clean'); sess(44, 8, 'clean'); out.push(plan()); // → 42
    sess(42, 8, 'clean'); out.push(plan());     // clean at full depth → stage 3 at 9 kg
    sess(42, 9, 'clean'); out.push(plan());     // → 10 kg
    sess(42, 10, 'grind'); out.push(plan());    // → 9 kg
    for (let kg = 9; kg < 20; kg++) sess(42, kg, 'clean');
    out.push(plan());                           // 20 kg
    sess(42, 20, 'clean'); out.push(plan());    // goal: done
    out.push(String(squatRetired(addDaysKey(ds, 7))), String(squatRetired(addDaysKey(ds, 8))));
    logs = logs.filter(l => l.squat.reps == null);
    checkins = checkins.filter(c => !c.habit.startsWith('squat:'));
    return out;
  });
  const want = ['1:48:null:0', '1:46:null:0', '1:48:null:0', '1:48:null:0', '1:46:null:0', '1:44:null:0', '1:42:null:0', '1:42:null:1',
    '2:48:8:0', '2:46:8:0', '2:48:8:0', '2:42:8:0', '3:42:9:0', '3:42:10:0', '3:42:9:0', '3:42:20:0', 'done:42:20:0', 'false', 'true'];
  want.forEach((w, i) => check(`plan step ${i}: ${w}`, plans[i] === w, `got ${plans[i]}`));

  // ── Gym day: shown under Not today, not counted ──
  await page.evaluate(() => { HEAVY_PROGRAM.liftDays = [0, 1, 2, 3, 4, 5, 6]; renderAll(true); });
  await page.click('.today-row[data-program=easy]');
  const gym = await page.$eval('.ex-row[data-key=squat]', el => el.innerText.replace(/\s+/g, ' '));
  check('gym day: the drill waits', /Gym day/.test(gym), gym);
  check('gym day: not in the easy target', await page.evaluate(() => getTarget('squat') === null));

  // ── Non-gym day: log 2 × 5 at 48 cm, rate it clean ──
  await page.evaluate(() => { HEAVY_PROGRAM.liftDays = []; renderAll(true); });
  const row = await page.$eval('.ex-row[data-key=squat]', el => el.innerText.replace(/\s+/g, ' '));
  check('row shows the plan', /broomstick · box 48 cm · 2 × 5/.test(row), row);
  await page.click('.ex-row[data-key=squat]');
  const sheet = await page.$eval('#logSheet', el => el.innerText.replace(/\s+/g, ' '));
  check('sheet shows stage, box and full depth', /Stage 1 · broomstick · 2 × 5 at box 48 cm/.test(sheet) && /Box − 48 cm/.test(sheet) && /Full depth not set/.test(sheet), sheet);
  check('no volume bar or ladder buttons', await page.$eval('#sheetVol', el => el.hidden));
  check('reps default to 5', (await page.textContent('#sheetReps')) === '5');
  await page.click('#sheetLogBtn');
  await page.waitForTimeout(900);
  await page.click('.ex-row[data-key=squat]');
  await page.click('#sheetLogBtn');
  await page.waitForTimeout(900);
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  const body = app.posts('workouts').map(p => p.body).join('');
  check('push carries squat columns', /"squat_variant":"Broomstick","squat_sets":1,"squat_reps":5/.test(body) && /"squat_box_cm":48,"squat_kg":null/.test(body), body.slice(0, 400));
  const done2 = await page.$eval('.ex-row[data-key=squat]', el => el.innerText.replace(/\s+/g, ' '));
  check('done row asks for a rating', /Clean or grind\?/.test(done2) && /Rate/i.test(done2), done2);
  await page.click('.ex-row[data-key=squat]');
  await page.click('#sheetTarget button.primary');
  const after = await page.$eval('#sheetTarget', el => el.innerText.replace(/\s+/g, ' '));
  check('clean → next time box 46 cm', /Clean ✓ Next time box 46 cm/.test(after), after);
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  const ck = app.posts('checkins').map(p => p.body).join('');
  check('rating pushed as a checkins row', /"habit":"squat:rating"/.test(ck) && /"note":"clean"/.test(ck), ck);
  // Change clears the rating; Grind then moves the next session up
  await page.click('#sheetTarget button');
  await page.click('#sheetTarget button:not(.primary)');
  const grind = await page.$eval('#sheetTarget', el => el.innerText.replace(/\s+/g, ' '));
  check('grind → next time box 50 cm', /Grind ✓ Next time box 50 cm/.test(grind), grind);

  // Full depth: set from the box stepper
  for (let i = 0; i < 6; i++) await page.click('#sheetHeight button[aria-label="Box 1 cm lower"]');
  await page.click('#sheetDepth button');
  const depth = await page.$eval('#sheetDepth', el => el.innerText.replace(/\s+/g, ' '));
  check('full depth set to 42 cm', /Full depth 42 cm/.test(depth) && await page.evaluate(() => squatDepthOn() === 42), depth);
  await page.evaluate(() => closeLogSheet());
  check('closing the sheet goes back to the plan', await page.evaluate(() => state.squat.box === squatPlan().box));

  // ── Stats: charted with the box line; not ranked ──
  await page.evaluate(() => { showView('Stats'); setStatsFilter('daily'); setProgressEx('squat'); });
  const rank = await page.$eval('#rankCard', el => el.innerText);
  check('drill not in the rank', !/Box Squats/.test(rank), rank);
  check('box line on the chart', await page.evaluate(() => charts.focus?.data.datasets[1]?.data.some(v => v === 48)));

  check('no page errors', !errs.length, errs.join('\n'));
  await app.close();
  done();
})();
