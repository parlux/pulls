// The next heavy session's plan, as Today and the session screen use it. Made-up numbers.
const { openApp, check, done, heavyFirst, heavyPlan, ROOT } = require('./harness');
// These box squat fixtures (40 kg × 9 and up) date from the 65 kg box goal: keep it so they test what they were written for
const HTML = require('fs').readFileSync(require('path').join(ROOT, 'index.html'), 'utf8').replace(/goalE1rmKg: \d+/, 'goalE1rmKg: 65')
  // Fixtures are from November and the tests run on today's date: no comeback after a break (tests/away.test.js covers it)
  .replace('comeback: {', 'comeback: null, _comeback: {');
const sess = (id, date, note) => ({ id, date, started_at: date + 'T07:00:00+11:00', finished_at: date + 'T07:40:00+11:00', day: null, program: 'hevy', note, source: 'hevy', timestamp: date + 'T07:00:00+11:00' });
let p = 0;
const set = (sid, date, exercise, kind, w, r) => ({ id: `00000000-0000-4000-8000-${String(++p).padStart(12, '0')}`, session_id: sid, date, exercise, lift: '', position: p, kind,
  weight_kg: w == null ? null : String(w), reps: r, seconds: null, band: null, ring_height_cm: null, target_weight_kg: null, target_reps: null, note: '', timestamp: date + 'T07:00:00+11:00' });
const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002';
const tables = {
  heavy_sessions: [sess(A, '2026-11-02', 'Day A/C'), sess(B, '2026-11-04', 'Day B')],
  heavy_sets: [
    set(A, '2026-11-02', 'box-squat', 'work', 40, 5), set(A, '2026-11-02', 'box-squat', 'work', 40, 5), set(A, '2026-11-02', 'box-squat', 'amrap', 40, 9),
    set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'amrap', 25, 7),
    set(A, '2026-11-02', 'chin-up', 'work', null, 6), set(A, '2026-11-02', 'chin-up', 'work', null, 6),
    set(B, '2026-11-04', 'deadlift', 'warmup', 30, 5), set(B, '2026-11-04', 'deadlift', 'amrap', 60, 7),
    set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'work', 45, 4), set(B, '2026-11-04', 'bench', 'amrap', 45, 3),
    set(B, '2026-11-04', 'inverted-row', 'work', null, 7), set(B, '2026-11-04', 'inverted-row', 'work', null, 6),
  ],
};
(async () => {
  const app = await openApp({ html: HTML, tables });
  const errs = []; app.page.on('pageerror', e => errs.push(e.message));
  await heavyFirst(app.page);
  const lifts = () => app.page.evaluate(() => heavyCardInfo().next.lifts.map(t => ({ label: t.label, kg: t.weightKg, band: t.band, sets: t.sets.join(','),
    needsStart: !!t.needsStart, from: t.from ? { kind: t.from.kind, kg: t.from.weightKg } : null })));
  const text = await heavyPlan(app.page);
  check('next is a squat day (after S, D comes S)', await app.page.evaluate(() => heavyCardInfo().day === 'Squat day'), text);
  check('upper lift alternates to seated press at 26 kg (+1)', /Seated press 26 kg/.test(text), text);
  check('box squat 41 kg (+1)', /Box squat 41 kg/.test(text), text);
  let l = await lifts();
  const chin = l.find(x => /chin/i.test(x.label));
  check('chin-ups have no band yet (none recorded)', chin && !chin.band && chin.needsStart, JSON.stringify(chin));
  check('main lift sets are 2×5, 1×5+', l[0].sets === '5,5,5+', l[0].sets);
  check('heavy row opens the session screen', await app.page.click('.today-row[data-program=heavy]').then(() => app.page.isVisible('#heavySession')));
  await app.page.evaluate(() => closeHeavySession());
  // Move the failed bench to the earlier session and press to the later one, so bench is next
  await app.page.evaluate(() => {
    const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002';
    heavySets.forEach(x => {
      if (x.exercise === 'bench') Object.assign(x, { sessionId: A, date: '2026-11-02' });
      if (x.exercise === 'seated-press') Object.assign(x, { sessionId: B, date: '2026-11-04' });
    });
    renderHeavyCard();
  });
  l = await lifts();
  const bench = l.find(x => x.label === 'Bench');
  check('a failed bench resets (45 → 90% = 40.5 → 40)', bench && bench.kg === 40 && bench.from?.kind === 'reset' && bench.from.kg === 45, JSON.stringify(bench));
  check('bench goes with ring rows', l.some(x => x.label === 'Ring rows'), JSON.stringify(l));
  await app.page.screenshot({ path: process.env.SHOT || '/dev/null', fullPage: false }).catch(() => {});
  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close();
  done();
})();
