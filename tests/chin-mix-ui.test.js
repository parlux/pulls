// Mixed-band chin-ups in the app: band days show the mixed target, one tap logs both segments,
// +/− adjust lead and tail, a set can be fixed, negatives are unchanged, and Progress lists lead reps.
// Made-up numbers. The clock is fixed to the day under test.
const { openApp, check, done } = require('./harness');

const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
let n = 0;
const row = (date, variant, reps, extra = {}) => ({
  id: `20000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, timestamp: `${date}T07:${String(n).padStart(2, '0')}:00Z`, date, notes: '',
  chinup_variant: variant, chinup_sets: 1, chinup_reps: reps, chinup_band: null, chinup_mix: null, ...extra,
});
const mixRow = (date, lead, tail) => row(date, 'Band-Assisted', lead + tail,
  { chinup_band: 'Purple + Red', chinup_mix: [{ band: 'Purple', reps: lead }, { band: 'Purple + Red', reps: tail }] });
const tables = (workouts = []) => ({
  workouts: [row('2026-12-11', 'Band-Assisted', 5, { chinup_band: 'Purple + Red' }), ...workouts],
  targets: [{ id: '30000000-0000-4000-8000-000000000001', exercise: 'chinup:Negative', sets: 4, reps: 7, effective_date: '2026-12-03', timestamp: '2026-12-03T07:00:00Z' }],
  checkins: [{ id: '30000000-0000-4000-8000-000000000002', habit: 'chinup:band', date: '2026-12-03', note: 'Purple + Red', timestamp: '2026-12-03T07:00:00Z' }],
});
const chinPosts = app => app.posts('workouts').flatMap(r => [].concat(JSON.parse(r.body || '[]'))).filter(b => b.chinup_variant);
const open = async page => { await page.click('.ex-row[data-key=chinup]'); await page.waitForSelector('#logSheetWrap.sheet-open', { state: 'attached' }); };
const logSet = async page => {
  await page.click('#sheetLogBtn');
  await page.waitForSelector('#logSheetWrap:not(.sheet-open)', { state: 'attached' });
};
const start = async (now, workouts) => {
  const app = await openApp({ now, tables: tables(workouts) });
  await app.page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {});
  await app.page.click('.today-row[data-program=easy]');
  return app;
};

(async () => {
  const errs = [];
  // ── Monday 14 Dec: the first mixed day ──
  let app = await start('2026-12-14T09:00:00Z');
  let { page } = app;
  page.on('pageerror', e => errs.push(e.message));
  const rowTxt = await text(page, '.ex-row[data-key=chinup]');
  check('Today row: Mixed · 3 × (2 Purple + 3 Purple + Red)', rowTxt.includes('Mixed · 3 × (2 Purple + 3 Purple + Red)'), rowTxt);

  await open(page);
  let tgt = await text(page, '#sheetTarget');
  check('sheet target: Set 1: 2 × Purple, then 3 × Purple + Red', tgt.includes('Set 1: 2 × Purple, then 3 × Purple + Red'), tgt);
  check('sheet shows the stage', tgt.includes('Stage 3 of 6 · Purple → Purple + Red'), tgt);
  check('lead and tail steppers, no plain reps stepper', await page.isVisible('#sheetMix') && !(await page.isVisible('#sheetStepper')) && !(await page.isVisible('#sheetBands')));
  check('steppers pre-filled 2 and 3', (await text(page, '#sheetMix')).match(/Lead · Purple − 2 \+ Tail · Purple \+ Red − 3 \+/), await text(page, '#sheetMix'));
  check('Mixed pill active', (await text(page, '#sheetVariants .pill.active')) === 'Mixed', await text(page, '#sheetVariants .pill.active'));

  // One tap at the target
  await logSet(page);
  let posts = chinPosts(app);
  let last = posts.at(-1);
  check('one tap logs both segments', JSON.stringify(last?.chinup_mix) === '[{"band":"Purple","reps":2},{"band":"Purple + Red","reps":3}]', JSON.stringify(last));
  check('saved as Band-Assisted, tail band, 5 total, 1 set',
    last?.chinup_variant === 'Band-Assisted' && last?.chinup_band === 'Purple + Red' && last?.chinup_reps === 5 && last?.chinup_sets === 1, JSON.stringify(last));

  // Set 2: lead stops at 1, tail does 3
  await open(page);
  tgt = await text(page, '#sheetTarget');
  check('set 2 target shown', tgt.includes('Set 2: 2 × Purple, then 3 × Purple + Red'), tgt);
  await page.click('#sheetMix button[aria-label="One fewer lead rep"]');
  check('− lowers the lead only', (await text(page, '#sheetMix')).match(/Lead · Purple − 1 \+ Tail · Purple \+ Red − 3 \+/), await text(page, '#sheetMix'));
  await logSet(page);
  last = chinPosts(app).at(-1);
  check('logs what happened: 1 lead + 3 tail = 4', JSON.stringify(last?.chinup_mix) === '[{"band":"Purple","reps":1},{"band":"Purple + Red","reps":3}]' && last?.chinup_reps === 4, JSON.stringify(last));

  // Set 3 opens back at the target
  await open(page);
  check('next set resets to the target', (await text(page, '#sheetMix')).match(/− 2 \+.*− 3 \+/), await text(page, '#sheetMix'));
  await page.click('#sheetMix button[aria-label="One more tail rep"]');
  await logSet(page);
  last = chinPosts(app).at(-1);
  check('+ raises the tail only (2 + 4)', JSON.stringify(last?.chinup_mix?.map(x => x.reps)) === '[2,4]' && last?.chinup_reps === 6, JSON.stringify(last));

  // Fix set 2: it was really 2 + 3
  await open(page);
  check('chips show lead+tail', (await text(page, '#sheetSets')).includes('S2 1+3'), await text(page, '#sheetSets'));
  await page.click('#sheetSets .calf-chip:nth-of-type(2)');
  check('editing set 2 loads its segments', (await text(page, '#sheetMix')).match(/− 1 \+.*− 3 \+/), await text(page, '#sheetMix'));
  await page.click('#sheetMix button[aria-label="One more lead rep"]');
  await page.click('#sheetLogBtn');
  await page.waitForFunction(() => todayLogsFor('chinup')[1]?.chinup.mix?.[0].reps === 2);
  last = chinPosts(app).at(-1);
  check('update saves the fixed segments', JSON.stringify(last?.chinup_mix?.map(x => x.reps)) === '[2,3]' && last?.chinup_reps === 5, JSON.stringify(last));
  tgt = await text(page, '#sheetTarget');
  check('all 3 hit → next time 3 + 2', tgt.includes('3 of 3 sets ✓ Next time 3 × (3 Purple + 2 Purple + Red)'), tgt);

  // A plain band set is still possible
  await page.evaluate(() => closeLogSheet());
  await open(page);
  await page.click('#sheetVariants .pill:text-is("Band-Assisted")');
  check('picking plain shows bands and the reps stepper', await page.isVisible('#sheetBands') && await page.isVisible('#sheetStepper') && !(await page.isVisible('#sheetMix')));
  check('band list includes Purple + Orange + Red', (await text(page, '#sheetBands')).includes('Purple + Orange + Red'));
  await page.click('#sheetBands .pill:text-is("Purple")');
  await logSet(page);
  last = chinPosts(app).at(-1);
  check('plain band set: no mix', last?.chinup_mix === null && last?.chinup_band === 'Purple' && last?.chinup_variant === 'Band-Assisted', JSON.stringify(last));
  check('plain set doesn\'t count toward mixed sets', await page.evaluate(() => (usePlannedChinup(), todaySetsFor('chinup'))) === 3);
  await app.close();

  // ── Tuesday 15 Dec: negatives unchanged ──
  app = await start('2026-12-15T09:00:00Z');
  page = app.page; page.on('pageerror', e => errs.push(e.message));
  check('negative day row: Negative · 4 × 7', (await text(page, '.ex-row[data-key=chinup]')).includes('Negative · 4 × 7'), await text(page, '.ex-row[data-key=chinup]'));
  await open(page);
  check('negative sheet: plain stepper, no mix', await page.isVisible('#sheetStepper') && !(await page.isVisible('#sheetMix')));
  await logSet(page);
  last = chinPosts(app).at(-1);
  check('negative logs as before', last?.chinup_variant === 'Negative' && last?.chinup_reps === 7 && last?.chinup_mix === null && last?.chinup_band === null, JSON.stringify(last));
  await app.close();

  // ── Friday 18 Dec: history from Mon (hit) and Wed (held), plus a Full test ──
  app = await start('2026-12-18T09:00:00Z', [
    mixRow('2026-12-14', 2, 3), mixRow('2026-12-14', 2, 3), mixRow('2026-12-14', 2, 3),
    mixRow('2026-12-16', 3, 2), mixRow('2026-12-16', 2, 3), mixRow('2026-12-16', 3, 2),
    row('2026-12-16', 'Full', 1),
  ]);
  page = app.page; page.on('pageerror', e => errs.push(e.message));
  check('held at 3 + 2 after a short lead', (await text(page, '.ex-row[data-key=chinup]')).includes('3 × (3 Purple + 2 Purple + Red)'), await text(page, '.ex-row[data-key=chinup]'));
  check('the Full test still counts as a test', await page.evaluate(() => chinupTests().length) === 1);
  await page.evaluate(() => { progressEx = 'chinup'; statsFilter = 'daily'; showView('Stats'); });
  const prog = await text(page, '#progressBody');
  check('Progress: Mixed tab active with the stage', /stage 3 of 6/i.test(prog) && prog.includes('3+2 3 sets · Purple then Purple + Red'), prog);
  check('Progress: lead reps per set by date, newest first', /Wed\w* 16 Dec 3\+2 3 2 3 hold Mon\w* 14 Dec 2\+3 2 2 2 ↑ lead \+1/.test(prog), prog);
  await app.close();

  check('no page errors', !errs.length, errs.join('; '));
  done();
})();
