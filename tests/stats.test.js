// Phase 5: the Stats tab (spec/SPEC-stats.md). Made-up numbers; dates are relative to today.
// Screenshots: SHOTS=<dir> CHARTJS=<path to chart.umd.js 4.4.0> node tests/stats.test.js
const { openApp, check, done } = require('./harness');

const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let p = 0;
const sess = (id, n, extra) => ({ id, date: day(n), started_at: day(n) + 'T07:00:00+11:00', finished_at: day(n) + 'T07:50:00+11:00', day: null, program: 'gslp-v1', note: '', source: 'app', timestamp: day(n) + 'T07:00:00+11:00', ...extra });
const set = (sid, n, exercise, kind, w, r, more = {}) => ({ id: `00000000-0000-4000-8000-${String(++p).padStart(12, '0')}`, session_id: sid, date: day(n), exercise, lift: '', position: p, kind,
  weight_kg: w == null ? null : String(w), reps: r, seconds: null, band: more.band ?? null, ring_height_cm: more.ring ?? null, box_height_cm: more.box ?? null,
  double_jump: null, target_weight_kg: null, target_reps: null, note: '', timestamp: day(n) + 'T07:00:00+11:00' });
const id = k => `20000000-0000-4000-8000-00000000000${k}`;
const [H1, H2, A1, A2, A3] = [1, 2, 3, 4, 5].map(id);
const three = (sid, n, ex, w, last, more) => [set(sid, n, ex, 'work', w, 5, more), set(sid, n, ex, 'work', w, 5, more), set(sid, n, ex, 'amrap', w, last, more)];
const tables = () => ({
  heavy_sessions: [
    sess(H1, 80, { program: 'hevy', source: 'hevy', note: 'Day A/C' }), sess(H2, 75, { program: 'hevy', source: 'hevy', note: 'Day B' }),
    sess(A1, 40, { day: 'squat' }), sess(A2, 30, { day: 'deadlift' }), sess(A3, 10, { day: 'squat', note: 'felt strong' }),
  ],
  heavy_sets: [
    ...three(H1, 80, 'back-squat', 45, 7), ...three(H1, 80, 'bench', 40, 8),                   // bench 40 × 8 → 50.7
    set(H1, 80, 'chin-up', 'work', null, 5), set(H1, 80, 'chin-up', 'work', null, 4),
    ...three(H2, 75, 'box-squat', 46, 6), ...three(H2, 75, 'seated-press', 30, 6),             // box squat 46 × 6 → 55.2
    set(H2, 75, 'inverted-row', 'work', null, 8, { ring: 60 }), set(H2, 75, 'inverted-row', 'work', null, 7, { ring: 60 }),
    set(A1, 40, 'box-squat', 'warmup', 24, 5, { box: 64 }), set(A1, 40, 'box-squat', 'warmup', 38, 3, { box: 64 }),
    ...three(A1, 40, 'box-squat', 48, 8, { box: 64 }), ...three(A1, 40, 'seated-press', 33, 11),  // press 33 × 11 → 45.1
    set(A1, 40, 'chin-up', 'work', null, 6, { band: 'Purple' }), set(A1, 40, 'chin-up', 'work', null, 6, { band: 'Purple' }),
    set(A2, 30, 'deadlift', 'warmup', 30, 5), set(A2, 30, 'deadlift', 'amrap', 60, 7),        // deadlift 60 × 7 → 74
    set(A2, 30, 'bench', 'work', 42, 5), set(A2, 30, 'bench', 'work', 42, 4), set(A2, 30, 'bench', 'amrap', 42, 4), // missed → reset
    set(A2, 30, 'inverted-row', 'work', null, 8, { ring: 55 }), set(A2, 30, 'inverted-row', 'work', null, 8, { ring: 55 }),
    set(A3, 10, 'squat-assisted-full-depth', 'warmup', null, 5),
    ...three(A3, 10, 'box-squat', 50, 20, { box: 64 }), ...three(A3, 10, 'seated-press', 34, 9), // 50 × 20 counts as 12 → 70
    set(A3, 10, 'chin-up', 'work', null, 7, { band: 'Orange' }), set(A3, 10, 'chin-up', 'work', null, 6, { band: 'Orange' }),
  ],
});

