// Phase 3: the heavy session screen. Made-up numbers.
const { openApp, check, done, heavyFirst, heavyPlan, ROOT } = require('./harness');
// These box squat fixtures (40 kg × 9 and up) date from the 65 kg box goal: keep it so they test what they were written for
const HTML = require('fs').readFileSync(require('path').join(ROOT, 'index.html'), 'utf8').replace(/goalE1rmKg: \d+/, 'goalE1rmKg: 65')
  // Fixtures are from November and the tests run on today's date: no comeback after a break (tests/away.test.js covers it)
  .replace('comeback: {', 'comeback: null, _comeback: {');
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
    set(A, '2026-11-02', 'chin-up', 'work', null, 6), set(A, '2026-11-02', 'chin-up', 'work', null, 6),
    set(B, '2026-11-04', 'deadlift', 'warmup', 30, 5), set(B, '2026-11-04', 'deadlift', 'amrap', 60, 7),
    set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'amrap', 45, 6),
    set(B, '2026-11-04', 'inverted-row', 'work', null, 7), set(B, '2026-11-04', 'inverted-row', 'work', null, 6),
  ],
});
const shot = async (page, name) => { if (process.env.SHOTS) await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {}), await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');
const logged = page => page.evaluate(() => { const s = activeHeavySession(); return s ? heavySets.filter(x => x.sessionId === s.id).sort((a, b) => a.position - b.position) : []; });
const tapLog = async (page, n = 1) => { for (let i = 0; i < n; i++) await page.click('#hsLogBtn'); };

