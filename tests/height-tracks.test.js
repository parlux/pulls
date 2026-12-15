// Incline push-ups (hands-on height) and heel-touch step-ups (step height + weight): the default version
// after the program change, the sheet's steppers, logging and pushing the position, the bump rules.
// Run: node tests/height-tracks.test.js
const { openApp, check, done } = require('./harness');

const row = (date, fields, i = 0) => ({ id: `w-${date}-${i}`, date, timestamp: `${date}T08:0${i}:00.000Z`, notes: '', ...fields });
const days = (from, n) => Array.from({ length: n }, (_, i) => { const d = new Date(from + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });

(async () => {
  const errs = [];
  // 1. Fresh change: last push-ups were rings, last step-ups assisted, both before the change
  let app = await openApp({ now: '2026-12-16T12:00:00Z', tables: { workouts: [
    row('2026-12-15', { pushup_variant: 'Rings', pushup_sets: 1, pushup_reps: 12, pushup_height: 65, pushup_feet: 5 }),
    row('2026-12-15', { splitsquat_variant: 'Assisted', splitsquat_sets: 1, splitsquat_reps: 8 }, 1),
    row('2026-11-25', { stepup_variant: 'Assisted', stepup_sets: 1, stepup_reps: 10 }),
  ] } });
  let page = app.page;
  page.on('pageerror', e => errs.push(e.message));
  let st = await page.evaluate(() => ({ p: state.pushup, s: state.stepup, active: ACTIVE_EXERCISES.map(e => e.key) }));
  check('Today starts on Incline 48 cm and Heel Touch 15 cm / 0 kg', st.p.variant === 'Incline' && st.p.incline === 48 && st.s.variant === 'Heel Touch' && st.s.height === 15 && st.s.weight === 0, JSON.stringify(st));
  check('split squats paused, step-ups active', !st.active.includes('splitsquat') && st.active.includes('stepup'), JSON.stringify(st.active));

  await page.click('.today-row[data-program=easy]');
  await page.click('.ex-row[data-key=pushup]');
  let t = (await page.textContent('#logSheetWrap')).replace(/\s+/g, ' ');
  check('push-up sheet: target 4 × 10 at 48 cm, height stepper', /Target 4 × 10 at 48 cm/.test(t) && /Hands on, height\s*−?\s*48 cm/.test(t), t.slice(0, 400));
  await page.click('button[aria-label="1 cm lower"]');
  await page.click('button[aria-label="1 cm lower"]');
  t = (await page.textContent('#logSheetWrap')).replace(/\s+/g, ' ');
  check('one change shows "this set 46 cm"', /this set 46 cm/.test(t), t.slice(0, 400));
  await page.click('#sheetLogBtn');
  let l = await page.evaluate(() => logs[0].pushup);
  check('logged Incline at 46 cm, no feet', l.variant === 'Incline' && l.height === 46 && l.feet === null, JSON.stringify(l));
  await page.waitForTimeout(900);
  st = await page.evaluate(() => ({ cur: currentPos('pushup'), s: state.pushup.incline }));
  check('the height carries on from the last set', st.cur.cm === 46 && st.s === 46, JSON.stringify(st));

  await page.evaluate(() => openLogSheet('stepup'));
  await page.waitForTimeout(300);
  t = (await page.textContent('#logSheetWrap')).replace(/\s+/g, ' ');
  check('step-up sheet: 3 × 8 each leg at 15 cm, height and weight steppers', /Target 3 × 8 each leg at 15 cm/.test(t) && /Step height/.test(t) && /Weight held\s*−?\s*0 kg/.test(t), t.slice(0, 500));
  await page.click('button[aria-label="More weight"]');
  await page.click('#sheetLogBtn');
  l = await page.evaluate(() => logs[0].stepup);
  check('logged Heel Touch at 15 cm with 0.5 kg', l.variant === 'Heel Touch' && l.height === 15 && l.weight === 0.5, JSON.stringify(l));
  await page.waitForTimeout(900);
  await page.evaluate(() => pushPending()); await page.waitForTimeout(300);
  const body = app.posts('workouts').map(p => p.body).join();
  check('push includes pushup_height 46, stepup_height 15, stepup_weight 0.5', /"pushup_height":46/.test(body) && /"stepup_height":15/.test(body) && /"stepup_weight":0.5/.test(body), body.slice(0, 600));
  check('stepup columns are null on other exercises\' rows', /"stepup_height":null/.test(body), '');
  if (process.env.SHOTS) { await page.evaluate(() => openLogSheet('stepup')); await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SHOTS}/stepup-sheet.png` }); }
  await app.close();

  // 2. A week at target: bumps offered. Incline 48 → 43; step-ups at 30 cm → weight +2.5
  const week = days('2026-12-16', 7);
  const rows = week.flatMap(d => [
    row(d, { pushup_variant: 'Incline', pushup_sets: 4, pushup_reps: 10, pushup_height: 48 }),
    row(d, { stepup_variant: 'Heel Touch', stepup_sets: 3, stepup_reps: 8, stepup_height: 30, stepup_weight: 0 }, 1),
  ]);
  app = await openApp({ now: '2026-12-23T12:00:00Z', tables: { workouts: rows } });
  page = app.page;
  page.on('pageerror', e => errs.push(e.message));
  const b = await page.evaluate(() => ({ p: posBump('pushup'), s: posBump('stepup'), np: nextPos('stepup', { cm: 15, kg: 0 }), top: nextPos('stepup', { cm: 28, kg: 0 }), floor: nextPos('pushup', { cm: 12, kg: null }) }));
  check('incline: offer 43 cm', b.p.offer?.label === '43 cm', JSON.stringify(b.p));
  check('step-ups at 30 cm: offer 30 cm · 2.5 kg', b.s.offer?.label === '30 cm · 2.5 kg', JSON.stringify(b.s));
  check('step-ups below 30 cm go up 5 cm (15 → 20), capped at 30', b.np.cm === 20 && b.np.kg === 0 && b.top.cm === 30, JSON.stringify(b));
  check('incline under 10 cm → maxed (Try Full)', b.floor === null, JSON.stringify(b));
  await page.click('.today-row[data-program=easy]');
  await page.click('.ex-row[data-key=pushup]');
  await page.click('#sheetTarget button.primary');
  st = await page.evaluate(() => ({ cur: currentPos('pushup'), s: state.pushup.incline, t: getTarget('pushup') }));
  check('bump today (sets not done) → 43 cm now', st.cur.cm === 43 && st.s === 43 && st.t.sets === 4, JSON.stringify(st));
  await page.click('#sheetLogBtn');
  await page.waitForTimeout(900);
  st = await page.evaluate(() => ({ l: logs[0].pushup, streak: targetStreak('pushup', POS.pushup.target) }));
  check('next set logs at 43 cm, a new track', st.l.height === 43, JSON.stringify(st));
  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close(); done();
})();