// A viewport as tall as the page, so fixed parts (tab bar, closed sheets) sit where they would on a phone
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.mouse.move(0, 0);
  const vp = page.viewportSize(), hgt = await page.evaluate(() => document.scrollingElement.scrollHeight);
  await page.setViewportSize({ width: vp.width, height: Math.max(vp.height, hgt) });
  await page.waitForTimeout(1200); // chart animations
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
  await page.setViewportSize(vp);
};
const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');
const chart = page => page.evaluate(() => liftChart && { e: liftChart.data.datasets[0].data.map(d => d.y), w: liftChart.data.datasets[1]?.data.map(d => d.y),
  styles: liftChart.data.datasets[0].pointStyle, runs: liftChart.options.plugins.variantBands?.runs.map(r => r.variant) });

(async () => {
  const errs = [];
  const app = await openApp({ tables: tables() });
  const { page } = app;
  page.on('pageerror', e => errs.push(e.message));
  await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {});
  const nSets = tables().heavy_sets.length;

  // ── Tab bar ──
  check('tab bar has two tabs: Today · Stats', (await page.$$eval('.tab-btn', b => b.map(x => x.innerText.trim().toLowerCase()).join(' · '))) === 'today · stats');

  // ── Log an easy-strength set, then "View progress" from its sheet ──
  await page.click('.today-tile[data-program=easy]');
  await page.click('.ex-row[data-key=deadbug]');
  await page.click('#sheetLogBtn');
  await page.click('.sheet-progress-link');
  check('"View progress" opens Stats on Daily, at that exercise', await page.isVisible('#viewStats') && await page.evaluate(() => statsFilter === 'daily' && progressEx === 'deadbug')
    && /Dead ?bugs?/i.test(await text(page, '#exPills .pill.active')), await text(page, '#exPills .pill.active'));

  // ── Daily: rank, exercise charts, workouts history ──
  check('Daily: rank card, exercise pills (no calf pill), range strip', await page.isVisible('#rankCard .rank-card') && await page.isVisible('#exPills') && await page.isVisible('#rangeStrip')
    && !/Calf/.test(await text(page, '#exPills')));
  check('Daily history: Daily | All, the workouts list and its CSV', (await text(page, '#historyFilter')) === 'Daily All' && /Workout/i.test(await text(page, '#historyList'))
    && !/Lift/i.test(await text(page, '#historyList')) && /Export CSV/i.test(await text(page, '#historyExport')), `${await text(page, '#historyFilter')} | ${(await text(page, '#historyList')).slice(0, 200)}`);
  await shot(page, 's1-daily');
  await page.click('#historyFilter .pill:text-is("All")');
  check('All: every program in one list, with all three CSVs', /Workout/i.test(await text(page, '#historyList')) && /Lift/i.test(await text(page, '#historyList'))
    && /Workouts CSV.*Calf CSV.*Lift CSV/i.test(await text(page, '#historyExport')), await text(page, '#historyExport'));
  await page.click('#historyFilter .pill:text-is("Daily")');

  // ── Calf ──
  await page.click('#statsFilter button[data-f=calf]');
  check('Calf: block timeline, no rank card, pills or range strip', !(await page.isVisible('#rankCard')) && !(await page.isVisible('#exPills')) && !(await page.isVisible('#rangeStrip'))
    && (await page.$eval('#progressBody', el => el.innerHTML.length)) > 0);
  check('Calf history: Calf | All, calf CSV', (await text(page, '#historyFilter')) === 'Calf All' && /Export CSV/i.test(await text(page, '#historyExport')));
  await shot(page, 's2-calf');

  // ── Lift ──
  await page.click('#statsFilter button[data-f=lift]');
  let t = await text(page, '#liftPills');
  check('Lift pills: program lifts first, then older variants, chin-ups and rows', t === 'Box squat Deadlift Bench Seated press Back squat Chin-ups Ring rows', t);
  t = await text(page, '#liftHeadline');
  check('box squat headline (3M): e1RM 70 (50 × 20 counts 12 reps) · best 70 · +14.8 kg over 3M', t === 'e1RM 70 kg · best 70 · +14.8 kg over 3M', t);
  let c = await chart(page);
  check('box squat line runs across the Hevy import and the app: 55.2, 60.8, 70', JSON.stringify(c.e) === '[55.2,60.8,70]' && JSON.stringify(c.w) === '[46,48,50]', JSON.stringify(c));
  check('box squat KPIs: last session 50 kg × 5, 5, 20 at 64 cm box', /50 kg × 5, 5, 20 · 64 cm box/.test(await text(page, '#liftProgress .kpis')), await text(page, '#liftProgress .kpis'));
  await shot(page, 's3-lift-box-squat');
  await page.click('#liftPills .pill:text-is("Seated press")');
  t = await text(page, '#liftProgress');
  check('seated press: 33 × 11 → best e1RM 45.1; latest 34 × 9 → 44.2', /e1RM 44\.2 kg · best 45\.1/.test(t) && /Best e1RM 45\.1/i.test(t), t);
  await page.click('#liftPills .pill:text-is("Deadlift")');
  check('deadlift 60 × 7 → 74', /e1RM 74 kg · best 74/.test(await text(page, '#liftHeadline')), await text(page, '#liftHeadline'));
  await page.click('#liftPills .pill:text-is("Bench")');
  c = await chart(page);
  check('bench: Hevy 40 × 8 → 50.7, then a missed session marked as a reset', JSON.stringify(c.e) === '[50.7,49]' && c.styles[1] === 'triangle' && c.styles[0] === 'circle'
    && /Reset/.test(await text(page, '.lift-legend')), JSON.stringify(c));
  await page.click('#liftRangeStrip button:text-is("1M")');
  check('bench in 1M: nothing in range', /No bench in this range/.test(await text(page, '#liftProgress')));
  await page.click('#liftRangeStrip button:text-is("All")');
  await page.click('#liftPills .pill:text-is("Chin-ups")');
  c = await chart(page);
  t = await text(page, '#liftProgress');
  check('chin-ups: best reps per session, band changes marked (no band → Purple → Orange)', JSON.stringify(c.e) === '[5,6,7]' && JSON.stringify(c.runs) === '["No band","Purple","Orange"]'
    && /Band changes 2/i.test(t) && /▲ 2 over All/.test(t), JSON.stringify(c) + ' ' + t);
  await shot(page, 's4-lift-chinups');
  await page.click('#liftPills .pill:text-is("Ring rows")');
  c = await chart(page);
  check('ring rows: ring-height change marked (60 → 55 cm)', JSON.stringify(c.runs) === '["60 cm","55 cm"]', JSON.stringify(c));

  // ── Lift history ──
  const cards = await page.$$eval('#historyList .lift-hist', els => els.map(e => e.querySelector('.lift-hist-title').innerText));
  check('Lift history: one card per session, newest first, Hevy titles kept', cards.join(' | ') === 'Squat day | Deadlift day | Squat day | Day B | Day A/C', cards.join(' | '));
  t = await text(page, '#historyList .lift-hist >> nth=0');
  check('card: working sets per lift, warm-ups folded, the note', /Box squat 50 kg × 5, 5, 20/i.test(t) && /Seated press 34 kg × 5, 5, 9/i.test(t) && /Chin-ups Orange × 7, 6/i.test(t)
    && /felt strong/.test(t) && /1 warm-up set/.test(t) && !/Assisted full-depth/i.test(t), t);
  check('warm-up rows hidden until tapped', !(await page.isVisible('#historyList .lift-hist >> nth=0 >> .hist-records')));
  await page.click('#historyList .lift-hist >> nth=2 >> summary');
  t = await text(page, '#historyList .lift-hist >> nth=2 >> .hist-records');
  check('tap expands every set, warm-ups included', await page.isVisible('#historyList .lift-hist >> nth=2 >> .hist-records') && /Box squat · Warm-up 24 kg × 5/.test(t) && (t.match(/·/g) || []).length === 10, t);
  await page.evaluate(() => document.getElementById('historyList').scrollIntoView());
  await shot(page, 's5-lift-history');

  // ── Lift CSV ──
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#historyExport .export-btn:text-is("Lift CSV")')]);
  const csv = await (async () => { const s = await dl.createReadStream(); let b = ''; for await (const ch of s) b += ch; return b; })();
  const lines = csv.split('\r\n');
  check('Lift CSV: one row per set (= heavy_sets), heavy_sets columns', lines.length - 1 === nSets && lines[0] === 'id,session_id,date,exercise,lift,position,kind,weight_kg,reps,seconds,band,ring_height_cm,box_height_cm,double_jump,target_weight_kg,target_reps,note,timestamp'
    && /box-squat,,\d+,amrap,50,20/.test(csv), `${lines.length - 1} vs ${nSets}; ${lines[0]}`);

  // ── The filter is remembered ──
  await page.reload();
  await page.waitForFunction(() => document.getElementById('syncLabel')?.textContent.includes('✓'));
  await page.click('#tabStats');
  check('Lift filter remembered after a reload', await page.isVisible('#liftProgress') && await page.evaluate(() => statsFilter === 'lift'));

  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close();
  done();
})();