(async () => {
  const app = await openApp({ html: HTML, tables: tables() });
  const { page } = app;
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await heavyFirst(page);

  // ── Start ──
  await page.click('.today-row[data-program=heavy]');
  check('session screen opens full screen', await page.isVisible('#heavySession'));
  let t = await text(page, '#heavySession');
  check('titled squat day, seated press first', /SQUAT DAY/.test(t) && /Seated press/.test(t), t);
  check('press uses the standard warm-up: 50%×5, 80%×3', /Warm-up 13 kg × 5 Warm-up 21 kg × 3 Work 26 kg × 5 Work 26 kg × 5 Last set 26 kg × 5\+/.test(t), t);
  check('plates shown for the first warm-up (13 kg → 2.5 each side)', /Each side: 2\.5/.test(t), t);
  check('nothing saved before the first set', app.posts('heavy_sessions').length === 0);
  await shot(page, '1-start');

  // ── Log the press: one tap per set ──
  await tapLog(page, 1);
  const rows1 = await logged(page);
  check('first set creates the session row', (await page.evaluate(() => !!activeHeavySession())) && rows1.length === 1);
  check('warm-up saved with weight, reps, position, target', rows1[0] && rows1[0].weightKg === 13 && rows1[0].reps === 5 && rows1[0].position === 100 && rows1[0].kind === 'warmup' && rows1[0].targetWeightKg === 13, JSON.stringify(rows1[0]));
  t = await text(page, '.hs-panel');
  check('next set shows its plates (21 kg → 5 + 1.5 each side)', /21\s*kg/.test(t) && /Each side: 5 · 1\.5/.test(t), t);
  await tapLog(page, 3);
  t = await text(page, '.hs-panel');
  check('reaches the AMRAP set with only the log button', /Last set/i.test(t) && /26/.test(t), t);
  await shot(page, '2-amrap');
  await tapLog(page, 1);
  const press = (await logged(page)).filter(x => x.exercise === 'seated-press');
  check('all 5 press sets saved, work sets at 150–152', press.length === 5 && press.slice(2).map(x => x.position).join() === '150,151,152' && press[4].kind === 'amrap', press.map(x => x.position).join());

  t = await text(page, '.hs-panel');
  check('stays on the press after its AMRAP, showing next weight', /Seated press done/i.test(t) && /Next seated press: 27 kg \(\+1\)/.test(t) && !/Double jump/i.test(t), t);
  await page.click('.hs-panel .card-log-btn'); // Next: Box squat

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
  check('after a warm-up, rest is ready at 2:00', /ready at 2:00/.test(t), t);
  await shot(page, '3-squat-prep');
  const chimes = await page.evaluate(async () => {
    // Pause the session's own 1 s clock: its ticks call hsRestChime for the real last set, which would
    // reset the chime state between the calls below and replay the cues
    clearInterval(hsTick);
    const log = []; window.holdBeep = f => log.push(f); window.holdBuzz = () => {};
    const run = (id, secs, ready) => { const n = log.length; hsRestChime(id, secs, ready); return n; };
    const out = {};
    run('a', 179, 180); out.before = log.length;
    run('a', 180, 180); await new Promise(r => setTimeout(r, 500)); out.ready = log.join();
    run('a', 185, 180); out.once = log.length;
    log.length = 0; run('a', 360, 180); await new Promise(r => setTimeout(r, 1000)); out.long = log.join();
    log.length = 0; run('b', 400, 120); out.stale = log.length; // reopened well past both cues: silent
    hsTick = setInterval(hsTickClock, 1000);
    return out;
  });
  check('rest chime: two-tone at ready, once per set; three low beeps at 6:00; none for missed cues',
    chimes.before === 0 && chimes.ready === '880,1320' && chimes.once === 2 && chimes.long === '660,660,660' && chimes.stale === 0, JSON.stringify(chimes));

  // ── Reload mid-session: resumes on the same set ──
  const before = await text(page, '.hs-set.now');
  await page.reload();
  await heavyFirst(page);
  check('heavy row shows the session in progress', /in progress/i.test(await text(page, '.today-row[data-program=heavy]')), await text(page, '.today-row[data-program=heavy]'));
  check('the plan stays the same mid-session', /Seated press 26 kg/.test(await heavyPlan(page)), await heavyPlan(page));
  await page.click('.today-row[data-program=heavy]');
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
  check('band buttons start with all three bands', /^Purple \+ Orange \+ Red/.test(await text(page, '.hs-bands')), await text(page, '.hs-bands'));
  await page.click('.hs-bands .pill:text-is("Purple")');
  await tapLog(page, 1);
  const chin = (await logged(page)).filter(x => x.exercise === 'chin-up');
  check('chin-up saved with its band and reps', chin.length === 1 && chin[0].band === 'Purple' && chin[0].reps === 8 && chin[0].weightKg == null, JSON.stringify(chin));
  check('band carries to the next set', /Purple/.test(await text(page, '.hs-set.now')) && /pill active[^"]*"[^>]*>.*Purple/.test(await page.$eval('.hs-bands', el => el.innerHTML)), await text(page, '.hs-set.now'));
  await shot(page, '4-chins');

  // ── Finish: summary with a note first ──
  await page.click('.hs-finish');
  t = await text(page, '#heavySession');
  check('summary lists each lift, what is next, and sets not done', /FINISH SESSION/.test(t) && /Seated press 26 kg × 5, 26 kg × 5, 26 kg × 5 \(last\)/.test(t) && /Next seated press: 27 kg \(\+1\)/.test(t) && /sets not done/i.test(t), t);
  await page.fill('#hsNote', 'felt good');
  await shot(page, '6-summary');
  await page.click('.hs-panel .card-log-btn');
  const fin = await page.evaluate(() => heavySessions.find(r => r.source === 'app'));
  const lastTs = Math.max(...(await page.evaluate(id => heavySets.filter(x => x.sessionId === id).map(x => Date.parse(x.timestamp)), fin.id)));
  check('finish stamps the time of the last set', fin.finishedAt && Date.parse(fin.finishedAt) === lastTs, fin.finishedAt);
  check('note saved', fin.note === 'felt good', fin.note);
  check('screen closes and Today shows heavy done', !(await page.isVisible('#heavySession')) && /Done today/i.test(await text(page, '.today-row[data-program=heavy]')));

  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close();

  // ── AMRAP: rep grid, result, double jump ──
  const app2 = await openApp({ html: HTML, tables: tables() });
  const p2 = app2.page;
  p2.on('pageerror', e => errs.push(e.message));
  await heavyFirst(p2);
  await p2.click('.today-row[data-program=heavy]');
  // Lift history: tap the lift header
  await p2.click('.hs-lift-name');
  t = await text(p2, '.hs-sheet');
  check('history sheet: seated press best e1RM 30.8 and heaviest 25 (2 Nov), last session 25 kg × 5, 5, 7',
    /Seated press · history/i.test(t) && /Best e1RM 30\.8 kg 2 Nov/i.test(t) && /Heaviest 25 kg 2 Nov/i.test(t) && /25 kg × 5, 5, 7/.test(t), t);
  await shot(p2, '11-history');
  await p2.click('.hs-sheet .hs-secondary');
  await tapLog(p2, 3);
  t = await text(p2, '.hs-panel');
  check('26 kg work set: heaviest yet (+1), shown as a KG PR chip', /Heaviest yet: 26 kg \(\+1\)/.test(t) && !/e1RM/.test(t)
    && (await p2.$$('.hs-set .pr-chip.vol')).length === 1 && (await p2.$$('.hs-set.warmup .pr-chip')).length === 0, t);
  await tapLog(p2, 1);
  check('a second 26 kg set is no new best: line gone', !(await p2.$('.hs-pr-now')) && (await p2.$$('.hs-set .pr-chip')).length === 1);
  check('AMRAP shows a rep grid', await p2.isVisible('.hs-grid'));
  t = await text(p2, '.hs-panel');
  check('AMRAP at 26 kg: e1RM best at 6 reps (beats 30.8), 6 marked on the grid',
    /E1RM BEST 6 reps best 30\.8 kg/i.test(t) && (await p2.$$eval('.hs-grid button.pr', b => b.map(x => x.textContent))).join() === 'RMe16', t);
  check('AMRAP at 26 kg: rep max at 6 (best 5 at 26 kg+, today\'s work sets), the same button ringed blue too',
    /REP MAX · 26 KG 6 reps best 5/i.test(t) && (await p2.$$eval('.hs-grid button.rm', b => b.length)) === 1, t);
  await p2.click('.hs-grid button:nth-child(10)');
  await shot(p2, '5-amrap-grid');
  await tapLog(p2, 1);
  t = await text(p2, '.hs-panel');
  check('press 26 × 10: new best e1RM 34.7 kg (+3.9), E1RM PR chip', /New best e1RM: 34\.7 kg \(\+3\.9\)/.test(t) && /Rep max at 26 kg: 10 reps \(\+5\)/.test(t)
    && (await p2.$$('.hs-set.amrap .pr-chip:not(.vol):not(.rm)')).length === 1 && (await p2.$$('.hs-set.amrap .pr-chip.rm')).length === 1, t);
  check('press 10 reps: double jump offered, on by default → 28 (+2)', /Next seated press: 28 kg \(\+2\)/.test(t) && await p2.isChecked('.hs-double input'), t);
  await shot(p2, '5-amrap-result');
  await p2.click('.hs-double input');
  t = await text(p2, '.hs-panel');
  const amrap = (await logged(p2)).find(x => x.kind === 'amrap');
  check('turning it off → 27 (+1), saved on the set', /27 kg \(\+1\)/.test(t) && amrap.doubleJump === false, t);
  check('double_jump pushed', app2.posts('heavy_sets').some(r => /"double_jump":false/.test(r.body)));
  // Box squat: everything, then AMRAP 11 → 52 (+1), double jump offered but off for squats
  await p2.click('.hs-panel .card-log-btn'); // Next: Box squat
  await tapLog(p2, 1); // assisted full-depth squats
  // First overcoming push through the hold timer (1 s countdown, 6 s push, then it logs itself)
  await p2.evaluate(() => { window.holdPrepSecs = () => 1; });
  await p2.click('.hs-timer-btn');
  await p2.waitForTimeout(3000);
  await shot(p2, '5-hold-timer');
  await p2.waitForFunction(() => heavySets.some(x => x.exercise === 'back-squat-overcoming'), null, { timeout: 10000 }).catch(() => {});
  await p2.waitForTimeout(1300);
  const push = (await logged(p2)).find(x => x.exercise === 'back-squat-overcoming');
  check('hold timer logs the overcoming push in seconds', push && push.seconds === 6 && push.reps == null && push.kind === 'warmup' && push.position === 201, JSON.stringify(push));
  check('hold timer closes back to the session', !(await p2.isVisible('#holdTimer.open')) && /Overcoming back squat/.test(await text(p2, '.hs-cur-head')));
  await tapLog(p2, 6);
  const sqSets = (await logged(p2)).filter(x => x.exercise === 'box-squat');
  check('box squat sets record the box height (64 cm), prep sets don\'t', sqSets.length === 4 && sqSets.every(x => x.boxHeightCm === 64)
    && (await logged(p2)).filter(x => x.exercise !== 'box-squat').every(x => x.boxHeightCm == null), JSON.stringify(sqSets.map(x => x.boxHeightCm)));
  check('lift header shows the box', /64 cm box/i.test(await text(p2, '.hs-lift-head')), await text(p2, '.hs-lift-head'));
  await shot(p2, '5-box');
  check('after a main work set, rest is ready at 3:00', /ready at 3:00/.test(await text(p2, '#hsRest')), await text(p2, '#hsRest'));
  await p2.click('.hs-grid button:nth-child(11)');
  await tapLog(p2, 1);
  t = await text(p2, '.hs-panel');
  check('box squat 41 × 11: new best e1RM 56 kg (+4); 41 kg was already a best on the first set', /New best e1RM: 56 kg \(\+4\)/.test(t) && !/Heaviest/.test(t), t);
  await shot(p2, '12-pr');
  check('box squat 41 × 11 → next 43 (+2), double jump on by default for squats', /Next box squat: 43 kg \(\+2\)/.test(t) && await p2.isChecked('.hs-double input'), t);
  // Chin-ups: band pick, then 10 and 7 → only the first set gets a lighter band next time
  await p2.click('.hs-panel .card-log-btn');
  await p2.click('.hs-bands .pill:text-is("Purple")');
  await p2.click('.hs-reps [aria-label="One more"]'); await p2.click('.hs-reps [aria-label="One more"]');
  await tapLog(p2, 1);
  await p2.click('.hs-reps [aria-label="One fewer"]');
  await tapLog(p2, 1);
  t = await text(p2, '.hs-panel');
  check('chin-ups 10 + 7 on Purple → set 1 Orange, set 2 Purple next time', /All sets done/i.test(t) && /set 1 Orange \(lighter band, 10 reps is over the range\), set 2 Purple/.test(t), t);
  await p2.click('.hs-panel .card-log-btn'); // Finish ›
  t = await text(p2, '.hs-summary');
  check('summary lists the new bests per lift', /New best e1RM: 34\.7 kg \(\+3\.9\) · Heaviest yet 26 kg \(\+1\)/.test(t) && /New best e1RM: 56 kg \(\+4\)/.test(t)
    && (t.match(/New best/g) || []).length === 2, t);
  await shot(p2, '13-summary-prs');
  await p2.click('.hs-panel .card-log-btn'); // FINISH SESSION
  t = await text(p2, '.today-row[data-program=heavy]');
  check('Today: heavy done, with the next session (bench 46, box squat 43; S D S → S)', /Done today/i.test(t)
    && await p2.evaluate(() => heavyCardInfo().day === 'Squat day') && /Bench 46 kg · Box squat 43 kg/.test(await heavyPlan(p2)), t + ' / ' + await heavyPlan(p2));
  check('heavy row shows as done', await p2.$eval('.today-row[data-program=heavy]', el => el.classList.contains('done')));

  // A failed AMRAP shows the reset
  await p2.evaluate(() => { const r = heavySessions.find(x => x.source === 'app'); saveHeavySession({ ...r, finishedAt: '' }); renderToday(); });
  await p2.click('.today-row[data-program=heavy]');
  await p2.click('.hs-pill:nth-child(2)');
  await p2.click('.hs-set.amrap.ok').catch(() => {});
  await p2.evaluate(() => { const s = heavySets.find(x => x.exercise === 'box-squat' && x.kind === 'amrap' && x.sessionId === activeHeavySession().id); saveHeavySets([{ ...s, reps: 3 }]); renderHeavySession(); });
  t = await text(p2, '.hs-panel');
  check('under 5 reps → reset shown (41 × 0.9 → 36)', /Reset: 36 kg next time/.test(t), t);

  // ── Auto-finish after an hour with no set ──
  await p2.evaluate(() => {
    const s = activeHeavySession();
    const old = Date.now() - 2 * 3600 * 1000;
    saveHeavySets(heavySets.filter(x => x.sessionId === s.id).map((x, i) => ({ ...x, timestamp: new Date(old - i * 60000).toISOString() })));
  });
  const lastOld = await p2.evaluate(() => Math.max(...heavySets.filter(x => x.sessionId === activeHeavySession().id).map(x => Date.parse(x.timestamp))));
  await p2.evaluate(() => { hsAutoCheckAt = 0; });
  await p2.waitForTimeout(1200);
  const fin2 = await p2.evaluate(() => heavySessions.find(r => r.source === 'app'));
  check('open session with no set for 1 h finishes at its last set', Date.parse(fin2.finishedAt) === lastOld, `${fin2.finishedAt} vs ${new Date(lastOld).toISOString()}`);
  check('session screen closes when it auto-finishes', !(await p2.isVisible('#heavySession')));
  // ── Ring rows: height asked the first time, carried into next time ──
  await p2.click('.today-row[data-program=heavy]');
  await p2.click('.hs-pill:nth-child(3)');
  t = await text(p2, '.hs-panel');
  check('ring rows ask for the height and heels, starting at 65 cm and 63 cm', /Set your ring height and heels/i.test(t) && /65\s*cm/.test(t) && /63\s*cm/.test(t), t);
  await p2.click('.hs-ring button[aria-label="Heels closer (harder)"]');
  await p2.click('.hs-ring button[aria-label="Heels closer (harder)"]');
  await shot(p2, '7-rings');
  await tapLog(p2, 2);
  const rows = (await logged(p2)).filter(x => x.exercise === 'inverted-row');
  check('ring rows saved at 65 cm with heels 53 cm and reps 8', rows.length === 2 && rows.every(x => x.ringHeightCm === 65 && x.ringFeetCm === 53 && x.reps === 8 && x.weightKg == null), JSON.stringify(rows));
  t = await text(p2, '.hs-panel');
  check('2×8 → heels closer next time (48 cm)', /heels 48 cm back \(closer, \d+°\)/.test(t), t);

  check('no page errors (AMRAP)', errs.length === 0, errs.join('; '));
  await app2.close();

  // ── In-session changes ──
  const app3 = await openApp({ html: HTML, tables: tables() });
  const p3 = app3.page;
  p3.on('pageerror', e => errs.push(e.message));
  await heavyFirst(p3);
  await p3.click('.today-row[data-program=heavy]');
  await p3.click('.hs-more');
  await shot(p3, '8-lift-menu');
  await p3.click('.hs-menu button:has-text("Swap to standing press")');
  t = await text(p3, '#heavySession');
  check('swap: standing press has no history, so asks for a weight', /Standing press/.test(t) && /First time: set the working weight/i.test(t), t);
  for (let i = 0; i < 12; i++) await p3.click('.hs-kg button[aria-label="1 kg more"]');
  await p3.click('.hs-panel .card-log-btn'); // SET 20 KG
  t = await text(p3, '.hs-list');
  check('swap: warm-ups and sets built for 20 kg', /10 kg × 5 .*16 kg × 3 .*20 kg × 5 .*20 kg × 5\+/.test(t), t);
  // Change weight: warm-ups follow
  await p3.click('.hs-more');
  await p3.click('.hs-menu button:has-text("Change weight")');
  await p3.click('.hs-sheet .hs-kg button[aria-label="1 kg more"]');
  await p3.click('.hs-sheet .hs-kg button[aria-label="1 kg more"]');
  await p3.click('.hs-sheet .card-log-btn');
  t = await text(p3, '.hs-list');
  check('change weight: 22 kg working sets, warm-ups recalculated (18 kg × 3)', /22 kg × 5 .*22 kg × 5\+/.test(t) && /18 kg × 3/.test(t), t);
  await tapLog(p3, 2);
  check('swap no longer offered once the lift has sets', await (async () => { await p3.click('.hs-more'); const m = await text(p3, '.hs-menu'); await p3.click('.hs-sheet .hs-secondary'); return !/Swap/.test(m); })());
  // Edit the first logged set: 10 → 8 reps
  await p3.click('.hs-set.ok >> nth=0');
  await shot(p3, '9-edit');
  await p3.click('.hs-sheet .hs-edit-row:last-of-type button[aria-label=Less]');
  await p3.click('.hs-sheet .hs-edit-row:last-of-type button[aria-label=Less]');
  await p3.click('.hs-sheet .card-log-btn');
  let L = await logged(p3);
  check('edit: first set now 8 reps', L.length === 2 && L[0].reps === 3 && L[0].exercise === 'standing-press', JSON.stringify(L));
  // Remove the second
  await p3.click('.hs-set.ok >> nth=1');
  await p3.click('.hs-sheet button:has-text("Delete this set")');
  L = await logged(p3);
  check('delete: one set left, and that set is open again', L.length === 1 && /18 kg × 3/.test(await text(p3, '.hs-set.now')), await text(p3, '#heavySession'));
  check('delete pushed to Supabase', app3.state.requests.some(r => r.method === 'DELETE' && r.table === 'heavy_sets'));
  // Skip one set, then the rest of the lift
  await p3.click('.hs-more');
  await p3.click('.hs-menu button:has-text("Skip this set")');
  check('skip set: shown as skipped, next set is current', (await p3.$$('.hs-set.skipped')).length === 1 && /22 kg × 5/.test(await text(p3, '.hs-set.now')));
  await p3.click('.hs-more');
  await p3.click('.hs-menu button:has-text("Skip the rest")');
  t = await text(p3, '#heavySession');
  check('skip rest: press done with nothing more logged', /Standing press done/i.test(t) && (await logged(p3)).length === 1, t);
  await p3.click('.hs-pill:nth-child(2)');
  await tapLog(p3, 1);
  // Discard
  await p3.click('.hs-more');
  await p3.click('.hs-menu button:has-text("Discard session")');
  t = await text(p3, '.hs-sheet');
  check('discard asks first, in the app', /Discard this session\?/.test(t) && /2 logged sets/.test(t), t);
  await shot(p3, '10-discard');
  await p3.click('.hs-sheet .card-log-btn');
  check('discard: session and sets gone, screen closed', await p3.evaluate(() => !heavySessions.some(r => r.source === 'app') && heavySets.length === 15) && !(await p3.isVisible('#heavySession')));
  check('discard pushed for the session', app3.state.requests.some(r => r.method === 'DELETE' && r.table === 'heavy_sessions'));
  t = await heavyPlan(p3);
  check('back to the same plan: seated press 26, box squat 41, not started', /Seated press 26 kg/.test(t) && /Box squat 41 kg/.test(t) && /0 of \d+ sets/.test(await text(p3, '.today-row[data-program=heavy]')), t);
  check('no page errors (changes)', errs.length === 0, errs.join('; '));
  await app3.close();
  done();
})();
