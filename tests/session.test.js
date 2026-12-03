// Phase 3: the heavy session screen. Made-up numbers.
const { openApp, check, done } = require('./harness');
const sess = (id, date) => ({ id, date, started_at: date + 'T07:00:00+11:00', finished_at: date + 'T07:40:00+11:00', day: null, program: 'hevy', note: '', source: 'hevy', timestamp: date + 'T07:00:00+11:00' });
let p = 0;
const set = (sid, date, exercise, kind, w, r) => ({ id: `00000000-0000-4000-8000-${String(++p).padStart(12, '0')}`, session_id: sid, date, exercise, lift: '', position: p, kind,
  weight_kg: w == null ? null : String(w), reps: r, seconds: null, band: null, ring_height_cm: null, target_weight_kg: null, target_reps: null, note: '', timestamp: date + 'T07:00:00+11:00' });
const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002';
const tables = () => ({
  heavy_sessions: [sess(A, '2026-11-02'), sess(B, '2026-11-04')],
  heavy_sets: [
    set(A, '2026-11-02', 'box-squat', 'work', 50, 5), set(A, '2026-11-02', 'box-squat', 'work', 50, 5), set(A, '2026-11-02', 'box-squat', 'amrap', 50, 9),
    set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'amrap', 25, 7),
    set(A, '2026-11-02', 'chin-up', 'work', null, 6), set(A, '2026-11-02', 'chin-up', 'work', null, 6),
    set(B, '2026-11-04', 'deadlift', 'warmup', 30, 5), set(B, '2026-11-04', 'deadlift', 'amrap', 60, 7),
    set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'amrap', 45, 6),
    set(B, '2026-11-04', 'inverted-row', 'work', null, 7), set(B, '2026-11-04', 'inverted-row', 'work', null, 6),
  ],
});
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');
const logged = page => page.evaluate(() => { const s = activeHeavySession(); return s ? heavySets.filter(x => x.sessionId === s.id).sort((a, b) => a.position - b.position) : []; });
const tapLog = async (page, n = 1) => { for (let i = 0; i < n; i++) await page.click('#hsLogBtn'); };

