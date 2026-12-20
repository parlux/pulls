// Lift history: the session list on Stats → Lift and today's lifts on Today's heavy row. Made-up numbers.
// Screenshots: SHOTS=<dir> node tests/lift-history.test.js
const { openApp, check, done, heavyFirst } = require('./harness');

const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let p = 0;
const sess = (id, n, extra) => { const t = new Date(Date.now() - n * 864e5 - 3600e3); const e = new Date(t.getTime() + 52 * 60e3);
  return { id, date: day(n), started_at: t.toISOString(), finished_at: e.toISOString(), day: 'squat', program: 'gslp-v1', note: '', source: 'app', timestamp: t.toISOString(), ...extra }; };
const set = (sid, n, exercise, kind, w, r, more = {}) => ({ id: `00000000-0000-4000-8000-${String(++p).padStart(12, '0')}`, session_id: sid, date: day(n), exercise, lift: '', position: p, kind,
  weight_kg: w == null ? null : String(w), reps: r, seconds: more.seconds ?? null, band: more.band ?? null, ring_height_cm: null, box_height_cm: more.box ?? null,
  double_jump: null, target_weight_kg: null, target_reps: null, note: '', timestamp: new Date().toISOString() });
const id = k => `30000000-0000-4000-8000-00000000000${k}`;
const [A, B, T] = [1, 2, 3].map(id);
const three = (sid, n, ex, w, last, more) => [set(sid, n, ex, 'work', w, 5, more), set(sid, n, ex, 'work', w, 5, more), set(sid, n, ex, 'amrap', w, last, more)];
const old = Array.from({ length: 11 }, (_, i) => `30000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`);
const tables = () => ({
  heavy_sessions: [sess(A, 5), sess(B, 3, { day: 'deadlift', note: 'tired' }), sess(T, 0), ...old.map((x, i) => sess(x, 20 + i * 2))],
  heavy_sets: [
    ...three(A, 5, 'box-squat', 48, 8, { box: 64 }), ...three(A, 5, 'bench', 40, 6),
    set(A, 5, 'chin-up', 'work', null, 5, { band: 'Purple' }),
    set(B, 3, 'deadlift', 'warmup', 30, 5), set(B, 3, 'deadlift', 'amrap', 60, 7),
    set(B, 3, 'seated-press', 'work', 30, 5), set(B, 3, 'seated-press', 'work', 30, 4), set(B, 3, 'seated-press', 'amrap', 30, 3),
    set(T, 0, 'squat-assisted-full-depth', 'warmup', null, 5), set(T, 0, 'box-squat', 'warmup', 24, 5, { box: 64 }),
    ...three(T, 0, 'box-squat', 50, 9, { box: 64 }), ...three(T, 0, 'bench', 41, 7),
    set(T, 0, 'chin-up', 'work', null, 7, { band: 'Purple' }), set(T, 0, 'chin-up', 'work', null, 6, { band: 'Purple' }),
    ...old.flatMap((x, i) => three(x, 20 + i * 2, 'bench', 30, 5)),
  ],
});
const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ')).catch(() => '');
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };

(async () => {
  const errs = [];
  const app = await openApp({ tables: tables() });
  const { page } = app;
  page.on('pageerror', e => errs.push(e.message));
  await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {});
  await heavyFirst(page);

  // ── Today: heavy done, with what was lifted ──
  let t = await text(page, '.today-heavy-sum');
  check('Today: heavy row is done, still a direct child of the rows', await page.$('.today-rows > .today-row[data-program=heavy].done') != null);
  check('Today: lists today\'s lifts and work sets', /Box squat 50 kg × 5, 5, 9/.test(t) && /Bench 41 kg × 5, 5, 7/.test(t) && /Chin-ups Purple × 7, 6/.test(t) && !/24 kg/.test(t), t);
  await shot(page, 'h1-today');

  // ── Tap it: Stats → Lift with today's session open at the top ──
  await page.click('.today-heavy-sum');
  check('opens Stats on Lift', await page.isVisible('#liftSessions') && await page.evaluate(() => statsFilter === 'lift'));
  const readCards = () => page.$$eval('#liftSessions .ls-card', els => els.map(e => ({ id: e.dataset.session, open: e.open, text: e.innerText.replace(/\s+/g, ' ') })));

  // ── The list follows the selected lift: today's first lift (box squat), its sessions only ──
  const one = await readCards();
  check('filtered to box squat: "Box squat sessions · 2", today open, then the session 5 days ago',
    /Box squat sessions · 2/i.test(await text(page, '.ls-head')) && one.length === 2 && one[0].id === T && one[0].open && one[1].id === A, JSON.stringify(one.map(c => c.id)));
  check('a closed card shows just box squat; the session\'s other lifts are under "Also this session"',
    /Box squat 48 kg × 5, 5, 8/.test(one[1].text) && !/Bench 40/.test(await page.$eval(`[data-session="${A}"] summary`, e => e.innerText))
    && /Also this session/i.test(one[0].text) && /Bench 41 kg × 5, 5, 7/.test(one[0].text), one[1].text);
  await shot(page, 'h2-one-lift');

  // ── All lifts: every session ──
  await page.click('.ls-mode button:has-text("All lifts")');
  check('All lifts is remembered', await page.evaluate(() => localStorage.getItem(LS_ALL_KEY) === '1' && lsAll));
  const cards = await readCards();
  check('10 sessions shown, newest first, today open', cards.length === 10 && cards[0].id === T && cards[0].open && cards[1].id === B && !cards[1].open, JSON.stringify(cards.map(c => c.id)));
  check('today: "Today · Squat day · 52 min", box height, warm-ups and squat prep when open', /^Today Squat day · 52 min/.test(cards[0].text) && /50 kg × 5, 5, 9 · 64 cm box/.test(cards[0].text)
    && /Squat prep .*× 5/.test(cards[0].text) && /Box squat Warm-up 24 kg × 5/.test(cards[0].text), cards[0].text);
  check('today: new bests flagged (box squat e1RM)', /Best e1RM/.test(cards[0].text), cards[0].text);
  check('today: chin-up rep max flagged by band', /Rep max 7 on Purple/.test(cards[0].text), cards[0].text);
  check('missed press marked as reset; note hidden until opened', /Missed → reset/.test(cards[1].text) && /Deadlift day/.test(cards[1].text) && !/tired/.test(cards[1].text), cards[1].text);
  await shot(page, 'h2-sessions');

  // ── Show more; open cards survive a re-render ──
  check('Show more button: 4 older', /Show more · 4 older/i.test(await text(page, '.ls-show')), await text(page, '.ls-show'));
  await page.click('.ls-show');
  check('all 14 sessions after Show more, no button', (await page.$$('#liftSessions .ls-card')).length === 14 && !(await page.$('.ls-show')));
  await page.click(`[data-session="${B}"] summary`);
  await page.waitForTimeout(50); // toggle fires after the click
  await page.evaluate(() => renderProgress());
  check('a card opened by hand stays open after a re-render, with warm-ups and note', await page.$eval(`[data-session="${B}"]`, e => e.open)
    && /Deadlift Warm-up 30 kg × 5/.test(await text(page, `[data-session="${B}"]`)) && /tired/.test(await text(page, `[data-session="${B}"]`)), await text(page, `[data-session="${B}"]`));

  // ── Not shown on Daily ──
  await page.click('#statsFilter button[data-f=daily]');
  check('session list hidden on Daily', !(await page.isVisible('#liftSessions')));

  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close();
  done();
})();
