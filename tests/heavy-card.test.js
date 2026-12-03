// Task 5: the read-only Heavy card on Today. Made-up numbers.
const { openApp, check, done, heavyFirst } = require('./harness');
const sess = (id, date, note) => ({ id, date, started_at: date + 'T07:00:00+11:00', finished_at: date + 'T07:40:00+11:00', day: null, program: 'hevy', note, source: 'hevy', timestamp: date + 'T07:00:00+11:00' });
let p = 0;
const set = (sid, date, exercise, kind, w, r) => ({ id: `00000000-0000-4000-8000-${String(++p).padStart(12, '0')}`, session_id: sid, date, exercise, lift: '', position: p, kind,
  weight_kg: w == null ? null : String(w), reps: r, seconds: null, band: null, ring_height_cm: null, target_weight_kg: null, target_reps: null, note: '', timestamp: date + 'T07:00:00+11:00' });
const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002';
const tables = {
  heavy_sessions: [sess(A, '2026-11-02', 'Day A/C'), sess(B, '2026-11-04', 'Day B')],
  heavy_sets: [
    set(A, '2026-11-02', 'box-squat', 'work', 50, 5), set(A, '2026-11-02', 'box-squat', 'work', 50, 5), set(A, '2026-11-02', 'box-squat', 'amrap', 50, 9),
    set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'work', 25, 5), set(A, '2026-11-02', 'seated-press', 'amrap', 25, 7),
    set(A, '2026-11-02', 'chin-up', 'work', null, 6), set(A, '2026-11-02', 'chin-up', 'work', null, 6),
    set(B, '2026-11-04', 'deadlift', 'warmup', 30, 5), set(B, '2026-11-04', 'deadlift', 'amrap', 60, 7),
    set(B, '2026-11-04', 'bench', 'work', 45, 5), set(B, '2026-11-04', 'bench', 'work', 45, 4), set(B, '2026-11-04', 'bench', 'amrap', 45, 3),
    set(B, '2026-11-04', 'inverted-row', 'work', null, 7), set(B, '2026-11-04', 'inverted-row', 'work', null, 6),
  ],
};
(async () => {
  const app = await openApp({ tables });
  const errs = []; app.page.on('pageerror', e => errs.push(e.message));
  await heavyFirst(app.page);
  const text = await app.page.$eval('.heavy-card', el => el.innerText.replace(/\s+/g, ' '));
  check('card says squat day (after S, D comes S)', /squat day/i.test(text), text);
  check('upper lift alternates to seated press at 26 kg (+1)', /Seated press 26 kg/.test(text), text);
  check('box squat 51 kg (+1)', /Box squat 51 kg/.test(text), text);
  check('chin-ups ask for a band (none recorded)', /Chin-ups Pick band 2×6–8 not recorded yet/i.test(text), text);
  check('sets shown as 2×5, 1×5+', text.includes('2×5, 1×5+'), text);
  check('no last-session date (dropped from Today)', !/Last \w{3} \d/.test(text), text);
  check('start is enabled', await app.page.$eval('.heavy-start', b => !b.disabled && /START/i.test(b.innerText)));
  // Move the failed bench to the earlier session and press to the later one, so bench is next
  await app.page.evaluate(() => {
    const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002';
    heavySets.forEach(x => {
      if (x.exercise === 'bench') Object.assign(x, { sessionId: A, date: '2026-11-02' });
      if (x.exercise === 'seated-press') Object.assign(x, { sessionId: B, date: '2026-11-04' });
    });
    renderHeavyCard();
  });
  const t2 = await app.page.$eval('.heavy-card', el => el.innerText.replace(/\s+/g, ' '));
  check('a failed bench shows the reset (45 → 90% = 40.5 → 40)', /Bench 40 kg/.test(t2) && t2.includes('reset from 45'), t2);
  check('bench goes with ring rows, which ask for a height', /Ring rows Set height/i.test(t2), t2);
  await app.page.screenshot({ path: process.env.SHOT || '/dev/null', fullPage: false }).catch(() => {});
  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close();
  done();
})();