(async () => {
  const app = await openApp({ tables: tables() });
  const { page } = app;
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.waitForSelector('.heavy-card');

  // ── Start ──
  await page.click('.heavy-start');
  check('session screen opens full screen', await page.isVisible('#heavySession'));
  let t = await text(page, '#heavySession');
  check('titled squat day, seated press first', /SQUAT DAY/.test(t) && /Seated press/.test(t), t);
  check('press warm-ups ramp to ~85%: bar×10, 12×5 ×2, 18×5, 22×3', /8 kg × 10 .*12 kg × 5 .*12 kg × 5 .*18 kg × 5 .*22 kg × 3 .*26 kg × 5 .*26 kg × 5 .*26 kg × 5\+/.test(t), t);
  check('plates shown for the bar', /Empty bar/.test(t), t);
  check('nothing saved before the first set', app.posts('heavy_sessions').length === 0);
  await shot(page, '1-start');

  // ── Log the press: one tap per set ──
  await tapLog(page, 1);
  const rows1 = await logged(page);
  check('first set creates the session row', (await page.evaluate(() => !!activeHeavySession())) && rows1.length === 1);
  check('warm-up saved with weight, reps, position, target', rows1[0] && rows1[0].weightKg === 8 && rows1[0].reps === 10 && rows1[0].position === 100 && rows1[0].kind === 'warmup' && rows1[0].targetWeightKg === 8, JSON.stringify(rows1[0]));
  t = await text(page, '.hs-panel');
  check('next set shows its plates (12 kg → 1.5 + 0.5 each side)', /12\s*kg/.test(t) && /Each side: 1\.5 · 0\.5/.test(t), t);
  await tapLog(page, 6);
  t = await text(page, '.hs-panel');
  check('reaches the AMRAP set with only the log button', /Last set/i.test(t) && /26/.test(t), t);
  await shot(page, '2-amrap');
  await tapLog(page, 1);
  const press = (await logged(page)).filter(x => x.exercise === 'seated-press');
  check('all 8 press sets saved, work sets at 150–152', press.length === 8 && press.slice(5).map(x => x.position).join() === '150,151,152' && press[7].kind === 'amrap', press.map(x => x.position).join());

  // ── Box squat: prep, overcoming pushes (seconds), then barbell ──
  t = await text(page, '#heavySession');
  check('moves on to box squat', /Box squat/.test(await text(page, '.hs-pill.active')), t);
  check('squat warm-up starts with assisted squats then 3 overcoming pushes', /Assisted full-depth squats × 5 .*Overcoming back squat 6 s .*6 s .*6 s/.test(t), t);
  await tapLog(page, 2);
  const sq = (await logged(page)).filter(x => x.position >= 200);
  check('assisted squats: reps, no weight; overcoming: seconds, no reps', sq[0].exercise === 'squat-assisted-full-depth' && sq[0].reps === 5 && sq[0].weightKg == null
    && sq[1].exercise === 'back-squat-overcoming' && sq[1].seconds === 6 && sq[1].reps == null, JSON.stringify(sq));
  await page.waitForTimeout(2100); // the clock redraws once a second
  t = await text(page, '#hsRest');
  check('rest timer counts up from the last set', /Rest 0:0[1-3]/.test(t), t);
  await shot(page, '3-squat-prep');

  // ── Reload mid-session: resumes on the same set ──
  const before = await text(page, '.hs-set.now');
  await page.reload();
  await page.waitForSelector('.heavy-card');
  check('card offers Resume', /RESUME/i.test(await text(page, '.heavy-start')));
  check('card keeps the same plan mid-session', /Seated press 26 kg/.test(await text(page, '.heavy-card')), await text(page, '.heavy-card'));
  await page.click('.heavy-start');
  check('resumes on the same set', (await text(page, '.hs-set.now')) === before && /Box squat/.test(await text(page, '.hs-pill.active')), `${before} vs ${await text(page, '.hs-set.now')}`);
  check('rest timer survives a reload', /Rest/.test(await text(page, '#hsRest')));

  // ── Offline: logging still works and pushes later ──
  app.state.online = false;
  const n0 = (await logged(page)).length;
  await tapLog(page, 1);
  check('logging works offline', (await logged(page)).length === n0 + 1);
  check('offline set is waiting to sync', await page.evaluate(() => heavySets.some(x => x.pending)));
  app.state.online = true;
  await page.evaluate(() => pushPending());
  await page.waitForFunction(() => !heavySets.some(x => x.pending), null, { timeout: 5000 }).catch(() => {});
  check('it syncs once back online', await page.evaluate(() => !heavySets.some(x => x.pending)));

  // ── Tap a set out of order ──
  await page.click('.hs-pill:nth-child(3)');
  t = await text(page, '.hs-panel');
  check('chin-ups ask for a band', /Pick the band/i.test(t), t);
  await page.click('.hs-bands .pill:nth-child(3)'); // Purple
  await tapLog(page, 1);
  const chin = (await logged(page)).filter(x => x.exercise === 'chin-up');
  check('chin-up saved with its band and reps', chin.length === 1 && chin[0].band === 'Purple' && chin[0].reps === 8 && chin[0].weightKg == null, JSON.stringify(chin));
  check('band carries to the next set', /Purple/.test(await text(page, '.hs-set.now')) && /pill active[^"]*"[^>]*>.*Purple/.test(await page.$eval('.hs-bands', el => el.innerHTML)), await text(page, '.hs-set.now'));
  await shot(page, '4-chins');

  // ── Finish ──
  await page.click('.hs-finish');
  const fin = await page.evaluate(() => heavySessions.find(r => r.source === 'app'));
  const lastTs = Math.max(...(await page.evaluate(id => heavySets.filter(x => x.sessionId === id).map(x => Date.parse(x.timestamp)), fin.id)));
  check('finish stamps the time of the last set', fin.finishedAt && Date.parse(fin.finishedAt) === lastTs, fin.finishedAt);
  check('screen closes and card goes back to Start', !(await page.isVisible('#heavySession')) && /^START$/i.test((await text(page, '.heavy-start')).trim()));

  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close();
  done();
})();
