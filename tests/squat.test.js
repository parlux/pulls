// Squat depth drill (Easy Strength): weekly levels (offer after 7 days + 3 clean sessions, tap to bump),
// and logging + rating + bumping it on the sheet.
const { openApp, check, done } = require('./harness');

const txt = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');

(async () => {
  const errs = [];
  const app = await openApp();
  const { page } = app;
  page.on('pageerror', e => errs.push(e.message));
  await page.waitForSelector('.today-rows');
  await page.evaluate(() => {
    // Past sessions: 2 × 5 on day `ago` (days before today), with an optional rating
    window.seed = (ago, rating, box = 48, kg = null) => {
      const ds = addDaysKey(localDateKey(new Date()), -ago);
      const l = { id: newId(), timestamp: ds + 'T08:00:00.000Z', date: ds, notes: '' };
      EXERCISES.forEach(ex => { l[ex.key] = { variant: '', sets: null, reps: null }; });
      l.squat = { variant: kg != null ? 'Bar' : 'Broomstick', sets: 2, reps: 5, box, kg };
      logs.unshift(l);
      if (rating) checkins.unshift({ id: newId(), habit: 'squat:rating', date: ds, note: rating, timestamp: ds + 'T09:00:00.000Z' });
    };
    window.reset = () => {
      logs = logs.filter(l => l.squat.reps == null);
      checkins = checkins.filter(c => !c.habit.startsWith('squat:'));
    };
    window.fmtL = l => l ? `${l.stage}:${l.box}:${l.kg}` : 'null';
  });

  // ── Levels: the chain of steps, with and without full depth ──
  const chain = await page.evaluate(() => {
    const out = [];
    let l = { stage: 1, box: 48, kg: null };
    for (let i = 0; i < 3; i++) { l = nextSquatLevel(l, 42); out.push(fmtL(l)); }   // 46, 44, 42
    for (let i = 0; i < 4; i++) { l = nextSquatLevel(l, 42); out.push(fmtL(l)); }   // stage 2 at 48 / 8, 46, 44, 42
    l = nextSquatLevel(l, 42); out.push(fmtL(l));                                   // stage 3 at 9 kg
    while (l.stage === 3 && l.kg < 20) l = nextSquatLevel(l, 42);
    out.push(fmtL(l), fmtL(nextSquatLevel(l, 42)));                                 // 20 kg, then done
    out.push(fmtL(nextSquatLevel({ stage: 1, box: 10, kg: null }, null)));          // no full depth set: nowhere to go
    out.push(fmtL(prevSquatLevel({ stage: 1, box: 48, kg: null })), fmtL(prevSquatLevel({ stage: 3, box: 42, kg: 9 })),
      fmtL(prevSquatLevel({ stage: 3, box: 42, kg: 8 })));
    return out;
  });
  const wantChain = ['1:46:null', '1:44:null', '1:42:null', '2:48:8', '2:46:8', '2:44:8', '2:42:8', '3:42:9', '3:42:20', 'done:42:20',
    'null', '1:50:null', '3:42:8', 'null'];
  wantChain.forEach((w, i) => check(`level step ${i}: ${w}`, chain[i] === w, `got ${chain[i]}`));

  // ── Streak: a week with 3 clean sessions; a grind restarts it; unrated is neutral ──
  const streaks = await page.evaluate(() => {
    const s = () => { const x = squatStreak(); return `${x.day}/${x.session}`; };
    const out = [];
    reset(); seed(6, 'clean'); seed(4, 'clean'); seed(2, 'clean'); out.push(s(), String(!!squatBump().offer));
    reset(); seed(7, 'clean'); seed(4, 'clean'); seed(3, null); seed(1, 'clean'); out.push(s(), String(squatBump().offer?.label));
    reset(); seed(7, 'clean'); seed(5, 'grind'); seed(3, 'clean'); seed(1, 'clean'); out.push(s(), String(!!squatBump().offer));
    reset();
    return out;
  });
  const wantStreaks = ['6/3', 'false', '7/3', 'box 46 cm', '3/2', 'false'];
  wantStreaks.forEach((w, i) => check(`streak ${i}: ${w}`, streaks[i] === w, `got ${streaks[i]}`));

  // ── Gym day: shown under Not today, not counted ──
  await page.evaluate(() => { HEAVY_PROGRAM.liftDays = [0, 1, 2, 3, 4, 5, 6]; renderAll(true); });
  await page.click('.today-row[data-program=easy]');
  check('gym day: the drill waits', /Gym day/.test(await txt(page, '.ex-row[data-key=squat]')));
  check('gym day: not in the easy target', await page.evaluate(() => getTarget('squat') === null));

  // ── Non-gym day, first session: log 2 × 5 at 48 cm, rate it clean ──
  await page.evaluate(() => { HEAVY_PROGRAM.liftDays = []; renderAll(true); });
  const row = await txt(page, '.ex-row[data-key=squat]');
  check('row shows the level', /broomstick · box 48 cm · 2 × 5/.test(row), row);
  await page.click('.ex-row[data-key=squat]');
  const sheet = await txt(page, '#logSheet');
  check('sheet shows stage, box, week and full depth', /Stage 1 · broomstick · 2 × 5 at box 48 cm · day 0 of 7 · clean 0 of 3/.test(sheet)
    && /Box − 48 cm/.test(sheet) && /Full depth not set/.test(sheet), sheet);
  check('no volume bar', await page.$eval('#sheetVol', el => el.hidden));
  check('reps default to 5', (await page.textContent('#sheetReps')) === '5');
  for (let i = 0; i < 2; i++) {
    if (i) await page.click('.ex-row[data-key=squat]');
    await page.click('#sheetLogBtn');
    await page.waitForTimeout(900);
  }
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  const body = app.posts('workouts').map(p => p.body).join('');
  check('push carries squat columns', /"squat_variant":"Broomstick","squat_sets":1,"squat_reps":5/.test(body) && /"squat_box_cm":48,"squat_kg":null/.test(body), body.slice(0, 400));
  const done2 = await txt(page, '.ex-row[data-key=squat]');
  check('done row asks for a rating', /Clean or grind\?/.test(done2) && /Rate/i.test(done2), done2);
  await page.click('.ex-row[data-key=squat]');
  await page.click('#sheetTarget button.primary');
  const after = await txt(page, '#sheetTarget');
  check('clean counts toward the week, no move yet', /day 1 of 7 · clean 1 of 3/.test(after) && /Clean ✎/.test(after), after);
  check('level unchanged after one clean session', await page.evaluate(() => squatLevel().box === 48 && squatLevel(addDaysKey(localDateKey(new Date()), 1)).box === 48));
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  const ck = app.posts('checkins').map(p => p.body).join('');
  check('rating pushed as a checkins row', /"habit":"squat:rating"/.test(ck) && /"note":"clean"/.test(ck), ck);
  // Change clears the rating; Grind then restarts the week
  await page.click('#sheetTarget button[aria-label="Change today\'s rating"]');
  await page.click('#sheetTarget button:not(.primary)');
  const grind = await txt(page, '#sheetTarget');
  check('grind: week restarts, nothing drops', /day 0 of 7 · clean 0 of 3/.test(grind) && /Grind ✎/.test(grind)
    && await page.evaluate(() => squatLevel(addDaysKey(localDateKey(new Date()), 1)).box === 48), grind);
  await page.evaluate(() => closeLogSheet());

  // ── A clean week, today's sets done and rated: Bump queues tomorrow; Undo takes it back ──
  await page.evaluate(() => {
    checkins = checkins.filter(c => !(c.habit === 'squat:rating' && c.date === localDateKey(new Date())));
    seed(6, 'clean'); seed(4, 'clean'); renderCards();
  });
  await page.click('.ex-row[data-key=squat]');
  await page.click('#sheetTarget button.primary'); // Clean
  const offerDone = await txt(page, '#sheetTarget');
  check('offer after a clean week: next time box 46 cm', /A clean week at broomstick · box 48 cm ✓ Next time box 46 cm\?/.test(offerDone) && /Bump/.test(offerDone), offerDone);
  await page.click('#sheetTarget button.primary'); // Bump
  const queued = await txt(page, '#sheetTarget');
  check('bump queued for tomorrow', /Next time box 46 cm/.test(queued) && /Undo/.test(queued)
    && await page.evaluate(() => squatLevel().box === 48 && squatLevel(addDaysKey(localDateKey(new Date()), 1)).box === 46), queued);
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  check('level pushed as a checkins row', /"habit":"squat:level"[^}]*"note":"1:46:"/.test(app.posts('checkins').map(p => p.body).join('')));
  await page.click('#sheetTarget button'); // Undo
  check('undo takes the bump back', /Next time box 46 cm\?/.test(await txt(page, '#sheetTarget'))
    && await page.evaluate(() => squatLevel(addDaysKey(localDateKey(new Date()), 1)).box === 48));
  await page.evaluate(() => closeLogSheet());

  // ── Before today's sets: Bump today moves the sheet now, and the week restarts at the new level ──
  await page.evaluate(() => { reset(); seed(7, 'clean'); seed(5, 'clean'); seed(2, 'clean'); renderCards(); });
  const offerRow = await txt(page, '.ex-row[data-key=squat]');
  check('row offers the bump', /→ box 46 cm/.test(offerRow) && /Bump/i.test(offerRow), offerRow);
  await page.click('.ex-row[data-key=squat]');
  await page.click('#sheetTarget button.primary'); // Bump today
  const bumped = await txt(page, '#logSheet');
  check('bumped today: sheet at 46 cm, week restarts', /at box 46 cm · day 0 of 7 · clean 0 of 3/.test(bumped) && /Box − 46 cm/.test(bumped), bumped);
  // − steps back a level by hand
  await page.click('#sheetTarget button[aria-label="Step back a level"]');
  check('step back: 48 cm again', await page.evaluate(() => squatLevel().box === 48 && state.squat.box === 48));

  // Full depth: set from the box stepper
  for (let i = 0; i < 6; i++) await page.click('#sheetHeight button[aria-label="Box 1 cm lower"]');
  await page.click('#sheetDepth button');
  const depth = await txt(page, '#sheetDepth');
  check('full depth set to 42 cm', /Full depth 42 cm/.test(depth) && await page.evaluate(() => squatDepthOn() === 42), depth);
  await page.evaluate(() => closeLogSheet());
  check('closing the sheet goes back to the level', await page.evaluate(() => state.squat.box === squatLevel().box));

  // ── Done: hand-over message, then retired a week later ──
  const retire = await page.evaluate(() => {
    const today = localDateKey(new Date());
    checkins = checkins.filter(c => c.habit !== 'squat:level');
    checkins.unshift({ id: newId(), habit: 'squat:level', date: addDaysKey(today, -3), note: 'done:42:20', timestamp: new Date().toISOString() });
    const a = [squatTarget() === null, squatRetired(today), squatRetired(addDaysKey(today, 5))];
    renderCards();
    return a;
  });
  check('done: no target, retires after a week', retire.join() === 'true,false,true', retire.join());
  check('done row says switch Heavy', /Switch Heavy to back squat/i.test(await txt(page, '.ex-row[data-key=squat]')));
  await page.evaluate(() => { checkins = checkins.filter(c => c.note !== 'done:42:20'); renderCards(); });

  // ── Stats: charted with the box line; not ranked ──
  await page.evaluate(() => { showView('Stats'); setStatsFilter('daily'); setProgressEx('squat'); });
  check('drill not in the rank', !/Box Squats/.test(await page.$eval('#rankCard', el => el.innerText)));
  check('box line on the chart', await page.evaluate(() => charts.focus?.data.datasets[1]?.data.some(v => v === 48)));

  check('no page errors', !errs.length, errs.join('\n'));
  await app.close();
  done();
})();
